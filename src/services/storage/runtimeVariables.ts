import { LocalRuntimeVariablesStore, LOCAL_VARIABLES_KEY } from './types';

/**
 * Get active runtime variables and session cookies
 */
export function getRuntimeVariablesStore(): LocalRuntimeVariablesStore {
  if (typeof window === 'undefined') {
    return { variables: {}, cookies: {}, updatedAt: new Date().toISOString() };
  }
  try {
    const raw = localStorage.getItem(LOCAL_VARIABLES_KEY);
    if (raw) {
      return JSON.parse(raw);
    }
    return { variables: {}, cookies: {}, updatedAt: new Date().toISOString() };
  } catch {
    return { variables: {}, cookies: {}, updatedAt: new Date().toISOString() };
  }
}

/**
 * Delete a runtime variable
 */
export function deleteRuntimeVariable(varName: string): void {
  if (typeof window === 'undefined') return;
  try {
    const store = getRuntimeVariablesStore();
    delete store.variables[varName];
    store.updatedAt = new Date().toISOString();
    localStorage.setItem(LOCAL_VARIABLES_KEY, JSON.stringify(store));
  } catch (err) {
    console.error('Failed to delete runtime variable:', err);
  }
}

/**
 * Delete a runtime cookie
 */
export function deleteRuntimeCookie(cookieName: string): void {
  if (typeof window === 'undefined') return;
  try {
    const store = getRuntimeVariablesStore();
    delete store.cookies[cookieName];
    store.updatedAt = new Date().toISOString();
    localStorage.setItem(LOCAL_VARIABLES_KEY, JSON.stringify(store));
  } catch (err) {
    console.error('Failed to delete runtime cookie:', err);
  }
}

/**
 * Clear all runtime variables and cookies
 */
export function clearRuntimeData(): void {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(LOCAL_VARIABLES_KEY);
}
