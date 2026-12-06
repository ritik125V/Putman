'use client';

import { IWorkflowStepData, IStepLogTelemetry } from '@/lib/api';
import { interpolateVariables, getValueByPath } from '@/core/engine/runnerEngine';

export interface DesktopSystemInfo {
  platform: string;
  arch: string;
  num_cpu_cores: number;
  app_version: string;
}

export interface TauriScaleTickMetric {
  elapsed_seconds: number;
  current_rps: number;
  total_requests: number;
  success_requests: number;
  error_requests: number;
  bytes_transferred: number;
  avg_latency_ms: number;
  min_latency_ms?: number;
  max_latency_ms?: number;
  p50_latency_ms: number;
  p95_latency_ms: number;
  p99_latency_ms: number;
  status_counts: Record<string, number>;
}

export interface TauriScaleFinalReport {
  test_id: string;
  target_url: string;
  duration_seconds: number;
  total_requests: number;
  successful_requests: number;
  failed_requests: number;
  overall_rps: number;
  total_bytes: number;
  p50_latency_ms: number;
  p90_latency_ms: number;
  p95_latency_ms: number;
  p99_latency_ms: number;
  min_latency_ms: number;
  max_latency_ms: number;
  avg_latency_ms: number;
  status_code_distribution: Record<string, number>;
}

/**
 * Checks whether the current window is executing inside the native Tauri Desktop application
 */
export function isTauriDesktop(): boolean {
  if (typeof window === 'undefined') return false;
  const w = window as any;
  return Boolean(
    w.__TAURI_INTERNALS__ ||
      w.__TAURI__ ||
      w.__TAURI_METADATA__ ||
      Boolean(w.putmanDesktop?.isDesktop)
  );
}

type TauriInvokeFn = <T = unknown>(cmd: string, args?: Record<string, unknown>) => Promise<T>;
type TauriListenFn = <T = unknown>(
  event: string,
  handler: (event: { payload: T }) => void
) => Promise<() => void>;

/**
 * Resolves the Tauri core invoke function from injected runtime globals (zero web bundle dependency)
 */
async function getTauriInvoke(): Promise<TauriInvokeFn | null> {
  if (!isTauriDesktop()) return null;
  const w = window as any;
  return w.__TAURI__?.core?.invoke || w.__TAURI_INTERNALS__?.invoke || null;
}

/**
 * Resolves Tauri event listener from injected runtime globals
 */
async function getTauriListen(): Promise<TauriListenFn | null> {
  if (!isTauriDesktop()) return null;
  const w = window as any;
  return w.__TAURI__?.event?.listen || null;
}

/**
 * Retrieves native OS and CPU info from the Tauri backend
 */
export async function getDesktopSystemInfo(): Promise<DesktopSystemInfo | null> {
  const invoke = await getTauriInvoke();
  if (!invoke) return null;
  try {
    return await invoke<DesktopSystemInfo>('get_desktop_system_info');
  } catch (err) {
    console.warn('[Putman Tauri] Failed to get desktop system info:', err);
    return null;
  }
}

/**
 * Executes an HTTP step natively through Rust kernel sockets with zero CORS limitations
 */
