// SpeechSynthesis manager prioritizing a deep British English male voice (en-GB)

const PREFERRED_MALE_TOKENS = [
  'daniel',
  'george',
  'arthur',
  'oliver',
  'ryan',
  'brian',
  'uk english male',
  'google uk english male',
  'alfie',
  'thomas',
  'james',
];

export function pickJarvisVoice(): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return null;

  const gbVoices = voices.filter((v) => v.lang.toLowerCase().startsWith('en-gb'));

  // 1. Prefer named British male voices
  for (const token of PREFERRED_MALE_TOKENS) {
    const match = gbVoices.find((v) => v.name.toLowerCase().includes(token));
    if (match) return match;
  }

  // 2. Any British English voice
  if (gbVoices.length > 0) return gbVoices[0];

  // 3. Any English male voice
  const enVoices = voices.filter((v) => v.lang.toLowerCase().startsWith('en'));
  for (const token of PREFERRED_MALE_TOKENS) {
    const match = enVoices.find((v) => v.name.toLowerCase().includes(token));
    if (match) return match;
  }

  return enVoices[0] ?? voices[0] ?? null;
}

export function cancelSpeech() {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

export function speakAsJarvis(
  text: string,
  options: {
    rate?: number;
    pitch?: number;
    onStart?: () => void;
    onEnd?: () => void;
  } = {}
): Promise<void> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window) || !text.trim()) {
      options.onStart?.();
      window.setTimeout(() => {
        options.onEnd?.();
        resolve();
      }, Math.min(2500, Math.max(900, text.length * 42)));
      return;
    }

    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      const voice = pickJarvisVoice();
      if (voice) {
        utterance.voice = voice;
        utterance.lang = voice.lang;
      } else {
        utterance.lang = 'en-GB';
      }
      utterance.pitch = options.pitch ?? 0.8;
      utterance.rate = options.rate ?? 0.95;
      utterance.volume = 1;

      let settled = false;
      const done = () => {
        if (settled) return;
        settled = true;
        window.clearTimeout(fallbackTimer);
        options.onEnd?.();
        resolve();
      };

      utterance.onstart = () => options.onStart?.();
      utterance.onend = done;
      utterance.onerror = done;

      // Safety fallback in case browser stalls onend (common inside iframes or muted tabs)
      const estimatedMs = Math.max(2200, text.length * 85) + 1800;
      const fallbackTimer = window.setTimeout(done, estimatedMs);

      options.onStart?.();
      window.speechSynthesis.speak(utterance);
    } catch {
      options.onEnd?.();
      resolve();
    }
  });
}

export function speakAsContact(
  text: string,
  options: {
    onStart?: () => void;
    onEnd?: () => void;
  } = {}
): Promise<void> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window) || !text.trim()) {
      options.onStart?.();
      window.setTimeout(() => {
        options.onEnd?.();
        resolve();
      }, 1200);
      return;
    }

    try {
      const utterance = new SpeechSynthesisUtterance(text);
      const voices = window.speechSynthesis.getVoices();
      const female = voices.find((v) =>
        /female|zira|samantha|veena|lekha|heera|kate|serena|hazel|moira|karen/i.test(v.name)
      );
      if (female) utterance.voice = female;
      utterance.lang = female?.lang ?? 'en-IN';
      utterance.pitch = 1.15;
      utterance.rate = 1.0;

      let settled = false;
      const done = () => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timer);
        options.onEnd?.();
        resolve();
      };

      utterance.onstart = () => options.onStart?.();
      utterance.onend = done;
      utterance.onerror = done;

      const timer = window.setTimeout(done, 4500);
      options.onStart?.();
      window.speechSynthesis.speak(utterance);
    } catch {
      options.onEnd?.();
      resolve();
    }
  });
}
