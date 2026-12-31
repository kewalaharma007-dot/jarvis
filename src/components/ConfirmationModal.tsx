import { PhoneCall, ShieldCheck, MessageSquare, ExternalLink, Camera } from 'lucide-react';
import type { PendingConfirmation } from '../types/jarvis';

interface ConfirmationModalProps {
  confirmation: PendingConfirmation;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmationModal({
  confirmation,
  onConfirm,
  onCancel,
}: ConfirmationModalProps) {
  const Icon =
    confirmation.type === 'make_call' || confirmation.type === 'whatsapp_open_call'
      ? PhoneCall
      : confirmation.type === 'set_screening'
        ? ShieldCheck
        : confirmation.type === 'send_message' || confirmation.type === 'whatsapp_send_message'
          ? MessageSquare
          : confirmation.type === 'take_screenshot'
            ? Camera
            : ExternalLink;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="hud-confirm-title"
    >
      <div className="w-full max-w-md hud-panel hud-panel-emerald hud-corners rounded-md p-6 border border-emerald-400/60">
        <div className="flex items-start gap-3 mb-4">
          <div className="w-10 h-10 rounded-full border border-emerald-400/60 bg-emerald-500/15 flex items-center justify-center shrink-0">
            <Icon className="w-5 h-5 text-emerald-300" />
          </div>
          <div>
            <p className="font-mono-hud text-[10px] tracking-[0.22em] text-cyan-300/80 mb-0.5">
              AUTHORIZATION REQUIRED
            </p>
            <h2
              id="hud-confirm-title"
              className="font-display text-base sm:text-lg font-semibold text-emerald-100 leading-snug"
            >
              {confirmation.title}
            </h2>
          </div>
        </div>

        <div className="space-y-2.5 mb-6 rounded border border-cyan-500/25 bg-black/60 p-4 text-sm">
          {confirmation.contact && (
            <div className="flex items-start justify-between gap-4">
              <span className="font-mono-hud text-xs text-cyan-400/80 shrink-0">
                Contact:
              </span>
              <span className="font-semibold text-cyan-50 text-right">
                {confirmation.contact}
              </span>
            </div>
          )}

          {confirmation.instruction && (
            <div className="pt-2 border-t border-cyan-500/15">
              <div className="font-mono-hud text-[11px] text-cyan-400/80 mb-1">
                {confirmation.type === 'make_call' || confirmation.type === 'whatsapp_open_call'
                  ? 'Call instructions (exact):'
                  : 'Message:'}
              </div>
              <p className="text-emerald-200 font-medium leading-relaxed">
                {confirmation.instruction}
              </p>
            </div>
          )}

          {confirmation.detail && (
            <p className="text-cyan-100/90 text-xs leading-relaxed pt-1">
              {confirmation.detail}
            </p>
          )}

          {confirmation.type === 'set_screening' && (
            <div className="flex items-center justify-between gap-4">
              <span className="font-mono-hud text-xs text-cyan-400/80">
                Screening mode:
              </span>
              <span
                className={`font-mono-hud text-xs font-bold ${
                  confirmation.screeningTarget
                    ? 'text-emerald-300'
                    : 'text-amber-300'
                }`}
              >
                {confirmation.screeningTarget ? 'TURN ON' : 'TURN OFF'}
              </span>
            </div>
          )}

          {confirmation.type === 'open_website' && confirmation.url && (
            <div>
              <div className="font-mono-hud text-[11px] text-cyan-400/80 mb-1">
                Destination:
              </div>
              <p className="text-cyan-200 font-mono-hud text-xs break-all">
                {confirmation.url}
              </p>
            </div>
          )}
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onConfirm}
            className="flex-1 py-2.5 px-4 rounded font-display text-xs sm:text-sm font-bold tracking-[0.16em] text-black bg-emerald-400 hover:bg-emerald-300 transition-colors cursor-pointer hud-glow-green"
          >
            CONFIRM
          </button>
          <button
            type="button"
            onClick={onCancel}
            className="flex-1 py-2.5 px-4 rounded font-display text-xs sm:text-sm font-semibold tracking-[0.16em] text-cyan-200 border border-cyan-500/40 bg-black/60 hover:border-rose-400/70 hover:text-rose-200 transition-colors cursor-pointer"
          >
            CANCEL
          </button>
        </div>
      </div>
    </div>
  );
}
