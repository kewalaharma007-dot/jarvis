// JARVIS Chrome Extension Bridge — Service Worker (Manifest V3)
// Connects ONLY authorized JARVIS web origins to Chrome browser APIs and the
// local Windows Python agent via Chrome Native Messaging (stdio, never public network).

const NATIVE_HOST_NAME = 'com.jarvis.windows_agent';

const ALLOWED_ORIGINS = new Set([
  'http://localhost:3000',
  'http://127.0.0.1:3000',
  'https://ais-dev-s7wme2bygho24zpltgpeir-910100197486.asia-southeast1.run.app',
  'https://ais-pre-s7wme2bygho24zpltgpeir-910100197486.asia-southeast1.run.app',
]);

const NATIVE_ACTIONS = new Set([
  'ping',
  'get_status',
  'open_application',
  'type_text',
  'press_shortcut',
  'scroll_page',
  'move_click_mouse',
  'switch_window',
  'take_screenshot',
]);

const EXTENSION_ACTIONS = new Set([
  'bridge_ping',
  'open_website',
  'search_google',
  'manage_browser_tabs',
  'navigate_browser',
  'interact_webpage',
  'whatsapp_open_chat',
  'whatsapp_send_message',
  'whatsapp_open_call',
]);

let lastActionReport = {
  action: 'none',
  ok: true,
  message: 'Bridge initialized.',
  timestamp: new Date().toISOString(),
};

function isAllowedSender(sender) {
  if (!sender) return false;
  // Messages from our own extension popup
  if (sender.id === chrome.runtime.id && !sender.url?.startsWith('http')) {
    return true;
  }
  if (!sender.url) return false;
  try {
    const origin = new URL(sender.url).origin;
    return ALLOWED_ORIGINS.has(origin);
  } catch {
    return false;
  }
}

function isSafeHttpUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) return false;
  try {
    const u = new URL(rawUrl.trim());
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}

function normalizePhone(phone) {
  if (typeof phone !== 'string') return '';
  return phone.replace(/[^\d]/g, '');
}

function recordAction(action, result) {
  lastActionReport = {
    action,
    ok: Boolean(result?.ok),
    message: result?.message || result?.error || '',
    timestamp: new Date().toISOString(),
  };
}

