import { useEffect, useRef, useState } from 'react';
import {
  CheckSquare,
  Square,
  Trash2,
  Plus,
  Bell,
  StickyNote,
  PhoneOff,
  CheckCheck,
} from 'lucide-react';
import type {
  ChatMessage,
  NoteItem,
  ReminderItem,
  TaskItem,
  TaskPriority,
} from '../types/jarvis';

interface RightPanelProps {
  messages: ChatMessage[];
  tasks: TaskItem[];
  reminders: ReminderItem[];
  notes: NoteItem[];
  activeBottomTab: 'tasks' | 'reminders' | 'notes';
  onTabChange: (tab: 'tasks' | 'reminders' | 'notes') => void;
  onAddTask: (title: string, priority: TaskPriority) => void;
  onToggleTask: (id: string) => void;
  onDeleteTask: (id: string) => void;
  onDeleteReminder: (id: string) => void;
  onAddNote: (text: string) => void;
  onDeleteNote: (id: string) => void;
  onClearChat: () => void;
}

const PRIORITY_STYLES: Record<TaskPriority, string> = {
  high: 'text-rose-400 border-rose-500/40 bg-rose-500/10',
  medium: 'text-amber-300 border-amber-400/40 bg-amber-500/10',
  low: 'text-emerald-300 border-emerald-400/40 bg-emerald-500/10',
};

