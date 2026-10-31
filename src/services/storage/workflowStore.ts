import { WorkflowData, IWorkflowStepData } from '@/core/engine/types';
import { createWorkflow, fetchWorkflows } from '@/lib/api';
import {
  FLOW_RUNNER_STORAGE_VERSION,
  LOCAL_WORKFLOWS_KEY,
  LOCAL_RUNS_PREFIX,
  LOCAL_API_DATA_KEY,
  LOCAL_VARIABLES_KEY,
  CLOUD_SYNC_ENABLED_KEY,
  LocalStorageWorkflowContainer,
} from './types';
import { generateObjectId } from './objectId';
import { sanitizeWorkflowConfiguration } from './blueprintSanitizer';
import {
  syncCarriedDataForWorkflow,
  hydrateWorkflowWithCarriedData,
  getSeparatedApiDataStore,
  exportApiDataJSON,
  importApiDataJSON,
} from './carriedStore';
import { getRuntimeVariablesStore } from './runtimeVariables';

/**
 * Migration runner for upgrading local storage schemas across versions
 */
export function migrateLocalStorageWorkflows(container: any): LocalStorageWorkflowContainer {
  if (!container || typeof container !== 'object') {
    return {
      version: FLOW_RUNNER_STORAGE_VERSION,
      updatedAt: new Date().toISOString(),
      workflows: [],
    };
  }

  let workflows: WorkflowData[] = [];
  if (Array.isArray(container)) {
    workflows = container;
  } else if (Array.isArray(container.workflows)) {
    workflows = container.workflows;
  } else if (container && typeof container === 'object' && Array.isArray(container.steps)) {
    workflows = [container];
  }

  // Migration rules: assign deterministic MongoDB ObjectIds for both workflows and API steps
  workflows = workflows.map((wf: any) => {
    const workflowId =
      wf._id && typeof wf._id === 'string' && wf._id.length === 24 && /^[0-9a-fA-F]{24}$/.test(wf._id)
        ? wf._id
        : (wf._id || generateObjectId());
    return {
      _id: workflowId,
      userId: wf.userId || 'guest-local-user',
      name: wf.name || 'Untitled Local Workflow',
      description: wf.description || '',
      steps: Array.isArray(wf.steps)
        ? wf.steps.map((st: any, idx: number) => {
            const apiId =
              st.apiId ||
              (st.stepId && st.stepId.length === 24 && /^[0-9a-fA-F]{24}$/.test(st.stepId)
                ? st.stepId
                : generateObjectId());
            return {
              apiId,
              stepId: apiId,
              name: st.name || `Step ${idx + 1}`,
              url: st.url || '',
              method: st.method || 'GET',
              headers: st.headers || {},
              queryParams: st.queryParams || {},
              bodyPayload: st.bodyPayload || '',
              expectedStatusCode: st.expectedStatusCode || 200,
              captureCookies: st.captureCookies ?? true,
              carryCookies: st.carryCookies ?? true,
              extractVariables: Array.isArray(st.extractVariables) ? st.extractVariables : [],
              skipped: Boolean(st.skipped),
            };
          })
        : [],
      lastRunAt: wf.lastRunAt,
      lastRunStatus: wf.lastRunStatus,
      createdAt: wf.createdAt || new Date().toISOString(),
      updatedAt: wf.updatedAt || new Date().toISOString(),
      isLocalOnly: true,
    };
  });

  return {
    version: FLOW_RUNNER_STORAGE_VERSION,
    updatedAt: new Date().toISOString(),
    workflows,
  };
}

/**
 * Get internal local container directly from LocalStorage
 */
export function getLocalContainer(): LocalStorageWorkflowContainer {
  if (typeof window === 'undefined') {
    return { version: FLOW_RUNNER_STORAGE_VERSION, updatedAt: new Date().toISOString(), workflows: [] };
  }
  try {
    const raw = localStorage.getItem(LOCAL_WORKFLOWS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return migrateLocalStorageWorkflows(parsed);
    }
  } catch {}
  return { version: FLOW_RUNNER_STORAGE_VERSION, updatedAt: new Date().toISOString(), workflows: [] };
}

