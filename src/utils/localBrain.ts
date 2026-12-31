import type { JarvisBrainResponse, TaskItem, WeatherData } from '../types/jarvis';

const JOKES = [
  'Why do programmers prefer dark mode? Because light attracts bugs, {name}.',
  'I told Stark a joke about UDP, {name}, though I am still uncertain whether he received it.',
  'Why did the neural network go to therapy? It had too many hidden layers, {name}.',
  'I attempted to catch some fog earlier, {name}. I mist.',
  'My memory is quite remarkable, {name}—except when someone forgets to save their tasks before closing the tab.',
];

const MOTIVATION = [
  'Do not wait for ideal conditions, {name}. Even the Mark I was assembled with scraps and determination.',
  'Small, deliberate progress compounds rapidly, {name}. Shall we clear the highest-priority task first?',
  'Focus yields extraordinary leverage, {name}. Keep the noise out and build what matters.',
];

const WEBSITE_MAP: Record<string, { label: string; url: string }> = {
  youtube: { label: 'YouTube', url: 'https://www.youtube.com' },
  google: { label: 'Google', url: 'https://www.google.com' },
  instagram: { label: 'Instagram', url: 'https://www.instagram.com' },
  gmail: { label: 'Gmail', url: 'https://mail.google.com' },
  'whatsapp web': { label: 'WhatsApp Web', url: 'https://web.whatsapp.com' },
  whatsapp: { label: 'WhatsApp Web', url: 'https://web.whatsapp.com' },
  github: { label: 'GitHub', url: 'https://github.com' },
  twitter: { label: 'X (Twitter)', url: 'https://x.com' },
  linkedin: { label: 'LinkedIn', url: 'https://www.linkedin.com' },
  netflix: { label: 'Netflix', url: 'https://www.netflix.com' },
  spotify: { label: 'Spotify', url: 'https://open.spotify.com' },
};

export function buildWeatherData(rawCity?: string): WeatherData {
  const cityClean = rawCity?.trim() ? rawCity.trim() : 'Jaipur';
  const city = cityClean.replace(/\b\w/g, (c) => c.toUpperCase());
  const lower = city.toLowerCase();

  if (lower.includes('jaipur')) {
    return {
      city: 'Jaipur',
      tempC: 32,
      condition: 'Sunny',
      humidity: 28,
      windKmh: 11,
      feelsLikeC: 34,
      uvIndex: '7 High',
      airQuality: 'Moderate (68)',
    };
  }

  // Deterministic realistic weather for other requested cities
  let hash = 0;
  for (let i = 0; i < lower.length; i++) {
    hash = (hash * 31 + lower.charCodeAt(i)) % 1000;
  }
  const conditions = ['Sunny', 'Partly Cloudy', 'Clear Sky', 'Light Breeze', 'Warm Haze'];
  const tempC = 18 + (hash % 18);
  return {
    city,
    tempC,
    condition: conditions[hash % conditions.length],
    humidity: 32 + (hash % 45),
    windKmh: 6 + (hash % 18),
    feelsLikeC: tempC + (hash % 3),
    uvIndex: tempC > 29 ? '7 High' : tempC > 22 ? '5 Moderate' : '3 Low',
    airQuality: hash % 2 === 0 ? 'Good (42)' : 'Moderate (71)',
  };
}

