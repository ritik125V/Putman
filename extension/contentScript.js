// Putman API Helper - Content Bridge Script

(function () {
  // 1. Mark DOM for synchronous discovery by Putman Web UI
  document.documentElement.setAttribute('data-putman-extension', 'active');
  document.documentElement.setAttribute('data-putman-version', '1.0.0');

  // 2. Inject bridge variables and dispatch readiness event in page context
  try {
    const injectCode = `
      window.__PUTMAN_EXTENSION_ACTIVE__ = true;
      window.__PUTMAN_EXTENSION_VERSION__ = "1.0.0";
      try {
        window.dispatchEvent(new CustomEvent("putman:extension-ready", { detail: { version: "1.0.0" } }));
      } catch(e) {}
    `;
    const script = document.createElement('script');
    script.textContent = injectCode;
    (document.head || document.documentElement).appendChild(script);
    script.remove();
  } catch (err) {
    console.warn('[Putman Extension] Failed to inject page script:', err);
  }

  // 3. Bidirectional message bridge between Putman Web App and Extension Service Worker
  window.addEventListener('message', (event) => {
    if (event.source !== window || !event.data || event.data.source !== 'PUTMAN_WEB_APP') {
      return;
    }

    const { type, id, payload } = event.data;

    // Ping check
    if (type === 'PUTMAN_PING') {
      window.postMessage(
        {
          source: 'PUTMAN_EXTENSION',
          type: 'PUTMAN_PONG',
          version: '1.0.0',
          active: true,
        },
        '*'
      );
      return;
    }

    // Direct HTTP Request
    if (type === 'PUTMAN_HTTP_REQUEST') {
      chrome.runtime.sendMessage(
        {
          type: 'PUTMAN_HTTP_REQUEST',
          payload,
        },
        (response) => {
          window.postMessage(
            {
              source: 'PUTMAN_EXTENSION',
              type: 'PUTMAN_HTTP_RESPONSE',
              id,
              response,
            },
            '*'
          );
        }
      );
    }
  });
})();
