// Putman API Helper - Background Service Worker (Manifest V3)

chrome.runtime.onInstalled.addListener(() => {
  console.log('[Putman Extension] Service Worker installed and ready.');
  chrome.action.setBadgeText({ text: 'ON' });
  chrome.action.setBadgeBackgroundColor({ color: '#FF6C37' });
});

chrome.runtime.onMessage.addListener((request, _sender, sendResponse) => {
  if (!request) return false;

  if (request.type === 'PUTMAN_PING') {
    sendResponse({ ok: true, version: '1.0.0', active: true });
    return false;
  }

  if (request.type === 'PUTMAN_HTTP_REQUEST') {
    executeProxyRequest(request.payload)
      .then((data) => sendResponse({ ok: true, data }))
      .catch((err) =>
        sendResponse({
          ok: false,
          error: err.message || 'Request failed inside extension',
        })
      );
    return true; // Keep message channel open for async response
  }

  return false;
});

async function executeProxyRequest({
  url,
  method = 'GET',
  headers = {},
  body,
  timeoutMs = 30000,
}) {
  const start = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const cleanMethod = (method || 'GET').toUpperCase();
    const hasBody = body && cleanMethod !== 'GET' && cleanMethod !== 'HEAD';

    const resp = await fetch(url, {
      method: cleanMethod,
      headers: headers || {},
      body: hasBody ? body : undefined,
      signal: controller.signal,
    });

    clearTimeout(timer);
    const latencyMs = Date.now() - start;

    const respHeaders = {};
    resp.headers.forEach((val, key) => {
      respHeaders[key] = val;
    });

    const responseText = await resp.text();

    return {
      status: resp.status,
      statusText: resp.statusText,
      headers: respHeaders,
      body: responseText,
      latencyMs,
    };
  } catch (err) {
    clearTimeout(timer);
    throw err;
  }
}