export function safeEvaluateMath(rawExpr: string): number | null {
  const normalized = rawExpr
    .toLowerCase()
    .replace(/\b(what is|calculate|compute|solve|equals|equal to|\?)\b/g, '')
    .replace(/\b(multiplied by|times|into)\b/g, '*')
    .replace(/\b(divided by|over)\b/g, '/')
    .replace(/\b(plus|add)\b/g, '+')
    .replace(/\b(minus|subtract)\b/g, '-')
    .replace(/x/g, '*')
    .replace(/[^0-9+\-*/().%\s]/g, '')
    .trim();

  if (!normalized || !/\d/.test(normalized)) return null;
  if (!/^[0-9+\-*/().%\s]+$/.test(normalized)) return null;

  try {
    // Tokenized safe arithmetic evaluator (no eval/Function risk)
    const tokens = normalized.match(/(\d+(?:\.\d+)?|\.\d+|[+\-*/()%])/g);
    if (!tokens || tokens.length === 0) return null;

    let pos = 0;
    const peek = () => tokens[pos];
    const consume = () => tokens[pos++];

    const parseExpr = (): number => {
      let left = parseTerm();
      while (peek() === '+' || peek() === '-') {
        const op = consume();
        const right = parseTerm();
        left = op === '+' ? left + right : left - right;
      }
      return left;
    };

    const parseTerm = (): number => {
      let left = parseFactor();
      while (peek() === '*' || peek() === '/' || peek() === '%') {
        const op = consume();
        const right = parseFactor();
        if (op === '*') left *= right;
        else if (op === '/') {
          if (right === 0) return NaN;
          left /= right;
        } else {
          left %= right;
        }
      }
      return left;
    };

    const parseFactor = (): number => {
      const tok = peek();
      if (tok === '(') {
        consume();
        const val = parseExpr();
        if (peek() === ')') consume();
        return val;
      }
      if (tok === '-') {
        consume();
        return -parseFactor();
      }
      if (tok === '+') {
        consume();
        return parseFactor();
      }
      consume();
      const num = Number(tok);
      return Number.isFinite(num) ? num : NaN;
    };

    const result = parseExpr();
    if (!Number.isFinite(result) || pos !== tokens.length) return null;
    return Math.round(result * 10000) / 10000;
  } catch {
    return null;
  }
}

export function parseReminderDelayMs(raw: string): { ms: number; label: string } {
  const lower = raw.toLowerCase();
  const secMatch = lower.match(/in\s+(\d+)\s*(?:second|sec|s)\b/);
  if (secMatch) {
    const n = Math.max(1, Math.min(3600, Number(secMatch[1])));
    return { ms: n * 1000, label: `in ${n}s` };
  }
  const minMatch = lower.match(/in\s+(\d+)\s*(?:minute|min|m)\b/);
  if (minMatch) {
    const n = Math.max(1, Math.min(180, Number(minMatch[1])));
    return { ms: n * 60 * 1000, label: `in ${n}m` };
  }
  const hrMatch = lower.match(/in\s+(\d+)\s*(?:hour|hr|h)\b/);
  if (hrMatch) {
    const n = Math.max(1, Math.min(24, Number(hrMatch[1])));
    return { ms: n * 60 * 60 * 1000, label: `in ${n}h` };
  }
  return { ms: 60 * 1000, label: 'in 1m' };
}

function capitalizeName(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return 'Unknown';
  return trimmed.replace(/\b\w/g, (c) => c.toUpperCase());
}

