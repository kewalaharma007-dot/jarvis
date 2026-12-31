import { useState } from 'react';
import { X } from 'lucide-react';
import type { TaskPriority } from '../types/jarvis';

interface QuickInputModalProps {
  mode: 'call' | 'message' | 'task';
  initialContact?: string;
  contacts: string[];
  onSubmitCall: (contact: string, instruction: string) => void;
  onSubmitMessage: (contact: string, message: string) => void;
  onSubmitTask: (title: string, priority: TaskPriority) => void;
  onClose: () => void;
}

export function QuickInputModal({
  mode,
  initialContact = 'Mummy',
  contacts,
  onSubmitCall,
  onSubmitMessage,
  onSubmitTask,
  onClose,
}: QuickInputModalProps) {
  const [contact, setContact] = useState(initialContact);
  const [text, setText] = useState(
    mode === 'call'
      ? "I'll be skipping dinner tonight"
      : mode === 'message'
        ? 'I will reach in 10 minutes'
        : ''
  );
  const [priority, setPriority] = useState<TaskPriority>('medium');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (mode === 'call') {
      if (!contact.trim() || !text.trim()) return;
      onSubmitCall(contact.trim(), text.trim());
    } else if (mode === 'message') {
      if (!contact.trim() || !text.trim()) return;
      onSubmitMessage(contact.trim(), text.trim());
    } else {
      if (!text.trim()) return;
      onSubmitTask(text.trim(), priority);
    }
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md hud-panel hud-corners rounded-md p-6 border border-cyan-400/50 space-y-4"
      >
        <div className="flex items-center justify-between">
          <h2 className="font-display text-sm font-bold tracking-[0.2em] text-cyan-200">
            {mode === 'call'
              ? 'WHATSAPP CALL'
              : mode === 'message'
                ? 'SEND WHATSAPP MESSAGE'
                : 'NEW TASK'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded border border-cyan-500/30 text-cyan-300 hover:border-emerald-400 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {mode !== 'task' && (
          <div>
            <label className="block font-mono-hud text-[11px] text-cyan-300/80 mb-1">
              CONTACT
            </label>
            <input
              type="text"
              list="jarvis-contacts-list"
              value={contact}
              onChange={(e) => setContact(e.target.value)}
              required
              className="w-full rounded border border-cyan-500/35 bg-black/70 px-3 py-2 text-sm text-cyan-50 focus:outline-none focus:border-emerald-400"
            />
            <datalist id="jarvis-contacts-list">
              {contacts.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </div>
        )}

        <div>
          <label className="block font-mono-hud text-[11px] text-cyan-300/80 mb-1">
            {mode === 'call'
              ? 'CALL INSTRUCTIONS (EXACT)'
              : mode === 'message'
                ? 'MESSAGE'
                : 'TASK TITLE'}
          </label>
          <textarea
            rows={mode === 'task' ? 2 : 3}
            value={text}
            onChange={(e) => setText(e.target.value)}
            required
            placeholder={
              mode === 'task'
                ? 'Buy groceries...'
                : 'What should Jarvis say?'
            }
            className="w-full rounded border border-cyan-500/35 bg-black/70 px-3 py-2 text-sm text-cyan-50 placeholder:text-cyan-500/40 focus:outline-none focus:border-emerald-400"
          />
        </div>

        {mode === 'task' && (
          <div>
            <label className="block font-mono-hud text-[11px] text-cyan-300/80 mb-1">
              PRIORITY
            </label>
            <div className="flex gap-2">
              {(['high', 'medium', 'low'] as TaskPriority[]).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPriority(p)}
                  className={`flex-1 py-1.5 rounded text-xs font-mono-hud uppercase border cursor-pointer ${
                    priority === p
                      ? 'bg-emerald-500/25 border-emerald-400 text-emerald-200'
                      : 'bg-black/50 border-cyan-500/25 text-cyan-300/70'
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="flex gap-3 pt-1">
          <button
            type="submit"
            className="flex-1 py-2.5 rounded bg-emerald-400 hover:bg-emerald-300 text-black font-display text-xs font-bold tracking-wider cursor-pointer"
          >
            {mode === 'task' ? 'ADD TASK' : 'PROCEED'}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-2.5 rounded border border-cyan-500/40 text-cyan-200 font-display text-xs tracking-wider hover:border-rose-400/60 cursor-pointer"
          >
            CANCEL
          </button>
        </div>
      </form>
    </div>
  );
}