export async function executeViaTauri(
  step: IWorkflowStepData,
  variablesContext: Record<string, string> = {},
  cookiesContext: Record<string, string> = {}
): Promise<IStepLogTelemetry> {
  const invoke = await getTauriInvoke();
  if (!invoke) {
    throw new Error('Not running inside Putman Desktop Tauri environment');
  }

  const startTime = Date.now();
  let finalUrl = interpolateVariables(step.url || '', variablesContext);

  if (step.queryParams && Object.keys(step.queryParams).length > 0) {
    try {
      const urlObj = new URL(finalUrl);
      Object.entries(step.queryParams).forEach(([k, v]) => {
        if (k.trim()) {
          urlObj.searchParams.set(
            interpolateVariables(k, variablesContext),
            interpolateVariables(v, variablesContext)
          );
        }
      });
      finalUrl = urlObj.toString();
    } catch {
      // Fallback if URL is relative or invalid
    }
  }

  const rawHeaders = step.headers || {};
  const finalHeaders: Record<string, string> = {};
  for (const [k, v] of Object.entries(rawHeaders)) {
    if (k.trim()) {
      finalHeaders[interpolateVariables(k, variablesContext)] = interpolateVariables(v, variablesContext);
    }
  }

  if (step.carryCookies !== false && Object.keys(cookiesContext).length > 0) {
    const cookieStr = Object.entries(cookiesContext)
      .map(([k, v]) => `${k}=${v}`)
      .join('; ');
    if (finalHeaders['Cookie']) {
      finalHeaders['Cookie'] += `; ${cookieStr}`;
    } else {
      finalHeaders['Cookie'] = cookieStr;
    }
  }

  let finalBody: string | undefined = undefined;
  if (step.bodyPayload && step.method !== 'GET' && step.method !== 'HEAD') {
    finalBody = interpolateVariables(step.bodyPayload, variablesContext);
  }

  const stepTelemetry: IStepLogTelemetry = {
    stepIndex: 1,
    stepId: step.stepId || 'step-1',
    stepName: step.name || 'API Step',
    method: step.method || 'GET',
    url: finalUrl,
    requestHeaders: finalHeaders,
    requestBody: finalBody,
    statusCode: 0,
    latencyMs: 0,
    status: 'success',
    timestamp: new Date().toISOString(),
  };

  try {
    const nativeRes = await invoke<{
      status_code: number;
      status_text: string;
      headers: Record<string, string>;
      body: string;
      latency_ms: number;
      is_success: boolean;
      error_message?: string;
    }>('execute_native_step', {
      payload: {
        step_id: step.stepId,
        name: step.name,
        url: finalUrl,
        method: step.method || 'GET',
        headers: finalHeaders,
        body: finalBody,
        timeout_ms: 15000,
      },
    });

    stepTelemetry.latencyMs = nativeRes.latency_ms || Date.now() - startTime;
    stepTelemetry.statusCode = nativeRes.status_code;
    stepTelemetry.responseHeaders = nativeRes.headers || {};
    stepTelemetry.responseBody = nativeRes.body;
    stepTelemetry.responseSnippet =
      nativeRes.body.length > 500 ? nativeRes.body.slice(0, 500) + '...' : nativeRes.body;

    // Check expected status code
    const expected = step.expectedStatusCode || 200;
    if (nativeRes.status_code !== expected) {
      stepTelemetry.status = 'failed';
      stepTelemetry.errorMessage = `Expected status ${expected}, got ${nativeRes.status_code}`;
    } else {
      stepTelemetry.status = 'success';
    }

    // Dynamic variable extraction from response body
    if (step.extractVariables && step.extractVariables.length > 0) {
      let parsedJson: any = null;
      try {
        parsedJson = JSON.parse(nativeRes.body);
      } catch {}

      if (parsedJson) {
        const extracted: Record<string, string> = {};
        for (const extraction of step.extractVariables) {
          const val = getValueByPath(parsedJson, extraction.jsonPath);
          if (val !== undefined && val !== null) {
            extracted[extraction.varName] = String(val);
          }
        }
        stepTelemetry.extractedVars = extracted;
      }
    }

    return stepTelemetry;
  } catch (err: any) {
    stepTelemetry.latencyMs = Date.now() - startTime;
    stepTelemetry.status = 'error';
    stepTelemetry.errorMessage = err?.message || String(err) || 'Native Desktop request failed';
    return stepTelemetry;
  }
}

/**
 * Initiates an uncapped multi-socket scale test running directly on Rust native threads
 */
