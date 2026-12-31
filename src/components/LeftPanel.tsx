import { useEffect, useState } from 'react';
import {
  Phone,
  MessageSquare,
  PlusSquare,
  CloudSun,
  Youtube,
  Globe,
  Sun,
  Focus,
  ShieldCheck,
  BellOff,
} from 'lucide-react';
import type { Contact, RoutinesState, SystemMetrics } from '../types/jarvis';

interface LeftPanelProps {
  routines: RoutinesState;
  contacts: Contact[];
  onToggleRoutine: (key: keyof RoutinesState) => void;
  onQuickAction: (action: 'call' | 'message' | 'task' | 'weather' | 'youtube' | 'google') => void;
  onContactCall: (contact: Contact) => void;
  onContactMessage: (contact: Contact) => void;
}

function CircularGauge({
  label,
  value,
  color,
}: {
  label: string;
  value: number;
  color: string;
}) {
  const radius = 26;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - value / 100);

  return (
    <div className="flex flex-col items-center justify-center py-1.5">
      <div className="relative w-16 h-16 flex items-center justify-center">
        <svg viewBox="0 0 64 64" className="w-full h-full -rotate-90">
          <circle
            cx="32"
            cy="32"
            r={radius}
            fill="none"
            stroke="rgba(0, 229, 255, 0.14)"
            strokeWidth="4"
          />
          <circle
            cx="32"
            cy="32"
            r={radius}
            fill="none"
            stroke={color}
            strokeWidth="4"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            style={{
              transition: 'stroke-dashoffset 0.85s cubic-bezier(0.16, 1, 0.3, 1)',
              filter: `drop-shadow(0 0 6px ${color})`,
            }}
          />
        </svg>
        <span className="absolute font-mono-hud text-xs font-bold text-cyan-50">
          {value}%
        </span>
      </div>
      <span className="font-mono-hud text-[10px] tracking-[0.18em] text-cyan-300/75 mt-1">
        {label}
      </span>
    </div>
  );
}

const ROUTINE_CONFIG: {
  key: keyof RoutinesState;
  label: string;
  icon: typeof Sun;
}[] = [
  { key: 'morningBriefing', label: 'Morning Briefing', icon: Sun },
  { key: 'focusMode', label: 'Focus Mode', icon: Focus },
  { key: 'whatsappScreening', label: 'WhatsApp Screening', icon: ShieldCheck },
  { key: 'doNotDisturb', label: 'Do Not Disturb', icon: BellOff },
];