/**
 * Save internal local container into LocalStorage
 */
export function saveLocalContainer(container: LocalStorageWorkflowContainer): void {
  if (typeof window === 'undefined') return;
  try {
    container.updatedAt = new Date().toISOString();
    container.version = FLOW_RUNNER_STORAGE_VERSION;
    // Always guarantee that only sanitized configurations (keys retained, values stripped) are stored in LOCAL_WORKFLOWS_KEY
    const sanitizedWorkflows = (container.workflows || []).map((wf) => sanitizeWorkflowConfiguration(wf));
    const toSave: LocalStorageWorkflowContainer = {
      ...container,
      workflows: sanitizedWorkflows,
    };
    localStorage.setItem(LOCAL_WORKFLOWS_KEY, JSON.stringify(toSave));
  } catch (err) {
    console.error('Failed to write local workflows to LocalStorage:', err);
  }
}

/**
 * Seed initial sample workflow for guest visitors
 */
export function getSampleGuestWorkflowsContainer(): LocalStorageWorkflowContainer {
  const initialSteps: IWorkflowStepData[] = [
    {
      stepId: `step-sample-1`,
      name: '1. User Signup',
      url: 'https://httpbin.org/post',
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      queryParams: {},
      bodyPayload: JSON.stringify({ email: 'guest_user@example.com', password: 'securepassword123' }, null, 2),
      expectedStatusCode: 200,
      captureCookies: true,
      carryCookies: true,
      extractVariables: [{ varName: 'userEmail', jsonPath: 'json.email' }],
    },
    {
      stepId: `step-sample-2`,
      name: '2. User Login',
      url: 'https://httpbin.org/post',
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      queryParams: {},
      bodyPayload: JSON.stringify({ email: '{{userEmail}}', password: 'securepassword123' }, null, 2),
      expectedStatusCode: 200,
      captureCookies: true,
      carryCookies: true,
      extractVariables: [{ varName: 'authToken', jsonPath: 'json.email' }],
    },
    {
      stepId: `step-sample-3`,
      name: '3. Fetch User Profile',
      url: 'https://httpbin.org/get',
      method: 'GET',
      headers: { Authorization: 'Bearer {{authToken}}' },
      queryParams: {},
      bodyPayload: '',
      expectedStatusCode: 200,
      captureCookies: true,
      carryCookies: true,
      extractVariables: [],
    },
  ];

  const sampleWorkflow: WorkflowData = {
    _id: `local-flow-sample-1`,
    userId: 'guest-local-user',
    name: 'Sample E2E Auth & API Journey',
    description: 'Local-first sample API workflow. Runs directly in browser with WakeUp API Engine.',
    steps: initialSteps,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    isLocalOnly: true,
  };

  return {
    version: FLOW_RUNNER_STORAGE_VERSION,
    updatedAt: new Date().toISOString(),
    workflows: [sampleWorkflow],
  };
}

/**
 * Get all decoupled API configuration blueprints directly from LocalStorage
 */
export function getDecoupledWorkflows(): WorkflowData[] {
  if (typeof window === 'undefined') return [];
  try {
    const container = getLocalContainer();
    return (container.workflows || []).map((wf) => sanitizeWorkflowConfiguration(wf));
  } catch (err) {
    console.error('Failed to get decoupled workflow blueprints:', err);
    return [];
  }
}

/**
 * Get all local workflows from LocalStorage (rehydrated with carried data for live usage)
 */
