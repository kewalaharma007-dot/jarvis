import { useEffect, useState } from 'react';
import {
  X,
  RefreshCw,
  ShieldCheck,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Copy,
  FileCode2,
  Monitor,
  Terminal,
} from 'lucide-react';
import type {
  ActionExecutionRecord,
  BridgePermissions,
  BridgeStatus,
} from '../types/jarvis';

interface BridgeStatusModalProps {
  status: BridgeStatus;
  checking: boolean;
  extensionId: string;
  permissions: BridgePermissions;
  actionHistory: ActionExecutionRecord[];
  onExtensionIdChange: (id: string) => void;
  onPermissionsChange: (next: BridgePermissions) => void;
  onRefreshStatus: () => void;
  onClose: () => void;
}

const PERMISSION_ITEMS: {
  key: keyof BridgePermissions;
  label: string;
  desc: string;
}[] = [
  { key: 'apps', label: 'Application Control', desc: 'Open allowlisted Windows apps (Chrome, Notepad, Calculator, Explorer, etc.)' },
  { key: 'input', label: 'Keyboard & Mouse', desc: 'Type text, press safe shortcuts, scroll, move/click mouse, switch windows' },
  { key: 'browser', label: 'Browser Control', desc: 'Open URLs, search Google, manage Chrome tabs, navigate pages' },
  { key: 'whatsapp', label: 'WhatsApp Control', desc: 'Open chats, prepare drafts, confirm-to-send messages, open calling interface' },
  { key: 'screenshot', label: 'Screenshots (Always Confirm)', desc: 'Capture desktop screenshots saved locally after HUD confirmation' },
];

