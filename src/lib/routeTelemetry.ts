/**
 * Execution Route Telemetry (read-only observer)
 *
 * runnerClient.ts dispatches `putman:route-dispatched` before every execution
 * (and again on edge -> browser fallback), so the LAST event for a request is the
 * route that actually produced its response. This module only listens; it never
 * influences routing.
 */
import { isLocalOrInternalUrl } from '@/core/engine/runnerClient';

export type ExecutionChannel = 'direct' | 'backend' | 'engine';

const routeByRequest = new Map<string, ExecutionChannel>();
const MAX_TRACKED = 200;
let listening = false;

const keyFor = (method?: string, url?: string) => `${(method || 'GET').toUpperCase()} ${url || ''}`;

export function ensureRouteTelemetryListener(): void {
  if (listening || typeof window === 'undefined') return;
  listening = true;
  window.addEventListener('putman:route-dispatched', (event) => {
    const detail = (event as CustomEvent).detail || {};
    if (!detail.channel) return;
    const key = keyFor(detail.method, detail.url);
    routeByRequest.delete(key);
    routeByRequest.set(key, detail.channel as ExecutionChannel);
    if (routeByRequest.size > MAX_TRACKED) {
      const oldest = routeByRequest.keys().next().value;
      if (oldest !== undefined) routeByRequest.delete(oldest);
    }
  });
}

/** Observed route for a request, or the route the runner would pick for that URL. */
export function resolveExecutionChannel(method?: string, url?: string): ExecutionChannel | null {
  if (!url) return null;
  const observed = routeByRequest.get(keyFor(method, url));
  if (observed) return observed;
  if (typeof window !== 'undefined' && (window as any).putmanDesktop?.executeStep) return 'engine';
  return isLocalOrInternalUrl(url) ? 'direct' : 'backend';
}
