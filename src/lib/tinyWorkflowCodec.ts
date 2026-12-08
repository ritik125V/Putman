import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import zlib from 'zlib';

const STORE_FILE = path.join(os.tmpdir(), 'putman-tiny-workflows-v1.json');
const MAX_STORED_ENTRIES = 1000;
const BASE62_ALPHABET = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';

interface StoredTinyEntry {
  token: string;
  createdAt: number;
}

const memoryStore = new Map<string, StoredTinyEntry>();

/** Inserts into the in-memory cache and evicts the oldest entries beyond MAX_STORED_ENTRIES. */
function rememberEntry(id: string, entry: StoredTinyEntry): void {
  memoryStore.delete(id);
  memoryStore.set(id, entry);
  while (memoryStore.size > MAX_STORED_ENTRIES) {
    const oldestId = memoryStore.keys().next().value;
    if (oldestId === undefined) break;
    memoryStore.delete(oldestId);
  }
}

function getEncryptionKey(): Buffer {
  const secret =
    process.env.PUTMAN_TINY_SECRET ||
    process.env.NEXTAUTH_SECRET ||
    'putman-local-tiny-workflow-codec-v1';
  return crypto.createHash('sha256').update(secret).digest();
}

function loadStoreFromDisk(): Record<string, StoredTinyEntry> {
  try {
    if (!fs.existsSync(STORE_FILE)) return {};
    const raw = fs.readFileSync(STORE_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function persistStoreToDisk(data: Record<string, StoredTinyEntry>) {
  try {
    const entries = Object.entries(data).sort((a, b) => (b[1]?.createdAt || 0) - (a[1]?.createdAt || 0));
    const trimmed = Object.fromEntries(entries.slice(0, MAX_STORED_ENTRIES));
    fs.writeFileSync(STORE_FILE, JSON.stringify(trimmed), 'utf-8');
  } catch {
    // Best-effort disk cache (e.g. read-only serverless root falls back to memory/token)
  }
}

function generateShortId(length = 8): string {
  const bytes = crypto.randomBytes(length);
  let out = '';
  for (let i = 0; i < length; i++) {
    out += BASE62_ALPHABET[bytes[i] % BASE62_ALPHABET.length];
  }
  return out;
}

export function normalizeInboundWorkflow(input: any): {
  name: string;
  description: string;
  steps: any[];
} {
  let candidate = input;
  if (candidate && typeof candidate === 'object') {
    if (candidate.workflow && typeof candidate.workflow === 'object') {
      candidate = candidate.workflow;
    } else if (Array.isArray(candidate.workflows) && candidate.workflows.length > 0) {
      candidate = candidate.workflows[0];
    }
  }

  if (!candidate || typeof candidate !== 'object' || !Array.isArray(candidate.steps) || candidate.steps.length === 0) {
    throw new Error('Workflow payload must be an object containing a non-empty "steps" array.');
  }

  const compactSteps = candidate.steps.map((step: any, index: number) => {
    const clean: Record<string, any> = {
      name: step.name || step.stepName || `Step ${index + 1}`,
      url: String(step.url || ''),
      method: String(step.method || 'GET').toUpperCase(),
      expectedStatusCode: Number(step.expectedStatusCode || 200),
    };
    if (step.headers && Object.keys(step.headers).length > 0) {
      clean.headers = step.headers;
    }
    if (step.queryParams && Object.keys(step.queryParams).length > 0) {
      clean.queryParams = step.queryParams;
    }
    if (step.bodyPayload !== undefined && step.bodyPayload !== '') {
      clean.bodyPayload =
        typeof step.bodyPayload === 'string' ? step.bodyPayload : JSON.stringify(step.bodyPayload, null, 2);
    }
    if (step.captureCookies !== undefined) {
      clean.captureCookies = Boolean(step.captureCookies);
    }
    if (step.carryCookies !== undefined) {
      clean.carryCookies = Boolean(step.carryCookies);
    }
    if (Array.isArray(step.extractVariables) && step.extractVariables.length > 0) {
      clean.extractVariables = step.extractVariables;
    }
    if (step.skipped) {
      clean.skipped = true;
    }
    return clean;
  });

  return {
    name: String(candidate.name || 'AI Generated Workflow').trim() || 'AI Generated Workflow',
    description: String(candidate.description || ''),
    steps: compactSteps,
  };
}

/**
 * Compresses workflow JSON with Brotli and encrypts with AES-256-GCM.
 */
export function compressAndEncryptWorkflow(workflowInput: any): string {
  const normalized = normalizeInboundWorkflow(workflowInput);
  const jsonBuf = Buffer.from(JSON.stringify(normalized), 'utf-8');
  const compressed = zlib.brotliCompressSync(jsonBuf, {
    params: {
      [zlib.constants.BROTLI_PARAM_QUALITY]: 6,
    },
  });

  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', getEncryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(compressed), cipher.final()]);
  const authTag = cipher.getAuthTag();

  // Format: [version(1B)=0x01 | iv(12B) | authTag(16B) | ciphertext]
  const packed = Buffer.concat([Buffer.from([0x01]), iv, authTag, encrypted]);
  return packed.toString('base64url');
}

/**
 * Decrypts AES-256-GCM token and decompresses Brotli back into a workflow object.
 */
export function decryptAndDecompressWorkflow(token: string): any {
  const packed = Buffer.from(token.trim(), 'base64url');
  if (packed.length < 30 || packed[0] !== 0x01) {
    throw new Error('Invalid or corrupted encrypted workflow token.');
  }

  const iv = packed.subarray(1, 13);
  const authTag = packed.subarray(13, 29);
  const ciphertext = packed.subarray(29);

  const decipher = crypto.createDecipheriv('aes-256-gcm', getEncryptionKey(), iv);
  decipher.setAuthTag(authTag);
  const compressed = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  const jsonStr = zlib.brotliDecompressSync(compressed).toString('utf-8');

  return normalizeInboundWorkflow(JSON.parse(jsonStr));
}

/**
 * Creates a short ID entry backed by compressed/encrypted storage and returns both ID and token.
 */
export function createTinyWorkflowEntry(workflowInput: any): {
  id: string;
  token: string;
  workflow: ReturnType<typeof normalizeInboundWorkflow>;
} {
  const workflow = normalizeInboundWorkflow(workflowInput);
  const token = compressAndEncryptWorkflow(workflow);
  const id = generateShortId(8);
  const entry: StoredTinyEntry = { token, createdAt: Date.now() };

  rememberEntry(id, entry);

  const diskStore = loadStoreFromDisk();
  diskStore[id] = entry;
  persistStoreToDisk(diskStore);

  return { id, token, workflow };
}

/**
 * Resolves a short ID or encrypted token and returns the decrypted workflow.
 */
export function resolveTinyWorkflowEntry(params: { id?: string | null; token?: string | null }): {
  workflow: ReturnType<typeof normalizeInboundWorkflow>;
} {
  const rawToken = params.token?.trim();
  if (rawToken) {
    return { workflow: decryptAndDecompressWorkflow(rawToken) };
  }

  const id = params.id?.trim();
  if (!id) {
    throw new Error('Missing tiny URL ID or encrypted workflow token.');
  }

  let entry = memoryStore.get(id);
  if (!entry) {
    const diskStore = loadStoreFromDisk();
    if (diskStore[id]) {
      entry = diskStore[id];
      rememberEntry(id, entry);
    }
  }

  if (!entry?.token) {
    throw new Error(`Tiny workflow link "${id}" was not found or has expired.`);
  }

  return { workflow: decryptAndDecompressWorkflow(entry.token) };
}

/**
 * Parses a raw workflow string passed via query parameters (JSON, URI-encoded JSON, or base64url JSON).
 */
export function parseWorkflowQueryString(raw: string): any {
  const trimmed = raw.trim();
  if (!trimmed) {
    throw new Error('Empty workflow query parameter.');
  }

  try {
    return JSON.parse(trimmed);
  } catch {
    try {
      return JSON.parse(decodeURIComponent(trimmed));
    } catch {
      const b64 = trimmed.replace(/-/g, '+').replace(/_/g, '/');
      const padded = b64 + '='.repeat((4 - (b64.length % 4)) % 4);
      const decoded = Buffer.from(padded, 'base64').toString('utf-8');
      return JSON.parse(decoded);
    }
  }
}