export function RightPanel({
  messages,
  tasks,
  reminders,
  notes,
  activeBottomTab,
  onTabChange,
  onAddTask,
  onToggleTask,
  onDeleteTask,
  onDeleteReminder,
  onAddNote,
  onDeleteNote,
  onClearChat,
}: RightPanelProps) {
  const scrollEndRef = useRef<HTMLDivElement | null>(null);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskPriority, setNewTaskPriority] = useState<TaskPriority>('medium');
  const [newNoteText, setNewNoteText] = useState('');
  const [tick, setTick] = useState(0);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  // Update reminder countdown labels every second
  useEffect(() => {
    if (reminders.every((r) => r.fired)) return;
    const id = window.setInterval(() => setTick((t) => t + 1), 1000);
    return () => window.clearInterval(id);
  }, [reminders]);

  const handleTaskSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newTaskTitle.trim();
    if (!trimmed) return;
    onAddTask(trimmed, newTaskPriority);
    setNewTaskTitle('');
  };

  const handleNoteSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newNoteText.trim();
    if (!trimmed) return;
    onAddNote(trimmed);
    setNewNoteText('');
  };

  const formatCountdown = (r: ReminderItem) => {
    void tick;
    if (r.fired) return 'TRIGGERED';
    const remSec = Math.max(0, Math.ceil((r.triggerAt - Date.now()) / 1000));
    if (remSec < 60) return `${remSec}s left`;
    const mins = Math.floor(remSec / 60);
    const secs = remSec % 60;
    return `${mins}m ${secs.toString().padStart(2, '0')}s`;
  };

  return (
    <aside className="flex flex-col gap-3 min-h-0 lg:h-full">
      {/* Live Transcript / Conversation Log */}
      <section className="hud-panel hud-corners rounded-md p-3.5 flex flex-col flex-1 min-h-[260px] lg:min-h-0">
        <div className="flex items-center justify-between mb-2 shrink-0">
          <h2 className="font-display text-[11px] font-semibold tracking-[0.2em] text-cyan-300">
            LIVE TRANSCRIPT
          </h2>
          {messages.length > 1 && (
            <button
              type="button"
              onClick={onClearChat}
              className="font-mono-hud text-[10px] text-cyan-400/60 hover:text-rose-300 transition-colors cursor-pointer"
            >
              CLEAR
            </button>
          )}
        </div>

        <div className="flex-1 overflow-y-auto hud-scroll pr-1 flex flex-col gap-2">
          {messages.map((msg) => {
            if (msg.kind === 'call_summary') {
              return (
                <div
                  key={msg.id}
                  className="rounded border border-emerald-400/45 bg-emerald-950/35 px-3 py-2.5"
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-300">
                      <PhoneOff className="w-3.5 h-3.5" />
                      Voice call ended - {msg.meta?.duration ?? '22 sec'}
                    </span>
                    <span className="font-mono-hud text-[10px] text-cyan-300/60">
                      {msg.timestamp}
                    </span>
                  </div>
                  <p className="text-xs text-emerald-100/90 leading-snug">
                    {msg.text}
                  </p>
                </div>
              );
            }

            if (msg.kind === 'chat_summary') {
              return (
                <div
                  key={msg.id}
                  className="rounded border border-cyan-400/40 bg-cyan-950/35 px-3 py-2"
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-cyan-200">
                      <CheckCheck className="w-3.5 h-3.5 text-emerald-400" />
                      WhatsApp sent to {msg.meta?.contact}
                    </span>
                    <span className="font-mono-hud text-[10px] text-cyan-300/60">
                      {msg.timestamp}
                    </span>
                  </div>
                  <p className="text-xs text-cyan-50/90">{msg.text}</p>
                </div>
              );
            }

            const isUser = msg.sender === 'user';
            const isSystem = msg.sender === 'system';

            if (isSystem) {
              return (
                <div
                  key={msg.id}
                  className="text-center font-mono-hud text-[10px] text-cyan-300/65 py-1 border-y border-cyan-500/10"
                >
                  {msg.text} · {msg.timestamp}
                </div>
              );
            }

            return (
              <div
                key={msg.id}
                className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[92%] rounded px-3 py-2 text-sm leading-snug border ${
                    isUser
                      ? 'bg-cyan-500/15 border-cyan-400/35 text-cyan-50'
                      : 'bg-emerald-500/10 border-emerald-400/35 text-emerald-50'
                  }`}
                >
                  <p>{msg.text}</p>
                </div>
                <div className="flex items-center gap-1.5 mt-0.5 font-mono-hud text-[9px] text-cyan-400/55 px-1">
                  <span>{isUser ? 'YOU' : 'JARVIS'}</span>
                  {msg.meta?.source && (
                    <span>· {msg.meta.source === 'gemini' ? 'GEMINI' : 'LOCAL'}</span>
                  )}
                  <span>· {msg.timestamp}</span>
                </div>
              </div>
            );
          })}
          <div ref={scrollEndRef} />
        </div>
      </section>

      {/* Tasks / Reminders / Notes Panel */}
      <section className="hud-panel rounded-md p-3.5 flex flex-col max-h-[300px] lg:max-h-[44%] min-h-[210px] shrink-0">
        <div className="flex items-center gap-1 mb-2.5 shrink-0 border-b border-cyan-500/20 pb-2">
          <button
            type="button"
            onClick={() => onTabChange('tasks')}
            className={`flex-1 py-1 px-2 text-[11px] font-display tracking-wider rounded transition-colors cursor-pointer whitespace-nowrap ${
              activeBottomTab === 'tasks'
                ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/50'
                : 'text-cyan-300/65 hover:text-cyan-100 border border-transparent'
            }`}
          >
            TASKS ({tasks.filter((t) => !t.completed).length})
          </button>
          <button
            type="button"
            onClick={() => onTabChange('reminders')}
            className={`flex-1 py-1 px-2 text-[11px] font-display tracking-wider rounded transition-colors cursor-pointer whitespace-nowrap ${
              activeBottomTab === 'reminders'
                ? 'bg-cyan-500/20 text-cyan-100 border border-cyan-400/50'
                : 'text-cyan-300/65 hover:text-cyan-100 border border-transparent'
            }`}
          >
            ALERTS ({reminders.filter((r) => !r.fired).length})
          </button>
          <button
            type="button"
            onClick={() => onTabChange('notes')}
            className={`flex-1 py-1 px-2 text-[11px] font-display tracking-wider rounded transition-colors cursor-pointer whitespace-nowrap ${
              activeBottomTab === 'notes'
                ? 'bg-cyan-500/20 text-cyan-100 border border-cyan-400/50'
                : 'text-cyan-300/65 hover:text-cyan-100 border border-transparent'
            }`}
          >
            NOTES ({notes.length})
          </button>
        </div>

        {/* Tab: Tasks */}
        {activeBottomTab === 'tasks' && (
          <div className="flex flex-col flex-1 min-h-0">
            <form onSubmit={handleTaskSubmit} className="flex gap-1.5 mb-2 shrink-0">
              <input
                type="text"
                value={newTaskTitle}
                onChange={(e) => setNewTaskTitle(e.target.value)}
                placeholder="Add a task..."
                className="flex-1 min-w-0 bg-black/60 border border-cyan-500/30 rounded px-2.5 py-1.5 text-xs text-cyan-50 placeholder:text-cyan-500/45 focus:outline-none focus:border-emerald-400"
              />
              <select
                value={newTaskPriority}
                onChange={(e) => setNewTaskPriority(e.target.value as TaskPriority)}
                aria-label="Task priority"
                className="bg-black/80 border border-cyan-500/30 rounded px-1.5 py-1 text-[10px] font-mono-hud text-cyan-200 focus:outline-none focus:border-emerald-400"
              >
                <option value="high">HIGH</option>
                <option value="medium">MED</option>
                <option value="low">LOW</option>
              </select>
              <button
                type="submit"
                aria-label="Add task"
                className="p-1.5 rounded bg-emerald-500/20 border border-emerald-400/50 text-emerald-200 hover:bg-emerald-500/35 cursor-pointer shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </form>

            <div className="flex-1 overflow-y-auto hud-scroll flex flex-col gap-1.5 pr-1">
              {tasks.length === 0 ? (
                <p className="text-xs text-cyan-400/55 text-center py-6">
                  No tasks yet. Say &ldquo;Add task buy groceries&rdquo;.
                </p>
              ) : (
                tasks.map((task) => (
                  <div
                    key={task.id}
                    className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded border border-cyan-500/18 bg-black/45"
                  >
                    <button
                      type="button"
                      onClick={() => onToggleTask(task.id)}
                      className="flex items-center gap-2 min-w-0 text-left flex-1 cursor-pointer"
                    >
                      {task.completed ? (
                        <CheckSquare className="w-4 h-4 text-emerald-400 shrink-0" />
                      ) : (
                        <Square className="w-4 h-4 text-cyan-400/60 shrink-0" />
                      )}
                      <span
                        className={`text-xs truncate ${
                          task.completed
                            ? 'line-through text-cyan-400/45'
                            : 'text-cyan-50'
                        }`}
                      >
                        {task.title}
                      </span>
                    </button>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span
                        className={`font-mono-hud text-[9px] uppercase px-1.5 py-0.5 rounded border ${PRIORITY_STYLES[task.priority]}`}
                      >
                        {task.priority}
                      </span>
                      <button
                        type="button"
                        onClick={() => onDeleteTask(task.id)}
                        aria-label={`Delete task ${task.title}`}
                        className="text-cyan-400/45 hover:text-rose-400 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* Tab: Reminders */}
        {activeBottomTab === 'reminders' && (
          <div className="flex-1 overflow-y-auto hud-scroll flex flex-col gap-1.5 pr-1">
            {reminders.length === 0 ? (
              <p className="text-xs text-cyan-400/55 text-center py-6">
                No reminders set. Say &ldquo;Remind me to drink water in 1 minute&rdquo;.
              </p>
            ) : (
              reminders.map((rem) => (
                <div
                  key={rem.id}
                  className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded border ${
                    rem.fired
                      ? 'border-emerald-500/30 bg-emerald-950/25'
                      : 'border-cyan-500/22 bg-black/45'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <Bell
                      className={`w-3.5 h-3.5 shrink-0 ${
                        rem.fired ? 'text-emerald-400' : 'text-amber-300'
                      }`}
                    />
                    <div className="min-w-0">
                      <p className="text-xs text-cyan-50 truncate">{rem.text}</p>
                      <p className="font-mono-hud text-[10px] text-cyan-400/65">
                        {formatCountdown(rem)}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteReminder(rem.id)}
                    aria-label="Delete reminder"
                    className="text-cyan-400/45 hover:text-rose-400 transition-colors cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        )}

        {/* Tab: Notes */}
        {activeBottomTab === 'notes' && (
          <div className="flex flex-col flex-1 min-h-0">
            <form onSubmit={handleNoteSubmit} className="flex gap-1.5 mb-2 shrink-0">
              <input
                type="text"
                value={newNoteText}
                onChange={(e) => setNewNoteText(e.target.value)}
                placeholder="Take a quick note..."
                className="flex-1 min-w-0 bg-black/60 border border-cyan-500/30 rounded px-2.5 py-1.5 text-xs text-cyan-50 placeholder:text-cyan-500/45 focus:outline-none focus:border-emerald-400"
              />
              <button
                type="submit"
                aria-label="Save note"
                className="p-1.5 rounded bg-cyan-500/20 border border-cyan-400/50 text-cyan-200 hover:bg-cyan-500/35 cursor-pointer shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </form>
            <div className="flex-1 overflow-y-auto hud-scroll flex flex-col gap-1.5 pr-1">
              {notes.length === 0 ? (
                <p className="text-xs text-cyan-400/55 text-center py-6">
                  No notes saved. Say &ldquo;Take a note: meeting at 5pm&rdquo;.
                </p>
              ) : (
                notes.map((note) => (
                  <div
                    key={note.id}
                    className="flex items-start justify-between gap-2 px-2.5 py-2 rounded border border-cyan-500/20 bg-black/45"
                  >
                    <div className="flex items-start gap-2 min-w-0">
                      <StickyNote className="w-3.5 h-3.5 text-cyan-300 mt-0.5 shrink-0" />
                      <div className="min-w-0">
                        <p className="text-xs text-cyan-50 break-words">
                          {note.text}
                        </p>
                        <p className="font-mono-hud text-[9px] text-cyan-400/55 mt-0.5">
                          {note.createdAt}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteNote(note.id)}
                      aria-label="Delete note"
                      className="text-cyan-400/45 hover:text-rose-400 transition-colors cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </section>
    </aside>
  );
}
