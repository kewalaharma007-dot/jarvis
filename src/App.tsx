import { useCallback, useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Send, AlertTriangle, ExternalLink, X, Bell, CheckCircle2, XCircle } from 'lucide-react';
import { TopBar } from './components/TopBar';
import { LeftPanel } from './components/LeftPanel';
import { RightPanel } from './components/RightPanel';
import { JarvisCore } from './components/JarvisCore';
import { ConfirmationModal } from './components/ConfirmationModal';
import { WhatsAppCallModal } from './components/WhatsAppCallModal';
import { WhatsAppChatModal } from './components/WhatsAppChatModal';
import { WeatherCardModal } from './components/WeatherCardModal';
import { SettingsModal } from './components/SettingsModal';
import { QuickInputModal } from './components/QuickInputModal';
import { BridgeStatusModal } from './components/BridgeStatusModal';
import { jarvisAudio } from './utils/audio';
import { cancelSpeech, speakAsJarvis } from './utils/speech';
import { windowsBridge } from './utils/windowsBridge';
import {
  buildWeatherData,
  parseReminderDelayMs,
  runLocalBrain,
  safeEvaluateMath,
} from './utils/localBrain';
import type {
  ActionExecutionRecord,
  BridgeActionResult,
  BridgePermissions,
  BridgeStatus,
  ChatMessage,
  Contact,
  JarvisBrainResponse,
  JarvisCoreState,
  JarvisSettings,
  NoteItem,
  PendingConfirmation,
  ReminderItem,
  RoutinesState,
  SimulatedCallState,
  SimulatedChatState,
  TaskItem,
  TaskPriority,
  ToastNotice,
  ValidatedToolCall,
  WeatherData,
} from './types/jarvis';

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: { transcript: string };
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

const STORAGE_KEYS = {
  tasks: 'jarvis_tasks_v1',
  notes: 'jarvis_notes_v1',
  reminders: 'jarvis_reminders_v1',
  messages: 'jarvis_messages_v1',
  routines: 'jarvis_routines_v1',
  settings: 'jarvis_settings_v1',
  permissions: 'jarvis_bridge_permissions_v1',
  extensionId: 'jarvis_bridge_ext_id_v1',
  actionLog: 'jarvis_bridge_action_log_v1',
};

const DEFAULT_PERMISSIONS: BridgePermissions = {
  apps: true,
  input: true,
  browser: true,
  screenshot: true,
  whatsapp: true,
};

const INITIAL_BRIDGE_STATUS: BridgeStatus = {
  extensionConnected: false,
  nativeHostConnected: false,
  extensionId: '',
  extensionVersion: '',
  nativeError: null,
  hostInfo: null,
  checkedAt: '',
  latencyMs: 0,
};

const DUMMY_CONTACTS: Contact[] = [
  { id: 'c1', name: 'Mummy', relation: 'Family · WhatsApp', phone: '+91 98290 11223', accent: '#00ff9d' },
  { id: 'c2', name: 'Papa', relation: 'Family · WhatsApp', phone: '+91 98290 44556', accent: '#00e5ff' },
  { id: 'c3', name: 'Rahul', relation: 'Friend · WhatsApp', phone: '+91 99280 77889', accent: '#38bdf8' },
  { id: 'c4', name: 'Priya', relation: 'Colleague · WhatsApp', phone: '+91 97840 33445', accent: '#34d399' },
  { id: 'c5', name: 'Boss', relation: 'Work · WhatsApp', phone: '+91 94140 99001', accent: '#fbbf24' },
];

const DEFAULT_SETTINGS: JarvisSettings = {
  userName: 'Sir',
  voiceRate: 0.95,
  wakeWordEnabled: true,
  soundEnabled: true,
};

const DEFAULT_ROUTINES: RoutinesState = {
  morningBriefing: true,
  focusMode: false,
  whatsappScreening: false,
  doNotDisturb: false,
};

const DEFAULT_TASKS: TaskItem[] = [
  {
    id: 't-seed-1',
    title: 'Review project deck before evening',
    completed: false,
    priority: 'high',
    createdAt: 'Today',
  },
  {
    id: 't-seed-2',
    title: 'Reply to Rahul about dinner plan',
    completed: false,
    priority: 'medium',
    createdAt: 'Today',
  },
];