export function getLocalWorkflows(): WorkflowData[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(LOCAL_WORKFLOWS_KEY);
    if (!raw) {
      // Seed initial sample workflow ONLY ONCE for new guest visitors
      const hasSeeded = localStorage.getItem('wakeup_seeded_sample_v1');
      if (!hasSeeded && !localStorage.getItem('wakeup_auth_token')) {
        localStorage.setItem('wakeup_seeded_sample_v1', 'true');
        const sampleContainer = getSampleGuestWorkflowsContainer();
        for (const wf of sampleContainer.workflows) {
          syncCarriedDataForWorkflow(wf);
        }
        saveLocalContainer(sampleContainer);
        return sampleContainer.workflows;
      }
      return [];
    }

    const parsed = JSON.parse(raw);
    let workflows: WorkflowData[] = [];
    if (parsed.version !== FLOW_RUNNER_STORAGE_VERSION || !Array.isArray(parsed.workflows)) {
      const migrated = migrateLocalStorageWorkflows(parsed);
      for (const wf of migrated.workflows) {
        syncCarriedDataForWorkflow(wf);
      }
      saveLocalContainer(migrated);
      workflows = migrated.workflows;
    } else {
      workflows = parsed.workflows;
    }

    // Rehydrate workflows with separated carried data
    return workflows.map((wf) => hydrateWorkflowWithCarriedData(wf));
  } catch (err) {
    console.error('Failed to read local workflows from LocalStorage:', err);
    return [];
  }
}

/**
 * Get a single local workflow by ID (rehydrated with carried data)
 */
export function getLocalWorkflowById(id: string): WorkflowData | null {
  const workflows = getLocalWorkflows();
  return workflows.find((w) => w._id === id || w.id === id) || null;
}

/**
 * Save or update a local workflow (decouples values to LOCAL_API_DATA_KEY and stores sanitized blueprint)
 */
export function saveLocalWorkflow(data: Partial<WorkflowData> & { name: string }): WorkflowData {
  const container = getLocalContainer();
  const existingIndex = container.workflows.findIndex((w) => w._id === data._id || (data.id && w._id === data.id));

  const now = new Date().toISOString();

  // Ensure every step has an immutable apiId/stepId
  const preparedSteps = (data.steps || []).map((step) => {
    const apiId = step.apiId || step.stepId || generateObjectId();
    return {
      ...step,
      apiId,
      stepId: apiId,
    };
  });

  if (existingIndex >= 0) {
    const updated: WorkflowData = {
      ...container.workflows[existingIndex],
      ...data,
      steps: preparedSteps,
      updatedAt: now,
      isLocalOnly: true,
    };
    // 1. Sync full carried data with actual values into LOCAL_API_DATA_KEY
    syncCarriedDataForWorkflow(updated);
    // 2. Persist sanitized API blueprint into wakeup_local_workflows_v1
    container.workflows[existingIndex] = sanitizeWorkflowConfiguration(updated);
    saveLocalContainer(container);
    return updated;
  } else {
    const workflowId = data._id || generateObjectId();
    const created: WorkflowData = {
      _id: workflowId,
      userId: 'guest-local-user',
      name: data.name,
      description: data.description || '',
      steps: preparedSteps,
      createdAt: now,
      updatedAt: now,
      isLocalOnly: true,
    };
    // 1. Sync full carried data with actual values into LOCAL_API_DATA_KEY
    syncCarriedDataForWorkflow(created);
    // 2. Persist sanitized API blueprint into wakeup_local_workflows_v1
    container.workflows.unshift(sanitizeWorkflowConfiguration(created));
    saveLocalContainer(container);
    return created;
  }
}

/**
 * Replace entire local workflows list with synced database workflows
 */
export function setLocalWorkflowsContainer(workflows: WorkflowData[]): void {
  if (typeof window === 'undefined') return;
  for (const wf of workflows) {
    syncCarriedDataForWorkflow(wf);
  }
  const sanitizedWorkflows = workflows.map((wf) => sanitizeWorkflowConfiguration(wf));
  saveLocalContainer({
    version: FLOW_RUNNER_STORAGE_VERSION,
    updatedAt: new Date().toISOString(),
    workflows: sanitizedWorkflows,
  });
}

/**
 * Delete a local workflow
 */
