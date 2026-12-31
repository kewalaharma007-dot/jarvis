export type JarvisCoreState = 'IDLE' | 'LISTENING' | 'THINKING' | 'SPEAKING' | 'SLEEP';

export type JarvisActionType =
  | 'none'
  | 'make_call'
  | 'send_message'
  | 'add_task'
  | 'show_tasks'
  | 'complete_task'
  | 'delete_task'
  | 'add_reminder'
  | 'add_note'
  | 'show_notes'
  | 'open_website'
  | 'search_google'
  | 'play_youtube'
  | 'weather'
  | 'time'
  | 'date'
  | 'joke'
  | 'screening_on'
  | 'screening_off'
  | 'clear_tasks'
  | 'sleep'
  | 'wake'
  | 'calculate';

export interface JarvisBrainResponse {
  reply: string;
  action: JarvisActionType;
  contact?: string;
  message?: string;
  task?: string;
  query?: string;
  url?: string;
  source?: 'gemini' | 'local';
}

export interface ChatMessage {
  id: string;
  sender: 'user' | 'jarvis' | 'system';
  text: string;
  timestamp: string;
  kind?: 'message' | 'call_summary' | 'chat_summary' | 'weather';
  meta?: {
    contact?: string;
    duration?: string;
    note?: string;
    source?: 'gemini' | 'local';
  };
}

export type TaskPriority = 'high' | 'medium' | 'low';

export interface TaskItem {
  id: string;
  title: string;
  completed: boolean;
  priority: TaskPriority;
  createdAt: string;
}

export interface ReminderItem {
  id: string;
  text: string;
  triggerAt: number;
  label: string;
  fired: boolean;
}

export interface NoteItem {
  id: string;
  text: string;
  createdAt: string;
}

export interface Contact {
  id: string;
  name: string;
  relation: string;
  phone: string;
  accent: string;
}

export interface RoutinesState {
  morningBriefing: boolean;
  focusMode: boolean;
  whatsappScreening: boolean;
  doNotDisturb: boolean;
}

export interface JarvisSettings {
  userName: string;
  voiceRate: number;
  wakeWordEnabled: boolean;
  soundEnabled: boolean;
}

export interface PendingConfirmation {
  type:
    | 'make_call'
    | 'send_message'
    | 'set_screening'
    | 'open_website'
    | 'take_screenshot'
    | 'whatsapp_send_message'
    | 'whatsapp_open_call'
    | 'sensitive_pc_action';
  title: string;
  contact?: string;
  instruction?: string;
  screeningTarget?: boolean;
  url?: string;
  siteLabel?: string;
  detail?: string;
  onConfirm: () => void;
  onCancel?: () => void;
}

export interface SimulatedCallState {
  contact: string;
  instruction: string;
  isDemo?: boolean;
}

export interface SimulatedChatState {
  contact: string;
  message: string;
}

export interface WeatherData {
  city: string;
  tempC: number;
  condition: string;
  humidity: number;
  windKmh: number;
  feelsLikeC: number;
  uvIndex: string;
  airQuality: string;
}

export interface ToastNotice {
  id: string;
  title: string;
  body: string;
  tone: 'cyan' | 'emerald' | 'amber' | 'rose';
}

export interface SystemMetrics {
  cpu: number;
  memory: number;
  disk: number;
  network: number;
}

export interface BridgePermissions {
  apps: boolean;
  input: boolean;
  browser: boolean;
  screenshot: boolean;
  whatsapp: boolean;
}

export interface BridgeHostInfo {
  agent?: string;
  version?: string;
  os?: string;
  python?: string;
  screen?: string;
  capabilities?: {
    pyautogui?: boolean;
    pillow?: boolean;
    pygetwindow?: boolean;
  };
}

export interface BridgeStatus {
  extensionConnected: boolean;
  nativeHostConnected: boolean;
  extensionId: string;
  extensionVersion: string;
  nativeError: string | null;
  hostInfo: BridgeHostInfo | null;
  checkedAt: string;
  latencyMs: number;
}

export interface BridgeActionResult {
  ok: boolean;
  status?: string;
  message?: string;
  error?: string;
  data?: Record<string, unknown>;
}

export interface ActionExecutionRecord {
  id: string;
  action: string;
  ok: boolean;
  status: string;
  summary: string;
  timestamp: string;
  thumbnailDataUrl?: string;
}

export interface ValidatedToolCall {
  id: string;
  name: string;
  arguments: Record<string, unknown>;
  target: 'native' | 'extension' | 'hud';
  permission: 'apps' | 'input' | 'browser' | 'screenshot' | 'whatsapp' | 'hud';
  requiresConfirmation: boolean;
  description: string;
}

