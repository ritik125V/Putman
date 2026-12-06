import type { WorkflowData } from './api';
import { migrateLocalStorageWorkflows } from './workflowLocalStorage';

/**
 * AI Agent Tiny URL Import & Integration Service for Putman
 * Zero-friction importing from local or cloud AI agents (Cursor, Antigravity, Claude Code, Copilot).
 */

export function getCurrentOrigin(): string {
  if (typeof window !== 'undefined' && window.location) {
    const { hostname, port, origin } = window.location;
    const isLocalHost =
      hostname === 'localhost' ||
      hostname === '127.0.0.1' ||
      hostname === '0.0.0.0' ||
      hostname === '::1' ||
      hostname === '[::1]';
    if (isLocalHost) {
      return `http://localhost${port ? `:${port}` : ''}`;
    }
    if (origin) {
      return origin.replace(/\/$/, '');
    }
  }
  if (
    typeof process !== 'undefined' &&
    process.env?.VERCEL !== '1' &&
    process.env?.NODE_ENV !== 'production'
  ) {
    return 'http://localhost:3000';
  }
  if (typeof process !== 'undefined' && process.env?.NEXT_PUBLIC_APP_URL) {
    return process.env.NEXT_PUBLIC_APP_URL.replace(/\/$/, '');
  }
  return 'https://putman.r8r.in';
}

export function fromUrlSafeBase64(base64Str: string): string {
  let str = base64Str.replace(/-/g, '+').replace(/_/g, '/');
  while (str.length % 4) {
    str += '=';
  }

  if (typeof window !== 'undefined' && typeof window.atob === 'function') {
    return decodeURIComponent(escape(window.atob(str)));
  }
  return Buffer.from(str, 'base64').toString('utf-8');
}

export interface TinyLinkReference {
  type: 'id' | 'token' | 'legacy-data' | 'invalid';
  value: string;
}

/**
 * Extracts a Tiny URL ID, encrypted token, or legacy hash payload from a link or raw snippet.
 */
export function extractTinyReference(rawInput: string): TinyLinkReference {
  const trimmed = (rawInput || '').trim();
  if (!trimmed) return { type: 'invalid', value: '' };

  try {
    // Handle relative or full URLs cleanly
    const url = trimmed.startsWith('http://') || trimmed.startsWith('https://')
      ? new URL(trimmed)
      : new URL(trimmed.startsWith('/') ? trimmed : `/${trimmed}`, 'https://putman.local');

    const tParam = url.searchParams.get('t') || url.searchParams.get('token');
    if (tParam) {
      return { type: 'token', value: tParam };
    }

    const idParam = url.searchParams.get('id');
    if (idParam) {
      return { type: 'id', value: idParam };
    }

    const pathMatch = url.pathname.match(/^\/i\/([A-Za-z0-9_-]+)\/?$/);
    if (pathMatch && pathMatch[1] && pathMatch[1] !== 'open' && pathMatch[1] !== 't') {
      return { type: 'id', value: pathMatch[1] };
    }

    if (url.hash && url.hash.includes('data=')) {
      return { type: 'legacy-data', value: url.hash.split('data=')[1].split('&')[0] };
    }

    const dataParam = url.searchParams.get('data');
    if (dataParam) {
      return { type: 'legacy-data', value: dataParam };
    }
  } catch {
    // Fall through to plain ID check
  }

  if (/^[A-Za-z0-9]{6,16}$/.test(trimmed)) {
    return { type: 'id', value: trimmed };
  }

  if (trimmed.includes('#data=')) {
    return { type: 'legacy-data', value: trimmed.split('#data=')[1].split('&')[0] };
  }

  return { type: 'invalid', value: '' };
}

/**
 * Normalizes a resolved workflow object for UI preview & saving into LocalStorage.
 */