// Single-shot native messaging call (cleanest and most reliable in MV3 service workers)
function sendToNativeHost(action, args = {}, confirmed = false) {
  return new Promise((resolve) => {
    const payload = {
      id: `req-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      action,
      args,
      confirmed: Boolean(confirmed),
    };

    try {
      chrome.runtime.sendNativeMessage(NATIVE_HOST_NAME, payload, (response) => {
        const lastErr = chrome.runtime.lastError;
        if (lastErr) {
          resolve({
            ok: false,
            status: 'native_host_disconnected',
            error: lastErr.message || 'Could not reach local Windows Python agent.',
            message:
              'Chrome extension is active, but the Windows Python native host is not reachable. Run install_windows.ps1 and verify your Extension ID.',
          });
          return;
        }
        if (!response || typeof response !== 'object') {
          resolve({
            ok: false,
            status: 'invalid_native_response',
            error: 'Received empty or malformed response from local agent.',
          });
          return;
        }
        resolve(response);
      });
    } catch (err) {
      resolve({
        ok: false,
        status: 'native_host_error',
        error: err?.message || String(err),
      });
    }
  });
}

async function getActiveTab() {
  const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
  return tabs[0] || null;
}

async function findOrOpenWhatsAppTab(targetUrl) {
  const existing = await chrome.tabs.query({ url: 'https://web.whatsapp.com/*' });
  if (existing.length > 0 && existing[0].id) {
    const tab = existing[0];
    await chrome.tabs.update(tab.id, { active: true, url: targetUrl });
    if (tab.windowId) {
      await chrome.windows.update(tab.windowId, { focused: true });
    }
    return tab;
  }
  return await chrome.tabs.create({ url: targetUrl, active: true });
}

function waitForTabComplete(tabId, timeoutMs = 15000) {
  return new Promise((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      chrome.tabs.onUpdated.removeListener(listener);
      clearTimeout(timer);
      resolve();
    };
    const listener = (updatedId, changeInfo) => {
      if (updatedId === tabId && changeInfo.status === 'complete') {
        finish();
      }
    };
    const timer = setTimeout(finish, timeoutMs);
    chrome.tabs.onUpdated.addListener(listener);
  });
}

async function handleExtensionAction(action, args = {}, confirmed = false) {
  switch (action) {
    case 'bridge_ping': {
      const nativeStatus = await sendToNativeHost('ping', {}, false);
      return {
        ok: true,
        status: nativeStatus.ok ? 'connected' : 'extension_only',
        extensionConnected: true,
        extensionVersion: chrome.runtime.getManifest().version,
        extensionId: chrome.runtime.id,
        nativeHostConnected: Boolean(nativeStatus.ok),
        nativeHost: nativeStatus.ok ? nativeStatus.data : null,
        nativeError: nativeStatus.ok ? null : nativeStatus.error || nativeStatus.message,
        message: nativeStatus.ok
          ? 'Chrome extension and Windows Python agent are both connected.'
          : 'Chrome extension connected, but Windows Python native agent is disconnected.',
      };
    }

    case 'open_website': {
      const url = args.url;
      if (!isSafeHttpUrl(url)) {
        return { ok: false, status: 'invalid_url', error: 'Only http:// and https:// URLs are allowed.' };
      }
      const tab = await chrome.tabs.create({ url, active: true });
      return {
        ok: true,
        status: 'succeeded',
        message: `Opened ${args.label || url} in a new Chrome tab.`,
        data: { tabId: tab.id, url },
      };
    }

    case 'search_google': {
      const query = typeof args.query === 'string' ? args.query.trim() : '';
      if (!query) {
        return { ok: false, status: 'invalid_query', error: 'Search query is required.' };
      }
      const platform = args.platform === 'youtube' ? 'youtube' : 'google';
      const url =
        platform === 'youtube'
          ? `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`
          : `https://www.google.com/search?q=${encodeURIComponent(query)}`;
      const tab = await chrome.tabs.create({ url, active: true });
      return {
        ok: true,
        status: 'succeeded',
        message: `Opened ${platform === 'youtube' ? 'YouTube' : 'Google'} search for "${query}".`,
        data: { tabId: tab.id, url, platform, query },
      };
    }

    case 'manage_browser_tabs': {
      const sub = args.action;
      if (sub === 'list_tabs') {
        const tabs = await chrome.tabs.query({ currentWindow: true });
        return {
          ok: true,
          status: 'succeeded',
          message: `Found ${tabs.length} open tab(s) in current Chrome window.`,
          data: {
            tabs: tabs.map((t, index) => ({
              index,
              id: t.id,
              title: (t.title || '').slice(0, 80),
              url: (t.url || '').slice(0, 120),
              active: Boolean(t.active),
            })),
          },
        };
      }
      if (sub === 'new_tab') {
        const url = args.url && isSafeHttpUrl(args.url) ? args.url : 'chrome://newtab';
        const tab = await chrome.tabs.create({ url, active: true });
        return { ok: true, status: 'succeeded', message: 'Opened a new Chrome tab.', data: { tabId: tab.id, url } };
      }
      if (sub === 'close_tab') {
        const tabs = await chrome.tabs.query({ currentWindow: true });
        const target =
          typeof args.tabIndex === 'number' && tabs[args.tabIndex]
            ? tabs[args.tabIndex]
            : tabs.find((t) => t.active);
        if (!target?.id) return { ok: false, status: 'not_found', error: 'No matching tab found to close.' };
        await chrome.tabs.remove(target.id);
        return { ok: true, status: 'succeeded', message: `Closed tab "${target.title || 'Untitled'}".` };
      }
      if (sub === 'reload_tab') {
        const active = await getActiveTab();
        if (!active?.id) return { ok: false, status: 'not_found', error: 'No active tab.' };
        await chrome.tabs.reload(active.id);
        return { ok: true, status: 'succeeded', message: `Reloaded "${active.title || 'active tab'}".` };
      }
      if (sub === 'next_tab' || sub === 'prev_tab') {
        const tabs = await chrome.tabs.query({ currentWindow: true });
        if (tabs.length === 0) return { ok: false, status: 'not_found', error: 'No tabs available.' };
        const currentIdx = Math.max(0, tabs.findIndex((t) => t.active));
        const nextIdx =
          sub === 'next_tab'
            ? (currentIdx + 1) % tabs.length
            : (currentIdx - 1 + tabs.length) % tabs.length;
        await chrome.tabs.update(tabs[nextIdx].id, { active: true });
        return { ok: true, status: 'succeeded', message: `Switched to tab "${tabs[nextIdx].title || 'Untitled'}".` };
      }
      if (sub === 'switch_tab') {
        const tabs = await chrome.tabs.query({ currentWindow: true });
        const target = tabs[args.tabIndex ?? 0];
        if (!target?.id) return { ok: false, status: 'not_found', error: 'Tab index out of range.' };
        await chrome.tabs.update(target.id, { active: true });
        return { ok: true, status: 'succeeded', message: `Switched to tab "${target.title || 'Untitled'}".` };
      }
      return { ok: false, status: 'unsupported', error: `Unsupported tab action: ${sub}` };
    }

    case 'navigate_browser': {
      const active = await getActiveTab();
      if (!active?.id) return { ok: false, status: 'not_found', error: 'No active tab found.' };
      if (args.direction === 'back') {
        await chrome.tabs.goBack(active.id);
        return { ok: true, status: 'succeeded', message: 'Navigated back.' };
      }
      if (args.direction === 'forward') {
        await chrome.tabs.goForward(active.id);
        return { ok: true, status: 'succeeded', message: 'Navigated forward.' };
      }
      if (args.direction === 'refresh') {
        await chrome.tabs.reload(active.id);
        return { ok: true, status: 'succeeded', message: 'Refreshed the active page.' };
      }
      if (args.direction === 'url' && isSafeHttpUrl(args.url)) {
        await chrome.tabs.update(active.id, { url: args.url });
        return { ok: true, status: 'succeeded', message: `Navigated active tab to ${args.url}.` };
      }
      return { ok: false, status: 'invalid_args', error: 'Invalid navigation request.' };
    }

    case 'interact_webpage': {
      const active = await getActiveTab();
      if (!active?.id || !isSafeHttpUrl(active.url || '')) {
        return { ok: false, status: 'unsupported_page', error: 'Cannot interact with internal Chrome pages.' };
      }
      const [{ result }] = await chrome.scripting.executeScript({
        target: { tabId: active.id },
        args: [args.action, args.target || ''],
        func: (subAction, targetText) => {
          if (subAction === 'scroll_top') {
            window.scrollTo({ top: 0, behavior: 'smooth' });
            return { ok: true, message: 'Scrolled to the top of the page.' };
          }
          if (subAction === 'scroll_bottom') {
            window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });
            return { ok: true, message: 'Scrolled to the bottom of the page.' };
          }
          if (subAction === 'focus_search') {
            const input = document.querySelector(
              'input[type="search"], input[name="q"], input[name="search_query"], input[placeholder*="Search" i]'
            );
            if (!input) return { ok: false, error: 'No search input found on this page.' };
            input.focus();
            input.scrollIntoView({ behavior: 'smooth', block: 'center' });
            return { ok: true, message: 'Focused the search input.' };
          }
          if (subAction === 'page_summary') {
            const title = document.title;
            const headings = Array.from(document.querySelectorAll('h1, h2'))
              .slice(0, 6)
              .map((el) => (el.textContent || '').trim())
              .filter(Boolean);
            return {
              ok: true,
              message: `Page "${title}" analyzed.`,
              data: { title, url: location.href, headings },
            };
          }
          if (subAction === 'click_text') {
            const needle = String(targetText || '').toLowerCase();
            const candidates = Array.from(
              document.querySelectorAll('a, button, [role="button"], input[type="submit"]')
            );
            const match = candidates.find((el) =>
              (el.textContent || el.getAttribute('aria-label') || '').toLowerCase().includes(needle)
            );
            if (!match) return { ok: false, error: `No clickable element matching "${targetText}" found.` };
            match.click();
            return { ok: true, message: `Clicked "${targetText}".` };
          }
          return { ok: false, error: 'Unsupported webpage interaction.' };
        },
      });
      return result?.ok
        ? { ok: true, status: 'succeeded', message: result.message, data: result.data }
        : { ok: false, status: 'failed', error: result?.error || 'Webpage interaction failed.' };
    }

    case 'whatsapp_open_chat': {
      const phone = normalizePhone(args.phone);
      const draft = typeof args.draftMessage === 'string' ? args.draftMessage.trim() : '';
      const url = phone
        ? `https://web.whatsapp.com/send?phone=${encodeURIComponent(phone)}${
            draft ? `&text=${encodeURIComponent(draft)}` : ''
          }`
        : 'https://web.whatsapp.com/';
      const tab = await findOrOpenWhatsAppTab(url);
      return {
        ok: true,
        status: 'succeeded',
        message: phone
          ? `Opened WhatsApp Web conversation for ${args.contact}${draft ? ' with draft message prepared (not sent).' : '.'}`
          : `Opened WhatsApp Web because no valid phone number was saved for ${args.contact}. Please pick the contact manually.`,
        data: { tabId: tab.id, contact: args.contact, hasPhone: Boolean(phone), draftPrepared: Boolean(draft) },
      };
    }

    case 'whatsapp_send_message': {
      if (!confirmed) {
        return {
          ok: false,
          status: 'confirmation_required',
          error: 'Sending a WhatsApp message requires explicit user confirmation.',
        };
      }
      const phone = normalizePhone(args.phone);
      const msg = typeof args.message === 'string' ? args.message.trim() : '';
      if (!phone || !msg) {
        return {
          ok: false,
          status: 'missing_phone_or_message',
          error: 'A valid saved phone number and message text are required to open and send via WhatsApp Web.',
        };
      }
      const url = `https://web.whatsapp.com/send?phone=${encodeURIComponent(phone)}&text=${encodeURIComponent(msg)}`;
      const tab = await findOrOpenWhatsAppTab(url);
      await waitForTabComplete(tab.id, 14000);

      // Attempt to click the WhatsApp Web Send button cleanly once loaded; report honestly!
      const [{ result }] = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: () => {
          return new Promise((resolve) => {
            let attempts = 0;
            const check = () => {
              attempts += 1;
              const sendBtn =
                document.querySelector('button[aria-label="Send"]') ||
                document.querySelector('span[data-icon="send"]')?.closest('button');
              if (sendBtn) {
                sendBtn.click();
                resolve({
                  ok: true,
                  status: 'sent_clicked',
                  message: 'WhatsApp Web Send button was triggered for the prepared message.',
                });
                return;
              }
              if (attempts >= 16) {
                resolve({
                  ok: false,
                  status: 'draft_ready_manual_send',
                  error:
                    'WhatsApp Web opened with your message pre-filled, but the Send button did not appear in time (ensure WhatsApp Web is logged in). Please press Send manually.',
                });
                return;
              }
              setTimeout(check, 750);
            };
            check();
          });
        },
      });
      return result;
    }

    case 'whatsapp_open_call': {
      const phone = normalizePhone(args.phone);
      const url = phone
        ? `https://web.whatsapp.com/send?phone=${encodeURIComponent(phone)}`
        : 'https://web.whatsapp.com/';
      const tab = await findOrOpenWhatsAppTab(url);
      return {
        ok: true,
        status: 'call_interface_opened',
        message:
          `Opened WhatsApp Web ${phone ? `chat for ${args.contact}` : ''} so you can initiate the call manually. ` +
          'Note: WhatsApp Web does not support automated voice calls from extensions, so no call has been placed or completed.',
        data: { tabId: tab.id, contact: args.contact, callCompleted: false, interfaceOpened: true },
      };
    }

    default:
      return { ok: false, status: 'unsupported', error: `Action "${action}" is not allowed.` };
  }
}

