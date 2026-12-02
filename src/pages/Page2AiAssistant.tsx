import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Download,
  Image as ImageIcon,
  ImagePlus,
  Loader2,
  Mic,
  MicOff,
  RotateCcw,
  Send,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useSafety } from '../context/SafetyContext';
import { compressImageToBase64, historyToRequest, invokeGeminiChat } from '../lib/aiClient';
import { detectSpeechLang, speakText, stopSpeaking } from '../lib/hardware';
import type { ChatMessage } from '../types/safety';

type AssistantTab = 'voice-chat' | 'photo-mode' | 'image-gen';

export const Page2AiAssistant: React.FC = () => {
  const { activeCoords, setIsAiMicActive } = useSafety();
  const [activeTab, setActiveTab] = useState<AssistantTab>('voice-chat');

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputText, setInputText] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isListening, setIsListening] = useState(false);
  const [voiceLang, setVoiceLang] = useState<'en-US' | 'ur-PK' | 'hi-IN' | 'ar-SA'>('en-US');
  const [orbActive, setOrbActive] = useState(false);

  // Photo Mode states
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [photoAnalysis, setPhotoAnalysis] = useState<string | null>(null);
  const [photoLoading, setPhotoLoading] = useState(false);

  // Image Generation states
  const [imgPrompt, setImgPrompt] = useState('');
  const [generatedImgUrl, setGeneratedImgUrl] = useState<string | null>(null);
  const [imgLoading, setImgLoading] = useState(false);
  const [imgError, setImgError] = useState(false);

  const cameraRef = useRef<HTMLInputElement | null>(null);
  const galleryRef = useRef<HTMLInputElement | null>(null);
  const photoModeCameraRef = useRef<HTMLInputElement | null>(null);
  const photoModeGalleryRef = useRef<HTMLInputElement | null>(null);
  const recognitionRef = useRef<{ stop: () => void } | null>(null);

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
      setIsAiMicActive(false);
      stopSpeaking();
    };
  }, [setIsAiMicActive]);

  const sendChatMessage = async (
    overrideText?: string,
    viaVoice = false,
    photo?: { base64: string; previewDataUrl: string; mimeType: 'image/jpeg' }
  ) => {
    const text = (overrideText ?? inputText).trim();
    if (!text && !photo) return;

    setErrorMsg(null);
    const userMsg: ChatMessage = {
      id: 'p2_u_' + Date.now(),
      role: 'user',
      text: text || 'Analyze this photo for my safety.',
      imagePreview: photo?.previewDataUrl,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setMessages((prev) => [...prev, userMsg]);
    if (!overrideText) setInputText('');
    setLoading(true);

    try {
      const res = await invokeGeminiChat({
        prompt: `[GPS: ${activeCoords.lat.toFixed(5)}, ${activeCoords.lng.toFixed(5)}]\n${userMsg.text}`,
        history: historyToRequest(messages),
        pageContext: 'page-2-assistant',
        imageBase64: photo?.base64,
        mimeType: photo?.mimeType,
      });

      const modelMsg: ChatMessage = {
        id: 'p2_m_' + Date.now(),
        role: 'model',
        text: res.reply,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        spoken: viaVoice,
        modelUsed: res.modelUsed,
      };
      setMessages((prev) => [...prev, modelMsg]);

      if (viaVoice) {
        setOrbActive(true);
        speakText(res.reply, detectSpeechLang(text || res.reply));
        window.setTimeout(() => setOrbActive(false), 4500);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to reach SafeRoute AI.');
    } finally {
      setLoading(false);
    }
  };

  const handleChatPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const compressed = await compressImageToBase64(file, 1024, 0.7);
      await sendChatMessage(
        inputText.trim() || 'Explain what is in this photo, whether it is safe, and what I should do.',
        false,
        compressed
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not process photo.');
    }
  };

  const handlePhotoModeCapture = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErrorMsg(null);
    setPhotoLoading(true);
    try {
      const compressed = await compressImageToBase64(file, 1024, 0.7);
      setPhotoPreview(compressed.previewDataUrl);
      const res = await invokeGeminiChat({
        prompt: `[GPS: ${activeCoords.lat.toFixed(5)}, ${activeCoords.lng.toFixed(
          5
        )}]\nPhoto Mode Vision Analysis: Please explain simply: (1) What is in this photo? (2) Is this place/item safe or dangerous? (3) What immediate step should I take? Read/translate any visible Urdu or English text.`,
        history: [],
        pageContext: 'page-2-assistant',
        imageBase64: compressed.base64,
        mimeType: compressed.mimeType,
      });
      setPhotoAnalysis(res.reply);
      // Photo Mode automatically reads answer aloud for users who cannot read/write easily
      setOrbActive(true);
      speakText(res.reply, detectSpeechLang(res.reply));
      window.setTimeout(() => setOrbActive(false), 5500);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Photo analysis failed.');
    } finally {
      setPhotoLoading(false);
    }
  };

  const toggleVoiceMic = () => {
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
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
      setErrorMsg('Browser speech recognition is unavailable.');
      return;
    }

    const rec = new SR();
    rec.lang = voiceLang;
    rec.interimResults = false;
    rec.continuous = false;

    setIsAiMicActive(true);
    setIsListening(true);

    rec.onresult = (ev) => {
      const transcript = ev.results?.[0]?.[0]?.transcript?.trim();
      setIsListening(false);
      setIsAiMicActive(false);
      if (transcript) {
        void sendChatMessage(transcript, true);
      }
    };

    rec.onerror = () => {
      setIsListening(false);
      setIsAiMicActive(false);
    };

    rec.onend = () => {
      setIsListening(false);
      setIsAiMicActive(false);
    };

    recognitionRef.current = rec;
    try {
      rec.start();
    } catch {
      setIsListening(false);
      setIsAiMicActive(false);
    }
  };

  const handleGenerateImage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!imgPrompt.trim()) return;
    setImgError(false);
    setImgLoading(true);
    const url = `https://image.pollinations.ai/prompt/${encodeURIComponent(
      imgPrompt.trim()
    )}?width=1024&height=640&nologo=true`;
    setGeneratedImgUrl(url);
  };

  const handleDownloadGeneratedImage = async () => {
    if (!generatedImgUrl) return;
    try {
      const response = await fetch(generatedImgUrl);
      const blob = await response.blob();
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = `saferoute-visual-${Date.now()}.jpg`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(blobUrl);
    } catch {
      const a = document.createElement('a');
      a.href = generatedImgUrl;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header + 3-Tab Switcher */}
      <div className="luxury-glass flex flex-col justify-between gap-4 rounded-2xl p-6 sm:flex-row sm:items-center">
        <div>
          <p className="text-xs font-medium text-[#00F5D4]">Multimodal Safety Intelligence</p>
          <h1 className="font-display mt-1 text-2xl font-semibold text-white">
            SafeRoute AI Assistant
          </h1>
          <p className="mt-1 text-sm text-slate-300">
            Two-way voice in Urdu, Roman Urdu &amp; English, instant Photo Mode vision, and visual route generation.
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-xl bg-black/45 p-1">
          <button
            type="button"
            onClick={() => setActiveTab('voice-chat')}
            className={`rounded-lg px-3.5 py-2 text-xs font-medium transition whitespace-nowrap ${
              activeTab === 'voice-chat'
                ? 'bg-[#D4AF37] text-[#07090E]'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            Two-Way Voice &amp; Chat
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('photo-mode')}
            className={`rounded-lg px-3.5 py-2 text-xs font-medium transition whitespace-nowrap ${
              activeTab === 'photo-mode'
                ? 'bg-[#00F5D4] text-[#07090E]'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            Photo Mode
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('image-gen')}
            className={`rounded-lg px-3.5 py-2 text-xs font-medium transition whitespace-nowrap ${
              activeTab === 'image-gen'
                ? 'bg-[#D4AF37] text-[#07090E]'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            Image Generation
          </button>
        </div>
      </div>

      {/* Tab 1: Two-Way Voice & Chat with Animated 3D Soundwave Orb */}
      {activeTab === 'voice-chat' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* 3D Animated Soundwave Orb Column */}
          <div className="luxury-glass-gold flex flex-col items-center justify-between rounded-2xl p-6 text-center lg:col-span-4">
            <div className="w-full flex items-center justify-between text-xs text-slate-400">
              <span>Voice Orb</span>
              <button
                type="button"
                onClick={stopSpeaking}
                className="inline-flex items-center gap-1 text-slate-300 hover:text-white"
              >
                <VolumeX className="h-3.5 w-3.5" />
                Mute
              </button>
            </div>

            <div className="relative my-8 flex h-44 w-44 items-center justify-center">
              <div
                className={`absolute inset-0 rounded-full border border-[#D4AF37]/40 transition-transform duration-500 ${
                  isListening || orbActive ? 'scale-110 opacity-100' : 'scale-95 opacity-60'
                }`}
                style={{
                  background:
                    'radial-gradient(circle at 35% 35%, rgba(0,245,212,0.35), rgba(212,175,55,0.22) 55%, rgba(7,9,14,0.9) 85%)',
                  boxShadow:
                    isListening || orbActive
                      ? '0 0 60px rgba(0, 245, 212, 0.35), inset 0 0 30px rgba(212, 175, 55, 0.4)'
                      : '0 0 30px rgba(212, 175, 55, 0.15)',
                }}
              />
              {/* Soundwave bars */}
              <div className="relative z-10 flex items-center gap-1.5">
                {[0.45, 0.85, 1.0, 0.7, 0.9, 0.55].map((scale, i) => (
                  <span
                    key={i}
                    className={`w-1.5 rounded-full transition-all duration-200 ${
                      isListening
                        ? 'bg-[#FF2A5F]'
                        : orbActive
                          ? 'bg-[#00F5D4]'
                          : 'bg-[#D4AF37]/75'
                    }`}
                    style={{
                      height:
                        isListening || orbActive
                          ? `${Math.round(scale * 58)}px`
                          : `${Math.round(scale * 22)}px`,
                    }}
                  />
                ))}
              </div>
            </div>

            <div className="w-full space-y-3">
              <p className="text-xs text-slate-300">
                {isListening
                  ? 'Listening to your voice... speak naturally.'
                  : orbActive
                    ? 'Speaking safety guidance aloud...'
                    : 'Tap below to talk hands-free; typed prompts stay silent text.'}
              </p>
              <div className="flex items-center justify-center gap-2">
                <label htmlFor="page2-voice-lang" className="text-xs text-slate-400">
                  Voice Language:
                </label>
                <select
                  id="page2-voice-lang"
                  value={voiceLang}
                  onChange={(e) =>
                    setVoiceLang(e.target.value as 'en-US' | 'ur-PK' | 'hi-IN' | 'ar-SA')
                  }
                  className="rounded-lg border border-white/15 bg-[#0D111A] px-2.5 py-1 text-xs text-white focus:border-[#00F5D4] focus:outline-none"
                >
                  <option value="en-US">English</option>
                  <option value="ur-PK">Urdu / Roman Urdu</option>
                  <option value="hi-IN">Hindi</option>
                  <option value="ar-SA">Arabic</option>
                </select>
              </div>
              <button
                type="button"
                onClick={toggleVoiceMic}
                className={`flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold transition ${
                  isListening
                    ? 'bg-[#FF2A5F] text-white'
                    : 'bg-[#00F5D4] text-[#07090E] hover:bg-[#3afae0]'
                }`}
              >
                {isListening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                {isListening ? 'Stop Voice Mic' : 'Start Two-Way Voice'}
              </button>
            </div>
          </div>

          {/* Chat Thread */}
          <div className="luxury-glass flex h-[540px] flex-col rounded-2xl lg:col-span-8">
            <div className="flex-1 space-y-4 overflow-y-auto p-5">
              {messages.length === 0 && (
                <div className="rounded-xl border border-white/10 bg-white/[0.02] p-5 text-sm text-slate-300">
                  <p className="font-medium text-[#D4AF37]">Ready to assist in your language</p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-400">
                    Ask in Urdu, Roman Urdu, English, Hindi, Arabic, Spanish, or French. Send a
                    photo using Camera Kholo or Photo Bhejo for instant street or document review.
                  </p>
                </div>
              )}

              {messages.map((m) => (
                <div
                  key={m.id}
                  className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                      m.role === 'user'
                        ? 'border border-[#D4AF37]/30 bg-[#D4AF37]/15 text-white'
                        : 'border border-white/10 bg-white/5 text-slate-100'
                    }`}
                  >
                    {m.imagePreview && (
                      <img
                        src={m.imagePreview}
                        alt="Chat attachment"
                        referrerPolicy="no-referrer"
                        className="mb-2 max-h-48 rounded-xl object-cover"
                      />
                    )}
                    <p className="whitespace-pre-wrap">{m.text}</p>
                  </div>
                  <div className="mt-1 flex items-center gap-2 text-[11px] text-slate-500">
                    <span>{m.timestamp}</span>
                    {m.role === 'model' && (
                      <button
                        type="button"
                        onClick={() => speakText(m.text)}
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
                  Thinking...
                </div>
              )}
              {errorMsg && (
                <div className="rounded-xl border border-[#FF2A5F]/40 bg-[#FF2A5F]/15 p-3 text-xs text-[#FF8CA8]">
                  {errorMsg}
                </div>
              )}
            </div>

            <input
              ref={cameraRef}
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={handleChatPhoto}
            />
            <input
              ref={galleryRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleChatPhoto}
            />

            <div className="border-t border-white/10 p-4">
              <div className="mb-2.5 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => cameraRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#00F5D4]/35 bg-[#00F5D4]/10 px-3 py-1.5 text-xs font-medium text-[#00F5D4] hover:bg-[#00F5D4]/20"
                >
                  <Camera className="h-3.5 w-3.5" />
                  Camera Kholo
                </button>
                <button
                  type="button"
                  onClick={() => galleryRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#D4AF37]/35 bg-[#D4AF37]/10 px-3 py-1.5 text-xs font-medium text-[#D4AF37] hover:bg-[#D4AF37]/20"
                >
                  <ImagePlus className="h-3.5 w-3.5" />
                  Photo Bhejo
                </button>
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void sendChatMessage(undefined, false);
                }}
                className="flex items-center gap-2"
              >
                <input
                  type="text"
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  placeholder="Type your safety question (text reply only)..."
                  className="h-11 flex-1 rounded-xl border border-white/15 bg-white/5 px-4 text-sm text-white placeholder-slate-500 focus:border-[#D4AF37] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={loading || !inputText.trim()}
                  className="flex h-11 items-center gap-1.5 rounded-xl bg-[#D4AF37] px-5 text-sm font-semibold text-[#07090E] transition hover:bg-[#e5c24f] disabled:opacity-40"
                >
                  <Send className="h-4 w-4" />
                  Send
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: Dedicated Photo Mode (Zero-Typing Accessibility Flow) */}
      {activeTab === 'photo-mode' && (
        <div className="luxury-glass-emerald rounded-2xl p-6">
          <div className="max-w-2xl">
            <h2 className="font-display text-xl font-semibold text-white">
              Zero-Typing Photo Mode (Camera Vision + Voice Readout)
            </h2>
            <p className="mt-1 text-sm text-slate-300">
              Capture or upload any street, signboard, medicine bottle, or document. SafeRoute AI
              explains what it sees and reads the answer aloud automatically.
            </p>
          </div>

          <input
            ref={photoModeCameraRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={handlePhotoModeCapture}
          />
          <input
            ref={photoModeGalleryRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handlePhotoModeCapture}
          />

          <div className="mt-5 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => photoModeCameraRef.current?.click()}
              className="inline-flex items-center gap-2 rounded-xl bg-[#00F5D4] px-5 py-3 text-sm font-semibold text-[#07090E] transition hover:bg-[#3afae0]"
            >
              <Camera className="h-4 w-4" />
              Camera Kholo
            </button>
            <button
              type="button"
              onClick={() => photoModeGalleryRef.current?.click()}
              className="inline-flex items-center gap-2 rounded-xl border border-[#D4AF37]/45 bg-[#D4AF37]/15 px-5 py-3 text-sm font-semibold text-[#F6E299] transition hover:bg-[#D4AF37]/25"
            >
              <ImagePlus className="h-4 w-4" />
              Photo Bhejo
            </button>
          </div>

          {(photoPreview || photoLoading || photoAnalysis) && (
            <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2">
              {photoPreview && (
                <div className="space-y-3">
                  <img
                    src={photoPreview}
                    alt="Captured Photo Mode preview"
                    referrerPolicy="no-referrer"
                    className="max-h-72 w-full rounded-2xl border border-white/15 object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => photoModeCameraRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs font-medium text-[#00F5D4] hover:bg-white/10"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Dobara Photo Lo
                  </button>
                </div>
              )}

              <div className="rounded-2xl border border-white/10 bg-black/40 p-5">
                {photoLoading ? (
                  <div className="flex items-center gap-2 text-sm text-[#00F5D4]">
                    <Loader2 className="h-5 w-5 animate-spin" />
                    Analyzing photo with Gemini Vision...
                  </div>
                ) : (
                  <>
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-[#D4AF37]">
                        AI Vision Safety Report
                      </span>
                      {photoAnalysis && (
                        <button
                          type="button"
                          onClick={() => speakText(photoAnalysis)}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#00F5D4]/30 px-2.5 py-1 text-xs text-[#00F5D4]"
                        >
                          <Volume2 className="h-3.5 w-3.5" />
                          Read Aloud
                        </button>
                      )}
                    </div>
                    <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-slate-200">
                      {photoAnalysis}
                    </p>
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Tab 3: Image Generation Mode (Pollinations) */}
      {activeTab === 'image-gen' && (
        <div className="luxury-glass rounded-2xl p-6">
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-[#D4AF37]" />
            <h2 className="font-display text-xl font-semibold text-white">
              Safety Visual &amp; Route Illustration Generator
            </h2>
          </div>
          <p className="mt-1 text-sm text-slate-300">
            Describe a well-lit pedestrian corridor, reflective safety gear concept, or emergency
            shelter layout to generate an instant visual reference.
          </p>

          <form onSubmit={handleGenerateImage} className="mt-4 flex flex-col gap-3 sm:flex-row">
            <input
              type="text"
              value={imgPrompt}
              onChange={(e) => setImgPrompt(e.target.value)}
              placeholder="e.g., Well-lit modern city pedestrian bridge at night with golden LED safety lights"
              className="h-11 flex-1 rounded-xl border border-white/15 bg-white/5 px-4 text-sm text-white placeholder-slate-500 focus:border-[#D4AF37] focus:outline-none"
            />
            <button
              type="submit"
              disabled={!imgPrompt.trim()}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#D4AF37] px-6 text-sm font-semibold text-[#07090E] transition hover:bg-[#e5c24f] disabled:opacity-40 whitespace-nowrap"
            >
              <ImageIcon className="h-4 w-4" />
              Generate Visual
            </button>
          </form>

          {generatedImgUrl && (
            <div className="mt-6 space-y-3">
              <div className="relative overflow-hidden rounded-2xl border border-white/15 bg-black/50">
                {imgLoading && !imgError && (
                  <div className="flex h-64 items-center justify-center gap-2 text-sm text-[#D4AF37]">
                    <Loader2 className="h-5 w-5 animate-spin" />
                    Rendering generated visual...
                  </div>
                )}
                {imgError ? (
                  <div className="flex h-56 flex-col items-center justify-center gap-2 p-6 text-center text-sm text-slate-300">
                    <p>Could not load generated image right now.</p>
                    <button
                      type="button"
                      onClick={() => {
                        setImgError(false);
                        setImgLoading(true);
                        setGeneratedImgUrl(
                          `https://image.pollinations.ai/prompt/${encodeURIComponent(
                            imgPrompt.trim()
                          )}?width=1024&height=640&nologo=true&t=${Date.now()}`
                        );
                      }}
                      className="rounded-xl border border-[#D4AF37]/40 bg-[#D4AF37]/15 px-4 py-2 text-xs font-semibold text-[#F6E299]"
                    >
                      Retry Visual
                    </button>
                  </div>
                ) : (
                  <img
                    src={generatedImgUrl}
                    alt={imgPrompt || 'Generated safety visual'}
                    referrerPolicy="no-referrer"
                    onLoad={() => setImgLoading(false)}
                    onError={() => {
                      setImgLoading(false);
                      setImgError(true);
                    }}
                    className={`max-h-[420px] w-full object-cover ${imgLoading ? 'hidden' : 'block'}`}
                  />
                )}
              </div>

              {!imgError && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => void handleDownloadGeneratedImage()}
                    className="inline-flex items-center gap-2 rounded-xl border border-[#00F5D4]/40 bg-[#00F5D4]/15 px-4 py-2 text-xs font-semibold text-[#00F5D4] hover:bg-[#00F5D4]/25"
                  >
                    <Download className="h-4 w-4" />
                    Download Image
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