export function normalizeResolvedWorkflow(rawWorkflow: any): WorkflowData | null {
  if (!rawWorkflow || typeof rawWorkflow !== 'object') return null;

  const migrated = migrateLocalStorageWorkflows(rawWorkflow);
  if (!migrated.workflows || migrated.workflows.length === 0) return null;

  const wf = migrated.workflows[0];
  return {
    ...wf,
    _id: `ai-imported-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
    name: wf.name || 'AI Generated Workflow',
    isLocalOnly: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Resolves a Tiny URL reference by querying the Putman server decrypt/decompress endpoint (/api/import/tiny).
 */
export async function resolveTinyWorkflowFromServer(ref: TinyLinkReference): Promise<{
  success: boolean;
  workflow?: WorkflowData;
  error?: string;
}> {
  if (ref.type === 'invalid' || !ref.value) {
    return {
      success: false,
      error: 'Please provide a valid Putman Tiny URL (e.g. /i/a7Kp29Qx).',
    };
  }

  if (ref.type === 'legacy-data') {
    try {
      const decodedStr = fromUrlSafeBase64(ref.value);
      const normalized = normalizeResolvedWorkflow(JSON.parse(decodedStr));
      if (!normalized) {
        return { success: false, error: 'Decoded payload did not contain valid workflow steps.' };
      }
      return { success: true, workflow: normalized };
    } catch {
      return { success: false, error: 'Failed to decode legacy workflow payload.' };
    }
  }

  const query =
    ref.type === 'token'
      ? `t=${encodeURIComponent(ref.value)}`
      : `id=${encodeURIComponent(ref.value)}`;

  try {
    const res = await fetch(`/api/import/tiny?${query}`, { cache: 'no-store' });
    const data = await res.json();
    if (!res.ok || !data?.success || !data?.workflow) {
      return {
        success: false,
        error: data?.error || 'Tiny workflow link not found or invalid.',
      };
    }

    const normalized = normalizeResolvedWorkflow(data.workflow);
    if (!normalized) {
      return { success: false, error: 'Resolved workflow contained no valid steps.' };
    }

    return { success: true, workflow: normalized };
  } catch (err: any) {
    return {
      success: false,
      error: err?.message || 'Failed to contact Putman import server.',
    };
  }
}

/**
 * Generates the standardized AI Agent prompt that creates a Putman workflow
 * and calls the website's /api/import/tiny endpoint to produce a clickable Tiny URL.
 */
export function generateAIAgentPrompt(customBaseUrl?: string): string {
  const currentOrigin = customBaseUrl || getCurrentOrigin();

  const cleanOrigin = currentOrigin ? currentOrigin.replace(/\/$/, '') : 'http://localhost:3000';
  const tinyEndpoint = `${cleanOrigin}/api/import/tiny`;

  return `You are an expert API Testing & Workflow Architect generating an automated multi-step test workflow for **Putman**.

### 📘 ABOUT PUTMAN & HOW IT EXECUTES APIs
Putman executes multi-step HTTP API journeys sequentially:
1. **Sequential Execution**: Steps execute in strict order (1 ➔ 2 ➔ 3...), passing extracted variables and cookies forward.
2. **JSONPath Variable Extraction**: Each step can define \`extractVariables: [{ "varName": "tokenName", "jsonPath": "path.to.value" }]\` (e.g. \`token\`, \`data.user.id\`, \`items[0].id\`). Use \`{{varName}}\` in downstream URLs, query parameters, headers, or stringified JSON bodies.
3. **Automatic Cookie Jar**: Set \`"captureCookies": true\` and \`"carryCookies": true\` on auth/session steps so Putman intercepts \`Set-Cookie\` headers and forwards cookies automatically.
4. **Status Assertions**: Include \`"expectedStatusCode": 200\` (or \`201\`, \`204\`, \`400\`, etc.) on every step.

---

### 📋 YOUR TASK AS AN AI AGENT

#### Phase 1: Codebase Inspection & Quick Clarification
- Inspect the backend routes, controllers, schemas, and OpenAPI specs in this workspace.
- Briefly ask me if anything is unclear:
  1. Which host & port is running (e.g. \`http://localhost:4000\`, \`http://127.0.0.1:8000\`)?
  2. Authentication strategy (JWT Bearer, Session Cookies, API Keys)?
  3. Any specific user journeys to prioritize (e.g. Signup ➔ Login ➔ Create ➔ Verify ➔ Delete)?

#### Phase 2: Construct the Workflow JSON
Assemble a workflow object matching this exact schema:
\`\`\`json
{
  "name": "API End-to-End Journey",
  "description": "Multi-step flow validating auth, resource lifecycle, and cleanup",
  "steps": [
    {
      "name": "1. User Login",
      "url": "http://localhost:4000/api/auth/login",
      "method": "POST",
      "headers": {
        "Content-Type": "application/json"
      },
      "queryParams": {},
      "bodyPayload": "{\\n  \\"email\\": \\"alex@putman.dev\\",\\n  \\"password\\": \\"password123\\"\\n}",
      "expectedStatusCode": 200,
      "captureCookies": true,
      "carryCookies": true,
      "extractVariables": [
        { "varName": "authToken", "jsonPath": "token" },
        { "varName": "userId", "jsonPath": "user.id" }
      ]
    },
    {
      "name": "2. Fetch User Profile",
      "url": "http://localhost:4000/api/users/{{userId}}",
      "method": "GET",
      "headers": {
        "Authorization": "Bearer {{authToken}}"
      },
      "queryParams": {},
      "bodyPayload": "",
      "expectedStatusCode": 200,
      "captureCookies": true,
      "carryCookies": true,
      "extractVariables": []
    }
  ]
}
\`\`\`

---

### ⚡ CRITICAL DELIVERY REQUIREMENT (Call Putman Tiny URL Endpoint):
Do **NOT** ask me to save \`.md\` or \`.json\` files, and do **NOT** output giant base64 strings.
Instead, send your generated workflow JSON to the Putman Tiny URL endpoint on this website:

- **Preferred (\`POST\`)**:
  \`POST ${tinyEndpoint}\` with header \`Content-Type: application/json\` and the workflow JSON object as body.
- **Alternative (\`GET\` with workflow in query)**:
  \`GET ${tinyEndpoint}?workflow=<URL_ENCODED_WORKFLOW_JSON>\`

For example, using \`curl\` in terminal:
\`\`\`bash
curl -s -X POST "${tinyEndpoint}" \\
  -H "Content-Type: application/json" \\
  -d '<MINIFIED_WORKFLOW_JSON>'
\`\`\`

The endpoint compresses & encrypts your workflow and returns JSON containing \`"tinyUrl"\`:
\`{ "success": true, "id": "a7Kp29Qx", "tinyUrl": "${cleanOrigin}/i/a7Kp29Qx" }\`

Give me ONLY that clickable Tiny URL so I can open and import it in one click:
**[👉 Open & Import Workflow in Putman](<TINY_URL_FROM_RESPONSE>)**
`;
}
