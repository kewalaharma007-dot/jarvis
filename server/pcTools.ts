// Shared strict allowlist of JARVIS Windows PC, Browser, WhatsApp & HUD actions.
// Used by the server for Gemini function declarations + validation, and by the frontend
// for permission gating and confirmation requirements.

export const APPROVED_APPS = {
  chrome: 'Google Chrome',
  whatsapp_web: 'WhatsApp Web',
  youtube: 'YouTube',
  notepad: 'Notepad',
  calculator: 'Calculator',
  file_explorer: 'File Explorer',
  paint: 'Paint',
  settings: 'Windows Settings',
  task_manager: 'Task Manager',
  snipping_tool: 'Snipping Tool',
  vs_code: 'Visual Studio Code',
  spotify: 'Spotify',
};

export const APPROVED_SHORTCUTS = [
  'ctrl+c',
  'ctrl+v',
  'ctrl+x',
  'ctrl+a',
  'ctrl+z',
  'ctrl+y',
  'ctrl+s',
  'ctrl+f',
  'ctrl+t',
  'ctrl+w',
  'ctrl+l',
  'ctrl+n',
  'ctrl+shift+t',
  'ctrl+tab',
  'ctrl+shift+tab',
  'alt+tab',
  'alt+f4',
  'win+d',
  'win+e',
  'win+l',
  'enter',
  'escape',
  'backspace',
  'tab',
  'space',
  'up',
  'down',
  'left',
  'right',
  'page_up',
  'page_down',
  'home',
  'end',
  'f5',
  'volume_up',
  'volume_down',
  'volume_mute',
  'media_play_pause',
  'media_next',
  'media_prev',
];

export const TOOL_METADATA = {
  open_application: {
    target: 'native',
    permission: 'apps',
    requiresConfirmation: false,
    description: 'Launch an approved Windows application.',
  },
  type_text: {
    target: 'native',
    permission: 'input',
    requiresConfirmation: false,
    description: 'Type plain text into the currently focused window.',
  },
  press_shortcut: {
    target: 'native',
    permission: 'input',
    requiresConfirmation: false,
    description: 'Press an allowlisted keyboard shortcut.',
  },
  scroll_page: {
    target: 'native',
    permission: 'input',
    requiresConfirmation: false,
    description: 'Scroll the active window.',
  },
  move_click_mouse: {
    target: 'native',
    permission: 'input',
    requiresConfirmation: false,
    description: 'Move the mouse cursor and optionally click.',
  },
  switch_window: {
    target: 'native',
    permission: 'input',
    requiresConfirmation: false,
    description: 'Switch focus to another open window.',
  },
  take_screenshot: {
    target: 'native',
    permission: 'screenshot',
    requiresConfirmation: true,
    description: 'Capture a screenshot (requires explicit user confirmation).',
  },
  open_website: {
    target: 'extension',
    permission: 'browser',
    requiresConfirmation: false,
    description: 'Open an http/https website in Chrome.',
  },
  search_google: {
    target: 'extension',
    permission: 'browser',
    requiresConfirmation: false,
    description: 'Open a Google search tab in Chrome.',
  },
  manage_browser_tabs: {
    target: 'extension',
    permission: 'browser',
    requiresConfirmation: false,
    description: 'Create, close, reload, list, or switch browser tabs.',
  },
  navigate_browser: {
    target: 'extension',
    permission: 'browser',
    requiresConfirmation: false,
    description: 'Navigate active tab back, forward, refresh, or to a URL.',
  },
  interact_webpage: {
    target: 'extension',
    permission: 'browser',
    requiresConfirmation: false,
    description: 'Interact with a supported webpage (scroll, focus, click text, read summary).',
  },
  whatsapp_find_contact: {
    target: 'hud',
    permission: 'whatsapp',
    requiresConfirmation: false,
    description: 'Look up a saved contact for WhatsApp.',
  },
  whatsapp_open_chat: {
    target: 'extension',
    permission: 'whatsapp',
    requiresConfirmation: false,
    description: 'Open a WhatsApp Web conversation with optional draft text.',
  },
  whatsapp_send_message: {
    target: 'extension',
    permission: 'whatsapp',
    requiresConfirmation: true,
    description: 'Send a WhatsApp Web message after explicit user confirmation.',
  },
  whatsapp_open_call: {
    target: 'extension',
    permission: 'whatsapp',
    requiresConfirmation: true,
    description: 'Open WhatsApp chat/calling interface for a contact (does NOT complete calls automatically).',
  },
  hud_manage_task: {
    target: 'hud',
    permission: 'hud',
    requiresConfirmation: false,
    description: 'Add, list, complete, delete, or clear tasks in the HUD.',
  },
  hud_add_reminder: {
    target: 'hud',
    permission: 'hud',
    requiresConfirmation: false,
    description: 'Schedule a timed reminder inside the HUD.',
  },
  hud_add_note: {
    target: 'hud',
    permission: 'hud',
    requiresConfirmation: false,
    description: 'Save or list personal notes in the HUD.',
  },
  hud_toggle_screening: {
    target: 'hud',
    permission: 'whatsapp',
    requiresConfirmation: true,
    description: 'Enable or disable the WhatsApp Screening routine in the HUD.',
  },
  hud_get_weather: {
    target: 'hud',
    permission: 'hud',
    requiresConfirmation: false,
    description: 'Show the weather card for a city.',
  },
  hud_get_time_date: {
    target: 'hud',
    permission: 'hud',
    requiresConfirmation: false,
    description: 'Get the current local time or date.',
  },
  hud_calculate: {
    target: 'hud',
    permission: 'hud',
    requiresConfirmation: false,
    description: 'Safely evaluate an arithmetic calculation.',
  },
  hud_set_sleep_state: {
    target: 'hud',
    permission: 'hud',
    requiresConfirmation: false,
    description: 'Enter or exit JARVIS standby/sleep mode.',
  },
};