export async function startTauriScaleBenchmark(
  options: {
    step: IWorkflowStepData;
    concurrency: number;
    durationSeconds: number;
    pipelining?: number;
    timeoutMs?: number;
  },
  onTick?: (metric: TauriScaleTickMetric) => void,
  onComplete?: (report: TauriScaleFinalReport) => void
): Promise<TauriScaleFinalReport> {
  // 1. Electron Putman Desktop Native Rust Engine (window.putmanDesktop)
  if (typeof window !== 'undefined' && (window as any).putmanDesktop?.startScaleTest) {
    const desktop = (window as any).putmanDesktop;
    let removeTick: (() => void) | null = null;
    let removeComplete: (() => void) | null = null;

    if (onTick && desktop.onScaleTick) {
      removeTick = desktop.onScaleTick((metric: any) => {
        onTick({
          elapsed_seconds: metric.elapsed_seconds || 0,
          current_rps: metric.current_rps || 0,
          total_requests: metric.total_requests || 0,
          success_requests: metric.success_requests || 0,
          error_requests: metric.error_requests || 0,
          bytes_transferred: metric.bytes_transferred || 0,
          avg_latency_ms: metric.avg_latency_ms || 0,
          min_latency_ms: metric.min_latency_ms,
          max_latency_ms: metric.max_latency_ms,
          p50_latency_ms: metric.p50_latency_ms || 0,
          p95_latency_ms: metric.p95_latency_ms || 0,
          p99_latency_ms: metric.p99_latency_ms || 0,
          status_counts: metric.status_counts || {},
        });
      });
    }

    return new Promise<TauriScaleFinalReport>((resolve, reject) => {
      if (desktop.onScaleComplete) {
        removeComplete = desktop.onScaleComplete((report: any) => {
          if (removeTick) removeTick();
          if (removeComplete) removeComplete();
          if (report?.error) {
            reject(new Error(report.error));
          } else {
            const finalReport: TauriScaleFinalReport = {
              test_id: report.test_id || `desktop-run-${Date.now()}`,
              target_url: report.target_url || options.step.url,
              duration_seconds: report.duration_seconds || options.durationSeconds,
              total_requests: report.total_requests || 0,
              successful_requests: report.successful_requests || 0,
              failed_requests: report.failed_requests || 0,
              overall_rps: report.overall_rps || 0,
              total_bytes: report.total_bytes || 0,
              p50_latency_ms: report.p50_latency_ms || 0,
              p90_latency_ms: report.p90_latency_ms || 0,
              p95_latency_ms: report.p95_latency_ms || 0,
              p99_latency_ms: report.p99_latency_ms || 0,
              min_latency_ms: report.min_latency_ms || 0,
              max_latency_ms: report.max_latency_ms || 0,
              avg_latency_ms: report.avg_latency_ms || 0,
              status_code_distribution: report.status_code_distribution || {},
            };
            if (onComplete) onComplete(finalReport);
            resolve(finalReport);
          }
        });
      }

      desktop.startScaleTest({
        step: {
          url: options.step.url,
          method: (options.step.method || 'GET').toUpperCase(),
          headers: options.step.headers || {},
          body: options.step.bodyPayload || null,
        },
        concurrency: options.concurrency,
        duration_seconds: options.durationSeconds,
        pipelining: options.pipelining || 8,
        timeout_ms: options.timeoutMs || 10000,
      });
    });
  }

  // 2. Tauri Native Engine fallback
  const invoke = await getTauriInvoke();
  const listen = await getTauriListen();

  if (!invoke || !listen) {
    throw new Error('Not running inside Putman Desktop environment');
  }

  let unlistenTick: (() => void) | null = null;
  let unlistenComplete: (() => void) | null = null;

  if (onTick) {
    unlistenTick = await listen<TauriScaleTickMetric>('putman:scale-tick', (event) => {
      onTick(event.payload);
    });
  }

  if (onComplete) {
    unlistenComplete = await listen<TauriScaleFinalReport>('putman:scale-complete', (event) => {
      onComplete(event.payload);
      if (unlistenTick) unlistenTick();
      if (unlistenComplete) unlistenComplete();
    });
  }

  try {
    const report = await invoke<TauriScaleFinalReport>('start_scale_benchmark', {
      options: {
        step: {
          url: options.step.url,
          method: options.step.method,
          headers: options.step.headers || {},
          body: options.step.bodyPayload,
        },
        concurrency: options.concurrency,
        duration_seconds: options.durationSeconds,
        timeout_ms: options.timeoutMs || 10000,
      },
    });

    if (unlistenTick) unlistenTick();
    if (unlistenComplete) unlistenComplete();
    return report;
  } catch (err) {
    if (unlistenTick) unlistenTick();
    if (unlistenComplete) unlistenComplete();
    throw err;
  }
}

/**
 * Cancels active scale benchmark immediately
 */
export async function cancelTauriScaleBenchmark(): Promise<boolean> {
  if (typeof window !== 'undefined' && (window as any).putmanDesktop?.cancelScaleTest) {
    (window as any).putmanDesktop.cancelScaleTest();
    return true;
  }
  const invoke = await getTauriInvoke();
  if (!invoke) return false;
  try {
    return await invoke<boolean>('cancel_scale_benchmark');
  } catch {
    return false;
  }
}
