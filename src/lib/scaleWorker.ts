import { IWorkflowStepData } from './api';
import { ScaleLiveSummary, ScaleTestRecord, TimeBucketSample, calculatePercentiles, formatDataTransferred, formatBandwidthRate, isLocalhostTarget } from '@/app/workflows/[id]/scale-test/page';

export interface ScaleWorkerConfig {
  step: IWorkflowStepData;
  concurrency: number;
  testMode: 'duration' | 'count';
  durationSeconds: number;
  totalRequestLimit: number;
  rampUpMode: 'instant' | 'linear';
  pacingMs: number;
  timeoutMs: number;
  enableCircuitBreaker: boolean;
  enableSocketSharding: boolean;
  isTargetLocal: boolean;
}

export interface ScaleWorkerTickPayload {
  summary: ScaleLiveSummary;
  graphPoints: Array<{
    index: number;
    latency: number;
    rollingAvg: number;
    status: 'passed' | 'failed' | 'error';
  }>;
  streamRecords: ScaleTestRecord[];
  newBucketSample?: TimeBucketSample;
  elapsedMs: number;
}

export type ScaleWorkerInboundMessage =
  | { type: 'START'; config: ScaleWorkerConfig }
  | { type: 'STOP' };

export type ScaleWorkerOutboundMessage =
  | { type: 'TICK'; data: ScaleWorkerTickPayload }
  | { type: 'DONE'; data: ScaleWorkerTickPayload }
  | { type: 'ERROR'; message: string };

/**
 * Raw JavaScript string executed inside the dedicated Web Worker background thread.
 * Operates on an isolated OS thread with zero main-thread DOM interference and no
 * Chromium background-tab timer throttling.
 */