export function LeftPanel({
  routines,
  contacts,
  onToggleRoutine,
  onQuickAction,
  onContactCall,
  onContactMessage,
}: LeftPanelProps) {
  const [metrics, setMetrics] = useState<SystemMetrics>({
    cpu: 37,
    memory: 81,
    disk: 88,
    network: 54,
  });
  const [selectedContactId, setSelectedContactId] = useState<string | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => {
      setMetrics({
        cpu: Math.floor(22 + Math.random() * 64),
        memory: Math.floor(58 + Math.random() * 34),
        disk: Math.floor(72 + Math.random() * 21),
        network: Math.floor(28 + Math.random() * 66),
      });
    }, 2000);
    return () => window.clearInterval(id);
  }, []);

  return (
    <aside className="flex flex-col gap-3 min-h-0 lg:h-full lg:overflow-y-auto hud-scroll pr-0.5">
      {/* System Stats */}
      <section className="hud-panel hud-corners rounded-md p-3.5">
        <div className="flex items-center justify-between mb-2">
          <h2 className="font-display text-[11px] font-semibold tracking-[0.2em] text-cyan-300">
            SYSTEM STATS
          </h2>
          <span className="font-mono-hud text-[10px] text-emerald-400/80">
            LIVE 2S
          </span>
        </div>
        <div className="grid grid-cols-4 lg:grid-cols-2 gap-1.5">
          <CircularGauge label="CPU" value={metrics.cpu} color="#00e5ff" />
          <CircularGauge label="MEMORY" value={metrics.memory} color="#00ff9d" />
          <CircularGauge label="DISK" value={metrics.disk} color="#38bdf8" />
          <CircularGauge label="NETWORK" value={metrics.network} color="#10b981" />
        </div>
      </section>

      {/* Routines */}
      <section className="hud-panel rounded-md p-3.5">
        <h2 className="font-display text-[11px] font-semibold tracking-[0.2em] text-cyan-300 mb-2.5">
          ROUTINES
        </h2>
        <div className="flex flex-col gap-1.5">
          {ROUTINE_CONFIG.map(({ key, label, icon: Icon }) => {
            const active = routines[key];
            return (
              <button
                key={key}
                type="button"
                onClick={() => onToggleRoutine(key)}
                className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded border text-left transition-all cursor-pointer ${
                  active
                    ? 'border-emerald-400/60 bg-emerald-500/12 text-emerald-100'
                    : 'border-cyan-500/20 bg-black/40 text-cyan-100/75 hover:border-cyan-400/45'
                }`}
              >
                <span className="flex items-center gap-2 min-w-0">
                  <Icon
                    className={`w-3.5 h-3.5 shrink-0 ${
                      active ? 'text-emerald-400' : 'text-cyan-400/65'
                    }`}
                  />
                  <span className="text-sm font-medium truncate">{label}</span>
                </span>
                <span
                  className={`font-mono-hud text-[10px] font-bold tracking-wider px-1.5 py-0.5 rounded shrink-0 ${
                    active
                      ? 'bg-emerald-400/25 text-emerald-300 border border-emerald-400/50'
                      : 'bg-cyan-950/60 text-cyan-400/60 border border-cyan-500/20'
                  }`}
                >
                  {active ? 'ON' : 'OFF'}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Quick Actions */}
      <section className="hud-panel rounded-md p-3.5">
        <h2 className="font-display text-[11px] font-semibold tracking-[0.2em] text-cyan-300 mb-2.5">
          QUICK ACTIONS
        </h2>
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => onQuickAction('call')}
            className="flex items-center gap-1.5 px-2.5 py-2 rounded border border-cyan-500/25 bg-cyan-950/25 hover:border-emerald-400/60 hover:bg-emerald-500/10 text-xs font-medium text-cyan-100 transition-colors cursor-pointer"
          >
            <Phone className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span className="truncate">Call Someone</span>
          </button>
          <button
            type="button"
            onClick={() => onQuickAction('message')}
            className="flex items-center gap-1.5 px-2.5 py-2 rounded border border-cyan-500/25 bg-cyan-950/25 hover:border-emerald-400/60 hover:bg-emerald-500/10 text-xs font-medium text-cyan-100 transition-colors cursor-pointer"
          >
            <MessageSquare className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
            <span className="truncate">Send Message</span>
          </button>
          <button
            type="button"
            onClick={() => onQuickAction('task')}
            className="flex items-center gap-1.5 px-2.5 py-2 rounded border border-cyan-500/25 bg-cyan-950/25 hover:border-emerald-400/60 hover:bg-emerald-500/10 text-xs font-medium text-cyan-100 transition-colors cursor-pointer"
          >
            <PlusSquare className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span className="truncate">Add Task</span>
          </button>
          <button
            type="button"
            onClick={() => onQuickAction('weather')}
            className="flex items-center gap-1.5 px-2.5 py-2 rounded border border-cyan-500/25 bg-cyan-950/25 hover:border-emerald-400/60 hover:bg-emerald-500/10 text-xs font-medium text-cyan-100 transition-colors cursor-pointer"
          >
            <CloudSun className="w-3.5 h-3.5 text-amber-300 shrink-0" />
            <span className="truncate">Check Weather</span>
          </button>
          <button
            type="button"
            onClick={() => onQuickAction('youtube')}
            className="flex items-center gap-1.5 px-2.5 py-2 rounded border border-cyan-500/25 bg-cyan-950/25 hover:border-emerald-400/60 hover:bg-emerald-500/10 text-xs font-medium text-cyan-100 transition-colors cursor-pointer"
          >
            <Youtube className="w-3.5 h-3.5 text-rose-400 shrink-0" />
            <span className="truncate">Open YouTube</span>
          </button>
          <button
            type="button"
            onClick={() => onQuickAction('google')}
            className="flex items-center gap-1.5 px-2.5 py-2 rounded border border-cyan-500/25 bg-cyan-950/25 hover:border-emerald-400/60 hover:bg-emerald-500/10 text-xs font-medium text-cyan-100 transition-colors cursor-pointer"
          >
            <Globe className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
            <span className="truncate">Open Google</span>
          </button>
        </div>
      </section>

      {/* Contacts */}
      <section className="hud-panel rounded-md p-3.5">
        <div className="flex items-center justify-between mb-2">
          <h2 className="font-display text-[11px] font-semibold tracking-[0.2em] text-cyan-300">
            CONTACTS
          </h2>
          <span className="font-mono-hud text-[10px] text-cyan-400/60">
            {contacts.length}
          </span>
        </div>
        <div className="flex flex-col gap-1.5">
          {contacts.map((contact) => {
            const expanded = selectedContactId === contact.id;
            return (
              <div
                key={contact.id}
                className="rounded border border-cyan-500/20 bg-black/45 overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() =>
                    setSelectedContactId(expanded ? null : contact.id)
                  }
                  className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 hover:bg-cyan-500/10 transition-colors cursor-pointer text-left"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-6 h-6 rounded-full flex items-center justify-center font-display text-[11px] font-bold text-black shrink-0"
                      style={{ backgroundColor: contact.accent }}
                    >
                      {contact.name.charAt(0).toUpperCase()}
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-cyan-50 leading-tight truncate">
                        {contact.name}
                      </div>
                      <div className="text-[10px] font-mono-hud text-cyan-400/60 truncate">
                        {contact.relation}
                      </div>
                    </div>
                  </div>
                  <span className="text-[10px] font-mono-hud text-emerald-400/80 shrink-0">
                    {expanded ? 'HIDE' : 'OPEN'}
                  </span>
                </button>
                {expanded && (
                  <div className="flex items-center gap-1.5 px-2.5 pb-2 pt-0.5">
                    <button
                      type="button"
                      onClick={() => onContactCall(contact)}
                      className="flex-1 flex items-center justify-center gap-1 py-1 rounded text-xs font-semibold bg-emerald-500/20 border border-emerald-400/50 text-emerald-200 hover:bg-emerald-500/30 cursor-pointer"
                    >
                      <Phone className="w-3 h-3" />
                      Call
                    </button>
                    <button
                      type="button"
                      onClick={() => onContactMessage(contact)}
                      className="flex-1 flex items-center justify-center gap-1 py-1 rounded text-xs font-semibold bg-cyan-500/20 border border-cyan-400/50 text-cyan-200 hover:bg-cyan-500/30 cursor-pointer"
                    >
                      <MessageSquare className="w-3 h-3" />
                      Message
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </aside>
  );
}