function formatTimeNow(): string {
  return new Date().toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function makeWelcomeMessage(userName: string): ChatMessage {
  return {
    id: 'msg-welcome',
    sender: 'jarvis',
    text: `Good day, ${userName}. All systems are online and awaiting your command.`,
    timestamp: formatTimeNow(),
    kind: 'message',
  };
}

function loadJSON<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [settings, setSettings] = useState<JarvisSettings>(() =>
    loadJSON(STORAGE_KEYS.settings, DEFAULT_SETTINGS)
  );
  const [routines, setRoutines] = useState<RoutinesState>(() =>
    loadJSON(STORAGE_KEYS.routines, DEFAULT_ROUTINES)
  );
  const [tasks, setTasks] = useState<TaskItem[]>(() =>
    loadJSON(STORAGE_KEYS.tasks, DEFAULT_TASKS)
  );
  const [notes, setNotes] = useState<NoteItem[]>(() =>
    loadJSON(STORAGE_KEYS.notes, [])
  );
  const [reminders, setReminders] = useState<ReminderItem[]>(() =>
    loadJSON(STORAGE_KEYS.reminders, [])
  );
  const [messages, setMessages] = useState<ChatMessage[]>(() =>
    loadJSON(STORAGE_KEYS.messages, [makeWelcomeMessage(DEFAULT_SETTINGS.userName)])
  );

  const [coreState, setCoreState] = useState<JarvisCoreState>('IDLE');
  const [isListening, setIsListening] = useState(false);
  const [isSleeping, setIsSleeping] = useState(false);
  const [interimTranscript, setInterimTranscript] = useState('');
  const [commandInput, setCommandInput] = useState('');
  const [micError, setMicError] = useState<string | null>(null);
  const [activeBottomTab, setActiveBottomTab] = useState<'tasks' | 'reminders' | 'notes'>('tasks');
  const [geminiConfigured, setGeminiConfigured] = useState<boolean | null>(null);

  // Overlays & Modals
  const [confirmation, setConfirmation] = useState<PendingConfirmation | null>(null);
  const [activeCall, setActiveCall] = useState<SimulatedCallState | null>(null);
  const [activeChat, setActiveChat] = useState<SimulatedChatState | null>(null);
  const [activeWeather, setActiveWeather] = useState<WeatherData | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [bridgeOpen, setBridgeOpen] = useState(false);
  const [bridgeStatus, setBridgeStatus] = useState<BridgeStatus>(INITIAL_BRIDGE_STATUS);
  const [bridgeChecking, setBridgeChecking] = useState(false);
  const [bridgePermissions, setBridgePermissions] = useState<BridgePermissions>(() =>
    loadJSON(STORAGE_KEYS.permissions, DEFAULT_PERMISSIONS)
  );
  const [extensionId, setExtensionId] = useState<string>(() =>
    loadJSON(STORAGE_KEYS.extensionId, '')
  );
  const [actionHistory, setActionHistory] = useState<ActionExecutionRecord[]>(() =>
    loadJSON(STORAGE_KEYS.actionLog, [])
  );
  const [lastActionBanner, setLastActionBanner] = useState<ActionExecutionRecord | null>(null);
  const [quickModal, setQuickModal] = useState<{
    mode: 'call' | 'message' | 'task';
    contact?: string;
  } | null>(null);
  const [toasts, setToasts] = useState<ToastNotice[]>([]);
  const [externalLinkHint, setExternalLinkHint] = useState<{ label: string; url: string } | null>(null);
  const [isDemoRunning, setIsDemoRunning] = useState(false);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const listeningIntendedRef = useRef(false);
  const awakeForCommandRef = useRef(false);
  const sleepingRef = useRef(false);
  const settingsRef = useRef(settings);
  const tasksRef = useRef(tasks);
  const notesRef = useRef(notes);
  const routinesRef = useRef(routines);
  const bridgeStatusRef = useRef(bridgeStatus);
  const bridgePermissionsRef = useRef(bridgePermissions);
  const extensionIdRef = useRef(extensionId);
  const reminderTimersRef = useRef<Map<string, number>>(new Map());
  const demoTimerRef = useRef<number | null>(null);
  const processCommandRef = useRef<(text: string) => Promise<void>>(async () => {});

  useEffect(() => {
    settingsRef.current = settings;
    jarvisAudio.setEnabled(settings.soundEnabled);
    try {
      window.localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(settings));
    } catch {
      // ignore storage quota errors
    }
  }, [settings]);

  useEffect(() => {
    routinesRef.current = routines;
    try {
      window.localStorage.setItem(STORAGE_KEYS.routines, JSON.stringify(routines));
    } catch {
      // ignore
    }
  }, [routines]);

  useEffect(() => {
    tasksRef.current = tasks;
    try {
      window.localStorage.setItem(STORAGE_KEYS.tasks, JSON.stringify(tasks));
    } catch {
      // ignore
    }
  }, [tasks]);

  useEffect(() => {
    notesRef.current = notes;
    try {
      window.localStorage.setItem(STORAGE_KEYS.notes, JSON.stringify(notes));
    } catch {
      // ignore
    }
  }, [notes]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.reminders, JSON.stringify(reminders));
    } catch {
      // ignore
    }
  }, [reminders]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.messages, JSON.stringify(messages.slice(-80)));
    } catch {
      // ignore
    }
  }, [messages]);

  useEffect(() => {
    sleepingRef.current = isSleeping;
  }, [isSleeping]);

  useEffect(() => {
    bridgeStatusRef.current = bridgeStatus;
  }, [bridgeStatus]);

  useEffect(() => {
    bridgePermissionsRef.current = bridgePermissions;
    try {
      window.localStorage.setItem(STORAGE_KEYS.permissions, JSON.stringify(bridgePermissions));
    } catch {
      // ignore
    }
  }, [bridgePermissions]);

  useEffect(() => {
    extensionIdRef.current = extensionId;
    try {
      window.localStorage.setItem(STORAGE_KEYS.extensionId, JSON.stringify(extensionId));
    } catch {
      // ignore
    }
  }, [extensionId]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.actionLog, JSON.stringify(actionHistory.slice(0, 30)));
    } catch {
      // ignore
    }
  }, [actionHistory]);

  const refreshBridgeStatus = useCallback(async () => {
    setBridgeChecking(true);
    try {
      const status = await windowsBridge.ping(extensionIdRef.current);
      setBridgeStatus(status);
      if (status.extensionId && !extensionIdRef.current) {
        setExtensionId(status.extensionId);
      }
    } finally {
      setBridgeChecking(false);
    }
  }, []);

  // Check backend Gemini configuration & real Windows Bridge status on mount
  useEffect(() => {
    fetch('/api/health')
      .then((res) => res.json())
      .then((data: { geminiConfigured?: boolean }) => {
        setGeminiConfigured(Boolean(data.geminiConfigured));
      })
      .catch(() => {
        setGeminiConfigured(false);
      });

    void refreshBridgeStatus();
    const unsub = windowsBridge.onExtensionReady((id) => {
      if (!extensionIdRef.current) setExtensionId(id);
      void refreshBridgeStatus();
    });
    return unsub;
  }, [refreshBridgeStatus]);

  const pushToast = useCallback(
    (title: string, body: string, tone: ToastNotice['tone'] = 'cyan') => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-3), { id, title, body, tone }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 5500);
    },
    []
  );

  const appendMessage = useCallback(
    (
      sender: ChatMessage['sender'],
      text: string,
      kind: ChatMessage['kind'] = 'message',
      meta?: ChatMessage['meta']
    ) => {
      setMessages((prev) => [
        ...prev,
        {
          id: `m-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          sender,
          text,
          timestamp: formatTimeNow(),
          kind,
          meta,
        },
      ]);
    },
    []
  );

  const speak = useCallback(async (text: string) => {
    setCoreState('SPEAKING');
    await speakAsJarvis(text, {
      rate: settingsRef.current.voiceRate,
      pitch: 0.8,
      onStart: () => setCoreState('SPEAKING'),
      onEnd: () => {
        setCoreState(
          sleepingRef.current
            ? 'SLEEP'
            : listeningIntendedRef.current
              ? 'LISTENING'
              : 'IDLE'
        );
      },
    });
  }, []);

  const scheduleReminderTimer = useCallback(
    (reminder: ReminderItem) => {
      const existing = reminderTimersRef.current.get(reminder.id);
      if (existing) window.clearTimeout(existing);

      const delay = reminder.triggerAt - Date.now();
      if (delay <= 0) return;

      const timerId = window.setTimeout(() => {
        jarvisAudio.playNotify();
        setReminders((prev) =>
          prev.map((r) => (r.id === reminder.id ? { ...r, fired: true } : r))
        );
        const msg = `Reminder, ${settingsRef.current.userName}: ${reminder.text}.`;
        pushToast('REMINDER ALERT', reminder.text, 'amber');
        appendMessage('jarvis', msg, 'message');
        void speak(msg);
      }, delay);

      reminderTimersRef.current.set(reminder.id, timerId);
    },
    [appendMessage, pushToast, speak]
  );

  // Restore pending reminder timers on load
  useEffect(() => {
    const timersMap = reminderTimersRef.current;
    reminders.forEach((rem) => {
      if (!rem.fired && rem.triggerAt > Date.now() && !timersMap.has(rem.id)) {
        scheduleReminderTimer(rem);
      }
    });
  }, [reminders, scheduleReminderTimer]);

  useEffect(() => {
    const timersMap = reminderTimersRef.current;
    return () => {
      timersMap.forEach((id) => window.clearTimeout(id));
      timersMap.clear();
      if (demoTimerRef.current !== null) window.clearTimeout(demoTimerRef.current);
      cancelSpeech();
    };
  }, []);

  const openExternalSafely = useCallback(
    (label: string, url: string) => {
      setExternalLinkHint({ label, url });
      try {
        const win = window.open(url, '_blank', 'noopener,noreferrer');
        if (win) {
          pushToast('OPENING SITE', `${label} opened in a new tab.`, 'emerald');
        } else {
          pushToast('POPUP BLOCKED', `Use the link banner below to open ${label}.`, 'amber');
        }
      } catch {
        pushToast('LINK READY', `Click the banner below to open ${label}.`, 'amber');
      }
    },
    [pushToast]
  );

  const requestCallConfirmation = useCallback(
    (contact: string, instruction: string, isDemo = false) => {
      const userName = settingsRef.current.userName;
      setConfirmation({
        type: 'make_call',
        title: 'Approve WhatsApp action: make_call?',
        contact,
        instruction,
        onConfirm: () => {
          jarvisAudio.playConfirm();
          setConfirmation(null);
          setActiveCall({ contact, instruction, isDemo });
        },
        onCancel: () => {
          jarvisAudio.playCancel();
          setConfirmation(null);
          setIsDemoRunning(false);
          const msg = `Call cancelled, ${userName.toLowerCase()}.`;
          appendMessage('jarvis', msg, 'message');
          void speak(msg);
        },
      });
    },
    [appendMessage, speak]
  );

  const requestMessageConfirmation = useCallback(
    (contact: string, message: string) => {
      const userName = settingsRef.current.userName;
      setConfirmation({
        type: 'send_message',
        title: 'Approve WhatsApp action: send_message?',
        contact,
        instruction: message,
        onConfirm: () => {
          jarvisAudio.playConfirm();
          setConfirmation(null);
          setActiveChat({ contact, message });
          appendMessage('user', message, 'chat_summary', { contact });
          const spoken = `Message sent to ${contact}, ${userName.toLowerCase()}.`;
          appendMessage('jarvis', spoken, 'message');
          void speak(spoken);
        },
        onCancel: () => {
          jarvisAudio.playCancel();
          setConfirmation(null);
          const msg = `Message cancelled, ${userName.toLowerCase()}.`;
          appendMessage('jarvis', msg, 'message');
          void speak(msg);
        },
      });
    },
    [appendMessage, speak]
  );

  const requestScreeningConfirmation = useCallback(
    (enable: boolean) => {
      const userName = settingsRef.current.userName;
      setConfirmation({
        type: 'set_screening',
        title: 'Approve WhatsApp action: set_screening?',
        screeningTarget: enable,
        onConfirm: () => {
          jarvisAudio.playConfirm();
          setConfirmation(null);
          setRoutines((prev) => ({ ...prev, whatsappScreening: enable }));
          const reply = enable
            ? `WhatsApp call screening is now active, ${userName}.`
            : `WhatsApp call screening has been turned off, ${userName}.`;
          appendMessage('jarvis', reply, 'message');
          pushToast('ROUTINE UPDATED', `WhatsApp Screening: ${enable ? 'ON' : 'OFF'}`, 'emerald');
          void speak(reply);
        },
        onCancel: () => {
          jarvisAudio.playCancel();
          setConfirmation(null);
          const msg = `Screening update cancelled, ${userName.toLowerCase()}.`;
          appendMessage('jarvis', msg, 'message');
          void speak(msg);
        },
      });
    },
    [appendMessage, pushToast, speak]
  );

  const requestWebsiteConfirmation = useCallback(
    (label: string, url: string) => {
      const userName = settingsRef.current.userName;
      setConfirmation({
        type: 'open_website',
        title: 'Confirm action: open_website?',
        url,
        siteLabel: label,
        onConfirm: () => {
          jarvisAudio.playConfirm();
          setConfirmation(null);
          openExternalSafely(label, url);
          const reply = `Opening ${label}, ${userName}.`;
          appendMessage('jarvis', reply, 'message');
          void speak(reply);
        },
        onCancel: () => {
          jarvisAudio.playCancel();
          setConfirmation(null);
          const msg = `Navigation cancelled, ${userName.toLowerCase()}.`;
          appendMessage('jarvis', msg, 'message');
          void speak(msg);
        },
      });
    },
    [appendMessage, openExternalSafely, speak]
  );

  const stopListening = useCallback(() => {
    listeningIntendedRef.current = false;
    awakeForCommandRef.current = false;
    setIsListening(false);
    setInterimTranscript('');
    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore already stopped
    }
    setCoreState(sleepingRef.current ? 'SLEEP' : 'IDLE');
  }, []);

  const startListening = useCallback(() => {
    const SpeechRecCtor =
      (window as unknown as {
        webkitSpeechRecognition?: new () => SpeechRecognitionLike;
        SpeechRecognition?: new () => SpeechRecognitionLike;
      }).webkitSpeechRecognition ||
      (window as unknown as {
        SpeechRecognition?: new () => SpeechRecognitionLike;
      }).SpeechRecognition;

    if (!SpeechRecCtor) {
      setMicError('Voice recognition is not supported in this browser. Please use the text command box below.');
      return;
    }

    setMicError(null);
    if (sleepingRef.current) {
      setIsSleeping(false);
      sleepingRef.current = false;
    }

    try {
      if (!recognitionRef.current) {
        const rec = new SpeechRecCtor();
        rec.continuous = true;
        rec.interimResults = true;
        rec.lang = 'en-IN';

        rec.onresult = (event: SpeechRecognitionEventLike) => {
          let interim = '';
          let finalText = '';

          for (let i = event.resultIndex; i < event.results.length; i++) {
            const chunk = event.results[i][0].transcript;
            if (event.results[i].isFinal) {
              finalText += chunk;
            } else {
              interim += chunk;
            }
          }

          setInterimTranscript(interim.trim());

          if (finalText.trim()) {
            const cleaned = finalText.trim();
            const lower = cleaned.toLowerCase();
            setInterimTranscript('');

            // Wake word handling when sleeping
            if (sleepingRef.current) {
              if (/wake up|hey jarvis|jarvis/.test(lower)) {
                setIsSleeping(false);
                sleepingRef.current = false;
                jarvisAudio.playWake();
                const greet = `Systems restored, ${settingsRef.current.userName}. How may I assist you?`;
                appendMessage('user', cleaned, 'message');
                appendMessage('jarvis', greet, 'message');
                void speak(greet);
              }
              return;
            }

            if (settingsRef.current.wakeWordEnabled && !awakeForCommandRef.current) {
              const wakeMatch = cleaned.match(/^(?:hey\s+)?jarvis[\s,.!?:]*(.*)$/i);
              if (wakeMatch) {
                const trailingCommand = wakeMatch[1]?.trim();
                jarvisAudio.playWake();
                if (trailingCommand) {
                  void processCommandRef.current(trailingCommand);
                } else {
                  awakeForCommandRef.current = true;
                  const reply = `Yes ${settingsRef.current.userName.toLowerCase()}, how may I assist you?`;
                  appendMessage('user', cleaned, 'message');
                  appendMessage('jarvis', reply, 'message');
                  void speak(reply);
                }
                return;
              }
              // Even without explicit wake prefix, treat direct mic click utterances smoothly
              void processCommandRef.current(cleaned);
              return;
            }

            awakeForCommandRef.current = false;
            void processCommandRef.current(cleaned);
          }
        };

        rec.onerror = (event: { error: string }) => {
          if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
            listeningIntendedRef.current = false;
            setIsListening(false);
            setCoreState('IDLE');
            setMicError('Microphone permission denied. Allow mic access in browser settings or type commands below.');
          } else if (event.error === 'audio-capture') {
            listeningIntendedRef.current = false;
            setIsListening(false);
            setCoreState('IDLE');
            setMicError('No microphone detected. You can still type commands below.');
          } else if (event.error !== 'no-speech' && event.error !== 'aborted') {
            setMicError(`Voice error (${event.error}). Text command input remains active.`);
          }
        };

        rec.onend = () => {
          if (listeningIntendedRef.current) {
            try {
              rec.start();
            } catch {
              // ignore rapid restart collision
            }
          } else {
            setIsListening(false);
            setCoreState(sleepingRef.current ? 'SLEEP' : 'IDLE');
          }
        };

        recognitionRef.current = rec;
      }

      listeningIntendedRef.current = true;
      recognitionRef.current.start();
      setIsListening(true);
      setCoreState('LISTENING');
      jarvisAudio.playWake();
    } catch {
      // May already be started
      listeningIntendedRef.current = true;
      setIsListening(true);
      setCoreState('LISTENING');
    }
  }, [appendMessage, speak]);

  const toggleListening = useCallback(() => {
    if (isListening) {
      stopListening();
    } else {
      startListening();
    }
  }, [isListening, startListening, stopListening]);

  const executeBrainAction = useCallback(
    (res: JarvisBrainResponse, originalInput: string) => {
      const userName = settingsRef.current.userName;
      let spokenReply = res.reply;

      switch (res.action) {
        case 'make_call': {
          const contact = res.contact?.trim() || 'Mummy';
          const instruction = res.message?.trim() || "I'll be skipping dinner tonight";
          spokenReply = `Certainly ${userName.toLowerCase()}. Please confirm the call on your HUD.`;
          requestCallConfirmation(contact, instruction);
          break;
        }
        case 'send_message': {
          const contact = res.contact?.trim() || 'Rahul';
          const message = res.message?.trim() || 'I will reach in 10 minutes';
          spokenReply = `Of course ${userName.toLowerCase()}. Please confirm the message on your HUD.`;
          requestMessageConfirmation(contact, message);
          break;
        }
        case 'screening_on': {
          spokenReply = `Certainly ${userName.toLowerCase()}. Please confirm enabling WhatsApp call screening on your HUD.`;
          requestScreeningConfirmation(true);
          break;
        }
        case 'screening_off': {
          spokenReply = `Understood ${userName.toLowerCase()}. Please confirm disabling WhatsApp call screening on your HUD.`;
          requestScreeningConfirmation(false);
          break;
        }
        case 'add_task': {
          const title = (res.task || originalInput.replace(/^(add\s+(?:a\s+)?task|todo)\s*/i, '')).trim();
          if (title) {
            setTasks((prev) => [
              {
                id: `t-${Date.now()}`,
                title,
                completed: false,
                priority: 'medium',
                createdAt: formatTimeNow(),
              },
              ...prev,
            ]);
            setActiveBottomTab('tasks');
            pushToast('TASK ADDED', title, 'emerald');
          }
          break;
        }
        case 'show_tasks': {
          setActiveBottomTab('tasks');
          if (tasksRef.current.length === 0) {
            spokenReply = `Your task list is currently empty, ${userName.toLowerCase()}.`;
          } else {
            const pending = tasksRef.current.filter((t) => !t.completed);
            const names = (pending.length ? pending : tasksRef.current)
              .slice(0, 5)
              .map((t) => t.title)
              .join(', ');
            spokenReply = pending.length
              ? `You have ${pending.length} pending task${pending.length > 1 ? 's' : ''}, ${userName.toLowerCase()}: ${names}.`
              : `All tasks are completed, ${userName.toLowerCase()}.`;
          }
          break;
        }
        case 'complete_task': {
          const kw = (res.task || '').toLowerCase();
          if (kw) {
            setTasks((prev) =>
              prev.map((t) =>
                t.title.toLowerCase().includes(kw) ? { ...t, completed: true } : t
              )
            );
            setActiveBottomTab('tasks');
          }
          break;
        }
        case 'delete_task': {
          const kw = (res.task || '').toLowerCase();
          if (kw) {
            setTasks((prev) => prev.filter((t) => !t.title.toLowerCase().includes(kw)));
            setActiveBottomTab('tasks');
          }
          break;
        }
        case 'clear_tasks': {
          setTasks([]);
          setActiveBottomTab('tasks');
          pushToast('TASKS CLEARED', 'All tasks removed from HUD.', 'cyan');
          break;
        }
        case 'add_reminder': {
          const { ms, label } = parseReminderDelayMs(res.query || originalInput);
          const cleanText = (res.task || 'Scheduled reminder')
            .replace(/\s+in\s+\d+\s*(?:seconds?|secs?|s|minutes?|mins?|m|hours?|hrs?|h)\b/gi, '')
            .trim();
          const newRem: ReminderItem = {
            id: `r-${Date.now()}`,
            text: cleanText || 'Scheduled reminder',
            triggerAt: Date.now() + ms,
            label,
            fired: false,
          };
          setReminders((prev) => [newRem, ...prev]);
          setActiveBottomTab('reminders');
          scheduleReminderTimer(newRem);
          pushToast('REMINDER SET', `${newRem.text} (${label})`, 'cyan');
          break;
        }
        case 'add_note': {
          const noteText = (res.task || '').trim();
          if (noteText) {
            setNotes((prev) => [
              { id: `n-${Date.now()}`, text: noteText, createdAt: formatTimeNow() },
              ...prev,
            ]);
            setActiveBottomTab('notes');
            pushToast('NOTE SAVED', noteText, 'cyan');
          }
          break;
        }
        case 'show_notes': {
          setActiveBottomTab('notes');
          break;
        }
        case 'open_website': {
          const url = res.url || 'https://www.google.com';
          const label = res.query || url.replace(/^https?:\/\/(www\.)?/i, '').split('/')[0];
          requestWebsiteConfirmation(label, url);
          break;
        }
        case 'search_google': {
          const query = res.query || originalInput;
          const url =
            res.url || `https://www.google.com/search?q=${encodeURIComponent(query)}`;
          openExternalSafely(`Google Search: ${query}`, url);
          break;
        }
        case 'play_youtube': {
          const query = res.query || originalInput;
          const url =
            res.url || `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;
          openExternalSafely(`YouTube: ${query}`, url);
          break;
        }
        case 'weather': {
          const data = buildWeatherData(res.query || 'Jaipur');
          setActiveWeather(data);
          spokenReply = `Currently in ${data.city}, it is ${data.tempC} degrees Celsius and ${data.condition}, ${userName.toLowerCase()}.`;
          break;
        }
        case 'time': {
          const nowStr = new Date().toLocaleTimeString('en-IN', {
            hour: '2-digit',
            minute: '2-digit',
          });
          spokenReply = `The time is ${nowStr}, ${userName.toLowerCase()}.`;
          break;
        }
        case 'date': {
          const dateStr = new Date().toLocaleDateString('en-IN', {
            weekday: 'long',
            day: 'numeric',
            month: 'long',
            year: 'numeric',
          });
          spokenReply = `Today is ${dateStr}, ${userName.toLowerCase()}.`;
          break;
        }
        case 'calculate': {
          const calcVal = safeEvaluateMath(originalInput);
          if (calcVal !== null) {
            spokenReply = `That comes to ${calcVal.toLocaleString('en-IN')}, ${userName.toLowerCase()}.`;
          }
          break;
        }
        case 'sleep': {
          setIsSleeping(true);
          sleepingRef.current = true;
          stopListening();
          break;
        }
        case 'wake': {
          setIsSleeping(false);
          sleepingRef.current = false;
          jarvisAudio.playWake();
          break;
        }
        default:
          break;
      }

      appendMessage('jarvis', spokenReply, 'message', { source: res.source });
      void speak(spokenReply);
    },
    [
      appendMessage,
      openExternalSafely,
      pushToast,
      requestCallConfirmation,
      requestMessageConfirmation,
      requestScreeningConfirmation,
      requestWebsiteConfirmation,
      scheduleReminderTimer,
      speak,
      stopListening,
    ]
  );

  const recordActionOutcome = useCallback(
    (action: string, result: BridgeActionResult) => {
      const summary = result.ok
        ? result.message || `${action} succeeded.`
        : result.error || result.message || `${action} failed.`;
      const entry: ActionExecutionRecord = {
        id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        action,
        ok: Boolean(result.ok),
        status: result.status || (result.ok ? 'succeeded' : 'failed'),
        summary,
        timestamp: formatTimeNow(),
        thumbnailDataUrl:
          typeof result.data?.thumbnailDataUrl === 'string'
            ? result.data.thumbnailDataUrl
            : undefined,
      };
      setActionHistory((prev) => [entry, ...prev.slice(0, 29)]);
      setLastActionBanner(entry);
      pushToast(
        result.ok ? 'ACTION SUCCEEDED' : 'ACTION FAILED',
        summary.slice(0, 140),
        result.ok ? 'emerald' : 'rose'
      );
      return entry;
    },
    [pushToast]
  );

  const findSavedContact = useCallback((name: string): Contact | undefined => {
    const q = name.trim().toLowerCase();
    return DUMMY_CONTACTS.find((c) => c.name.toLowerCase().includes(q));
  }, []);

  const reportToolResultsToGemini = useCallback(
    async (
      userPrompt: string,
      interactionSteps: unknown[],
      results: Array<{
        callId: string;
        name: string;
        ok: boolean;
        status: string;
        message: string;
        data?: Record<string, unknown>;
        error?: string;
      }>
    ) => {
      const userName = settingsRef.current.userName;
      try {
        const res = await fetch('/api/jarvis/tool-result', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            userPrompt,
            interactionSteps,
            results,
            userName,
            context: {
              tasks: tasksRef.current.slice(0, 12).map((t) => ({
                title: t.title,
                completed: t.completed,
              })),
              notesCount: notesRef.current.length,
              screeningOn: routinesRef.current.whatsappScreening,
              extensionConnected: bridgeStatusRef.current.extensionConnected,
              nativeHostConnected: bridgeStatusRef.current.nativeHostConnected,
              contacts: DUMMY_CONTACTS.map((c) => ({ name: c.name, phone: c.phone })),
            },
          }),
        });
        if (res.ok) {
          const data = (await res.json()) as { reply?: string };
          const reply = data.reply?.trim() || results[0]?.message || results[0]?.error || `Done, ${userName}.`;
          appendMessage('jarvis', reply, 'message', { source: 'gemini' });
          void speak(reply);
          return;
        }
      } catch {
        // fallback to honest direct report
      }
      const fallbackText = results
        .map((r) => (r.ok ? r.message : r.error || r.message))
        .filter(Boolean)
        .join(' ');
      const honestReply = fallbackText || `Action completed, ${userName}.`;
      appendMessage('jarvis', honestReply, 'message', { source: 'local' });
      void speak(honestReply);
    },
    [appendMessage, speak]
  );

  const executeSingleToolCall = useCallback(
    async (
      call: ValidatedToolCall,
      confirmed: boolean
    ): Promise<BridgeActionResult> => {
      const args = call.arguments ?? {};
      const perms = bridgePermissionsRef.current;

      // Enforce granular permission toggles before running non-HUD actions
      if (call.permission !== 'hud' && !perms[call.permission]) {
        return {
          ok: false,
          status: 'permission_denied',
          error: `Permission "${call.permission}" is currently blocked in the Windows PC Bridge settings.`,
        };
      }

      // HUD-native tools
      if (call.target === 'hud') {
        switch (call.name) {
          case 'whatsapp_find_contact': {
            const name = String(args.name || '');
            const found = findSavedContact(name);
            return found
              ? {
                  ok: true,
                  status: 'succeeded',
                  message: `Found contact ${found.name} (${found.phone}).`,
                  data: { name: found.name, phone: found.phone, relation: found.relation },
                }
              : {
                  ok: false,
                  status: 'not_found',
                  error: `No saved contact matching "${name}" was found.`,
                };
          }
          case 'hud_manage_task': {
            const sub = String(args.action || 'list');
            if (sub === 'add') {
              const title = String(args.task || '').trim();
              if (!title) return { ok: false, status: 'invalid_args', error: 'Task title missing.' };
              const priority: TaskPriority =
                args.priority === 'high' || args.priority === 'low' ? args.priority : 'medium';
              setTasks((prev) => [
                { id: `t-${Date.now()}`, title, completed: false, priority, createdAt: formatTimeNow() },
                ...prev,
              ]);
              setActiveBottomTab('tasks');
              return { ok: true, status: 'succeeded', message: `Added task "${title}".` };
            }
            if (sub === 'list') {
              setActiveBottomTab('tasks');
              return {
                ok: true,
                status: 'succeeded',
                message: `Listed ${tasksRef.current.length} task(s).`,
                data: { tasks: tasksRef.current.slice(0, 12) },
              };
            }
            if (sub === 'complete') {
              const kw = String(args.task || '').toLowerCase();
              setTasks((prev) =>
                prev.map((t) => (t.title.toLowerCase().includes(kw) ? { ...t, completed: true } : t))
              );
              setActiveBottomTab('tasks');
              return { ok: true, status: 'succeeded', message: `Marked matching task "${args.task}" complete.` };
            }
            if (sub === 'delete') {
              const kw = String(args.task || '').toLowerCase();
              setTasks((prev) => prev.filter((t) => !t.title.toLowerCase().includes(kw)));
              setActiveBottomTab('tasks');
              return { ok: true, status: 'succeeded', message: `Deleted matching task "${args.task}".` };
            }
            if (sub === 'clear') {
              setTasks([]);
              setActiveBottomTab('tasks');
              return { ok: true, status: 'succeeded', message: 'Cleared all tasks from HUD.' };
            }
            return { ok: false, status: 'unsupported', error: 'Unsupported task action.' };
          }
          case 'hud_add_reminder': {
            const text = String(args.text || '').trim();
            const delayExpr = String(args.delayExpression || 'in 1 minute');
            const { ms, label } = parseReminderDelayMs(delayExpr);
            const newRem: ReminderItem = {
              id: `r-${Date.now()}`,
              text,
              triggerAt: Date.now() + ms,
              label,
              fired: false,
            };
            setReminders((prev) => [newRem, ...prev]);
            setActiveBottomTab('reminders');
            scheduleReminderTimer(newRem);
            return { ok: true, status: 'succeeded', message: `Reminder scheduled ${label}: ${text}.` };
          }
          case 'hud_add_note': {
            if (args.action === 'list') {
              setActiveBottomTab('notes');
              return {
                ok: true,
                status: 'succeeded',
                message: `Showing ${notesRef.current.length} saved note(s).`,
                data: { notes: notesRef.current.slice(0, 10).map((n) => n.text) },
              };
            }
            const text = String(args.text || '').trim();
            setNotes((prev) => [
              { id: `n-${Date.now()}`, text, createdAt: formatTimeNow() },
              ...prev,
            ]);
            setActiveBottomTab('notes');
            return { ok: true, status: 'succeeded', message: `Saved note: ${text}.` };
          }
          case 'hud_toggle_screening': {
            const enabled = Boolean(args.enabled);
            setRoutines((prev) => ({ ...prev, whatsappScreening: enabled }));
            return {
              ok: true,
              status: 'succeeded',
              message: `WhatsApp screening turned ${enabled ? 'ON' : 'OFF'}.`,
            };
          }
          case 'hud_get_weather': {
            const data = buildWeatherData(String(args.city || 'Jaipur'));
            setActiveWeather(data);
            return {
              ok: true,
              status: 'succeeded',
              message: `${data.city}: ${data.tempC}°C, ${data.condition}.`,
              data: data as unknown as Record<string, unknown>,
            };
          }
          case 'hud_get_time_date': {
            const now = new Date();
            const timeStr = now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
            const dateStr = now.toLocaleDateString('en-IN', {
              weekday: 'long',
              day: 'numeric',
              month: 'long',
              year: 'numeric',
            });
            return {
              ok: true,
              status: 'succeeded',
              message: `Time: ${timeStr}. Date: ${dateStr}.`,
              data: { time: timeStr, date: dateStr },
            };
          }
          case 'hud_calculate': {
            const expr = String(args.expression || '');
            const val = safeEvaluateMath(expr);
            if (val === null) {
              return { ok: false, status: 'invalid_expression', error: `Could not evaluate "${expr}".` };
            }
            return { ok: true, status: 'succeeded', message: `${expr} = ${val}`, data: { value: val } };
          }
          case 'hud_set_sleep_state': {
            const sleepNext = Boolean(args.sleeping);
            setIsSleeping(sleepNext);
            sleepingRef.current = sleepNext;
            if (sleepNext) stopListening();
            else jarvisAudio.playWake();
            return {
              ok: true,
              status: 'succeeded',
              message: sleepNext ? 'JARVIS entered standby mode.' : 'JARVIS is back online.',
            };
          }
          default:
            return { ok: false, status: 'unsupported', error: `Unknown HUD tool: ${call.name}` };
        }
      }

      // Enrich WhatsApp actions with saved phone numbers
      const bridgeArgs: Record<string, unknown> = { ...args };
      if (call.name.startsWith('whatsapp_') && typeof bridgeArgs.contact === 'string') {
        const contact = findSavedContact(bridgeArgs.contact);
        if (contact) {
          bridgeArgs.phone = contact.phone;
          bridgeArgs.contact = contact.name;
        }
      }

      // Send real action to Chrome extension -> (or Native Messaging Python agent)
      const res = await windowsBridge.sendAction(call.name, bridgeArgs, {
        confirmed,
        extensionId: extensionIdRef.current,
      });

      // Fallback note for open_website / search_google when extension is not installed
      if (
        !res.ok &&
        (call.name === 'open_website' || call.name === 'search_google') &&
        typeof bridgeArgs.url === 'string'
      ) {
        openExternalSafely(String(bridgeArgs.label || bridgeArgs.query || bridgeArgs.url), bridgeArgs.url);
      }

      return res;
    },
    [findSavedContact, openExternalSafely, scheduleReminderTimer, stopListening]
  );

  const handleValidatedToolBatch = useCallback(
    async (
      userPrompt: string,
      interactionSteps: unknown[],
      toolCalls: ValidatedToolCall[]
    ) => {
      const results: Array<{
        callId: string;
        name: string;
        ok: boolean;
        status: string;
        message: string;
        data?: Record<string, unknown>;
        error?: string;
      }> = [];

      const sensitiveCall = toolCalls.find((c) => c.requiresConfirmation);
      if (sensitiveCall) {
        const contact = typeof sensitiveCall.arguments.contact === 'string'
          ? sensitiveCall.arguments.contact
          : undefined;
        const message = typeof sensitiveCall.arguments.message === 'string'
          ? sensitiveCall.arguments.message
          : typeof sensitiveCall.arguments.purpose === 'string'
            ? sensitiveCall.arguments.purpose
            : undefined;

        const confType: PendingConfirmation['type'] =
          sensitiveCall.name === 'take_screenshot'
            ? 'take_screenshot'
            : sensitiveCall.name === 'whatsapp_send_message'
              ? 'whatsapp_send_message'
              : sensitiveCall.name === 'whatsapp_open_call'
                ? 'whatsapp_open_call'
                : sensitiveCall.name === 'hud_toggle_screening'
                  ? 'set_screening'
                  : 'sensitive_pc_action';

        const title =
          sensitiveCall.name === 'take_screenshot'
            ? 'Approve Windows action: take_screenshot?'
            : sensitiveCall.name === 'whatsapp_send_message'
              ? 'Approve WhatsApp action: send_message?'
              : sensitiveCall.name === 'whatsapp_open_call'
                ? 'Approve WhatsApp action: open_call?'
                : sensitiveCall.name === 'hud_toggle_screening'
                  ? 'Approve WhatsApp action: set_screening?'
                  : `Approve action: ${sensitiveCall.name}?`;

        const detail =
          sensitiveCall.name === 'take_screenshot'
            ? 'Capture a screenshot via the local Windows Python agent and save it to Pictures/JARVIS_Screenshots.'
            : sensitiveCall.name === 'whatsapp_open_call'
              ? 'Opens the WhatsApp Web chat/calling interface so you can start the call manually. No automated call will be claimed as completed.'
              : undefined;

        const askLine = `Please confirm ${sensitiveCall.name.replace(/_/g, ' ')} on your HUD, ${settingsRef.current.userName.toLowerCase()}.`;
        appendMessage('jarvis', askLine, 'message');
        void speak(askLine);

        setConfirmation({
          type: confType,
          title,
          contact,
          instruction: message,
          screeningTarget:
            sensitiveCall.name === 'hud_toggle_screening'
              ? Boolean(sensitiveCall.arguments.enabled)
              : undefined,
          detail,
          onConfirm: () => {
            jarvisAudio.playConfirm();
            setConfirmation(null);
            setCoreState('THINKING');
            void (async () => {
              const execResults = [];
              for (const call of toolCalls) {
                const outcome = await executeSingleToolCall(call, true);
                recordActionOutcome(call.name, outcome);
                execResults.push({
                  callId: call.id,
                  name: call.name,
                  ok: outcome.ok,
                  status: outcome.status || (outcome.ok ? 'succeeded' : 'failed'),
                  message: outcome.message || '',
                  data: outcome.data
                    ? { ...outcome.data, thumbnailDataUrl: undefined }
                    : undefined,
                  error: outcome.error,
                });
              }
              await reportToolResultsToGemini(userPrompt, interactionSteps, execResults);
            })();
          },
          onCancel: () => {
            jarvisAudio.playCancel();
            setConfirmation(null);
            const cancelledOutcome: BridgeActionResult = {
              ok: false,
              status: 'cancelled_by_user',
              error: `User declined confirmation for ${sensitiveCall.name}.`,
            };
            recordActionOutcome(sensitiveCall.name, cancelledOutcome);
            void reportToolResultsToGemini(userPrompt, interactionSteps, [
              {
                callId: sensitiveCall.id,
                name: sensitiveCall.name,
                ok: false,
                status: 'cancelled_by_user',
                message: '',
                error: cancelledOutcome.error,
              },
            ]);
          },
        });
        return;
      }

      for (const call of toolCalls) {
        const outcome = await executeSingleToolCall(call, false);
        recordActionOutcome(call.name, outcome);
        results.push({
          callId: call.id,
          name: call.name,
          ok: outcome.ok,
          status: outcome.status || (outcome.ok ? 'succeeded' : 'failed'),
          message: outcome.message || '',
          data: outcome.data,
          error: outcome.error,
        });
      }

      await reportToolResultsToGemini(userPrompt, interactionSteps, results);
    },
    [
      appendMessage,
      executeSingleToolCall,
      recordActionOutcome,
      reportToolResultsToGemini,
      speak,
    ]
  );

  const processCommand = useCallback(
    async (rawText: string) => {
      const text = rawText.trim();
      if (!text) return;

      appendMessage('user', text, 'message');
      setCoreState('THINKING');

      // Strip leading "Jarvis," politely for cleaner intent matching
      const cleanedForBrain = text.replace(/^(?:hey\s+)?jarvis[\s,.!?:]*/i, '').trim() || text;

      try {
        const res = await fetch('/api/jarvis', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            prompt: cleanedForBrain,
            userName: settingsRef.current.userName,
            context: {
              tasks: tasksRef.current.slice(0, 12).map((t) => ({
                title: t.title,
                completed: t.completed,
              })),
              notesCount: notesRef.current.length,
              screeningOn: routinesRef.current.whatsappScreening,
              extensionConnected: bridgeStatusRef.current.extensionConnected,
              nativeHostConnected: bridgeStatusRef.current.nativeHostConnected,
              contacts: DUMMY_CONTACTS.map((c) => ({ name: c.name, phone: c.phone })),
            },
          }),
        });

        if (res.ok) {
          const data = (await res.json()) as {
            status?: string;
            reply?: string;
            toolCalls?: ValidatedToolCall[];
            interactionSteps?: unknown[];
          };
          setGeminiConfigured(true);

          if (
            data.status === 'tool_call' &&
            Array.isArray(data.toolCalls) &&
            data.toolCalls.length > 0 &&
            Array.isArray(data.interactionSteps)
          ) {
            await handleValidatedToolBatch(
              cleanedForBrain,
              data.interactionSteps,
              data.toolCalls
            );
            return;
          }

          const replyText = data.reply?.trim() || `At your service, ${settingsRef.current.userName}.`;
          appendMessage('jarvis', replyText, 'message', { source: 'gemini' });
          void speak(replyText);
          return;
        }

        if (res.status === 503) {
          setGeminiConfigured(false);
        }
      } catch {
        // Fallback to local rule-based brain gracefully when Gemini is unavailable
      }

      const localResult = runLocalBrain(
        cleanedForBrain,
        settingsRef.current.userName,
        tasksRef.current
      );
      executeBrainAction(localResult, cleanedForBrain);
    },
    [appendMessage, executeBrainAction, handleValidatedToolBatch, speak]
  );

  useEffect(() => {
    processCommandRef.current = processCommand;
  }, [processCommand]);

  // Keyboard shortcut: Spacebar starts/stops listening (when not typing in a field)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (confirmation || activeCall || activeChat || settingsOpen || bridgeOpen || quickModal) return;
      if (e.code === 'Space') {
        e.preventDefault();
        toggleListening();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeCall, activeChat, bridgeOpen, confirmation, quickModal, settingsOpen, toggleListening]);

  // Exact Reel Demo Sequence
  const handleRunDemo = useCallback(async () => {
    if (isDemoRunning) return;
    setIsDemoRunning(true);
    setIsSleeping(false);
    sleepingRef.current = false;

    const userName = settingsRef.current.userName;
    const demoCommand =
      "Jarvis, call Mummy on WhatsApp and convey the message that I'll be skipping dinner tonight";
    appendMessage('user', demoCommand, 'message');

    const promptReply = `Certainly ${userName.toLowerCase()}. Please confirm the call on your HUD.`;
    appendMessage('jarvis', promptReply, 'message', { source: 'local' });

    requestCallConfirmation('Mummy', "I'll be skipping dinner tonight", true);
    await speak(promptReply);

    // Auto-confirm after short pause so the showcase plays seamlessly like the reel
    demoTimerRef.current = window.setTimeout(() => {
      jarvisAudio.playConfirm();
      setConfirmation(null);
      setActiveCall({
        contact: 'Mummy',
        instruction: "I'll be skipping dinner tonight",
        isDemo: true,
      });
    }, 1700);
  }, [appendMessage, isDemoRunning, requestCallConfirmation, speak]);

  const handleCallFinished = useCallback(
    (summary: { contact: string; duration: string; note: string }) => {
      setActiveCall(null);
      setIsDemoRunning(false);
      appendMessage(
        'system',
        `Message relayed to ${summary.contact}: "${summary.note}" · Contact acknowledged: "Okay, thank you."`,
        'call_summary',
        { contact: summary.contact, duration: summary.duration }
      );
      const closingSpeech = `Very well. Message relayed, ${settingsRef.current.userName.toLowerCase()}. The call to ${summary.contact} has ended, and she acknowledged your message.`;
      appendMessage('jarvis', closingSpeech, 'message');
      void speak(closingSpeech);
    },
    [appendMessage, speak]
  );

  const handleCallAbort = useCallback(() => {
    setActiveCall(null);
    setIsDemoRunning(false);
    const msg = `Call ended, ${settingsRef.current.userName.toLowerCase()}.`;
    appendMessage('jarvis', msg, 'message');
    void speak(msg);
  }, [appendMessage, speak]);

  const handleToggleRoutine = (key: keyof RoutinesState) => {
    if (key === 'whatsappScreening') {
      requestScreeningConfirmation(!routines.whatsappScreening);
      return;
    }
    const nextVal = !routines[key];
    setRoutines((prev) => ({ ...prev, [key]: nextVal }));
    const labelMap: Record<keyof RoutinesState, string> = {
      morningBriefing: 'Morning Briefing',
      focusMode: 'Focus Mode',
      whatsappScreening: 'WhatsApp Screening',
      doNotDisturb: 'Do Not Disturb',
    };
    const msg = `${labelMap[key]} turned ${nextVal ? 'on' : 'off'}, ${settings.userName.toLowerCase()}.`;
    pushToast('ROUTINE TOGGLED', `${labelMap[key]}: ${nextVal ? 'ON' : 'OFF'}`, nextVal ? 'emerald' : 'cyan');
    appendMessage('jarvis', msg, 'message');
    void speak(msg);
  };

  const handleQuickAction = (
    action: 'call' | 'message' | 'task' | 'weather' | 'youtube' | 'google'
  ) => {
    if (action === 'call' || action === 'message' || action === 'task') {
      setQuickModal({ mode: action });
    } else if (action === 'weather') {
      const data = buildWeatherData('Jaipur');
      setActiveWeather(data);
      const reply = `Currently in ${data.city}, it is ${data.tempC} degrees Celsius and ${data.condition}, ${settings.userName.toLowerCase()}.`;
      appendMessage('jarvis', reply, 'message');
      void speak(reply);
    } else if (action === 'youtube') {
      requestWebsiteConfirmation('YouTube', 'https://www.youtube.com');
    } else if (action === 'google') {
      requestWebsiteConfirmation('Google', 'https://www.google.com');
    }
  };

  const handleCommandSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = commandInput.trim();
    if (!trimmed) return;
    setCommandInput('');
    void processCommand(trimmed);
  };

  const handleAddTask = (title: string, priority: TaskPriority) => {
    setTasks((prev) => [
      {
        id: `t-${Date.now()}`,
        title,
        completed: false,
        priority,
        createdAt: formatTimeNow(),
      },
      ...prev,
    ]);
    pushToast('TASK ADDED', title, 'emerald');
  };

  const handleResetStorage = () => {
    Object.values(STORAGE_KEYS).forEach((k) => window.localStorage.removeItem(k));
    setTasks(DEFAULT_TASKS);
    setNotes([]);
    setReminders([]);
    setRoutines(DEFAULT_ROUTINES);
    setSettings(DEFAULT_SETTINGS);
    setMessages([makeWelcomeMessage(DEFAULT_SETTINGS.userName)]);
    setSettingsOpen(false);
    pushToast('STORAGE CLEARED', 'Local HUD data reset to defaults.', 'cyan');
  };

  const statusHeadline =
    coreState === 'SLEEP'
      ? "SAY 'WAKE UP JARVIS'"
      : coreState === 'LISTENING'
        ? 'LISTENING...'
        : coreState === 'THINKING'
          ? 'THINKING...'
          : coreState === 'SPEAKING'
            ? 'SPEAKING...'
            : "SAY 'HEY JARVIS'";

  return (
    <div className="relative h-screen w-screen overflow-hidden flex flex-col hud-grid-bg text-cyan-50">
      {/* Subtle Scanline Overlay */}
      <div className="fixed inset-0 hud-scanlines z-10 pointer-events-none" />

      {/* Top HUD Bar */}
      <TopBar
        isDemoRunning={isDemoRunning}
        isSleeping={isSleeping}
        bridgeStatus={bridgeStatus}
        onRunDemo={handleRunDemo}
        onOpenSettings={() => setSettingsOpen(true)}
        onOpenBridge={() => {
          setBridgeOpen(true);
          void refreshBridgeStatus();
        }}
      />

      {/* Main 3-Column HUD Workspace */}
      <main className="relative z-20 flex-1 min-h-0 overflow-y-auto lg:overflow-hidden p-3 sm:p-4 grid grid-cols-1 lg:grid-cols-[270px_1fr_320px] xl:grid-cols-[290px_1fr_340px] gap-3 sm:gap-4">
        {/* Left Panel */}
        <LeftPanel
          routines={routines}
          contacts={DUMMY_CONTACTS}
          onToggleRoutine={handleToggleRoutine}
          onQuickAction={handleQuickAction}
          onContactCall={(contact) =>
            setQuickModal({ mode: 'call', contact: contact.name })
          }
          onContactMessage={(contact) =>
            setQuickModal({ mode: 'message', contact: contact.name })
          }
        />

        {/* Center Core Command Stage */}
        <section className="flex flex-col items-center justify-between gap-3 py-2 min-h-[460px] lg:min-h-0">
          {/* Top quiet hint */}
          <div className="flex items-center gap-2 font-mono-hud text-[11px] tracking-[0.2em] text-cyan-400/70">
            <span>{geminiConfigured ? 'GEMINI NEURAL LINK' : 'LOCAL COMMAND CORE'}</span>
            <span aria-hidden="true">·</span>
            <span>SPACEBAR TO TALK</span>
          </div>

          {/* Animated Holographic Core */}
          <div className="flex flex-col items-center justify-center flex-1 my-auto">
            <JarvisCore state={coreState} onClick={toggleListening} />

            {/* Big State Headline */}
            <h1
              className={`font-display text-lg sm:text-2xl font-bold tracking-[0.28em] mt-2 text-center transition-colors ${
                coreState === 'SLEEP'
                  ? 'text-cyan-900'
                  : coreState === 'LISTENING' || coreState === 'SPEAKING'
                    ? 'text-emerald-300 text-glow-green'
                    : coreState === 'THINKING'
                      ? 'text-cyan-200 text-glow-cyan'
                      : 'text-cyan-100 text-glow-cyan'
              }`}
            >
              {statusHeadline}
            </h1>

            {/* Live Interim Transcript */}
            <div className="min-h-[24px] mt-1.5 max-w-md text-center px-4">
              {interimTranscript ? (
                <p className="font-mono-hud text-xs text-emerald-300 italic truncate">
                  &ldquo;{interimTranscript}&rdquo;
                </p>
              ) : (
                <p className="font-mono-hud text-[11px] text-cyan-400/55">
                  Try: &ldquo;Call Mummy on WhatsApp and tell her I&apos;ll skip dinner&rdquo;
                </p>
              )}
            </div>

            {/* Mic Error Notice */}
            {micError && (
              <div className="mt-2 max-w-md flex items-center gap-2 px-3 py-2 rounded border border-amber-400/50 bg-amber-950/40 text-amber-200 text-xs">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{micError}</span>
              </div>
            )}

            {/* Real Action Success / Failure Indicator */}
            {lastActionBanner && (
              <div
                className={`mt-2 max-w-md flex items-center justify-between gap-2 px-3 py-1.5 rounded border text-xs ${
                  lastActionBanner.ok
                    ? 'border-emerald-400/50 bg-emerald-950/35 text-emerald-100'
                    : 'border-rose-400/55 bg-rose-950/35 text-rose-100'
                }`}
              >
                <div className="flex items-center gap-1.5 min-w-0">
                  {lastActionBanner.ok ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  ) : (
                    <XCircle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                  )}
                  <span className="truncate font-mono-hud text-[11px]">
                    {lastActionBanner.action}: {lastActionBanner.summary}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setLastActionBanner(null)}
                  aria-label="Dismiss action status"
                  className="text-cyan-300/70 hover:text-white cursor-pointer shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* External Link Banner (popup-safe fallback) */}
            {externalLinkHint && (
              <div className="mt-2 flex items-center gap-2 px-3 py-1.5 rounded border border-cyan-400/45 bg-cyan-950/50 text-xs text-cyan-100">
                <a
                  href={externalLinkHint.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 hover:text-emerald-300 underline underline-offset-2"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Open {externalLinkHint.label}</span>
                </a>
                <button
                  type="button"
                  onClick={() => setExternalLinkHint(null)}
                  aria-label="Dismiss link banner"
                  className="text-cyan-400/70 hover:text-cyan-100 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>

          {/* Big Microphone Button + Text Command Input */}
          <div className="w-full max-w-xl flex flex-col items-center gap-3 shrink-0 pb-1">
            <button
              type="button"
              onClick={toggleListening}
              aria-label={isListening ? 'Stop listening' : 'Start listening'}
              className={`w-14 h-14 rounded-full flex items-center justify-center border-2 transition-all cursor-pointer ${
                isListening
                  ? 'bg-emerald-400 border-emerald-200 text-black hud-glow-green scale-105'
                  : 'bg-cyan-950/50 border-cyan-400/75 text-cyan-200 hover:border-emerald-400 hover:text-emerald-300 hud-glow-cyan'
              }`}
            >
              {isListening ? <Mic className="w-6 h-6" /> : <MicOff className="w-6 h-6" />}
            </button>

            <form
              onSubmit={handleCommandSubmit}
              className="w-full flex items-center gap-2 hud-panel rounded-md p-1.5 border border-cyan-500/40 focus-within:border-emerald-400/75"
            >
              <input
                type="text"
                value={commandInput}
                onChange={(e) => setCommandInput(e.target.value)}
                placeholder="Type a command for Jarvis..."
                aria-label="Type a command for Jarvis"
                className="flex-1 min-w-0 bg-transparent px-3 py-2 text-sm text-cyan-50 placeholder:text-cyan-400/45 focus:outline-none"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded font-display text-xs font-bold tracking-wider bg-emerald-400 hover:bg-emerald-300 text-black transition-colors cursor-pointer shrink-0"
              >
                <Send className="w-3.5 h-3.5" />
                <span>SEND</span>
              </button>
            </form>
          </div>
        </section>

        {/* Right Panel */}
        <RightPanel
          messages={messages}
          tasks={tasks}
          reminders={reminders}
          notes={notes}
          activeBottomTab={activeBottomTab}
          onTabChange={setActiveBottomTab}
          onAddTask={handleAddTask}
          onToggleTask={(id) =>
            setTasks((prev) =>
              prev.map((t) => (t.id === id ? { ...t, completed: !t.completed } : t))
            )
          }
          onDeleteTask={(id) =>
            setTasks((prev) => prev.filter((t) => t.id !== id))
          }
          onDeleteReminder={(id) => {
            const existing = reminderTimersRef.current.get(id);
            if (existing) window.clearTimeout(existing);
            setReminders((prev) => prev.filter((r) => r.id !== id));
          }}
          onAddNote={(text) =>
            setNotes((prev) => [
              { id: `n-${Date.now()}`, text, createdAt: formatTimeNow() },
              ...prev,
            ])
          }
          onDeleteNote={(id) =>
            setNotes((prev) => prev.filter((n) => n.id !== id))
          }
          onClearChat={() => setMessages([makeWelcomeMessage(settings.userName)])}
        />
      </main>

      {/* Notification Toasts */}
      {toasts.length > 0 && (
        <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-xs w-full pointer-events-none">
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className={`pointer-events-auto hud-panel rounded-md px-3.5 py-2.5 border text-xs shadow-xl ${
                toast.tone === 'emerald'
                  ? 'border-emerald-400/60'
                  : toast.tone === 'amber'
                    ? 'border-amber-400/65'
                    : toast.tone === 'rose'
                      ? 'border-rose-400/60'
                      : 'border-cyan-400/50'
              }`}
            >
              <div className="flex items-center gap-1.5 font-display text-[10px] tracking-[0.18em] text-emerald-300 mb-0.5">
                <Bell className="w-3 h-3" />
                <span>{toast.title}</span>
              </div>
              <p className="text-cyan-50">{toast.body}</p>
            </div>
          ))}
        </div>
      )}

      {/* Confirmation Modal */}
      {confirmation && (
        <ConfirmationModal
          confirmation={confirmation}
          onConfirm={confirmation.onConfirm}
          onCancel={() => {
            if (confirmation.onCancel) confirmation.onCancel();
            else setConfirmation(null);
          }}
        />
      )}

      {/* Simulated WhatsApp Voice Call Modal */}
      {activeCall && (
        <WhatsAppCallModal
          call={activeCall}
          voiceRate={settings.voiceRate}
          onFinished={handleCallFinished}
          onAbort={handleCallAbort}
        />
      )}

      {/* Simulated WhatsApp Chat Window */}
      {activeChat && (
        <WhatsAppChatModal
          chat={activeChat}
          onClose={() => setActiveChat(null)}
        />
      )}

      {/* Weather Card Modal */}
      {activeWeather && (
        <WeatherCardModal
          weather={activeWeather}
          onClose={() => setActiveWeather(null)}
        />
      )}

      {/* Settings Modal */}
      {settingsOpen && (
        <SettingsModal
          settings={settings}
          geminiConfigured={geminiConfigured}
          onChange={setSettings}
          onResetStorage={handleResetStorage}
          onClose={() => setSettingsOpen(false)}
        />
      )}

      {/* Windows PC Control Bridge Modal */}
      {bridgeOpen && (
        <BridgeStatusModal
          status={bridgeStatus}
          checking={bridgeChecking}
          extensionId={extensionId}
          permissions={bridgePermissions}
          actionHistory={actionHistory}
          onExtensionIdChange={setExtensionId}
          onPermissionsChange={setBridgePermissions}
          onRefreshStatus={() => void refreshBridgeStatus()}
          onClose={() => setBridgeOpen(false)}
        />
      )}

      {/* Quick Action Modal (Call / Message / Task) */}
      {quickModal && (
        <QuickInputModal
          mode={quickModal.mode}
          initialContact={quickModal.contact}
          contacts={DUMMY_CONTACTS.map((c) => c.name)}
          onSubmitCall={(contact, instruction) => {
            const reply = `Certainly ${settings.userName.toLowerCase()}. Please confirm the call on your HUD.`;
            appendMessage('jarvis', reply, 'message');
            requestCallConfirmation(contact, instruction);
            void speak(reply);
          }}
          onSubmitMessage={(contact, message) => {
            const reply = `Of course ${settings.userName.toLowerCase()}. Please confirm the message on your HUD.`;
            appendMessage('jarvis', reply, 'message');
            requestMessageConfirmation(contact, message);
            void speak(reply);
          }}
          onSubmitTask={(title, priority) => {
            handleAddTask(title, priority);
            setActiveBottomTab('tasks');
            const reply = `Task added, ${settings.userName.toLowerCase()}: "${title}".`;
            appendMessage('jarvis', reply, 'message');
            void speak(reply);
          }}
          onClose={() => setQuickModal(null)}
        />
      )}
    </div>
  );
}
