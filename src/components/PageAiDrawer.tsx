import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  ImagePlus,
  Loader2,
  Mic,
  MicOff,
  RotateCcw,
  Send,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useSafety } from '../context/SafetyContext';
import { compressImageToBase64, historyToRequest, invokeGeminiChat } from '../lib/aiClient';
import { detectSpeechLang, speakText, stopSpeaking } from '../lib/hardware';
import type { ChatMessage, PageContextKey, PageId } from '../types/safety';

const PAGE_AI_META: Record<
  PageId,
  {
    context: PageContextKey;
    roleName: string;
    subtitle: string;
    quickPrompt: string;
  }
> = {
  1: {
    context: 'page-1-map',
    roleName: 'Smart Safety Route Advisor',
    subtitle: 'Analyzes nearby streets, well-lit zones & street photos',
    quickPrompt: 'Analyze the safest route near my current location right now.',
  },
  2: {
    context: 'page-2-assistant',
    roleName: 'Full SafeRoute AI Assistant',
    subtitle: '24/7 multilingual voice, text & camera safety advisor',
    quickPrompt: 'Give me 3 immediate personal safety checks for walking at night.',
  },
  3: {
    context: 'page-3-threats',
    roleName: 'Threat Analyzer',
    subtitle: 'Outputs 0–100 Safety Score & recommends safer alternatives',
    quickPrompt: 'Score this area 0-100 and suggest a safer alternative route.',
  },
  4: {
    context: 'page-4-checkin',
    roleName: 'Check-In Buddy',
    subtitle: 'Auto-drafts reassuring family check-in messages',
    quickPrompt: 'Write a short reassuring safety check-in message for my family.',
  },
  5: {
    context: 'page-5-fakecall',
    roleName: 'Escape Script Writer',
    subtitle: 'Creates natural fake-call excuses in your language',
    quickPrompt: 'Write a realistic urgent family phone-call excuse.',
  },
  6: {
    context: 'page-6-directory',
    roleName: 'Emergency Helper',
    subtitle: 'Identifies exact emergency numbers & operator script',
    quickPrompt: 'Which number should I dial first in Pakistan for road emergency and what do I say?',
  },
  7: {
    context: 'page-7-settings',
    roleName: 'Setup Assistant',
    subtitle: 'Guides Trusted Contacts, Home GPS & Stealth PIN setup',
    quickPrompt: 'Walk me through setting up Stealth Calculator PIN and Home Geo-Fence.',
  },
};

