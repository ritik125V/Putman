import { WorkflowData } from '@/core/engine/types';
import {
  ApiCarriedDataEntry,
  LocalRuntimeVariablesStore,
  LOCAL_API_DATA_KEY,
  LOCAL_WORKFLOWS_KEY,
  LOCAL_VARIABLES_KEY,
  FLOW_RUNNER_STORAGE_VERSION,
} from './types';
import { generateObjectId } from './objectId';
import { sanitizeUrlAndQueryParams, sanitizeWorkflowConfiguration } from './blueprintSanitizer';
import { getRuntimeVariablesStore } from './runtimeVariables';

/**
 * Get all decoupled API carried data entries from LocalStorage
 */
export function getSeparatedApiDataStore(): Record<string, ApiCarriedDataEntry> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(LOCAL_API_DATA_KEY);
    if (raw) {
      return JSON.parse(raw);
    }
    // Read raw container directly without recursion
    const rawWorkflows = localStorage.getItem(LOCAL_WORKFLOWS_KEY);
    if (!rawWorkflows) return {};
    const parsed = JSON.parse(rawWorkflows);
    const workflows: WorkflowData[] = Array.isArray(parsed?.workflows)
      ? parsed.workflows
      : Array.isArray(parsed)
      ? parsed
      : [];

    const initialStore: Record<string, ApiCarriedDataEntry> = {};
    const now = new Date().toISOString();
    for (const wf of workflows) {
      for (const step of wf.steps || []) {
        const apiId = step.apiId || step.stepId || generateObjectId();
        const stepName = step.name || 'API Step';
        const dataKey = `${wf._id}::${apiId}`;
        const entry: ApiCarriedDataEntry = {
          workflowId: wf._id,
          workflowName: wf.name,
          apiId,
          stepId: apiId,
          stepName,
          method: step.method || 'GET',
          url: step.url || '',
          headers: step.headers || {},
          queryParams: step.queryParams || {},
          bodyPayload: step.bodyPayload || '',
          updatedAt: now,
        };
        initialStore[dataKey] = entry;
        initialStore[apiId] = entry;
      }
    }
    localStorage.setItem(LOCAL_API_DATA_KEY, JSON.stringify(initialStore));
    return initialStore;
  } catch (err) {
    console.error('Failed to read separated API data store:', err);
    return {};
  }
}

/**
 * Synchronize carried API data (headers, queryParams, bodyPayload) from workflow steps into separated store
 */
export function syncCarriedDataForWorkflow(wf: WorkflowData): void {
  if (typeof window === 'undefined') return;
  try {
    const raw = localStorage.getItem(LOCAL_API_DATA_KEY);
    const store: Record<string, ApiCarriedDataEntry> = raw ? JSON.parse(raw) : {};
    const now = new Date().toISOString();
    let changed = false;

    for (const step of wf.steps || []) {
      const apiId = step.apiId || step.stepId || generateObjectId();
      step.apiId = apiId;
      step.stepId = apiId;
      const stepName = step.name || 'API Step';
      const dataKey = `${wf._id}::${apiId}`;

      const { extractedParamValues } = sanitizeUrlAndQueryParams(step.url || '', step.queryParams);

      const existingEntry = store[dataKey] || store[apiId];

      // Headers: Live step headers are the direct source of truth
      const headers: Record<string, string> = {};
      if (step.headers && typeof step.headers === 'object') {
        for (const [k, v] of Object.entries(step.headers)) {
          if (!k.trim()) continue;
          const strVal = String(v ?? '');
          // Preserve existing non-empty carried value if incoming is empty placeholder
          if (strVal === '' && existingEntry?.headers?.[k] !== undefined && existingEntry.headers[k] !== '') {
            headers[k] = existingEntry.headers[k];
          } else {
            headers[k] = strVal;
          }
        }
      }

      // Query Params: Live step queryParams + any query params in URL
      const queryParams: Record<string, string> = {};
      if (step.queryParams && typeof step.queryParams === 'object') {
        for (const [k, v] of Object.entries(step.queryParams)) {
          if (!k.trim()) continue;
          const strVal = String(v ?? '');
          // Preserve existing non-empty carried value if incoming is empty placeholder
          if (strVal === '' && existingEntry?.queryParams?.[k] !== undefined && existingEntry.queryParams[k] !== '') {
            queryParams[k] = existingEntry.queryParams[k];
          } else {
            queryParams[k] = strVal;
          }
        }
      }
      for (const [k, v] of Object.entries(extractedParamValues)) {
        if (k.trim() && !(k in queryParams)) {
          queryParams[k] = v;
        }
      }

      const bodyPayload =
        step.bodyPayload !== undefined && step.bodyPayload !== ''
          ? step.bodyPayload
          : existingEntry?.bodyPayload || step.bodyPayload || '';

      const entry: ApiCarriedDataEntry = {
        workflowId: wf._id,
        workflowName: wf.name,
        apiId,
        stepId: apiId,
        stepName,
        method: step.method || 'GET',
        url: step.url || '',
        headers,
        queryParams,
        bodyPayload,
        updatedAt: now,
      };

      store[dataKey] = entry;
      store[apiId] = entry;
      changed = true;
    }

    if (changed) {
      localStorage.setItem(LOCAL_API_DATA_KEY, JSON.stringify(store));
    }
  } catch (err) {
    console.error('Failed to sync carried API data:', err);
  }
}