export const GEMINI_FUNCTION_TOOLS = [
  {
    type: 'function' as const,
    name: 'open_application',
    description: 'Launch an approved Windows application via the local Python Windows agent. Allowed app IDs: chrome, whatsapp_web, youtube, notepad, calculator, file_explorer, paint, settings, task_manager, snipping_tool, vs_code, spotify.',
    parameters: {
      type: 'object',
      properties: {
        app: {
          type: 'string',
          enum: Object.keys(APPROVED_APPS),
          description: 'Allowlisted application identifier.',
        },
      },
      required: ['app'],
    },
  },
  {
    type: 'function' as const,
    name: 'type_text',
    description: 'Type plain text into the currently active Windows application (max 500 chars).',
    parameters: {
      type: 'object',
      properties: {
        text: {
          type: 'string',
          description: 'Exact text to type.',
        },
        pressEnter: {
          type: 'boolean',
          description: 'Whether to press Enter after typing.',
        },
      },
      required: ['text'],
    },
  },
  {
    type: 'function' as const,
    name: 'press_shortcut',
    description: 'Press an allowlisted keyboard shortcut or media key on Windows.',
    parameters: {
      type: 'object',
      properties: {
        shortcut: {
          type: 'string',
          enum: APPROVED_SHORTCUTS,
          description: 'Shortcut identifier from the strict allowlist.',
        },
      },
      required: ['shortcut'],
    },
  },
  {
    type: 'function' as const,
    name: 'scroll_page',
    description: 'Scroll the currently active window on Windows.',
    parameters: {
      type: 'object',
      properties: {
        direction: {
          type: 'string',
          enum: ['up', 'down', 'left', 'right'],
        },
        amount: {
          type: 'integer',
          description: 'Scroll steps from 1 to 10.',
        },
      },
      required: ['direction'],
    },
  },
  {
    type: 'function' as const,
    name: 'move_click_mouse',
    description: 'Move the mouse cursor to screen coordinates and optionally click.',
    parameters: {
      type: 'object',
      properties: {
        x: { type: 'integer', description: 'X coordinate in pixels (0 to screen width).' },
        y: { type: 'integer', description: 'Y coordinate in pixels (0 to screen height).' },
        button: {
          type: 'string',
          enum: ['none', 'left', 'right', 'double'],
          description: 'Click action to perform after moving.',
        },
      },
      required: ['x', 'y'],
    },
  },
  {
    type: 'function' as const,
    name: 'switch_window',
    description: 'Switch focus to another open Windows application window by partial title, or cycle windows with Alt+Tab when omitted.',
    parameters: {
      type: 'object',
      properties: {
        windowTitle: {
          type: 'string',
          description: 'Optional window title keyword to focus.',
        },
      },
    },
  },
  {
    type: 'function' as const,
    name: 'take_screenshot',
    description: 'Take a screenshot of the Windows desktop. Always requires explicit user permission/confirmation on the HUD.',
    parameters: {
      type: 'object',
      properties: {
        reason: {
          type: 'string',
          description: 'Brief reason for taking the screenshot.',
        },
      },
    },
  },
  {
    type: 'function' as const,
    name: 'open_website',
    description: 'Open an http or https URL in Chrome via the extension bridge.',
    parameters: {
      type: 'object',
      properties: {
        url: { type: 'string', description: 'Full https:// or http:// URL.' },
        label: { type: 'string', description: 'Short friendly site name.' },
      },
      required: ['url'],
    },
  },
  {
    type: 'function' as const,
    name: 'search_google',
    description: 'Open a Google search query in a new Chrome tab (or search YouTube when platform is youtube).',
    parameters: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Search query text.' },
        platform: {
          type: 'string',
          enum: ['google', 'youtube'],
          description: 'Search engine target. Defaults to google.',
        },
      },
      required: ['query'],
    },
  },
  {
    type: 'function' as const,
    name: 'manage_browser_tabs',
    description: 'Create, close, reload, list, or switch browser tabs in Chrome.',
    parameters: {
      type: 'object',
      properties: {
        action: {
          type: 'string',
          enum: ['new_tab', 'close_tab', 'next_tab', 'prev_tab', 'list_tabs', 'reload_tab', 'switch_tab'],
        },
        url: { type: 'string', description: 'Optional URL for new_tab.' },
        tabIndex: { type: 'integer', description: 'Optional 0-based tab index for switch_tab or close_tab.' },
      },
      required: ['action'],
    },
  },
  {
    type: 'function' as const,
    name: 'navigate_browser',
    description: 'Navigate the active Chrome tab back, forward, refresh, or to a specific URL.',
    parameters: {
      type: 'object',
      properties: {
        direction: {
          type: 'string',
          enum: ['back', 'forward', 'refresh', 'url'],
        },
        url: { type: 'string', description: 'Required when direction is url.' },
      },
      required: ['direction'],
    },
  },
  {
    type: 'function' as const,
    name: 'interact_webpage',
    description: 'Interact safely with the active webpage in Chrome (scroll, click a button/link by visible text, focus search box, or extract concise page summary).',
    parameters: {
      type: 'object',
      properties: {
        action: {
          type: 'string',
          enum: ['click_text', 'scroll_top', 'scroll_bottom', 'focus_search', 'page_summary'],
        },
        target: { type: 'string', description: 'Visible text to click when action is click_text.' },
      },
      required: ['action'],
    },
  },
  {
    type: 'function' as const,
    name: 'whatsapp_find_contact',
    description: 'Find a saved contact by name from the user HUD contacts directory.',
    parameters: {
      type: 'object',
      properties: {
        name: { type: 'string', description: 'Contact name to look up.' },
      },
      required: ['name'],
    },
  },
  {
    type: 'function' as const,
    name: 'whatsapp_open_chat',
    description: 'Open the WhatsApp Web conversation for a contact and optionally prepare a draft message without sending it.',
    parameters: {
      type: 'object',
      properties: {
        contact: { type: 'string', description: 'Contact name.' },
        draftMessage: { type: 'string', description: 'Optional message to pre-fill in the chat box.' },
      },
      required: ['contact'],
    },
  },
  {
    type: 'function' as const,
    name: 'whatsapp_send_message',
    description: 'Send a WhatsApp Web message to a contact. Always requires explicit user confirmation on the HUD before sending.',
    parameters: {
      type: 'object',
      properties: {
        contact: { type: 'string', description: 'Contact name.' },
        message: { type: 'string', description: 'Exact message text to send.' },
      },
      required: ['contact', 'message'],
    },
  },
  {
    type: 'function' as const,
    name: 'whatsapp_open_call',
    description: 'Open the WhatsApp conversation/calling interface for a contact so the user can place or confirm the call. Never claim the call was completed automatically.',
    parameters: {
      type: 'object',
      properties: {
        contact: { type: 'string', description: 'Contact name.' },
        purpose: { type: 'string', description: 'Optional message/reason user wants to convey.' },
      },
      required: ['contact'],
    },
  },
  {
    type: 'function' as const,
    name: 'hud_manage_task',
    description: 'Manage tasks in the JARVIS HUD Tasks panel.',
    parameters: {
      type: 'object',
      properties: {
        action: { type: 'string', enum: ['add', 'list', 'complete', 'delete', 'clear'] },
        task: { type: 'string', description: 'Task title or keyword.' },
        priority: { type: 'string', enum: ['high', 'medium', 'low'] },
      },
      required: ['action'],
    },
  },
  {
    type: 'function' as const,
    name: 'hud_add_reminder',
    description: 'Add a timed reminder in the HUD.',
    parameters: {
      type: 'object',
      properties: {
        text: { type: 'string', description: 'Reminder text.' },
        delayExpression: { type: 'string', description: 'Delay phrase such as "in 1 minute" or "in 30 seconds".' },
      },
      required: ['text'],
    },
  },
  {
    type: 'function' as const,
    name: 'hud_add_note',
    description: 'Save or list personal notes in the HUD.',
    parameters: {
      type: 'object',
      properties: {
        action: { type: 'string', enum: ['add', 'list'] },
        text: { type: 'string', description: 'Note content when action is add.' },
      },
      required: ['action'],
    },
  },
  {
    type: 'function' as const,
    name: 'hud_toggle_screening',
    description: 'Turn WhatsApp Call Screening routine ON or OFF in the HUD (requires confirmation).',
    parameters: {
      type: 'object',
      properties: {
        enabled: { type: 'boolean' },
      },
      required: ['enabled'],
    },
  },
  {
    type: 'function' as const,
    name: 'hud_get_weather',
    description: 'Display weather card for a city in the HUD.',
    parameters: {
      type: 'object',
      properties: {
        city: { type: 'string', description: 'City name (defaults to Jaipur).' },
      },
    },
  },
  {
    type: 'function' as const,
    name: 'hud_get_time_date',
    description: 'Return the current local time or date.',
    parameters: {
      type: 'object',
      properties: {
        kind: { type: 'string', enum: ['time', 'date', 'both'] },
      },
      required: ['kind'],
    },
  },
  {
    type: 'function' as const,
    name: 'hud_calculate',
    description: 'Evaluate a basic arithmetic expression safely.',
    parameters: {
      type: 'object',
      properties: {
        expression: { type: 'string' },
      },
      required: ['expression'],
    },
  },
  {
    type: 'function' as const,
    name: 'hud_set_sleep_state',
    description: 'Put JARVIS into standby sleep mode or wake it back up.',
    parameters: {
      type: 'object',
      properties: {
        sleeping: { type: 'boolean' },
      },
      required: ['sleeping'],
    },
  },
];