export function BridgeStatusModal({
  status,
  checking,
  extensionId,
  permissions,
  actionHistory,
  onExtensionIdChange,
  onPermissionsChange,
  onRefreshStatus,
  onClose,
}: BridgeStatusModalProps) {
  const [tab, setTab] = useState<'status' | 'permissions' | 'log' | 'files'>('status');
  const [bridgeFiles, setBridgeFiles] = useState<string[]>([]);
  const [selectedFile, setSelectedFile] = useState<string>('');
  const [fileContent, setFileContent] = useState<string>('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (tab !== 'files' || bridgeFiles.length > 0) return;
    fetch('/api/bridge/files')
      .then((r) => r.json())
      .then((data: { files?: string[] }) => {
        if (Array.isArray(data.files) && data.files.length > 0) {
          setBridgeFiles(data.files);
          setSelectedFile(data.files[0]);
        }
      })
      .catch(() => {});
  }, [tab, bridgeFiles.length]);

  useEffect(() => {
    if (!selectedFile) return;
    fetch(`/api/bridge/file?path=${encodeURIComponent(selectedFile)}`)
      .then((r) => r.json())
      .then((data: { content?: string }) => {
        setFileContent(data.content || '');
      })
      .catch(() => setFileContent('Unable to load file preview.'));
  }, [selectedFile]);

  const handleCopyFile = () => {
    if (!fileContent) return;
    navigator.clipboard.writeText(fileContent).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Windows PC Control Bridge"
    >
      <div className="w-full max-w-2xl max-h-[88vh] flex flex-col hud-panel hud-corners rounded-md border border-cyan-400/50 overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-cyan-500/25 shrink-0">
          <div className="flex items-center gap-2.5">
            <Monitor className="w-5 h-5 text-cyan-300" />
            <div>
              <h2 className="font-display text-sm sm:text-base font-bold tracking-[0.2em] text-cyan-100">
                WINDOWS PC BRIDGE
              </h2>
              <p className="font-mono-hud text-[10px] text-cyan-400/75">
                Chrome Extension · Native Messaging · Python Agent (Zero Public Port)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close bridge panel"
            className="p-1.5 rounded border border-cyan-500/30 text-cyan-300 hover:border-emerald-400 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-1 px-5 py-2 border-b border-cyan-500/20 bg-black/40 shrink-0 overflow-x-auto">
          {([
            ['status', 'STATUS'],
            ['permissions', 'PERMISSIONS'],
            ['log', `ACTION LOG (${actionHistory.length})`],
            ['files', 'INSTALL FILES'],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`px-3 py-1.5 rounded font-display text-[11px] tracking-wider whitespace-nowrap cursor-pointer transition-colors ${
                tab === key
                  ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/55'
                  : 'text-cyan-300/70 hover:text-cyan-100 border border-transparent'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto hud-scroll p-5 space-y-4">
          {tab === 'status' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded border border-cyan-500/25 bg-black/55 p-3.5">
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="font-mono-hud text-xs text-cyan-300/80">
                      Chrome Extension
                    </span>
                    {status.extensionConnected ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    ) : (
                      <XCircle className="w-4 h-4 text-rose-400" />
                    )}
                  </div>
                  <div
                    className={`font-display text-sm font-bold tracking-wider ${
                      status.extensionConnected ? 'text-emerald-300' : 'text-rose-300'
                    }`}
                  >
                    {status.extensionConnected ? 'CONNECTED' : 'NOT DETECTED'}
                  </div>
                  <p className="font-mono-hud text-[10px] text-cyan-400/70 mt-1 break-all">
                    {status.extensionConnected
                      ? `v${status.extensionVersion || '1.0.0'} · ID: ${status.extensionId}`
                      : 'Load /windows-bridge/extension as unpacked in chrome://extensions'}
                  </p>
                </div>

                <div className="rounded border border-cyan-500/25 bg-black/55 p-3.5">
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="font-mono-hud text-xs text-cyan-300/80">
                      Python Native Agent
                    </span>
                    {status.nativeHostConnected ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 text-amber-300" />
                    )}
                  </div>
                  <div
                    className={`font-display text-sm font-bold tracking-wider ${
                      status.nativeHostConnected ? 'text-emerald-300' : 'text-amber-300'
                    }`}
                  >
                    {status.nativeHostConnected ? 'LINKED' : 'DISCONNECTED'}
                  </div>
                  <p className="font-mono-hud text-[10px] text-cyan-400/70 mt-1">
                    {status.nativeHostConnected && status.hostInfo
                      ? `Python ${status.hostInfo.python} · ${status.hostInfo.os} · ${status.hostInfo.screen}`
                      : status.nativeError || 'Run install_windows.ps1 on Windows'}
                  </p>
                </div>
              </div>

              {status.nativeHostConnected && status.hostInfo?.capabilities && (
                <div className="rounded border border-emerald-500/30 bg-emerald-950/20 px-3.5 py-2.5 flex flex-wrap items-center gap-3 text-xs font-mono-hud">
                  <span className="text-emerald-200">Capabilities:</span>
                  <span className={status.hostInfo.capabilities.pyautogui ? 'text-emerald-300' : 'text-rose-300'}>
                    pyautogui {status.hostInfo.capabilities.pyautogui ? 'OK' : 'MISSING'}
                  </span>
                  <span className={status.hostInfo.capabilities.pillow ? 'text-emerald-300' : 'text-rose-300'}>
                    Pillow {status.hostInfo.capabilities.pillow ? 'OK' : 'MISSING'}
                  </span>
                  <span className={status.hostInfo.capabilities.pygetwindow ? 'text-emerald-300' : 'text-rose-300'}>
                    pygetwindow {status.hostInfo.capabilities.pygetwindow ? 'OK' : 'MISSING'}
                  </span>
                </div>
              )}

              <div className="rounded border border-cyan-500/20 bg-black/50 p-3.5 space-y-2">
                <label
                  htmlFor="jarvis-ext-id"
                  className="block font-mono-hud text-[11px] text-cyan-300/85"
                >
                  OPTIONAL: DIRECT CHROME EXTENSION ID (32 CHARS)
                </label>
                <div className="flex gap-2">
                  <input
                    id="jarvis-ext-id"
                    type="text"
                    value={extensionId}
                    onChange={(e) => onExtensionIdChange(e.target.value.trim())}
                    placeholder="Auto-detected via content bridge..."
                    className="flex-1 min-w-0 rounded border border-cyan-500/35 bg-black/75 px-3 py-1.5 font-mono-hud text-xs text-cyan-50 placeholder:text-cyan-500/40 focus:outline-none focus:border-emerald-400"
                  />
                  <button
                    type="button"
                    onClick={onRefreshStatus}
                    disabled={checking}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded bg-emerald-400 hover:bg-emerald-300 disabled:bg-emerald-800 text-black font-display text-xs font-bold tracking-wider cursor-pointer shrink-0"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${checking ? 'animate-spin' : ''}`} />
                    {checking ? 'PINGING...' : 'TEST LINK'}
                  </button>
                </div>
                <p className="text-[11px] text-cyan-400/65">
                  Last checked: {status.checkedAt || 'Never'}
                  {status.latencyMs > 0 ? ` · ${status.latencyMs} ms` : ''}
                </p>
              </div>

              <div className="rounded border border-cyan-500/20 bg-black/45 p-3.5 text-xs text-cyan-100/85 space-y-1.5">
                <div className="flex items-center gap-1.5 font-display text-[11px] tracking-wider text-emerald-300">
                  <Terminal className="w-3.5 h-3.5" />
                  QUICK WINDOWS SETUP
                </div>
                <ol className="list-decimal list-inside space-y-1 text-cyan-200/85">
                  <li>Open <span className="font-mono-hud text-cyan-100">chrome://extensions</span>, enable Developer Mode, and click Load Unpacked on <span className="font-mono-hud text-cyan-100">windows-bridge/extension</span>.</li>
                  <li>Copy your 32-character Extension ID from the extension card or popup.</li>
                  <li>Run <span className="font-mono-hud text-emerald-300">.\install_windows.ps1 -ExtensionId YOUR_ID</span> inside <span className="font-mono-hud text-cyan-100">windows-bridge/native-host</span>.</li>
                  <li>Refresh this tab and click <span className="font-semibold text-emerald-300">TEST LINK</span>.</li>
                </ol>
              </div>
            </>
          )}

          {tab === 'permissions' && (
            <div className="space-y-2.5">
              <div className="flex items-center gap-2 text-xs text-emerald-200/90 mb-1">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                <span>Disabled permissions block Gemini tool execution immediately.</span>
              </div>
              {PERMISSION_ITEMS.map((item) => {
                const enabled = permissions[item.key];
                return (
                  <div
                    key={item.key}
                    className="flex items-center justify-between gap-4 rounded border border-cyan-500/22 bg-black/50 px-3.5 py-2.5"
                  >
                    <div>
                      <div className="text-sm font-semibold text-cyan-50">
                        {item.label}
                      </div>
                      <div className="text-xs text-cyan-400/65">{item.desc}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        onPermissionsChange({
                          ...permissions,
                          [item.key]: !enabled,
                        })
                      }
                      className={`px-3 py-1 rounded font-mono-hud text-xs font-bold border cursor-pointer shrink-0 ${
                        enabled
                          ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-300'
                          : 'bg-black/60 border-cyan-500/25 text-cyan-400/60'
                      }`}
                    >
                      {enabled ? 'ALLOWED' : 'BLOCKED'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'log' && (
            <div className="space-y-2">
              {actionHistory.length === 0 ? (
                <p className="text-xs text-cyan-400/60 text-center py-8">
                  No PC or browser actions executed yet. Every real execution result will appear here honestly.
                </p>
              ) : (
                actionHistory.map((entry) => (
                  <div
                    key={entry.id}
                    className={`rounded border px-3.5 py-2.5 text-xs ${
                      entry.ok
                        ? 'border-emerald-500/35 bg-emerald-950/20'
                        : 'border-rose-500/40 bg-rose-950/20'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="inline-flex items-center gap-1.5 font-mono-hud font-semibold text-cyan-50">
                        {entry.ok ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                        ) : (
                          <XCircle className="w-3.5 h-3.5 text-rose-400" />
                        )}
                        {entry.action}
                      </span>
                      <span className="font-mono-hud text-[10px] text-cyan-400/70">
                        {entry.status.toUpperCase()} · {entry.timestamp}
                      </span>
                    </div>
                    <p className="text-cyan-100/90 leading-relaxed">{entry.summary}</p>
                    {entry.thumbnailDataUrl && (
                      <img
                        src={entry.thumbnailDataUrl}
                        alt="Captured Windows screenshot preview"
                        className="mt-2 rounded border border-cyan-500/30 max-h-44 object-contain"
                      />
                    )}
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'files' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-1.5">
                {bridgeFiles.map((file) => (
                  <button
                    key={file}
                    type="button"
                    onClick={() => setSelectedFile(file)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-mono-hud border cursor-pointer ${
                      selectedFile === file
                        ? 'border-emerald-400/60 bg-emerald-500/18 text-emerald-200'
                        : 'border-cyan-500/20 bg-black/50 text-cyan-300/75 hover:border-cyan-400/45'
                    }`}
                  >
                    <FileCode2 className="w-3 h-3" />
                    {file.split('/').pop()}
                  </button>
                ))}
              </div>
              {selectedFile && (
                <div className="rounded border border-cyan-500/25 bg-black/75 overflow-hidden">
                  <div className="flex items-center justify-between px-3 py-1.5 border-b border-cyan-500/20 bg-cyan-950/30">
                    <span className="font-mono-hud text-[11px] text-cyan-200">
                      windows-bridge/{selectedFile}
                    </span>
                    <button
                      type="button"
                      onClick={handleCopyFile}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-mono-hud border border-cyan-500/35 text-cyan-200 hover:border-emerald-400 cursor-pointer"
                    >
                      <Copy className="w-3 h-3" />
                      {copied ? 'COPIED' : 'COPY'}
                    </button>
                  </div>
                  <pre className="p-3 text-[11px] font-mono-hud text-emerald-100/90 overflow-x-auto max-h-[300px] hud-scroll leading-relaxed">
                    {fileContent}
                  </pre>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