export const PageAiDrawer: React.FC = () => {
  const {
    currentPage,
    aiDrawerOpen,
    setAiDrawerOpen,
    activeCoords,
    setIsAiMicActive,
  } = useSafety();

  const meta = PAGE_AI_META[currentPage];

  const [messagesByPage, setMessagesByPage] = useState<Record<number, ChatMessage[]>>({});
  const [inputText, setInputText] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isListeningVoice, setIsListeningVoice] = useState(false);
  const [voiceLang, setVoiceLang] = useState<'en-US' | 'ur-PK' | 'hi-IN' | 'ar-SA'>('en-US');

  const [pendingPhoto, setPendingPhoto] = useState<{
    base64: string;
    previewDataUrl: string;
    mimeType: 'image/jpeg';
  } | null>(null);

  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);
  const chatScrollRef = useRef<HTMLDivElement | null>(null);
  const recognitionRef = useRef<{ stop: () => void } | null>(null);

  const messages = messagesByPage[currentPage] || [];

  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [messages.length, loading, aiDrawerOpen]);

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
      setIsAiMicActive(false);
      stopSpeaking();
    };
  }, [setIsAiMicActive]);

  const sendMessage = async (
    overrideText?: string,
    viaVoice = false,
    photoOverride?: { base64: string; previewDataUrl: string; mimeType: 'image/jpeg' } | null
  ) => {
    const text = (overrideText ?? inputText).trim();
    const photo = photoOverride !== undefined ? photoOverride : pendingPhoto;
    if (!text && !photo) return;

    setErrorMsg(null);
    const userMsg: ChatMessage = {
      id: 'u_' + Date.now(),
      role: 'user',
      text: text || 'Please inspect this photo for safety.',
      imagePreview: photo?.previewDataUrl,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    const updated = [...messages, userMsg];
    setMessagesByPage((prev) => ({ ...prev, [currentPage]: updated }));
    if (overrideText === undefined) setInputText('');
    setPendingPhoto(null);
    setLoading(true);

    try {
      const gpsTag = `[User GPS: ${activeCoords.lat.toFixed(5)}, ${activeCoords.lng.toFixed(5)}]`;
      const promptWithContext = `${gpsTag}\n${userMsg.text}`;

      const res = await invokeGeminiChat({
        prompt: promptWithContext,
        history: historyToRequest(messages),
        pageContext: meta.context,
        imageBase64: photo?.base64,
        mimeType: photo?.mimeType,
      });

      const aiMsg: ChatMessage = {
        id: 'm_' + Date.now(),
        role: 'model',
        text: res.reply,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        spoken: viaVoice,
        modelUsed: res.modelUsed,
      };

      setMessagesByPage((prev) => ({
        ...prev,
        [currentPage]: [...(prev[currentPage] || updated), aiMsg],
      }));

      // Two-Way Voice Rule: speak aloud ONLY if user spoke via mic (or photo captured in voice flow)
      if (viaVoice) {
        speakText(res.reply, detectSpeechLang(text || res.reply));
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to reach SafeRoute AI.');
    } finally {
      setLoading(false);
    }
  };

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      setErrorMsg(null);
      const compressed = await compressImageToBase64(file, 1024, 0.7);
      setPendingPhoto(compressed);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not process photo.');
    }
  };

  const toggleVoiceInput = () => {
    if (isListeningVoice) {
      recognitionRef.current?.stop();
      setIsListeningVoice(false);
      setIsAiMicActive(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        continuous: boolean;
        onresult: ((ev: { results: ArrayLike<{ 0: { transcript: string } }> }) => void) | null;
        onerror: (() => void) | null;
        onend: (() => void) | null;
        start: () => void;
        stop: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        continuous: boolean;
        onresult: ((ev: { results: ArrayLike<{ 0: { transcript: string } }> }) => void) | null;
        onerror: (() => void) | null;
        onend: (() => void) | null;
        start: () => void;
        stop: () => void;
      };
    };

    const SR = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SR) {
      setErrorMsg('Voice recognition is not supported in this browser.');
      return;
    }

    const rec = new SR();
    rec.lang = voiceLang;
    rec.interimResults = false;
    rec.continuous = false;

    setIsAiMicActive(true);
    setIsListeningVoice(true);

    rec.onresult = (ev) => {
      const transcript = ev.results?.[0]?.[0]?.transcript?.trim();
      setIsListeningVoice(false);
      setIsAiMicActive(false);
      if (transcript) {
        void sendMessage(transcript, true);
      }
    };

    rec.onerror = () => {
      setIsListeningVoice(false);
      setIsAiMicActive(false);
      setErrorMsg('Voice capture failed. Please try speaking again.');
    };

    rec.onend = () => {
      setIsListeningVoice(false);
      setIsAiMicActive(false);
    };

    recognitionRef.current = rec;
    try {
      rec.start();
    } catch {
      setIsListeningVoice(false);
      setIsAiMicActive(false);
    }
  };

  if (!aiDrawerOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/65 backdrop-blur-sm">
      <div className="flex h-full w-full max-w-md flex-col border-l border-[#D4AF37]/25 bg-[#090C14] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[#D4AF37]" />
              <h2 className="font-display truncate text-base font-semibold text-white">
                {meta.roleName}
              </h2>
            </div>
            <p className="mt-0.5 truncate text-xs text-slate-400">{meta.subtitle}</p>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={stopSpeaking}
              title="Stop voice readout"
              className="rounded-lg border border-white/10 p-2 text-slate-300 transition hover:bg-white/5 hover:text-white"
            >
              <VolumeX className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setAiDrawerOpen(false)}
              className="rounded-lg border border-white/10 p-2 text-slate-300 transition hover:bg-white/5 hover:text-white"
              aria-label="Close AI Drawer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Messages */}
        <div ref={chatScrollRef} className="flex-1 space-y-4 overflow-y-auto px-4 py-4">
          {messages.length === 0 && (
            <div className="luxury-glass-gold rounded-2xl p-4">
              <p className="text-sm font-medium text-[#D4AF37]">{meta.roleName}</p>
              <p className="mt-1 text-xs leading-relaxed text-slate-300">
                Type or speak in any language—or tap the microphone to speak and hear answers
                aloud. You can also take a photo of any street, signboard, or medicine.
              </p>
              <button
                type="button"
                onClick={() => void sendMessage(meta.quickPrompt, false)}
                className="mt-3 w-full rounded-xl border border-[#D4AF37]/40 bg-[#D4AF37]/15 px-3 py-2 text-left text-xs font-medium text-[#F6E299] transition hover:bg-[#D4AF37]/25"
              >
                Ask: &ldquo;{meta.quickPrompt}&rdquo;
              </button>
            </div>
          )}

          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
            >
              <div
                className={`max-w-[88%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                  msg.role === 'user'
                    ? 'border border-[#D4AF37]/30 bg-[#D4AF37]/15 text-white'
                    : 'border border-white/10 bg-white/5 text-slate-100'
                }`}
              >
                {msg.imagePreview && (
                  <div className="mb-2 space-y-1.5">
                    <img
                      src={msg.imagePreview}
                      alt="Uploaded safety inspection"
                      referrerPolicy="no-referrer"
                      className="max-h-44 w-full rounded-xl object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => cameraInputRef.current?.click()}
                      className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-black/40 px-2.5 py-1 text-[11px] font-medium text-[#00F5D4] hover:bg-black/60"
                    >
                      <RotateCcw className="h-3 w-3" />
                      Retake Photo
                    </button>
                  </div>
                )}
                <p className="whitespace-pre-wrap">{msg.text}</p>
              </div>
              <div className="mt-1 flex items-center gap-2 px-1 text-[11px] text-slate-500">
                <span>{msg.timestamp}</span>
                {msg.role === 'model' && (
                  <button
                    type="button"
                    onClick={() => speakText(msg.text)}
                    className="inline-flex items-center gap-1 text-[#00F5D4] hover:underline"
                  >
                    <Volume2 className="h-3 w-3" />
                    Listen
                  </button>
                )}
              </div>
            </div>
          ))}

          {loading && (
            <div className="flex items-center gap-2 text-xs text-[#00F5D4]">
              <Loader2 className="h-4 w-4 animate-spin" />
              Analyzing safely...
            </div>
          )}

          {errorMsg && (
            <div className="rounded-xl border border-[#FF2A5F]/40 bg-[#FF2A5F]/15 px-3 py-2 text-xs text-[#FF8CA8]">
              {errorMsg}
            </div>
          )}
        </div>

        {/* Pending photo preview */}
        {pendingPhoto && (
          <div className="mx-4 mb-2 flex items-center justify-between gap-3 rounded-xl border border-[#00F5D4]/30 bg-[#00F5D4]/10 p-2.5">
            <div className="flex items-center gap-2.5">
              <img
                src={pendingPhoto.previewDataUrl}
                alt="Pending safety photo"
                referrerPolicy="no-referrer"
                className="h-12 w-12 rounded-lg object-cover"
              />
              <div>
                <p className="text-xs font-medium text-white">Photo ready for AI Vision</p>
                <button
                  type="button"
                  onClick={() => cameraInputRef.current?.click()}
                  className="text-[11px] text-[#00F5D4] hover:underline"
                >
                  Retake Photo
                </button>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setPendingPhoto(null)}
              className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10"
              aria-label="Remove photo"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Hidden Camera & Gallery inputs */}
        <input
          ref={cameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={handleFileSelected}
        />
        <input
          ref={galleryInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={handleFileSelected}
        />

        {/* Photo + Voice + Text Composer */}
        <div className="border-t border-white/10 bg-[#07090E]/95 p-3">
          <div className="mb-2.5 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => cameraInputRef.current?.click()}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#00F5D4]/35 bg-[#00F5D4]/10 px-3 py-2 text-xs font-medium text-[#00F5D4] transition hover:bg-[#00F5D4]/20 whitespace-nowrap"
            >
              <Camera className="h-3.5 w-3.5" />
              Open Camera
            </button>
            <button
              type="button"
              onClick={() => galleryInputRef.current?.click()}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#D4AF37]/35 bg-[#D4AF37]/10 px-3 py-2 text-xs font-medium text-[#D4AF37] transition hover:bg-[#D4AF37]/20 whitespace-nowrap"
            >
              <ImagePlus className="h-3.5 w-3.5" />
              Upload Photo
            </button>
            <select
              value={voiceLang}
              onChange={(e) => setVoiceLang(e.target.value as 'en-US' | 'ur-PK' | 'hi-IN' | 'ar-SA')}
              aria-label="Voice input language"
              className="rounded-xl border border-white/15 bg-[#0D111A] px-2.5 py-2 text-xs text-slate-200 focus:border-[#D4AF37] focus:outline-none"
            >
              <option value="en-US">Mic: EN</option>
              <option value="ur-PK">Mic: اردو</option>
              <option value="hi-IN">Mic: हिन्दी</option>
              <option value="ar-SA">Mic: عربي</option>
            </select>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendMessage(undefined, false);
            }}
            className="flex items-center gap-2"
          >
            <button
              type="button"
              onClick={toggleVoiceInput}
              title={isListeningVoice ? 'Stop listening' : 'Speak to AI'}
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition ${
                isListeningVoice
                  ? 'border-[#FF2A5F] bg-[#FF2A5F]/20 text-[#FF2A5F]'
                  : 'border-white/15 bg-white/5 text-slate-200 hover:border-[#00F5D4]/50 hover:text-[#00F5D4]'
              }`}
            >
              {isListeningVoice ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
            </button>

            <input
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder={
                isListeningVoice ? 'Listening...' : 'Ask a safety question or speak in any language...'
              }
              className="h-10 flex-1 rounded-xl border border-white/15 bg-white/5 px-3 text-sm text-white placeholder-slate-500 focus:border-[#D4AF37] focus:outline-none"
            />

            <button
              type="submit"
              disabled={loading || (!inputText.trim() && !pendingPhoto)}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#D4AF37] text-[#07090E] transition hover:bg-[#e5c24f] disabled:opacity-40"
              aria-label="Send message"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
