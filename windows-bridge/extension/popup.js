const extIdEl = document.getElementById('ext-id');
const hostStatusEl = document.getElementById('host-status');
const hostDetailEl = document.getElementById('host-detail');
const lastActionEl = document.getElementById('last-action');
const copyBtn = document.getElementById('copy-id');
const retestBtn = document.getElementById('retest');

extIdEl.textContent = chrome.runtime.id;

function runDiagnostics() {
  hostStatusEl.textContent = 'CHECKING...';
  hostStatusEl.className = 'warn';
  hostDetailEl.textContent = '';

  chrome.runtime.sendMessage({ action: 'bridge_ping' }, (res) => {
    if (!res || chrome.runtime.lastError) {
      hostStatusEl.textContent = 'ERROR';
      hostStatusEl.className = 'err';
      hostDetailEl.textContent = chrome.runtime.lastError?.message || 'Service worker error.';
      return;
    }
    if (res.nativeHostConnected) {
      hostStatusEl.textContent = 'CONNECTED';
      hostStatusEl.className = 'ok';
      const info = res.nativeHost || {};
      hostDetailEl.textContent = `Python ${info.python || '?'} · ${info.os || 'Windows'} · ${info.screen || ''}`;
    } else {
      hostStatusEl.textContent = 'DISCONNECTED';
      hostStatusEl.className = 'err';
      hostDetailEl.textContent = res.nativeError || 'Run install_windows.ps1 to register native host.';
    }
  });

  chrome.runtime.sendMessage({ action: 'get_last_action' }, (res) => {
    if (res?.data) {
      const a = res.data;
      lastActionEl.textContent = `${a.ok ? 'OK' : 'FAIL'} · ${a.action} — ${a.message || ''}`;
    }
  });
}

copyBtn.addEventListener('click', () => {
  navigator.clipboard.writeText(chrome.runtime.id).then(() => {
    copyBtn.textContent = 'Copied!';
    setTimeout(() => {
      copyBtn.textContent = 'Copy Extension ID';
    }, 1500);
  });
});

retestBtn.addEventListener('click', runDiagnostics);
runDiagnostics();
