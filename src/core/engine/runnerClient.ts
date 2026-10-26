import {
  IWorkflowStepData,
  IStepLogTelemetry,
  IWorkflowRunSummary,
} from './types';
import { executeSingleStep } from './runnerEngine';

export const CENTRALIZED_API_RUNNER_URL =
  process.env.NEXT_PUBLIC_API_RUNNER_URL ||
  'https://run.putman.r8r.in/api';

const RUNNER_URL_KEY = 'putman_custom_api_runner_url';

export function getApiRunnerUrl(): string {
  if (typeof window === 'undefined') return CENTRALIZED_API_RUNNER_URL;
  try {
    const custom = localStorage.getItem(RUNNER_URL_KEY);
    if (custom && custom.trim()) return custom.trim();
  } catch {}
  return CENTRALIZED_API_RUNNER_URL;
}

export function setApiRunnerUrl(url: string): void {
  if (typeof window === 'undefined') return;
  if (!url || url.trim() === '' || url === CENTRALIZED_API_RUNNER_URL) {
    localStorage.removeItem(RUNNER_URL_KEY);
  } else {
    localStorage.setItem(RUNNER_URL_KEY, url.trim());
  }
}

/**
 * Checks whether a URL targets localhost, 127.0.0.1, or a private local area network IP
 */
export function isLocalOrInternalUrl(urlStr: string = ''): boolean {
  if (!urlStr) return false;
  try {
    const parsed = new URL(urlStr);
    const host = parsed.hostname.toLowerCase();
    return (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '0.0.0.0' ||
      host === '::1' ||
      host.endsWith('.local') ||
      host.startsWith('192.168.') ||
      host.startsWith('10.') ||
      host.startsWith('172.16.')
    );
  } catch {
    return urlStr.includes('localhost') || urlStr.includes('127.0.0.1');
  }
}

/**
 * Execute a single step
 * 1. If running in Putman Desktop: executes directly via native OS sockets (window.putmanDesktop) with 0 CORS
 * 2. If web: for localhost targets executes directly in the browser (executeSingleStep)
 * 3. For public APIs: executes via the dedicated edge runner microservice (https://run.putman.r8r.in/api)
 * 4. Falls back seamlessly to browser engine if edge runner fails
 */
export async function executeStepClient(
  step: IWorkflowStepData,
  variablesContext: Record<string, string> = {},
  cookiesContext: Record<string, string> = {}
): Promise<IStepLogTelemetry> {
  // 1. Desktop Mode: Native Rust Engine Only (0 CORS, unrestricted headers, direct OS kernel sockets)
  // When running on desktop, all requests execute strictly through the Rust Tokio engine (no browser or backend fallback)
  if (typeof window !== 'undefined' && (window as any).putmanDesktop?.executeStep) {
    window.dispatchEvent(
      new CustomEvent('putman:route-dispatched', {
        detail: { channel: 'engine', url: step.url, method: step.method },
      })
    );
    try {
      const desktopResult = await (window as any).putmanDesktop.executeStep({
        step,
        variablesContext,
        cookiesContext,
      });
      if (desktopResult) {
        return desktopResult;
      }
      throw new Error('Native Rust core returned empty response');
    } catch (err: any) {
      console.error('[Putman Desktop] Native Rust Core execution error:', err);
      // Strictly enforce desktop Rust engine: Never route to browser or cloud backend on desktop
      return {
        stepIndex: step.stepIndex || 1,
        stepId: step.stepId,
        stepName: step.name || step.stepName || 'Request',
        method: (step.method || 'GET').toUpperCase(),
        url: step.url,
        status: 'error',
        statusCode: 0,
        statusText: 'Rust Engine Error',
        errorMessage: err?.message || 'Failed to execute through Native Rust Engine',
        latencyMs: 0,
        durationMs: 0,
        requestHeaders: step.headers || {},
        requestBody: step.bodyPayload,
        responseHeaders: {},
        responseBody: { error: err?.message || 'Native Rust core execution error' },
        responseSnippet: err?.message || 'Native Rust core execution error',
        capturedCookies: {},
        extractedVars: {},
        timestamp: new Date().toISOString(),
      };
    }
  }

  const isLocalTarget = isLocalOrInternalUrl(step.url);

  // 2. Web Mode - Localhost / Private network: Execute directly in the browser
  if (isLocalTarget) {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('putman:route-dispatched', {
          detail: { channel: 'direct', url: step.url, method: step.method },
        })
      );
    }
    return await executeSingleStep(step, variablesContext, cookiesContext);
  }

  // 3. Web Mode - Public Internet APIs: Execute via Putman Edge Runner (https://run.putman.r8r.in/api)
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('putman:route-dispatched', {
        detail: { channel: 'backend', url: step.url, method: step.method },
      })
    );
  }

  const runnerUrl = getApiRunnerUrl().replace(/\/$/, '');
  try {
    const res = await fetch(`${runnerUrl}/execute-step`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        step,
        variablesContext,
        cookiesContext,
      }),
    });

    if (res.ok) {
      const data = await res.json();
      if (data && data.result) {
        return data.result;
      }
    }
  } catch (err) {
    console.warn(`Edge runner via ${runnerUrl} failed, falling back to browser engine:`, err);
  }

  // 4. Fallback: In-memory browser runner engine execution
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('putman:route-dispatched', {
        detail: { channel: 'direct', url: step.url, method: step.method },
      })
    );
  }
  return await executeSingleStep(step, variablesContext, cookiesContext);
}

