import { useEffect, useRef, useState } from 'react';
import { PhoneOff, Mic, Volume2, Lock } from 'lucide-react';
import { jarvisAudio } from '../utils/audio';
import { speakAsContact, speakAsJarvis } from '../utils/speech';
import type { SimulatedCallState } from '../types/jarvis';

interface WhatsAppCallModalProps {
  call: SimulatedCallState;
  voiceRate: number;
  onFinished: (summary: { contact: string; duration: string; note: string }) => void;
  onAbort: () => void;
}

type CallPhase = 'calling' | 'ringing' | 'connected' | 'speaking' | 'reply' | 'ending';

function formatTimer(totalSec: number): string {
  const m = Math.floor(totalSec / 60)
    .toString()
    .padStart(2, '0');
  const s = (totalSec % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
}

export function WhatsAppCallModal({
  call,
  voiceRate,
  onFinished,
  onAbort,
}: WhatsAppCallModalProps) {
  const [phase, setPhase] = useState<CallPhase>('calling');
  const [seconds, setSeconds] = useState(0);
  const [jarvisLine, setJarvisLine] = useState('');
  const [contactReply, setContactReply] = useState('');
  const abortedRef = useRef(false);
  const secondsRef = useRef(0);

  useEffect(() => {
    secondsRef.current = seconds;
  }, [seconds]);

  useEffect(() => {
    let timerId: number | null = null;
    if (phase === 'connected' || phase === 'speaking' || phase === 'reply') {
      timerId = window.setInterval(() => {
        setSeconds((prev) => prev + 1);
      }, 1000);
    }
    return () => {
      if (timerId !== null) window.clearInterval(timerId);
    };
  }, [phase]);

  useEffect(() => {
    abortedRef.current = false;
    let active = true;
    const wait = (ms: number) =>
      new Promise<void>((resolve) => window.setTimeout(resolve, ms));

    const cleanInstruction = call.instruction
      .replace(/^i['’]ll\b/i, 'he will')
      .replace(/^i will\b/i, 'he will')
      .replace(/^i am\b/i, 'he is')
      .replace(/^i['’]m\b/i, 'he is')
      .replace(/\bmy\b/gi, 'his');

    const spokenScript = `Hello ${call.contact}, this is Jarvis, your assistant. I'm just calling to let you know on his behalf that ${cleanInstruction.replace(/\.$/, '')}.`;

    const runCallSequence = async () => {
      // 1. Brief calling state
      await wait(700);
      if (!active || abortedRef.current) return;

      // 2. Ringing for 3 seconds with soft Web Audio tone
      setPhase('ringing');
      jarvisAudio.startRing(3000);
      await wait(3000);
      if (!active || abortedRef.current) return;
      jarvisAudio.stopRing();

      // 3. Connected
      setPhase('connected');
      jarvisAudio.playConnected();
      await wait(800);
      if (!active || abortedRef.current) return;

      // 4. Jarvis speaks the relayed message
      setPhase('speaking');
      setJarvisLine(spokenScript);
      await speakAsJarvis(spokenScript, { rate: voiceRate, pitch: 0.8 });
      if (!active || abortedRef.current) return;

      // 5. Simulated contact reply bubble + soft voice
      await wait(500);
      if (!active || abortedRef.current) return;
      setPhase('reply');
      const replyText = 'Okay, thank you.';
      setContactReply(replyText);
      await speakAsContact(replyText);
      if (!active || abortedRef.current) return;

      // 6. Wait 2 seconds then end automatically
      await wait(2000);
      if (!active || abortedRef.current) return;
      setPhase('ending');
      jarvisAudio.playCallEnd();

      const durationSec = Math.max(22, secondsRef.current + 12);
      const durationLabel = `${durationSec} sec`;
      await wait(450);
      if (!active || abortedRef.current) return;

      onFinished({
        contact: call.contact,
        duration: durationLabel,
        note: call.instruction,
      });
    };

    void runCallSequence();

    return () => {
      active = false;
      abortedRef.current = true;
      jarvisAudio.stopRing();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [call.contact, call.instruction]);

  const handleManualHangup = () => {
    abortedRef.current = true;
    jarvisAudio.stopRing();
    jarvisAudio.playCallEnd();
    onAbort();
  };

  const statusLabel =
    phase === 'calling'
      ? 'calling...'
      : phase === 'ringing'
        ? 'ringing...'
        : phase === 'ending'
          ? 'Call ended'
          : `Connected - ${formatTimer(seconds)}`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`WhatsApp voice call with ${call.contact}`}
    >
      {/* WhatsApp Desktop Dark Mode Frame */}
      <div className="w-full max-w-[400px] rounded-xl overflow-hidden border border-[#2a3942] bg-[#111b21] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 bg-[#202c33] border-b border-[#2a3942]">
          <div className="flex items-center gap-2 text-xs text-[#aebac1]">
            <Lock className="w-3 h-3 text-[#00a884]" />
            <span className="font-medium tracking-wide">
              WhatsApp Voice Call · End-to-end encrypted
            </span>
          </div>
          <span className="text-[10px] font-mono-hud text-[#00a884]">
            {call.isDemo ? 'DEMO' : 'ACTIVE'}
          </span>
        </div>

        {/* Main Call Area */}
        <div className="relative flex flex-col items-center px-6 pt-8 pb-6 bg-[radial-gradient(circle_at_top,rgba(0,168,132,0.16),rgba(17,27,33,1)_62%)]">
          {/* Contact Avatar with Ringing Animation */}
          <div className="relative mb-5 flex items-center justify-center">
            {(phase === 'calling' || phase === 'ringing') && (
              <>
                <div className="absolute w-24 h-24 rounded-full border-2 border-[#00a884]/70 animate-wa-ring" />
                <div className="absolute w-24 h-24 rounded-full border border-[#00a884]/50 animate-wa-ring-delayed" />
              </>
            )}
            <div className="relative z-10 w-24 h-24 rounded-full bg-[#00a884]/25 border-2 border-[#00a884] flex items-center justify-center text-4xl font-semibold text-[#e9edef] shadow-lg">
              {call.contact.charAt(0).toUpperCase()}
            </div>
          </div>

          <h3 className="text-2xl font-semibold text-[#e9edef] tracking-wide">
            {call.contact}
          </h3>
          <p className="font-mono-hud text-sm text-[#00a884] mt-1">
            {statusLabel}
          </p>

          {/* Live Transcript Bubbles inside Call Window */}
          <div className="w-full mt-6 space-y-2.5 min-h-[112px]">
            {jarvisLine && (
              <div className="rounded-lg bg-[#005c4b] text-[#e9edef] px-3.5 py-2.5 text-xs leading-relaxed shadow">
                <div className="text-[10px] font-semibold text-[#86e3c6] mb-0.5">
                  JARVIS (Speaking)
                </div>
                <p>{jarvisLine}</p>
              </div>
            )}

            {contactReply && (
              <div className="rounded-lg bg-[#202c33] text-[#e9edef] px-3.5 py-2.5 text-xs leading-relaxed shadow border border-[#2a3942] max-w-[80%]">
                <div className="text-[10px] font-semibold text-[#aebac1] mb-0.5">
                  {call.contact}
                </div>
                <p>&ldquo;{contactReply}&rdquo;</p>
              </div>
            )}
          </div>
        </div>

        {/* Bottom Controls */}
        <div className="flex items-center justify-center gap-6 py-4 bg-[#202c33] border-t border-[#2a3942]">
          <div className="w-11 h-11 rounded-full bg-[#2a3942] flex items-center justify-center text-[#aebac1]">
            <Volume2 className="w-5 h-5" />
          </div>
          <div className="w-11 h-11 rounded-full bg-[#2a3942] flex items-center justify-center text-[#00a884]">
            <Mic className="w-5 h-5" />
          </div>
          <button
            type="button"
            onClick={handleManualHangup}
            aria-label="End call"
            className="w-12 h-12 rounded-full bg-[#f15c6d] hover:bg-[#e1495b] flex items-center justify-center text-white transition-colors cursor-pointer shadow-lg"
          >
            <PhoneOff className="w-5 h-5" />
          </button>
        </div>
      </div>
    </div>
  );
}