/**
 * In-memory rehydration: merges decoupled carried key-values from LOCAL_API_DATA_KEY
 * back into the workflow configuration so the browser editor and runner have live executable values.
 */
export function hydrateWorkflowWithCarriedData(wf: WorkflowData): WorkflowData {
  if (!wf || !Array.isArray(wf.steps)) return wf;
  const store = getSeparatedApiDataStore();

  const hydratedSteps = wf.steps.map((step, idx) => {
    const apiId = step.apiId || step.stepId || '';
    const dataKey = `${wf._id}::${apiId}`;
    const carried =
      store[dataKey] ||
      (apiId ? store[apiId] : undefined) ||
      store[`${wf._id}::step-${idx + 1}`] ||
      store[`${wf._id}::${idx}`];

    if (!carried) {
      const stableId = apiId || generateObjectId();
      return {
        ...step,
        apiId: stableId,
        stepId: stableId,
      };
    }

    // Concrete carried headers
    const headers: Record<string, string> = {};
    if (step.headers) {
      for (const k of Object.keys(step.headers)) {
        headers[k] = carried.headers?.[k] !== undefined ? carried.headers[k] : step.headers[k];
      }
    }
    if (carried.headers) {
      for (const [k, v] of Object.entries(carried.headers)) {
        headers[k] = v;
      }
    }

    // Concrete carried query parameters
    const queryParams: Record<string, string> = {};
    if (step.queryParams) {
      for (const k of Object.keys(step.queryParams)) {
        queryParams[k] = carried.queryParams?.[k] !== undefined ? carried.queryParams[k] : step.queryParams[k];
      }
    }
    if (carried.queryParams) {
      for (const [k, v] of Object.entries(carried.queryParams)) {
        queryParams[k] = v;
      }
    }

    // Reconstruct URL with real query parameter values for execution
    let hydratedUrl = step.url || '';
    if (hydratedUrl.includes('?') && Object.keys(queryParams).length > 0) {
      const [baseUrl] = hydratedUrl.split('?');
      const pairs: string[] = [];
      for (const [k, v] of Object.entries(queryParams)) {
        pairs.push(`${encodeURIComponent(k)}=${encodeURIComponent(v || '')}`);
      }
      hydratedUrl = pairs.length > 0 ? `${baseUrl}?${pairs.join('&')}` : baseUrl;
    } else if (carried.url && carried.url.includes('?') && !step.url.includes('?')) {
      hydratedUrl = carried.url;
    }

    // Use concrete carried body payload if present
    const bodyPayload =
      carried.bodyPayload !== undefined
        ? carried.bodyPayload
        : step.bodyPayload || '';

    const stableId = apiId || carried.apiId || carried.stepId || generateObjectId();

    return {
      ...step,
      apiId: stableId,
      stepId: stableId,
      url: hydratedUrl,
      headers,
      queryParams,
      bodyPayload,
    };
  });

  return {
    ...wf,
    steps: hydratedSteps,
  };
}

/**
 * Update a single carried value (header value, query param value, or body payload)
 */
export function updateSeparatedApiDataValue(
  workflowId: string,
  stepId: string,
  category: 'headers' | 'queryParams' | 'bodyPayload',
  key: string,
  newValue: string
): void {
  if (typeof window === 'undefined') return;
  try {
    const store = getSeparatedApiDataStore();
    const dataKey = `${workflowId}::${stepId}`;
    let entry = store[dataKey] || (stepId ? store[stepId] : undefined);
    if (!entry) {
      entry = {
        workflowId,
        workflowName: 'Workflow',
        apiId: stepId,
        stepId,
        stepName: 'API Step',
        method: 'GET',
        url: '',
        headers: {},
        queryParams: {},
        bodyPayload: '',
        updatedAt: new Date().toISOString(),
      };
    }

    if (category === 'headers') {
      entry.headers = entry.headers || {};
      entry.headers[key] = newValue;
    } else if (category === 'queryParams') {
      entry.queryParams = entry.queryParams || {};
      entry.queryParams[key] = newValue;
    } else if (category === 'bodyPayload') {
      entry.bodyPayload = newValue;
    }
    entry.updatedAt = new Date().toISOString();
    store[dataKey] = entry;
    if (stepId) store[stepId] = entry;
    localStorage.setItem(LOCAL_API_DATA_KEY, JSON.stringify(store));
  } catch (err) {
    console.error('Failed to update API data value:', err);
  }
}

/**
 * Delete a specific key or payload from an API's carried data.
 */