export function deleteLocalWorkflow(id: string): void {
  const container = getLocalContainer();
  container.workflows = container.workflows.filter((w) => w._id !== id);
  saveLocalContainer(container);
  if (typeof window !== 'undefined') {
    localStorage.removeItem(`${LOCAL_RUNS_PREFIX}${id}`);
    try {
      const store = getSeparatedApiDataStore();
      let changed = false;
      for (const k of Object.keys(store)) {
        if (store[k].workflowId === id || k.startsWith(`${id}::`)) {
          delete store[k];
        }
      }
      if (changed) {
        localStorage.setItem(LOCAL_API_DATA_KEY, JSON.stringify(store));
      }
    } catch {}
  }
}

/**
 * Delete an individual step from a workflow
 */
export function deleteWorkflowStep(workflowId: string, stepId: string): void {
  if (typeof window === 'undefined') return;
  try {
    const container = getLocalContainer();
    const wf = container.workflows.find((w) => w._id === workflowId);
    if (wf && wf.steps) {
      wf.steps = wf.steps.filter((s) => s.stepId !== stepId && s.apiId !== stepId);
      wf.updatedAt = new Date().toISOString();
      saveLocalContainer(container);
    }
    // Remove from separated data store
    const store = getSeparatedApiDataStore();
    const dataKey = `${workflowId}::${stepId}`;
    if (store[dataKey] || store[stepId]) {
      delete store[dataKey];
      delete store[stepId];
      localStorage.setItem(LOCAL_API_DATA_KEY, JSON.stringify(store));
    }
  } catch (err) {
    console.error('Failed to delete workflow step:', err);
  }
}

/**
 * Check if cloud synchronization is enabled in user settings (default: false)
 */
export function isCloudSyncEnabled(): boolean {
  if (typeof window === 'undefined') return false;
  return localStorage.getItem(CLOUD_SYNC_ENABLED_KEY) === 'true';
}

/**
 * Enable or disable cloud synchronization in user settings
 */
export function setCloudSyncEnabled(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(CLOUD_SYNC_ENABLED_KEY, enabled ? 'true' : 'false');
}

/**
 * Get only local workflows created offline/unauthenticated that are not yet synced to MongoDB
 */
export function getUnsyncedLocalWorkflows(): WorkflowData[] {
  const workflows = getLocalWorkflows();
  return workflows.filter((w) => w.isLocalOnly === true || w._id.startsWith('local-flow-'));
}

/**
 * Sync local guest workflows to cloud MongoDB one-by-one sequentially when enabled by user
 */
export async function syncLocalWorkflowsToCloud(
  onStatusChange?: (syncing: boolean, count: number) => void,
  bypassPrefCheck: boolean = false
): Promise<number> {
  if (typeof window === 'undefined') return 0;
  if (!bypassPrefCheck && !isCloudSyncEnabled()) return 0;
  const token = localStorage.getItem('wakeup_auth_token');
  if (!token) return 0;

  const unsyncedWorkflows = getUnsyncedLocalWorkflows();
  if (unsyncedWorkflows.length === 0) return 0;

  let syncedCount = 0;
  if (onStatusChange) onStatusChange(true, unsyncedWorkflows.length);

  try {
    for (const flow of unsyncedWorkflows) {
      try {
        await createWorkflow({
          name: flow.name,
          description: flow.description,
          steps: flow.steps,
        });
        syncedCount++;
      } catch (err) {
        console.error(`Failed to sync workflow "${flow.name}" to cloud:`, err);
      }
    }

    // Refetch fresh database workflows to overwrite local storage container cleanly
    try {
      const dbRes = await fetchWorkflows();
      if (dbRes.workflows) {
        setLocalWorkflowsContainer(dbRes.workflows);
      }
    } catch {
      const remaining = getLocalWorkflows().filter((w) => !w.isLocalOnly && !w._id.startsWith('local-flow-'));
      setLocalWorkflowsContainer(remaining);
    }
  } finally {
    if (onStatusChange) onStatusChange(false, syncedCount);
  }

  return syncedCount;
}