export function runLocalBrain(
  rawInput: string,
  userName = 'Sir',
  tasks: TaskItem[] = []
): JarvisBrainResponse {
  const input = rawInput.trim();
  const lower = input.toLowerCase();

  // Sleep / Wake
  if (/\b(go to sleep|sleep mode|standby|shut down listening|mute yourself)\b/.test(lower)) {
    return {
      reply: `Entering standby mode, ${userName}. Say "Wake up Jarvis" whenever you need me.`,
      action: 'sleep',
      source: 'local',
    };
  }

  if (/\b(wake up|activate|i am back|come online)\b/.test(lower)) {
    return {
      reply: `Always here, ${userName}. Systems are back online.`,
      action: 'wake',
      source: 'local',
    };
  }

  // WhatsApp call screening
  if (/screening/.test(lower) && /\b(turn on|enable|start|activate)\b/.test(lower)) {
    return {
      reply: `Certainly ${userName}. Please confirm enabling WhatsApp call screening on your HUD.`,
      action: 'screening_on',
      source: 'local',
    };
  }

  if (/screening/.test(lower) && /\b(turn off|disable|stop|deactivate)\b/.test(lower)) {
    return {
      reply: `Understood ${userName}. Please confirm disabling WhatsApp call screening on your HUD.`,
      action: 'screening_off',
      source: 'local',
    };
  }

  // Call someone with optional message (matches Reel prompt and generic variants)
  const callMatch = input.match(
    /(?:call|ring|dial)\s+([a-zA-Z0-9\s]+?)(?:\s+on\s+whatsapp)?(?:\s+(?:and\s+)?(?:convey(?:\s+the\s+message)?(?:\s+that)?|tell\s+(?:them|her|him|mummy|papa|rahul|priya|boss)?(?:\s+that)?|say(?:\s+that)?|let\s+(?:them|her|him)\s+know(?:\s+that)?)\s+(.+))?$/i
  );
  if (callMatch && !/screening/.test(lower)) {
    const contact = capitalizeName(callMatch[1].replace(/\b(on whatsapp|please|jarvis)\b/gi, '').trim());
    const instruction = callMatch[2]?.trim() || 'Checking in briefly.';
    if (contact && contact.toLowerCase() !== 'someone') {
      return {
        reply: `Certainly ${userName}. Please confirm the call on your HUD.`,
        action: 'make_call',
        contact,
        message: instruction,
        source: 'local',
      };
    }
  }

  // Send WhatsApp message
  const msgMatch = input.match(
    /(?:send(?:\s+a)?(?:\s+whatsapp)?\s+message\s+to|message|whatsapp|text)\s+([a-zA-Z0-9\s]+?)\s+(?:that|saying|msg|:)\s+(.+)$/i
  );
  if (msgMatch) {
    const contact = capitalizeName(msgMatch[1].trim());
    const message = msgMatch[2].trim();
    return {
      reply: `Of course ${userName}. Please confirm the message on your HUD.`,
      action: 'send_message',
      contact,
      message,
      source: 'local',
    };
  }

  // Tasks: clear, complete, delete, show, add
  if (/\b(clear|delete all|remove all)\s+tasks?\b/.test(lower)) {
    return {
      reply: `All tasks have been cleared, ${userName}. A clean slate.`,
      action: 'clear_tasks',
      source: 'local',
    };
  }

  const completeTaskMatch = input.match(/(?:complete|finish|mark done|check off)\s+(?:task\s+)?(.+)/i);
  if (completeTaskMatch) {
    const taskName = completeTaskMatch[1].trim();
    return {
      reply: `Marking "${taskName}" as complete, ${userName}.`,
      action: 'complete_task',
      task: taskName,
      source: 'local',
    };
  }

  const deleteTaskMatch = input.match(/(?:delete|remove)\s+(?:the\s+)?task\s+(.+)/i);
  if (deleteTaskMatch) {
    const taskName = deleteTaskMatch[1].trim();
    return {
      reply: `Removing "${taskName}" from your task list, ${userName}.`,
      action: 'delete_task',
      task: taskName,
      source: 'local',
    };
  }

  if (/\b(what are my tasks|show tasks|list tasks|read my tasks|my tasks)\b/.test(lower)) {
    if (tasks.length === 0) {
      return {
        reply: `Your task list is currently clear, ${userName}.`,
        action: 'show_tasks',
        source: 'local',
      };
    }
    const pending = tasks.filter((t) => !t.completed);
    const listText = (pending.length ? pending : tasks)
      .slice(0, 5)
      .map((t) => t.title)
      .join(', ');
    return {
      reply: pending.length
        ? `You have ${pending.length} pending task${pending.length > 1 ? 's' : ''}, ${userName}: ${listText}.`
        : `All ${tasks.length} tasks are completed, ${userName}. Well done.`,
      action: 'show_tasks',
      source: 'local',
    };
  }

  const addTaskMatch = input.match(/(?:add(?:\s+a)?\s+task(?:\s+to)?|new task|todo)\s*[:\-]?\s*(.+)/i);
  if (addTaskMatch) {
    const title = addTaskMatch[1].trim();
    return {
      reply: `Task added, ${userName}: "${title}".`,
      action: 'add_task',
      task: title,
      source: 'local',
    };
  }

  // Reminder
  const reminderMatch = input.match(/remind(?:\s+me)?(?:\s+to)?\s+(.+)/i);
  if (reminderMatch) {
    const cleanedText = reminderMatch[1]
      .replace(/\s+in\s+\d+\s*(?:seconds?|secs?|s|minutes?|mins?|m|hours?|hrs?|h)\b/gi, '')
      .trim();
    const { label } = parseReminderDelayMs(input);
    return {
      reply: `Reminder set for ${label}, ${userName}: ${cleanedText || 'Check in'}.`,
      action: 'add_reminder',
      task: cleanedText || 'Scheduled reminder',
      query: input,
      source: 'local',
    };
  }

  // Notes
  if (/\b(show notes|list notes|what are my notes|my notes|read notes)\b/.test(lower)) {
    return {
      reply: `Displaying your saved notes on the right panel, ${userName}.`,
      action: 'show_notes',
      source: 'local',
    };
  }

  const noteMatch = input.match(/(?:take a note|add a note|save note|note down|note)\s*[:\-]?\s*(.+)/i);
  if (noteMatch) {
    const noteText = noteMatch[1].trim();
    return {
      reply: `Noted, ${userName}. Saved to your personal log.`,
      action: 'add_note',
      task: noteText,
      source: 'local',
    };
  }

  // Play on YouTube
  const ytMatch = input.match(/play\s+(.+?)(?:\s+on\s+youtube)?$/i);
  if (ytMatch && /youtube|songs?|music|video/.test(lower)) {
    const query = ytMatch[1].replace(/\s+on\s+youtube/gi, '').trim();
    return {
      reply: `Opening YouTube results for ${query}, ${userName}.`,
      action: 'play_youtube',
      query,
      url: `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`,
      source: 'local',
    };
  }

  // Search Google
  const searchMatch = input.match(/(?:search(?:\s+google)?(?:\s+for)?|google|look up)\s+(.+)/i);
  if (searchMatch) {
    const query = searchMatch[1].trim();
    return {
      reply: `Searching Google for ${query}, ${userName}.`,
      action: 'search_google',
      query,
      url: `https://www.google.com/search?q=${encodeURIComponent(query)}`,
      source: 'local',
    };
  }

  // Open website
  const openMatch = input.match(/\bopen\s+([a-zA-Z0-9.\s]+)$/i);
  if (openMatch) {
    const target = openMatch[1].trim().toLowerCase();
    for (const key of Object.keys(WEBSITE_MAP)) {
      if (target.includes(key)) {
        const site = WEBSITE_MAP[key];
        return {
          reply: `Please confirm opening ${site.label}, ${userName}.`,
          action: 'open_website',
          url: site.url,
          query: site.label,
          source: 'local',
        };
      }
    }
    if (target.includes('.')) {
      const normalizedUrl = target.startsWith('http') ? target : `https://${target}`;
      return {
        reply: `Please confirm opening ${target}, ${userName}.`,
        action: 'open_website',
        url: normalizedUrl,
        query: target,
        source: 'local',
      };
    }
  }

  // Weather
  if (/weather|temperature|forecast/.test(lower)) {
    const cityMatch = input.match(/(?:weather|temperature|forecast)\s+(?:in|at|for|of)\s+([a-zA-Z\s]+)/i);
    const city = cityMatch ? cityMatch[1].trim() : 'Jaipur';
    const data = buildWeatherData(city);
    return {
      reply: `Currently in ${data.city}, it is ${data.tempC} degrees Celsius and ${data.condition}, ${userName}.`,
      action: 'weather',
      query: data.city,
      source: 'local',
    };
  }

  // Time
  if (/\btime\b/.test(lower)) {
    const nowStr = new Date().toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
    });
    return {
      reply: `The time is ${nowStr}, ${userName}.`,
      action: 'time',
      source: 'local',
    };
  }

  // Date
  if (/\bdate\b|\bwhat day\b|\btoday\b/.test(lower) && !/weather/.test(lower)) {
    const dateStr = new Date().toLocaleDateString('en-IN', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
    return {
      reply: `Today is ${dateStr}, ${userName}.`,
      action: 'date',
      source: 'local',
    };
  }

  // Calculator
  if (/[0-9]\s*[+\-*/x]\s*[0-9]|\b(calculate|multiplied by|divided by|plus|minus)\b/.test(lower)) {
    const value = safeEvaluateMath(input);
    if (value !== null) {
      return {
        reply: `That comes to ${value.toLocaleString('en-IN')}, ${userName}.`,
        action: 'calculate',
        query: `${input} = ${value}`,
        source: 'local',
      };
    }
  }

  // Joke
  if (/joke|make me laugh|funny/.test(lower)) {
    const joke = JOKES[Math.floor(Math.random() * JOKES.length)].replace('{name}', userName);
    return {
      reply: joke,
      action: 'joke',
      source: 'local',
    };
  }

  // Motivation
  if (/motivat|inspire|quote/.test(lower)) {
    const line = MOTIVATION[Math.floor(Math.random() * MOTIVATION.length)].replace('{name}', userName);
    return {
      reply: line,
      action: 'none',
      source: 'local',
    };
  }

  // Greetings
  if (/^(hi|hello|hey|good morning|good evening|good afternoon|jarvis)\b/.test(lower)) {
    return {
      reply: `Yes ${userName}, how may I assist you?`,
      action: 'none',
      source: 'local',
    };
  }

  return {
    reply: `I am ready to help, ${userName}. Try asking me to call Mummy on WhatsApp, add a task, check the weather, or calculate a sum.`,
    action: 'none',
    source: 'local',
  };
}
