import {
  WorkflowData,
  IWorkflowStepData,
  IStepLogTelemetry,
  IWorkflowRunSummary,
  UserData,
  IScannedEndpoint,
  IWorkflowVariableExtract,
  HttpMethod,
} from '@/core/engine/types';
import {
  getLocalWorkflows,
  getLocalWorkflowById,
  saveLocalWorkflow,
  deleteLocalWorkflow,
  saveLocalRunReport,
  generateObjectId,
} from '@/lib/workflowLocalStorage';
import { executeStepClient, executeFlowClient } from '@/core/engine/runnerClient';

export type {
  WorkflowData,
  IWorkflowStepData,
  IStepLogTelemetry,
  IWorkflowRunSummary,
  UserData,
  IScannedEndpoint,
  IWorkflowVariableExtract,
  HttpMethod,
};

/**
 * Workflows CRUD Gateway (Local-First Architecture)
 */
export const fetchWorkflows = async (): Promise<{ workflows: WorkflowData[] }> => {
  return { workflows: getLocalWorkflows() };
};

export const fetchWorkflowById = async (id: string): Promise<{ workflow: WorkflowData }> => {
  const local = getLocalWorkflowById(id);
  if (local) return { workflow: local };
  throw new Error(`Workflow with ID ${id} not found in local storage.`);
};

export const createWorkflow = async (data: {
  name: string;
  description?: string;
  steps?: IWorkflowStepData[];
}): Promise<{ workflow: WorkflowData }> => {
  const created = saveLocalWorkflow({
    name: data.name,
    description: data.description,
    steps: data.steps,
  });
  return { workflow: created };
};

export const updateWorkflow = async (
  id: string,
  data: Partial<WorkflowData>
): Promise<{ workflow: WorkflowData }> => {
  const updated = saveLocalWorkflow({ _id: id, ...data } as any);
  return { workflow: updated };
};

export const deleteWorkflow = async (id: string): Promise<void> => {
  deleteLocalWorkflow(id);
};

export const triggerWorkflow = async (id: string): Promise<{ message: string; workflowId: string }> => {
  return { message: 'Workflow triggered', workflowId: id };
};

/**
 * Step Execution Gateways
 */
export const testSingleWorkflowStep = async (
  step: IWorkflowStepData,
  variablesContext?: Record<string, string>,
  cookiesContext?: Record<string, string>
): Promise<IStepLogTelemetry> => {
  return await executeStepClient(step, variablesContext || {}, cookiesContext || {});
};

export async function executeWorkflowInBrowser(
  workflow: WorkflowData,
  onStepCompleted?: (telemetry: IStepLogTelemetry) => void
): Promise<IWorkflowRunSummary> {
  const summary = await executeFlowClient(workflow.steps, workflow.name, onStepCompleted);

  try {
    saveLocalRunReport(workflow._id, {
      summary,
      stepLogs: summary.steps,
      triggerSource: 'browser_direct',
    });
  } catch (err) {
    console.error('Failed to save run report locally:', err);
  }

  return summary;
}

export const saveWorkflowRunReport = async (
  workflowId: string,
  data: {
    summary?: any;
    stepLogs?: any[];
    triggerSource?: string;
  }
): Promise<void> => {
  saveLocalRunReport(workflowId, data);
};

/**
 * Normalizes a GitHub repository string or full URL into "owner/repo".
 */
