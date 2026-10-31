import { LOCAL_RUNS_PREFIX, LOCAL_WORKFLOWS_KEY } from './types';

/**
 * Save run summary for a local workflow
 */
export function saveLocalRunReport(workflowId: string, runData: any): void {
  if (typeof window === 'undefined') return;
  try {
    const key = `${LOCAL_RUNS_PREFIX}${workflowId}`;
    const raw = localStorage.getItem(key);
    const runs: any[] = raw ? JSON.parse(raw) : [];
    runs.unshift({
      _id: `run-${Date.now()}`,
      workflowId,
      ...runData,
      createdAt: new Date().toISOString(),
    });
    // Keep max 20 recent runs locally
    localStorage.setItem(key, JSON.stringify(runs.slice(0, 20)));

    // Update lastRunAt and lastRunStatus on workflow
    const rawContainer = localStorage.getItem(LOCAL_WORKFLOWS_KEY);
    if (rawContainer) {
      const container = JSON.parse(rawContainer);
      const workflows = container.workflows || [];
      const wf = workflows.find((w: any) => w._id === workflowId);
      if (wf) {
        wf.lastRunAt = new Date().toISOString();
        wf.lastRunStatus = runData.summary?.overallStatus === 'success' ? 'success' : 'failed';
        localStorage.setItem(LOCAL_WORKFLOWS_KEY, JSON.stringify(container));
      }
    }
  } catch (err) {
    console.error('Failed to save local run report:', err);
  }
}

/**
 * Get run history for a local workflow
 */
export function getLocalRunHistory(workflowId: string): any[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(`${LOCAL_RUNS_PREFIX}${workflowId}`);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

/**
 * Delete a specific run execution log
 */
export function deleteRunLog(workflowId: string, runId: string): void {
  if (typeof window === 'undefined') return;
  try {
    const key = `${LOCAL_RUNS_PREFIX}${workflowId}`;
    const raw = localStorage.getItem(key);
    if (raw) {
      const runs: any[] = JSON.parse(raw);
      const filtered = runs.filter((r) => r._id !== runId);
      localStorage.setItem(key, JSON.stringify(filtered));
    }
  } catch (err) {
    console.error('Failed to delete run log:', err);
  }
}

/**
 * Clear all run logs for a specific workflow
 */
export function clearWorkflowRunHistory(workflowId: string): void {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(`${LOCAL_RUNS_PREFIX}${workflowId}`);
}