/**
 * Export all local workflows as JSON string (Sanitized API configurations)
 */
export function exportLocalWorkflowsJSON(): string {
  const container = getLocalContainer();
  const sanitizedContainer = {
    version: FLOW_RUNNER_STORAGE_VERSION,
    type: 'putman_api_configurations',
    description: 'Decoupled API configurations blueprint (keys only, zero sensitive values)',
    updatedAt: new Date().toISOString(),
    workflows: (container.workflows || []).map((wf) => sanitizeWorkflowConfiguration(wf)),
  };
  return JSON.stringify(sanitizedContainer, null, 2);
}

/**
 * Import workflows from JSON string
 */
export function importLocalWorkflowsJSON(jsonStr: string): number {
  try {
    const parsed = JSON.parse(jsonStr);
    const container = migrateLocalStorageWorkflows(parsed);
    if (container.workflows.length > 0) {
      const existing = getLocalContainer();
      const existingIds = new Set(existing.workflows.map((w) => w._id));
      let count = 0;
      for (const flow of container.workflows) {
        syncCarriedDataForWorkflow(flow);
        const sanitizedFlow = sanitizeWorkflowConfiguration(flow);
        if (!existingIds.has(sanitizedFlow._id)) {
          existing.workflows.push(sanitizedFlow);
          existingIds.add(sanitizedFlow._id);
          count++;
        } else {
          sanitizedFlow._id = `local-flow-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
          sanitizedFlow.name = `${sanitizedFlow.name} (Imported)`;
          syncCarriedDataForWorkflow(sanitizedFlow);
          existing.workflows.push(sanitizedFlow);
          count++;
        }
      }
      saveLocalContainer(existing);
      return count;
    }
    return 0;
  } catch {
    throw new Error('Invalid JSON format for workflows import.');
  }
}

/**
 * Clear all local workflows and run telemetry logs from LocalStorage
 */
export function clearAllLocalWorkflows(): void {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(LOCAL_WORKFLOWS_KEY);
  for (let i = localStorage.length - 1; i >= 0; i--) {
    const key = localStorage.key(i);
    if (key && (key.startsWith(LOCAL_RUNS_PREFIX) || key.startsWith('wakeup_local_') || key.startsWith('putman_local_'))) {
      localStorage.removeItem(key);
    }
  }
}

/**
 * Completely wipe all browser LocalStorage keys
 */
export function clearEntireLocalStorage(): void {
  if (typeof window === 'undefined') return;
  localStorage.clear();
}

const LOCAL_USERNAME_KEY = 'putman_username';

export function getLocalUsername(): string {
  if (typeof window === 'undefined') return 'Local Developer';
  return localStorage.getItem(LOCAL_USERNAME_KEY) || 'Local Developer';
}

export function setLocalUsername(name: string): void {
  if (typeof window === 'undefined') return;
  const cleanName = name.trim() || 'Local Developer';
  localStorage.setItem(LOCAL_USERNAME_KEY, cleanName);
  const userObj = {
    id: 'guest-local-user',
    email: `${cleanName.toLowerCase().replace(/\s+/g, '_')}@putman.local`,
    name: cleanName,
    provider: 'credentials' as const,
  };
  localStorage.setItem('putman_user', JSON.stringify(userObj));
  localStorage.setItem('wakeup_user', JSON.stringify(userObj));
}

export function getStorageUsageStats(): {
  workflowsCount: number;
  stepsCount: number;
  dataItemsCount: number;
  runsCount: number;
  variablesCount: number;
  cookiesCount: number;
  bytesUsed: number;
} {
  const workflows = getLocalWorkflows();
  const stepsCount = workflows.reduce((acc, wf) => acc + (wf.steps?.length || 0), 0);
  const dataStore = getSeparatedApiDataStore();

  let dataItemsCount = 0;
  for (const entry of Object.values(dataStore)) {
    dataItemsCount += Object.keys(entry.headers || {}).length;
    dataItemsCount += Object.keys(entry.queryParams || {}).length;
    if (entry.bodyPayload && entry.bodyPayload.trim() !== '') dataItemsCount += 1;
  }

  const varStore = getRuntimeVariablesStore();
  const variablesCount = Object.keys(varStore.variables || {}).length;
  const cookiesCount = Object.keys(varStore.cookies || {}).length;

  let runsCount = 0;
  let bytesUsed = 0;

  if (typeof window !== 'undefined') {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key) {
        const val = localStorage.getItem(key) || '';
        bytesUsed += (key.length + val.length) * 2;
        if (key.startsWith(LOCAL_RUNS_PREFIX)) {
          try {
            const parsed = JSON.parse(val);
            if (Array.isArray(parsed)) runsCount += parsed.length;
          } catch {}
        }
      }
    }
  }

  return {
    workflowsCount: workflows.length,
    stepsCount,
    dataItemsCount,
    runsCount,
    variablesCount,
    cookiesCount,
    bytesUsed,
  };
}

export function getAllRawLocalStorageItems(): {
  key: string;
  sizeBytes: number;
  valuePreview: string;
  category: 'workflow' | 'api-data' | 'runs' | 'variable' | 'setting' | 'other';
}[] {
  if (typeof window === 'undefined') return [];
  const items: {
    key: string;
    sizeBytes: number;
    valuePreview: string;
    category: 'workflow' | 'api-data' | 'runs' | 'variable' | 'setting' | 'other';
  }[] = [];

  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (!key) continue;
    const val = localStorage.getItem(key) || '';
    const sizeBytes = (key.length + val.length) * 2;

    let category: 'workflow' | 'api-data' | 'runs' | 'variable' | 'setting' | 'other' = 'other';
    if (key === LOCAL_WORKFLOWS_KEY) category = 'workflow';
    else if (key === LOCAL_API_DATA_KEY) category = 'api-data';
    else if (key.startsWith(LOCAL_RUNS_PREFIX)) category = 'runs';
    else if (key === LOCAL_VARIABLES_KEY) category = 'variable';
    else if (key.startsWith('putman_') || key.startsWith('wakeup_auth')) category = 'setting';

    let preview = val;
    if (preview.length > 80) {
      preview = preview.slice(0, 80) + '...';
    }

    items.push({ key, sizeBytes, valuePreview: preview, category });
  }

  return items.sort((a, b) => b.sizeBytes - a.sizeBytes);
}

export function deleteRawLocalStorageKey(key: string): void {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(key);
}

export function exportFullStorageBundleJSON(): string {
  const workflows = getLocalWorkflows();
  const apiData = getSeparatedApiDataStore();
  const runtimeData = getRuntimeVariablesStore();
  return JSON.stringify(
    {
      version: FLOW_RUNNER_STORAGE_VERSION,
      type: 'putman_full_storage_bundle',
      exportedAt: new Date().toISOString(),
      workflows,
      apiData,
      runtimeData,
    },
    null,
    2
  );
}

export function importFullStorageBundleJSON(jsonStr: string): {
  workflowsCount: number;
  dataCount: number;
} {
  try {
    const parsed = JSON.parse(jsonStr);
    let wfCount = 0;
    let dataCount = 0;

    if (Array.isArray(parsed.workflows) || parsed.workflows) {
      wfCount = importLocalWorkflowsJSON(
        JSON.stringify(Array.isArray(parsed.workflows) ? { workflows: parsed.workflows } : parsed)
      );
    }

    if (parsed.apiData || parsed.runtimeData) {
      const res = importApiDataJSON(
        JSON.stringify({ apiData: parsed.apiData, runtimeData: parsed.runtimeData })
      );
      dataCount = res.importedApiEntries + res.importedVariables + res.importedCookies;
    }

    return { workflowsCount: wfCount, dataCount };
  } catch {
    throw new Error('Invalid JSON format for full storage bundle.');
  }
}