async function dispatchRequest(message, sender) {
  if (!isAllowedSender(sender)) {
    return {
      ok: false,
      status: 'unauthorized_origin',
      error: 'Sender origin is not authorized to control the JARVIS PC bridge.',
    };
  }

  const action = message?.action;
  const args = message?.args && typeof message.args === 'object' ? message.args : {};
  const confirmed = Boolean(message?.confirmed);

  if (!action || typeof action !== 'string') {
    return { ok: false, status: 'invalid_request', error: 'Missing action name.' };
  }

  if (action === 'get_last_action') {
    return { ok: true, data: lastActionReport, extensionId: chrome.runtime.id };
  }

  let result;
  if (EXTENSION_ACTIONS.has(action)) {
    try {
      result = await handleExtensionAction(action, args, confirmed);
    } catch (err) {
      result = {
        ok: false,
        status: 'extension_error',
        error: err?.message || String(err),
      };
    }
  } else if (NATIVE_ACTIONS.has(action)) {
    result = await sendToNativeHost(action, args, confirmed);
  } else {
    result = {
      ok: false,
      status: 'not_allowlisted',
      error: `Action "${action}" is blocked by the extension allowlist.`,
    };
  }

  if (action !== 'bridge_ping' && action !== 'ping') {
    recordAction(action, result);
  }
  return result;
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  dispatchRequest(message, sender).then(sendResponse);
  return true; // keep channel open for async response
});

chrome.runtime.onMessageExternal.addListener((message, sender, sendResponse) => {
  dispatchRequest(message, sender).then(sendResponse);
  return true;
});
