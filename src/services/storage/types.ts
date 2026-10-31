import { WorkflowData } from '@/core/engine/types';

export const FLOW_RUNNER_STORAGE_VERSION = '1.0.0';
export const LOCAL_WORKFLOWS_KEY = 'wakeup_local_workflows_v1';
export const LOCAL_RUNS_PREFIX = 'wakeup_local_runs_';
export const LOCAL_API_DATA_KEY = 'wakeup_local_api_data_v1';
export const LOCAL_VARIABLES_KEY = 'wakeup_local_variables_v1';
export const CLOUD_SYNC_ENABLED_KEY = 'wakeup_cloud_sync_enabled';

export interface ApiCarriedDataEntry {
  workflowId: string;
  workflowName: string;
  apiId?: string;
  stepId: string;
  stepName: string;
  method: string;
  url: string;
  headers: Record<string, string>;
  queryParams: Record<string, string>;
  bodyPayload: string;
  updatedAt: string;
}

export interface LocalRuntimeVariablesStore {
  variables: Record<string, any>;
  cookies: Record<string, string>;
  updatedAt: string;
}

export interface LocalStorageWorkflowContainer {
  version: string;
  updatedAt: string;
  workflows: WorkflowData[];
}
