import { WorkflowData } from '@/core/engine/types';
import { generateObjectId } from './objectId';

/**
 * Strips all values from a JSON body payload while preserving keys, objects, and array structures.
 * All primitive values are converted to empty string placeholders ("").
 * This guarantees sensitive request body data is never stored in the API configuration blueprint.
 */
export function stripValuesFromPayload(payload: string): string {
  if (!payload || typeof payload !== 'string' || payload.trim() === '') {
    return '';
  }
  try {
    const parsed = JSON.parse(payload);
    const stripValue = (val: any): any => {
      if (val === null || val === undefined) return null;
      if (Array.isArray(val)) {
        return val.map((item) => stripValue(item));
      }
      if (typeof val === 'object') {
        const strippedObj: Record<string, any> = {};
        for (const [k, v] of Object.entries(val)) {
          strippedObj[k] = stripValue(v);
        }
        return strippedObj;
      }
      return '';
    };

    const stripped = stripValue(parsed);
    return JSON.stringify(stripped, null, 2);
  } catch {
    // If not valid JSON, treat as raw plain text: return empty string to prevent credential leakage
    return '';
  }
}

/**
 * Sanitizes a URL and query parameters.
 * Extracts any concrete parameter values for the carried data store, while converting
 * all query parameters in the blueprint configuration into keys with empty values.
 */
export function sanitizeUrlAndQueryParams(
  rawUrl: string,
  queryParams?: Record<string, string>
): {
  sanitizedUrl: string;
  sanitizedQueryParams: Record<string, string>;
  extractedParamValues: Record<string, string>;
} {
  const sanitizedQueryParams: Record<string, string> = {};
  const extractedParamValues: Record<string, string> = {};

  if (queryParams && typeof queryParams === 'object') {
    for (const [k, v] of Object.entries(queryParams)) {
      sanitizedQueryParams[k] = '';
      if (v !== undefined && v !== null && String(v) !== '') {
        extractedParamValues[k] = String(v);
      }
    }
  }

  let sanitizedUrl = (rawUrl || '').trim();

  if (sanitizedUrl.includes('?')) {
    const qIndex = sanitizedUrl.indexOf('?');
    const baseUrl = sanitizedUrl.substring(0, qIndex);
    const queryString = sanitizedUrl.substring(qIndex + 1);

    if (queryString) {
      const pairs = queryString.split('&');
      const sanitizedPairs: string[] = [];

      for (const pair of pairs) {
        if (!pair) continue;
        const eqIdx = pair.indexOf('=');
        let key = '';
        let val = '';
        if (eqIdx >= 0) {
          key = decodeURIComponent(pair.substring(0, eqIdx));
          val = decodeURIComponent(pair.substring(eqIdx + 1));
        } else {
          key = decodeURIComponent(pair);
          val = '';
        }

        if (key) {
          sanitizedQueryParams[key] = '';
          if (val) {
            extractedParamValues[key] = val;
          }
          sanitizedPairs.push(`${encodeURIComponent(key)}=`);
        }
      }

      sanitizedUrl = sanitizedPairs.length > 0 ? `${baseUrl}?${sanitizedPairs.join('&')}` : baseUrl;
    }
  }

  return { sanitizedUrl, sanitizedQueryParams, extractedParamValues };
}

/**
 * Sanitizes a workflow into an API configuration blueprint where all keys (headers, query params, body)
 * are retained, but all sensitive values are decoupled and replaced with empty placeholders.
 */
export function sanitizeWorkflowConfiguration(wf: WorkflowData): WorkflowData {
  if (!wf) return wf;
  const workflowId = wf._id || generateObjectId();
  return {
    ...wf,
    _id: workflowId,
    steps: Array.isArray(wf.steps)
      ? wf.steps.map((step) => {
          const apiId = step.apiId || step.stepId || generateObjectId();
          const sanitizedHeaders: Record<string, string> = {};
          if (step.headers && typeof step.headers === 'object') {
            for (const k of Object.keys(step.headers)) {
              sanitizedHeaders[k] = '';
            }
          }

          const { sanitizedUrl, sanitizedQueryParams } = sanitizeUrlAndQueryParams(
            step.url || '',
            step.queryParams
          );

          const sanitizedBody = stripValuesFromPayload(step.bodyPayload || '');

          return {
            ...step,
            apiId,
            stepId: apiId,
            url: sanitizedUrl,
            headers: sanitizedHeaders,
            queryParams: sanitizedQueryParams,
            bodyPayload: sanitizedBody,
          };
        })
      : [],
  };
}
