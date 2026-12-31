// Real browser <-> Chrome Extension <-> Windows Python Native Messaging bridge client.
// Communicates via origin-verified content_bridge.js (window.postMessage) OR optional
// direct chrome.runtime.sendMessage(extensionId, ...) when configured.
// Never fakes or simulates success when the extension or Python agent is offline.

import type { BridgeActionResult, BridgeStatus } from '../types/jarvis';

const REQ_CHANNEL = 'JARVIS_BRIDGE_REQUEST';
const RES_CHANNEL = 'JARVIS_BRIDGE_RESPONSE';
const READY_CHANNEL = 'JARVIS_BRIDGE_READY';

interface ChromeRuntimeLike {
  sendMessage?: (
    extensionId: string,
    message: unknown,
    callback: (response: unknown) => void
  ) => void;
  lastError?: { message?: string };
}

function getChromeRuntime(): ChromeRuntimeLike | null {
  const win = window as unknown as { chrome?: { runtime?: ChromeRuntimeLike } };
  return win.chrome?.runtime ?? null;
}

class WindowsBridgeClient {
  private detectedExtensionId: string | null = null;
  private readyListeners = new Set<(extensionId: string) => void>();

  constructor() {
    if (typeof window !== 'undefined') {
      window.addEventListener('message', (event) => {
        if (event.source !== window || event.origin !== window.location.origin) return;
        const data = event.data;
        if (data?.channel === READY_CHANNEL && typeof data.extensionId === 'string') {
          this.detectedExtensionId = data.extensionId;
          this.readyListeners.forEach((cb) => cb(data.extensionId));
        }
      });
    }
  }

  public onExtensionReady(cb: (extensionId: string) => void): () => void {
    this.readyListeners.add(cb);
    if (this.detectedExtensionId) {
      cb(this.detectedExtensionId);
    }
    return () => {
      this.readyListeners.delete(cb);
    };
  }

  public getDetectedExtensionId(): string | null {
    return this.detectedExtensionId;
  }

  private sendViaPostMessage(
    action: string,
    args: Record<string, unknown>,
    confirmed: boolean,
    timeoutMs: number
  ): Promise<BridgeActionResult> {
    return new Promise((resolve) => {
      const requestId = `jreq-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      let settled = false;

      const finish = (result: BridgeActionResult) => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timer);
        window.removeEventListener('message', handler);
        resolve(result);
      };

      const handler = (event: MessageEvent) => {
        if (event.source !== window || event.origin !== window.location.origin) return;
        const data = event.data;
        if (data?.channel === RES_CHANNEL && data.requestId === requestId) {
          finish(
            (data.payload as BridgeActionResult) || {
              ok: false,
              status: 'invalid_response',
              error: 'Received empty response from Chrome extension.',
            }
          );
        }
      };

      const timer = window.setTimeout(() => {
        finish({
          ok: false,
          status: 'extension_not_installed',
          error:
            'Chrome extension did not respond. Install and load /windows-bridge/extension as an unpacked extension in Chrome, then reload this page.',
        });
      }, timeoutMs);

      window.addEventListener('message', handler);
      window.postMessage(
        {
          channel: REQ_CHANNEL,
          requestId,
          action,
          args,
          confirmed,
        },
        window.location.origin
      );
    });
  }

  private sendViaDirectRuntime(
    extensionId: string,
    action: string,
    args: Record<string, unknown>,
    confirmed: boolean,
    timeoutMs: number
  ): Promise<BridgeActionResult> {
    return new Promise((resolve) => {
      const runtime = getChromeRuntime();
      if (!runtime?.sendMessage) {
        resolve({
          ok: false,
          status: 'runtime_unavailable',
          error: 'chrome.runtime.sendMessage is unavailable in this browser context.',
        });
        return;
      }

      let settled = false;
      const timer = window.setTimeout(() => {
        if (settled) return;
        settled = true;
        resolve({
          ok: false,
          status: 'timeout',
          error: 'Timed out waiting for Chrome extension response.',
        });
      }, timeoutMs);

      try {
        runtime.sendMessage(
          extensionId,
          { action, args, confirmed },
          (response) => {
            if (settled) return;
            settled = true;
            window.clearTimeout(timer);
            if (runtime.lastError) {
              resolve({
                ok: false,
                status: 'extension_error',
                error: runtime.lastError.message || 'Direct extension call failed.',
              });
              return;
            }
            resolve(
              (response as BridgeActionResult) || {
                ok: false,
                status: 'invalid_response',
                error: 'Empty response from extension.',
              }
            );
          }
        );
      } catch (err) {
        if (settled) return;
        settled = true;
        window.clearTimeout(timer);
        resolve({
          ok: false,
          status: 'extension_error',
          error: err instanceof Error ? err.message : String(err),
        });
      }
    });
  }

  public async sendAction(
    action: string,
    args: Record<string, unknown> = {},
    options: { confirmed?: boolean; extensionId?: string; timeoutMs?: number } = {}
  ): Promise<BridgeActionResult> {
    const confirmed = Boolean(options.confirmed);
    const timeoutMs = options.timeoutMs ?? (action === 'whatsapp_send_message' ? 22000 : 8000);
    const extId = options.extensionId?.trim();

    if (extId && /^[a-p]{32}$/.test(extId) && getChromeRuntime()?.sendMessage) {
      const direct = await this.sendViaDirectRuntime(extId, action, args, confirmed, timeoutMs);
      if (direct.ok || direct.status !== 'runtime_unavailable') {
        return direct;
      }
    }

    return this.sendViaPostMessage(action, args, confirmed, timeoutMs);
  }

  public async ping(extensionId?: string): Promise<BridgeStatus> {
    const started = performance.now();
    const res = await this.sendAction('bridge_ping', {}, { extensionId, timeoutMs: 2600 });
    const latencyMs = Math.round(performance.now() - started);

    if (!res.ok) {
      return {
        extensionConnected: false,
        nativeHostConnected: false,
        extensionId: this.detectedExtensionId || extensionId || '',
        extensionVersion: '',
        nativeError: res.error || 'Extension not detected.',
        hostInfo: null,
        checkedAt: new Date().toLocaleTimeString('en-IN', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        }),
        latencyMs,
      };
    }

    const payload = res as BridgeActionResult & {
      extensionConnected?: boolean;
      nativeHostConnected?: boolean;
      extensionId?: string;
      extensionVersion?: string;
      nativeHost?: BridgeStatus['hostInfo'];
      nativeError?: string | null;
    };

    if (payload.extensionId) {
      this.detectedExtensionId = payload.extensionId;
    }

    return {
      extensionConnected: Boolean(payload.extensionConnected ?? true),
      nativeHostConnected: Boolean(payload.nativeHostConnected),
      extensionId: payload.extensionId || this.detectedExtensionId || extensionId || '',
      extensionVersion: payload.extensionVersion || '',
      nativeError: payload.nativeError || null,
      hostInfo: payload.nativeHost || null,
      checkedAt: new Date().toLocaleTimeString('en-IN', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      }),
      latencyMs,
    };
  }
}

export const windowsBridge = new WindowsBridgeClient();
