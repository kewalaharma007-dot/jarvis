import { useEffect } from 'react';
import { CheckCheck, Lock, X } from 'lucide-react';
import { jarvisAudio } from '../utils/audio';
import type { SimulatedChatState } from '../types/jarvis';

interface WhatsAppChatModalProps {
  chat: SimulatedChatState;
  onClose: () => void;
}

export function WhatsAppChatModal({ chat, onClose }: WhatsAppChatModalProps) {
  const timeNow = new Date().toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
  });

  useEffect(() => {
    jarvisAudio.playMessageSent();
    const timer = window.setTimeout(onClose, 5500);
    return () => window.clearTimeout(timer);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`WhatsApp message sent to ${chat.contact}`}
    >
      <div className="w-full max-w-[400px] rounded-xl overflow-hidden border border-[#2a3942] bg-[#0b141a] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 bg-[#202c33] border-b border-[#2a3942]">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-[#00a884]/25 border border-[#00a884] flex items-center justify-center font-semibold text-[#e9edef]">
              {chat.contact.charAt(0).toUpperCase()}
            </div>
            <div>
              <div className="text-sm font-semibold text-[#e9edef] leading-tight">
                {chat.contact}
              </div>
              <div className="text-[11px] text-[#00a884]">online</div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close WhatsApp chat"
            className="p-1.5 rounded hover:bg-[#2a3942] text-[#aebac1] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Message Area */}
        <div className="p-5 min-h-[200px] flex flex-col justify-between bg-[#0b141a]">
          <div className="flex items-center justify-center gap-1.5 text-[10px] text-[#aebac1] bg-[#182229] rounded-md px-3 py-1.5 mx-auto mb-6">
            <Lock className="w-3 h-3 text-[#ffd279]" />
            <span>Messages are end-to-end encrypted</span>
          </div>

          <div className="flex justify-end">
            <div className="max-w-[85%] rounded-lg rounded-tr-none bg-[#005c4b] text-[#e9edef] px-3.5 py-2 shadow">
              <p className="text-sm leading-relaxed">{chat.message}</p>
              <div className="flex items-center justify-end gap-1 mt-1">
                <span className="text-[10px] text-[#aebac1]">{timeNow}</span>
                <CheckCheck className="w-3.5 h-3.5 text-[#53bdeb]" />
              </div>
            </div>
          </div>

          <p className="text-center text-[11px] text-[#8696a0] mt-6">
            Sent by JARVIS · Auto-closing shortly
          </p>
        </div>
      </div>
    </div>
  );
}