/**
 * Execute full workflow step-by-step with real-time UI streaming
 */
export async function executeFlowClient(
  steps: IWorkflowStepData[],
  workflowName: string = 'Workflow Run',
  onStepProgress?: (stepTelemetry: IStepLogTelemetry) => void
): Promise<IWorkflowRunSummary> {
  const startTime = Date.now();
  const stepLogs: IStepLogTelemetry[] = [];
  let variablesContext: Record<string, string> = {};
  let cookiesContext: Record<string, string> = {};
  let overallStatus: 'success' | 'failed' | 'error' = 'success';

  for (let idx = 0; idx < steps.length; idx++) {
    const step = steps[idx];

    if (step.skipped) {
      const skippedTelemetry: IStepLogTelemetry = {
        stepIndex: idx + 1,
        stepId: step.stepId,
        stepName: step.name || step.stepName || `Step ${idx + 1}`,
        method: step.method,
        url: step.url,
        requestHeaders: step.headers || {},
        statusCode: 0,
        responseBody: '',
        responseSnippet: '',
        latencyMs: 0,
        status: 'skipped',
        errorMessage: 'Step skipped by user',
        timestamp: new Date().toISOString(),
      };
      stepLogs.push(skippedTelemetry);
      if (onStepProgress) onStepProgress(skippedTelemetry);
      continue;
    }

    const stepResult = await executeStepClient(step, variablesContext, cookiesContext);
    stepResult.stepIndex = idx + 1;

    if (stepResult.extractedVars) {
      variablesContext = { ...variablesContext, ...stepResult.extractedVars };
    }
    if (stepResult.capturedCookies) {
      cookiesContext = { ...cookiesContext, ...stepResult.capturedCookies };
    }

    if (stepResult.status === 'failed' || stepResult.status === 'error') {
      overallStatus = 'failed';
    }

    stepLogs.push(stepResult);
    if (onStepProgress) onStepProgress(stepResult);
  }

  const finishedAt = new Date().toISOString();
  const totalTimeMs = Date.now() - startTime;

  return {
    workflowName,
    startedAt: new Date(startTime).toISOString(),
    finishedAt,
    totalTimeMs,
    totalSteps: steps.length,
    successSteps: stepLogs.filter((s) => s.status === 'success').length,
    failedSteps: stepLogs.filter((s) => s.status === 'failed' || s.status === 'error').length,
    overallStatus,
    steps: stepLogs,
  };
}