function isSafeHttpUrl(rawUrl: string): boolean {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) return false;
  try {
    const parsed = new URL(rawUrl.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function validateToolCall(name: string, rawArgs: unknown): {
  ok: boolean;
  sanitized?: Record<string, unknown>;
  error?: string;
} {
  if (!name || !(name in TOOL_METADATA)) {
    return { ok: false, error: `Action "${name}" is not in the JARVIS allowlist.` };
  }

  const args = rawArgs && typeof rawArgs === 'object' ? (rawArgs as Record<string, unknown>) : {};

  switch (name) {
    case 'open_application': {
      const app = typeof args.app === 'string' ? args.app.trim().toLowerCase() : '';
      if (!(app in APPROVED_APPS)) {
        return { ok: false, error: `Application "${app}" is not approved.` };
      }
      return { ok: true, sanitized: { app, label: APPROVED_APPS[app as keyof typeof APPROVED_APPS] } };
    }
    case 'type_text': {
      const text = typeof args.text === 'string' ? args.text.slice(0, 500) : '';
      if (!text.length) return { ok: false, error: 'Text to type cannot be empty.' };
      return { ok: true, sanitized: { text, pressEnter: Boolean(args.pressEnter) } };
    }
    case 'press_shortcut': {
      const shortcut = typeof args.shortcut === 'string' ? args.shortcut.trim().toLowerCase() : '';
      if (!APPROVED_SHORTCUTS.includes(shortcut)) {
        return { ok: false, error: `Shortcut "${shortcut}" is not in the allowlist.` };
      }
      return { ok: true, sanitized: { shortcut } };
    }
    case 'scroll_page': {
      const dir = typeof args.direction === 'string' ? args.direction.toLowerCase() : 'down';
      if (!['up', 'down', 'left', 'right'].includes(dir)) {
        return { ok: false, error: 'Invalid scroll direction.' };
      }
      const rawAmt = Number(args.amount);
      const amount = Number.isFinite(rawAmt) ? Math.max(1, Math.min(10, Math.round(rawAmt))) : 3;
      return { ok: true, sanitized: { direction: dir, amount } };
    }
    case 'move_click_mouse': {
      const x = Math.round(Number(args.x));
      const y = Math.round(Number(args.y));
      if (!Number.isFinite(x) || !Number.isFinite(y) || x < 0 || y < 0 || x > 10000 || y > 10000) {
        return { ok: false, error: 'Mouse coordinates out of valid bounds (0..10000).' };
      }
      const button = typeof args.button === 'string' ? args.button.toLowerCase() : 'left';
      if (!['none', 'left', 'right', 'double'].includes(button)) {
        return { ok: false, error: 'Invalid mouse button option.' };
      }
      return { ok: true, sanitized: { x, y, button } };
    }
    case 'switch_window': {
      const windowTitle = typeof args.windowTitle === 'string' ? args.windowTitle.trim().slice(0, 80) : '';
      return { ok: true, sanitized: { windowTitle } };
    }
    case 'take_screenshot': {
      const reason = typeof args.reason === 'string' ? args.reason.trim().slice(0, 140) : 'User requested screenshot';
      return { ok: true, sanitized: { reason } };
    }
    case 'open_website': {
      const rawUrl = typeof args.url === 'string' ? args.url.trim() : '';
      const candidate = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
      if (!isSafeHttpUrl(candidate)) {
        return { ok: false, error: 'Only http:// and https:// URLs are permitted.' };
      }
      const label = typeof args.label === 'string' && args.label.trim()
        ? args.label.trim().slice(0, 60)
        : new URL(candidate).hostname.replace(/^www\./, '');
      return { ok: true, sanitized: { url: candidate, label } };
    }
    case 'search_google': {
      const query = typeof args.query === 'string' ? args.query.trim().slice(0, 240) : '';
      if (!query) return { ok: false, error: 'Search query is required.' };
      const platform = args.platform === 'youtube' ? 'youtube' : 'google';
      const url = platform === 'youtube'
        ? `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`
        : `https://www.google.com/search?q=${encodeURIComponent(query)}`;
      return { ok: true, sanitized: { query, platform, url } };
    }
    case 'manage_browser_tabs': {
      const action = typeof args.action === 'string' ? args.action : '';
      if (!['new_tab', 'close_tab', 'next_tab', 'prev_tab', 'list_tabs', 'reload_tab', 'switch_tab'].includes(action)) {
        return { ok: false, error: 'Unsupported tab action.' };
      }
      const sanitized: Record<string, unknown> = { action };
      if (typeof args.url === 'string' && args.url.trim()) {
        const candidate = /^https?:\/\//i.test(args.url.trim()) ? args.url.trim() : `https://${args.url.trim()}`;
        if (!isSafeHttpUrl(candidate)) {
          return { ok: false, error: 'Only http:// and https:// URLs are permitted for new tabs.' };
        }
        sanitized.url = candidate;
      }
      if (args.tabIndex !== undefined) {
        const idx = Number(args.tabIndex);
        if (!Number.isInteger(idx) || idx < 0 || idx > 200) {
          return { ok: false, error: 'Invalid tab index.' };
        }
        sanitized.tabIndex = idx;
      }
      return { ok: true, sanitized };
    }
    case 'navigate_browser': {
      const direction = typeof args.direction === 'string' ? args.direction : '';
      if (!['back', 'forward', 'refresh', 'url'].includes(direction)) {
        return { ok: false, error: 'Invalid browser navigation direction.' };
      }
      const sanitized: Record<string, unknown> = { direction };
      if (direction === 'url') {
        const rawUrl = typeof args.url === 'string' ? args.url.trim() : '';
        const candidate = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
        if (!isSafeHttpUrl(candidate)) {
          return { ok: false, error: 'Valid http/https URL required for navigation.' };
        }
        sanitized.url = candidate;
      }
      return { ok: true, sanitized };
    }
    case 'interact_webpage': {
      const action = typeof args.action === 'string' ? args.action : '';
      if (!['click_text', 'scroll_top', 'scroll_bottom', 'focus_search', 'page_summary'].includes(action)) {
        return { ok: false, error: 'Unsupported webpage interaction.' };
      }
      const target = typeof args.target === 'string' ? args.target.trim().slice(0, 120) : '';
      if (action === 'click_text' && !target) {
        return { ok: false, error: 'Target text is required for click_text.' };
      }
      return { ok: true, sanitized: { action, target } };
    }
    case 'whatsapp_find_contact': {
      const nameStr = typeof args.name === 'string' ? args.name.trim().slice(0, 80) : '';
      if (!nameStr) return { ok: false, error: 'Contact name is required.' };
      return { ok: true, sanitized: { name: nameStr } };
    }
    case 'whatsapp_open_chat': {
      const contact = typeof args.contact === 'string' ? args.contact.trim().slice(0, 80) : '';
      if (!contact) return { ok: false, error: 'Contact name is required.' };
      const draftMessage = typeof args.draftMessage === 'string' ? args.draftMessage.trim().slice(0, 800) : '';
      return { ok: true, sanitized: { contact, draftMessage } };
    }
    case 'whatsapp_send_message': {
      const contact = typeof args.contact === 'string' ? args.contact.trim().slice(0, 80) : '';
      const message = typeof args.message === 'string' ? args.message.trim().slice(0, 800) : '';
      if (!contact || !message) return { ok: false, error: 'Contact and message are both required.' };
      return { ok: true, sanitized: { contact, message } };
    }
    case 'whatsapp_open_call': {
      const contact = typeof args.contact === 'string' ? args.contact.trim().slice(0, 80) : '';
      if (!contact) return { ok: false, error: 'Contact name is required.' };
      const purpose = typeof args.purpose === 'string' ? args.purpose.trim().slice(0, 400) : '';
      return { ok: true, sanitized: { contact, purpose } };
    }
    case 'hud_manage_task': {
      const action = typeof args.action === 'string' ? args.action : '';
      if (!['add', 'list', 'complete', 'delete', 'clear'].includes(action)) {
        return { ok: false, error: 'Invalid task action.' };
      }
      const priority = args.priority === 'high' || args.priority === 'low' ? args.priority : 'medium';
      const task = typeof args.task === 'string' ? args.task.trim().slice(0, 200) : '';
      return { ok: true, sanitized: { action, task, priority } };
    }
    case 'hud_add_reminder': {
      const text = typeof args.text === 'string' ? args.text.trim().slice(0, 200) : '';
      if (!text) return { ok: false, error: 'Reminder text is required.' };
      const delayExpression = typeof args.delayExpression === 'string' ? args.delayExpression.trim().slice(0, 60) : 'in 1 minute';
      return { ok: true, sanitized: { text, delayExpression } };
    }
    case 'hud_add_note': {
      const action = args.action === 'list' ? 'list' : 'add';
      const text = typeof args.text === 'string' ? args.text.trim().slice(0, 500) : '';
      if (action === 'add' && !text) return { ok: false, error: 'Note text is required.' };
      return { ok: true, sanitized: { action, text } };
    }
    case 'hud_toggle_screening': {
      return { ok: true, sanitized: { enabled: Boolean(args.enabled) } };
    }
    case 'hud_get_weather': {
      const city = typeof args.city === 'string' && args.city.trim() ? args.city.trim().slice(0, 60) : 'Jaipur';
      return { ok: true, sanitized: { city } };
    }
    case 'hud_get_time_date': {
      const kind = args.kind === 'time' || args.kind === 'date' ? args.kind : 'both';
      return { ok: true, sanitized: { kind } };
    }
    case 'hud_calculate': {
      const expression = typeof args.expression === 'string' ? args.expression.trim().slice(0, 100) : '';
      if (!expression) return { ok: false, error: 'Math expression is required.' };
      return { ok: true, sanitized: { expression } };
    }
    case 'hud_set_sleep_state': {
      return { ok: true, sanitized: { sleeping: Boolean(args.sleeping) } };
    }
    default:
      return { ok: false, error: `Unhandled action "${name}".` };
  }
}