export const SCALE_WORKER_SCRIPT = `
self.onmessage = function(e) {
  var msg = e.data;
  if (!msg) return;

  if (msg.type === 'START') {
    startScaleExecution(msg.config);
  } else if (msg.type === 'STOP') {
    stopScaleExecution();
  }
};

var isRunning = false;
var activeAbortController = null;
var timerInterval = null;

function stopScaleExecution() {
  isRunning = false;
  if (activeAbortController) {
    try { activeAbortController.abort(); } catch(e) {}
  }
  if (timerInterval) {
    clearInterval(timerInterval);
    timerInterval = null;
  }
}

function calculatePercentiles(latencies) {
  if (!latencies || latencies.length === 0) {
    return { min: 0, max: 0, avg: 0, p50: 0, p90: 0, p95: 0, p99: 0 };
  }
  var sorted = latencies.slice().sort(function(a, b) { return a - b; });
  var min = sorted[0];
  var max = sorted[sorted.length - 1];
  var sum = 0;
  for (var i = 0; i < sorted.length; i++) sum += sorted[i];
  var avg = Math.round(sum / sorted.length);

  function getP(p) {
    var idx = Math.min(Math.floor((p / 100) * sorted.length), sorted.length - 1);
    return sorted[idx];
  }

  return {
    min: min,
    max: max,
    avg: avg,
    p50: getP(50),
    p90: getP(90),
    p95: getP(95),
    p99: getP(99)
  };
}

function formatDataTransferred(bytes) {
  if (!bytes || bytes <= 0) return '0 KB';
  var kb = bytes / 1024;
  if (kb < 1000) return kb.toFixed(1) + ' KB';
  return (kb / 1024).toFixed(2) + ' MB';
}

function formatBandwidthRate(bytes, elapsedSec) {
  if (elapsedSec <= 0 || bytes <= 0) return '0 KB/s';
  var bytesPerSec = bytes / elapsedSec;
  var kbPerSec = bytesPerSec / 1024;
  if (kbPerSec < 1000) return kbPerSec.toFixed(1) + ' KB/s';
  return (kbPerSec / 1024).toFixed(2) + ' MB/s';
}

function getShardedUrl(baseUrl, workerId, enabled, isTargetLocal, hostCheckFailed) {
  if (!enabled || !isTargetLocal || hostCheckFailed) return baseUrl;
  try {
    var clean = (baseUrl || '').trim();
    if (!clean.startsWith('http://') && !clean.startsWith('https://')) {
      clean = 'http://' + clean;
    }
    // Only shard HTTP requests (HTTPS might lack SAN for 127.0.0.x)
    if (clean.startsWith('https://')) {
      return baseUrl;
    }
    var u = new URL(clean);
    if (u.hostname === 'localhost' || u.hostname.startsWith('127.')) {
      var shardIndex = (workerId - 1) % 8;
      u.hostname = shardIndex === 0 ? 'localhost' : ('127.0.0.' + shardIndex);
      return u.toString();
    }
  } catch (err) {}
  return baseUrl;
}

async function startScaleExecution(config) {
  stopScaleExecution();
  isRunning = true;

  var step = config.step;
  var concurrency = config.concurrency || 10;
  var testMode = config.testMode || 'duration';
  var durationSeconds = config.durationSeconds || 10;
  var totalRequestLimit = config.totalRequestLimit || 200;
  var rampUpMode = config.rampUpMode || 'instant';
  var pacingMs = config.pacingMs || 0;
  var timeoutMs = config.timeoutMs || 10000;
  var enableCircuitBreaker = Boolean(config.enableCircuitBreaker);
  var enableSocketSharding = Boolean(config.enableSocketSharding);
  var isTargetLocal = Boolean(config.isTargetLocal);

  var hostCheckFailed = false;
  var startTimestamp = performance.now();
  var abortController = new AbortController();
  activeAbortController = abortController;

  var totalSent = 0;
  var passedCount = 0;
  var failedCount = 0;
  var errorCount = 0;
  var totalBytes = 0;
  var totalLatencyMs = 0;
  var minLatency = Infinity;
  var maxLatency = 0;
  var peakRps = 0;

  var statusCodes = { s2xx: 0, s3xx: 0, s4xx: 0, s5xx: 0, sErr: 0 };
  var reservoir = [];
  var recentPoints = [];
  var recentRecords = [];

  var lastBucketSec = 0;
  var prevCompletedInBucket = 0;
  var prevPassedInBucket = 0;
  var prevFailedInBucket = 0;

  function buildPayload(currentElapsed, newBucketSample) {
    var durationSec = currentElapsed > 0 ? currentElapsed / 1000 : 0.001;
    var currentRps = durationSec > 0 ? parseFloat((totalSent / durationSec).toFixed(1)) : 0;
    if (currentRps > peakRps) peakRps = currentRps;

    var errorRatePct = totalSent > 0 ? parseFloat((((failedCount + errorCount) / totalSent) * 100).toFixed(1)) : 0;
    var avgLat = totalSent > 0 ? Math.round(totalLatencyMs / totalSent) : 0;
    var percentiles = calculatePercentiles(reservoir);

    var pct2xx = totalSent > 0 ? parseFloat(((statusCodes.s2xx / totalSent) * 100).toFixed(1)) : 0;
    var pct3xx = totalSent > 0 ? parseFloat(((statusCodes.s3xx / totalSent) * 100).toFixed(1)) : 0;
    var pct4xx = totalSent > 0 ? parseFloat(((statusCodes.s4xx / totalSent) * 100).toFixed(1)) : 0;
    var pct5xx = totalSent > 0 ? parseFloat(((statusCodes.s5xx / totalSent) * 100).toFixed(1)) : 0;
    var pctErr = totalSent > 0 ? parseFloat(((statusCodes.sErr / totalSent) * 100).toFixed(1)) : 0;

    return {
      summary: {
        totalSent: totalSent,
        passedCount: passedCount,
        failedCount: failedCount,
        errorCount: errorCount,
        errorRatePct: errorRatePct,
        currentRps: currentRps,
        peakRps: peakRps,
        totalBytes: totalBytes,
        formattedBandwidth: formatDataTransferred(totalBytes),
        formattedBandwidthRate: formatBandwidthRate(totalBytes, durationSec),
        minLatency: minLatency === Infinity ? 0 : minLatency,
        maxLatency: maxLatency,
        avgLatency: avgLat,
        p50: percentiles.p50,
        p90: percentiles.p90,
        p95: percentiles.p95,
        p99: percentiles.p99,
        durationMs: currentElapsed,
        statusDistribution: {
          s2xx: statusCodes.s2xx,
          s3xx: statusCodes.s3xx,
          s4xx: statusCodes.s4xx,
          s5xx: statusCodes.s5xx,
          sErr: statusCodes.sErr,
          pct2xx: pct2xx,
          pct3xx: pct3xx,
          pct4xx: pct4xx,
          pct5xx: pct5xx,
          pctErr: pctErr
        }
      },
      graphPoints: recentPoints.slice(),
      streamRecords: recentRecords.slice(),
      newBucketSample: newBucketSample,
      elapsedMs: currentElapsed
    };
  }

  // 10Hz Decoupled Tick Synchronizer (every 100ms)
  timerInterval = setInterval(function() {
    if (!isRunning) return;
    var now = performance.now();
    var currentElapsed = now - startTimestamp;

    var newBucketSample = undefined;
    var currentSec = Math.floor(currentElapsed / 1000);
    if (currentSec > lastBucketSec) {
      var bucketDuration = currentSec - lastBucketSec;
      var deltaTotal = totalSent - prevCompletedInBucket;
      var deltaPassed = passedCount - prevPassedInBucket;
      var deltaFailed = (failedCount + errorCount) - prevFailedInBucket;

      newBucketSample = {
        sec: currentSec,
        rps: Math.round(deltaTotal / bucketDuration),
        passedRps: Math.round(deltaPassed / bucketDuration),
        failedRps: Math.round(deltaFailed / bucketDuration),
        avgLatency: totalSent > 0 ? Math.round(totalLatencyMs / totalSent) : 0
      };

      lastBucketSec = currentSec;
      prevCompletedInBucket = totalSent;
      prevPassedInBucket = passedCount;
      prevFailedInBucket = failedCount + errorCount;
    }

    var payload = buildPayload(currentElapsed, newBucketSample);
    self.postMessage({ type: 'TICK', data: payload });

    if (testMode === 'duration' && currentElapsed >= durationSeconds * 1000) {
      finishExecution();
    }
  }, 100);

  function finishExecution() {
    isRunning = false;
    if (timerInterval) {
      clearInterval(timerInterval);
      timerInterval = null;
    }
    if (activeAbortController) {
      try { activeAbortController.abort(); } catch(e) {}
    }
    var finalElapsed = performance.now() - startTimestamp;
    var finalPayload = buildPayload(finalElapsed, undefined);
    self.postMessage({ type: 'DONE', data: finalPayload });
  }

  var totalToDispatch = testMode === 'count' ? totalRequestLimit : Infinity;
  var dispatchedCount = 0;
  var completedCount = 0;
  var sequentialRecordId = 1;

  var rampIntervalMs = rampUpMode === 'linear' && concurrency > 1
    ? Math.min((durationSeconds * 1000 * 0.25) / concurrency, 400)
    : 0;

  var workerPromises = [];

  for (var w = 0; w < concurrency; w++) {
    (function(workerId) {
      var workerPromise = (async function() {
        // Phase-offset worker staggering: prevents synthetic packet spikes (thundering herd)
        var phaseOffsetMs = rampIntervalMs > 0 ? (workerId * rampIntervalMs) : ((workerId * 6) % 45);
        if (phaseOffsetMs > 0) {
          await new Promise(function(r) { setTimeout(r, phaseOffsetMs); });
        }

        while (isRunning) {
          if (testMode === 'count' && dispatchedCount >= totalToDispatch) {
            break;
          }
          dispatchedCount++;

          var recId = sequentialRecordId++;
          var recTimestamp = performance.now() - startTimestamp;

          var targetUrl = getShardedUrl(step.url || '', workerId, enableSocketSharding, isTargetLocal, hostCheckFailed);

          var result = await executeProbe(step, targetUrl, abortController.signal, timeoutMs);

          // Graceful fallback for strict host header checks (e.g. Django ALLOWED_HOSTS)
          if (!hostCheckFailed && targetUrl.includes('127.0.0.') && (result.statusCode === 400 || result.errorMessage === 'DisallowedHost')) {
            hostCheckFailed = true;
          }

          completedCount++;
          totalSent++;
          totalBytes += result.bytesTransferred;
          totalLatencyMs += result.latencyMs;

          if (result.latencyMs < minLatency) minLatency = result.latencyMs;
          if (result.latencyMs > maxLatency) maxLatency = result.latencyMs;

          if (result.status === 'passed') passedCount++;
          else if (result.status === 'failed') failedCount++;
          else errorCount++;

          var code = result.statusCode;
          if (code >= 200 && code < 300) statusCodes.s2xx++;
          else if (code >= 300 && code < 400) statusCodes.s3xx++;
          else if (code >= 400 && code < 500) statusCodes.s4xx++;
          else if (code >= 500 && code < 600) statusCodes.s5xx++;
          else statusCodes.sErr++;

          // Reservoir sampling (Algorithm R)
          if (reservoir.length < 1000) {
            reservoir.push(result.latencyMs);
          } else {
            var j = Math.floor(Math.random() * totalSent);
            if (j < 1000) reservoir[j] = result.latencyMs;
          }

          // Capped 150-item rolling points for Graph 1
          var slice = recentPoints.slice(-9);
          var sumLat = result.latencyMs;
          for (var s = 0; s < slice.length; s++) sumLat += slice[s].latency;
          var rollingAvg = Math.round(sumLat / (slice.length + 1));

          recentPoints.push({
            index: recId,
            latency: result.latencyMs,
            rollingAvg: rollingAvg,
            status: result.status
          });
          if (recentPoints.length > 150) recentPoints.shift();

          // Capped 80-item raw stream
          recentRecords.push({
            id: recId,
            workerId: workerId,
            timestampMs: Math.round(recTimestamp),
            statusCode: result.statusCode,
            latencyMs: result.latencyMs,
            bytesTransferred: result.bytesTransferred,
            status: result.status,
            errorMessage: result.errorMessage
          });
          if (recentRecords.length > 80) recentRecords.shift();

          // Circuit breaker check (abort if 50%+ fail after 20 reqs)
          if (enableCircuitBreaker && totalSent >= 20 && isRunning) {
            if ((failedCount + errorCount) / totalSent >= 0.5) {
              finishExecution();
              break;
            }
          }

          if (pacingMs > 0 && isRunning) {
            await new Promise(function(r) { setTimeout(r, pacingMs); });
          }

          if (testMode === 'count' && completedCount >= totalToDispatch) {
            finishExecution();
            break;
          }
        }
      })();
      workerPromises.push(workerPromise);
    })(w + 1);
  }

  try {
    await Promise.all(workerPromises);
  } finally {
    if (isRunning) finishExecution();
  }
}

async function executeProbe(step, finalUrl, signal, timeoutMs) {
  var startTime = performance.now();
  var controller = new AbortController();
  var timeoutId = setTimeout(function() { controller.abort(); }, timeoutMs);

  var onAbort = function() { controller.abort(); };
  signal.addEventListener('abort', onAbort);

  try {
    if (step.queryParams && Object.keys(step.queryParams).length > 0) {
      try {
        var u = new URL(finalUrl);
        Object.entries(step.queryParams).forEach(function(pair) {
          if (pair[0].trim()) u.searchParams.set(pair[0], pair[1]);
        });
        finalUrl = u.toString();
      } catch (e) {
        var pairs = Object.entries(step.queryParams)
          .filter(function(pair) { return pair[0].trim(); })
          .map(function(pair) { return encodeURIComponent(pair[0]) + '=' + encodeURIComponent(pair[1]); });
        if (pairs.length > 0) {
          finalUrl += (finalUrl.includes('?') ? '&' : '?') + pairs.join('&');
        }
      }
    }

    var headers = Object.assign({}, step.headers || {});
    var hasBody = Boolean(step.bodyPayload && step.method !== 'GET' && step.method !== 'HEAD');
    if (hasBody && !headers['Content-Type'] && !headers['content-type']) {
      try {
        JSON.parse(step.bodyPayload);
        headers['Content-Type'] = 'application/json';
      } catch(e) {}
    }

    var reqBytes = 0;
    try {
      reqBytes += finalUrl.length;
      var hKeys = Object.keys(headers);
      for (var k = 0; k < hKeys.length; k++) {
        reqBytes += hKeys[k].length + (headers[hKeys[k]] ? headers[hKeys[k]].length : 0) + 4;
      }
      if (hasBody && step.bodyPayload) reqBytes += step.bodyPayload.length;
    } catch(e) {
      reqBytes += 200;
    }

    var response = await fetch(finalUrl, {
      method: step.method || 'GET',
      headers: Object.keys(headers).length > 0 ? headers : undefined,
      body: hasBody ? step.bodyPayload : undefined,
      signal: controller.signal
    });

    clearTimeout(timeoutId);
    signal.removeEventListener('abort', onAbort);
    var latencyMs = Math.round(performance.now() - startTime);
    var statusCode = response.status;

    // Zero-Copy stream drainage: release connection immediately back to keep-alive pool
    var resBytes = 350;
    try {
      var cl = response.headers.get('content-length');
      if (cl && !isNaN(parseInt(cl, 10)) && parseInt(cl, 10) > 0) {
        resBytes += parseInt(cl, 10);
        if (response.body) {
          await response.body.cancel().catch(function() {});
        }
      } else if (response.body) {
        var reader = response.body.getReader();
        while (true) {
          var chunk = await reader.read();
          if (chunk.done) break;
          if (chunk.value) resBytes += chunk.value.byteLength;
        }
      }
    } catch(e) {
      resBytes += 150;
    }

    var expected = step.expectedStatusCode || 200;
    var isSuccess = (statusCode === expected) ||
      (statusCode >= 200 && statusCode < 300 && (!step.expectedStatusCode || step.expectedStatusCode === 200 || step.expectedStatusCode === 201));

    return {
      statusCode: statusCode,
      latencyMs: latencyMs,
      bytesTransferred: reqBytes + resBytes,
      status: isSuccess ? 'passed' : 'failed',
      errorMessage: isSuccess ? undefined : ('HTTP ' + statusCode)
    };
  } catch (err) {
    clearTimeout(timeoutId);
    signal.removeEventListener('abort', onAbort);
    var errLatency = Math.round(performance.now() - startTime);

    if (signal.aborted) {
      return {
        statusCode: 0,
        latencyMs: errLatency,
        bytesTransferred: 0,
        status: 'error',
        errorMessage: 'Aborted'
      };
    }

    var isTimeout = err && (err.name === 'AbortError' || (err.message && err.message.includes('aborted')));
    return {
      statusCode: 0,
      latencyMs: errLatency,
      bytesTransferred: 0,
      status: 'error',
      errorMessage: isTimeout ? 'Timeout' : (err && err.message ? err.message : 'Network Err')
    };
  }
}
`;

/**
 * Creates an isolated Web Worker instance running the scale execution engine.
 */
export function createScaleWorker(): {
  worker: Worker | null;
  cleanup: () => void;
} {
  if (typeof window === 'undefined' || typeof Worker === 'undefined') {
    return { worker: null, cleanup: () => {} };
  }

  try {
    const blob = new Blob([SCALE_WORKER_SCRIPT], { type: 'application/javascript' });
    const url = URL.createObjectURL(blob);
    const worker = new Worker(url);

    const cleanup = () => {
      try {
        worker.terminate();
        URL.revokeObjectURL(url);
      } catch {}
    };

    return { worker, cleanup };
  } catch (err) {
    console.warn('Web Worker initialization blocked, falling back to main-thread runner:', err);
    return { worker: null, cleanup: () => {} };
  }
}
