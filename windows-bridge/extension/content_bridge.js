// JARVIS Content Bridge — safely relays messages between the authorized JARVIS web page
// and the extension service worker using origin-verified window.postMessage.

const REQ_CHANNEL = 'JARVIS_BRIDGE_REQUEST';
const RES_CHANNEL = 'JARVIS_BRIDGE_RESPONSE';
const READY_CHANNEL = 'JARVIS_BRIDGE_READY';

// Announce extension availability to the JARVIS page without exposing secrets
window.postMessage(
  {
    channel: READY_CHANNEL,
    extensionId: chrome.runtime.id,
    version: chrome.runtime.getManifest().version,
  },
  window.location.origin
);

window.addEventListener('message', (event) => {
  // Strictly accept only same-window, same-origin messages
  if (event.source !== window || event.origin !== window.location.origin) return;
  const data = event.data;
  if (!data || data.channel !== REQ_CHANNEL || typeof data.requestId !== 'string') return;

  try {
    chrome.runtime.sendMessage(
      {
        action: data.action,
        args: data.args || {},
        confirmed: Boolean(data.confirmed),
      },
      (response) => {
        const lastErr = chrome.runtime.lastError;
        window.postMessage(
          {
            channel: RES_CHANNEL,
            requestId: data.requestId,
            payload: lastErr
              ? {
                  ok: false,
                  status: 'extension_error',
                  error: lastErr.message || 'Extension communication failed.',
                }
              : response,
          },
          window.location.origin
        );
      }
    );
  } catch (err) {
    window.postMessage(
      {
        channel: RES_CHANNEL,
        requestId: data.requestId,
        payload: {
          ok: false,
          status: 'extension_error',
          error: err?.message || String(err),
        },
      },
      window.location.origin
    );
  }
});