export function deleteSeparatedApiDataKey(
  workflowId: string,
  stepId: string,
  category: 'headers' | 'queryParams' | 'bodyPayload',
  key?: string,
  deleteOnlyValue: boolean = false
): void {
  if (typeof window === 'undefined') return;
  try {
    // 1. Update separated data store
    const store = getSeparatedApiDataStore();
    const dataKey = `${workflowId}::${stepId}`;
    const entry = store[dataKey] || (stepId ? store[stepId] : undefined);
    if (entry) {
      if (category === 'headers' && key) {
        if (deleteOnlyValue) {
          entry.headers[key] = '';
        } else {
          delete entry.headers[key];
        }
      } else if (category === 'queryParams' && key) {
        if (deleteOnlyValue) {
          entry.queryParams[key] = '';
        } else {
          delete entry.queryParams[key];
        }
      } else if (category === 'bodyPayload') {
        entry.bodyPayload = '';
      }
      entry.updatedAt = new Date().toISOString();
      store[dataKey] = entry;
      localStorage.setItem(LOCAL_API_DATA_KEY, JSON.stringify(store));
    }

    // 2. Synchronize back into workflow configuration in wakeup_local_workflows_v1
    const raw = localStorage.getItem(LOCAL_WORKFLOWS_KEY);
    if (raw) {
      const container = JSON.parse(raw);
      const workflows: WorkflowData[] = container.workflows || [];
      const wf = workflows.find((w) => w._id === workflowId);
      if (wf) {
        const step = wf.steps?.find((s) => s.stepId === stepId || s.apiId === stepId);
        if (step) {
          if (!deleteOnlyValue) {
            if (category === 'headers' && key && step.headers) {
              delete step.headers[key];
            } else if (category === 'queryParams' && key && step.queryParams) {
              delete step.queryParams[key];
            }
          }
          if (category === 'bodyPayload') {
            step.bodyPayload = '';
          }
          wf.updatedAt = new Date().toISOString();
          localStorage.setItem(LOCAL_WORKFLOWS_KEY, JSON.stringify(container));
        }
      }
    }
  } catch (err) {
    console.error('Failed to delete API data key:', err);
  }
}

/**
 * Delete/clear only the exact value of a key while preserving the key in the API configuration
 */
export function deleteSeparatedApiValue(
  workflowId: string,
  stepId: string,
  category: 'headers' | 'queryParams' | 'bodyPayload',
  key?: string
): void {
  deleteSeparatedApiDataKey(workflowId, stepId, category, key, true);
}

/**
 * Export separated API data and runtime data as JSON
 */
export function exportApiDataJSON(): string {
  const apiData = getSeparatedApiDataStore();
  const runtimeData = getRuntimeVariablesStore();
  return JSON.stringify(
    {
      version: FLOW_RUNNER_STORAGE_VERSION,
      type: 'putman_key_values_data',
      exportedAt: new Date().toISOString(),
      apiData,
      runtimeData,
    },
    null,
    2
  );
}

/**
 * Import separated API carried data and runtime variables/cookies from JSON string
 */
export function importApiDataJSON(jsonStr: string): {
  importedApiEntries: number;
  importedVariables: number;
  importedCookies: number;
} {
  try {
    const parsed = JSON.parse(jsonStr);
    let apiCount = 0;
    let varCount = 0;
    let cookieCount = 0;

    const dataStoreToImport =
      parsed.apiData ||
      (parsed.type === 'putman_key_values_data' ? parsed.apiData : null) ||
      (parsed.headers || parsed.queryParams || parsed.bodyPayload ? { custom: parsed } : null);

    if (dataStoreToImport && typeof dataStoreToImport === 'object') {
      const existing = getSeparatedApiDataStore();
      const merged = { ...existing, ...dataStoreToImport };
      localStorage.setItem(LOCAL_API_DATA_KEY, JSON.stringify(merged));
      apiCount = Object.keys(dataStoreToImport).length;
    }

    if (parsed.runtimeData && typeof parsed.runtimeData === 'object') {
      const existing = getRuntimeVariablesStore();
      const mergedVars = { ...existing.variables, ...(parsed.runtimeData.variables || {}) };
      const mergedCookies = { ...existing.cookies, ...(parsed.runtimeData.cookies || {}) };
      const updatedRuntime: LocalRuntimeVariablesStore = {
        variables: mergedVars,
        cookies: mergedCookies,
        updatedAt: new Date().toISOString(),
      };
      localStorage.setItem(LOCAL_VARIABLES_KEY, JSON.stringify(updatedRuntime));
      varCount = Object.keys(parsed.runtimeData.variables || {}).length;
      cookieCount = Object.keys(parsed.runtimeData.cookies || {}).length;
    }

    return { importedApiEntries: apiCount, importedVariables: varCount, importedCookies: cookieCount };
  } catch {
    throw new Error('Invalid JSON format for key-values data import.');
  }
}