function normalizePublicRepoName(rawRepo: string): string {
  const trimmed = (rawRepo || '').trim();
  const urlMatch = trimmed.match(/github\.com\/([^/\s]+\/[^/\s#?]+)/i);
  const cleaned = urlMatch ? urlMatch[1] : trimmed;
  return cleaned.replace(/\.git$/i, '').replace(/^\/+|\/+$/g, '');
}

const SCANNABLE_CODE_EXTENSIONS = [
  '.ts',
  '.tsx',
  '.js',
  '.jsx',
  '.py',
  '.go',
  '.java',
  '.rb',
  '.json',
  '.yaml',
  '.yml',
];

function isCandidateRouteFile(filePath: string): boolean {
  const lower = filePath.toLowerCase();
  if (
    lower.includes('node_modules/') ||
    lower.includes('.git/') ||
    lower.includes('/dist/') ||
    lower.includes('.next/') ||
    lower.includes('package-lock.json') ||
    lower.includes('tsconfig')
  ) {
    return false;
  }
  return SCANNABLE_CODE_EXTENSIONS.some((ext) => lower.endsWith(ext));
}

/**
 * Lists files in a public GitHub repository via GitHub's public REST API (no auth required).
 */
export const fetchGithubRepoFiles = async (opts: {
  repoFullName: string;
  branch?: string;
}): Promise<{ files: { path: string; size?: number }[]; count: number }> => {
  const ownerRepo = normalizePublicRepoName(opts.repoFullName);
  if (!ownerRepo || !ownerRepo.includes('/')) {
    throw new Error('Please enter a valid public repository in "owner/repo" format.');
  }

  const branch = (opts.branch || 'main').trim() || 'main';
  const apiUrl = `https://api.github.com/repos/${ownerRepo}/git/trees/${encodeURIComponent(branch)}?recursive=1`;
  const res = await fetch(apiUrl, {
    headers: { Accept: 'application/vnd.github+json' },
  });

  if (!res.ok) {
    if (res.status === 404) {
      throw new Error(`Public repository "${ownerRepo}" (branch "${branch}") not found.`);
    }
    throw new Error(`GitHub API returned HTTP ${res.status}. Ensure the repository is public.`);
  }

  const data = await res.json();
  const files = (data.tree || [])
    .filter((item: any) => item.type === 'blob' && typeof item.path === 'string' && isCandidateRouteFile(item.path))
    .map((item: any) => ({ path: item.path as string, size: item.size as number | undefined }));

  return { files, count: files.length };
};

/**
 * Scans public GitHub repository source files for HTTP API endpoints using client-side AST/regex extraction.
 */
export const scanGithubRepoEndpoints = async (data: {
  repoFullName: string;
  branch?: string;
  targetFiles?: string[];
}): Promise<{ endpoints: IScannedEndpoint[]; total: number; count: number }> => {
  const ownerRepo = normalizePublicRepoName(data.repoFullName);
  const branch = (data.branch || 'main').trim() || 'main';

  let filesToScan = data.targetFiles;
  if (!filesToScan || filesToScan.length === 0) {
    const treeRes = await fetchGithubRepoFiles({ repoFullName: ownerRepo, branch });
    // Prioritize route, controller, api, server, app, or openapi files when auto-scanning
    const prioritized = [...treeRes.files].sort((a, b) => {
      const score = (p: string) =>
        /(route|controller|api|server|app|endpoint|swagger|openapi)/i.test(p) ? 0 : 1;
      return score(a.path) - score(b.path);
    });
    filesToScan = prioritized.slice(0, 35).map((f) => f.path);
  }

  const { extractEndpointsFromCode } = await import('@/lib/codeParser');
  const allEndpoints: IScannedEndpoint[] = [];

  const batchSize = 8;
  for (let i = 0; i < filesToScan.length; i += batchSize) {
    const batch = filesToScan.slice(i, i + batchSize);
    const results = await Promise.all(
      batch.map(async (filePath) => {
        try {
          const rawUrl = `https://raw.githubusercontent.com/${ownerRepo}/${encodeURIComponent(branch)}/${filePath}`;
          const res = await fetch(rawUrl);
          if (!res.ok) return [];
          const text = await res.text();
          return extractEndpointsFromCode(text, filePath);
        } catch {
          return [];
        }
      })
    );
    for (const eps of results) {
      allEndpoints.push(...eps);
    }
  }

  return {
    endpoints: allEndpoints,
    total: allEndpoints.length,
    count: allEndpoints.length,
  };
};

/**
 * Converts scanned endpoints into Putman workflow steps and saves locally.
 */
export const importScannedEndpointsToWorkflow = async (
  workflowId: string,
  data: {
    endpoints: IScannedEndpoint[];
    baseUrl?: string;
    replaceExisting?: boolean;
  }
): Promise<{ workflow: WorkflowData; importedCount: number }> => {
  const existing = getLocalWorkflowById(workflowId);
  if (!existing) {
    throw new Error(`Workflow ${workflowId} not found.`);
  }

  const cleanBase = (data.baseUrl || 'http://localhost:3000').replace(/\/$/, '');
  const newSteps: IWorkflowStepData[] = (data.endpoints || []).map((ep, idx) => {
    const pathStr = ep.path.startsWith('/') ? ep.path : `/${ep.path}`;
    const fullUrl = ep.path.startsWith('http') ? ep.path : `${cleanBase}${pathStr}`;
    const method = (ep.method || 'GET').toUpperCase();
    const headers: Record<string, string> = method !== 'GET' ? { 'Content-Type': 'application/json' } : {};
    return {
      stepId: `step-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
      apiId: generateObjectId(),
      name: `${ep.method} ${ep.path}`,
      url: fullUrl,
      method,
      headers,
      queryParams: {},
      bodyPayload: ep.suggestedBody || '',
      expectedStatusCode: ep.expectedStatus || (method === 'POST' ? 201 : 200),
      captureCookies: true,
      carryCookies: true,
      extractVariables: [],
    };
  });

  const mergedSteps = data.replaceExisting
    ? newSteps
    : [...(existing.steps || []), ...newSteps];

  const saved = saveLocalWorkflow({
    ...existing,
    steps: mergedSteps,
  });

  return {
    workflow: saved,
    importedCount: newSteps.length,
  };
};

export const fetchCurrentUser = async (): Promise<UserData | null> => {
  if (typeof window === 'undefined') return null;
  const stored = localStorage.getItem('putman_user') || localStorage.getItem('wakeup_user');
  if (stored) {
    try {
      return JSON.parse(stored);
    } catch {
      return null;
    }
  }
  return {
    id: 'guest-local-user',
    email: 'developer@putman.local',
    name: 'Local Developer',
    provider: 'credentials',
  };
};

export const logoutUser = (): void => {
  if (typeof window !== 'undefined') {
    localStorage.removeItem('putman_user');
    localStorage.removeItem('wakeup_user');
  }
};
