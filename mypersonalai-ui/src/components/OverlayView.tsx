import React, { useEffect, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  AlertCircle,
  Camera,
  Check,
  Copy,
  Eye,
  Headphones,
  HelpCircle,
  Layers,
  Loader2,
  Mic,
  MicOff,
  Monitor,
  MonitorOff,
  Play,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Square,
  VolumeX,
  Wand2,
  X,
  Zap,
} from 'lucide-react';
import { invoke } from '@tauri-apps/api/core';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { listen } from '@tauri-apps/api/event';
import type { AudioCaptureStatus, HudConversationItem, OverlayHistoryMessage } from '../types/chat';

interface OverlayViewProps {
  provider?: string;
  onClose?: () => void;
}

export function OverlayView({ provider: initialProvider, onClose }: OverlayViewProps) {
  const [provider, setProvider] = useState(() => {
    return initialProvider || localStorage.getItem('crackit_default_provider') || localStorage.getItem('mypersonalai_default_provider') || 'GEMINI';
  });
  const [promptText, setPromptText] = useState('');
  const [conversation, setConversation] = useState<HudConversationItem[]>([]);
  const [streaming, setStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedLatest, setCopiedLatest] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [activeMode, setActiveMode] = useState<string>('what_to_say');
  const [stealthMode, setStealthMode] = useState(true);
  const [autoAssist, setAutoAssist] = useState(false);

  const currentStreamingIdRef = useRef<string | null>(null);
  const conversationRef = useRef<HudConversationItem[]>([]);
  conversationRef.current = conversation;

  // HUD Answer Font Size (10px to 22px)
  const [hudFontSize, setHudFontSize] = useState<number>(() => {
    return parseInt(localStorage.getItem('crackit_hud_font_size') || '13', 10);
  });

  const changeHudFontSize = (delta: number) => {
    setHudFontSize((prev) => {
      const next = Math.max(10, Math.min(22, prev + delta));
      localStorage.setItem('crackit_hud_font_size', next.toString());
      window.dispatchEvent(new Event('crackit_hud_font_size_changed'));
      return next;
    });
  };

  useEffect(() => {
    const handleStorage = () => {
      const saved = localStorage.getItem('crackit_hud_font_size');
      if (saved) {
        setHudFontSize(parseInt(saved, 10));
      }
    };
    window.addEventListener('storage', handleStorage);
    window.addEventListener('crackit_hud_font_size_changed', handleStorage);
    return () => {
      window.removeEventListener('storage', handleStorage);
      window.removeEventListener('crackit_hud_font_size_changed', handleStorage);
    };
  }, []);

  // Transparency Modes: 0 = Normal Solid (100%), 1 = Transparent Glass (78%), 2 = Ghost (35%)
  const [opacityMode, setOpacityMode] = useState<number>(0);
  const opacityLevels = [
    { label: 'Normal Mode', shortLabel: 'Normal', bg: 'bg-[#111214]', blur: 'backdrop-blur-none', border: 'border-[#282a32]' },
    { label: 'Transparent Glass', shortLabel: 'Transparent', bg: 'bg-[#111214]/78', blur: 'backdrop-blur-2xl', border: 'border-white/15' },
    { label: 'Ghost Mode', shortLabel: 'Ghost', bg: 'bg-[#111214]/35', blur: 'backdrop-blur-md', border: 'border-white/10' },
  ];

  // Context status
  const [micActive, setMicActive] = useState(false);
  const [loopbackActive, setLoopbackActive] = useState(false);
  const [screenActive, setScreenActive] = useState(false);

  const [interviewerText, setInterviewerText] = useState<string>('');
  const [screenText, setScreenText] = useState<string>('');

  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const lastInterviewerRef = useRef<string>('');

  const toggleStealthMode = async () => {
    const nextVal = !stealthMode;
    setStealthMode(nextVal);
    try {
      await invoke('set_overlay_capture_exclusion', { enabled: nextVal });
    } catch (err) {
      console.error('Error toggling capture exclusion:', err);
    }
  };

  const toggleMic = async () => {
    try {
      const status = await invoke<AudioCaptureStatus>('toggle_audio_capture', { enabled: !micActive });
      setMicActive(status.micActive);
    } catch (err) {
      console.error('Error toggling microphone capture:', err);
    }
  };

  const toggleLoopback = async () => {
    try {
      const status = await invoke<AudioCaptureStatus>('toggle_loopback_capture', { enabled: !loopbackActive });
      setLoopbackActive(status.loopbackActive);
    } catch (err) {
      console.error('Error toggling loopback capture:', err);
    }
  };

  const toggleScreen = async () => {
    try {
      const status = await invoke<{ active: boolean }>('toggle_screen_capture', { enabled: !screenActive });
      setScreenActive(status.active);
    } catch (err) {
      console.error('Error toggling screen capture:', err);
    }
  };

  const toggleAutoAssist = async () => {
    const next = !autoAssist;
    setAutoAssist(next);
    try {
      await invoke('set_auto_assist', { enabled: next });
    } catch (err) {
      console.error('Error toggling auto assist:', err);
    }
  };

  const cycleOpacity = () => {
    setOpacityMode((prev) => (prev + 1) % opacityLevels.length);
  };

  // Auto-scroll to bottom during streaming or when new items arrive
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [conversation, streaming]);

  // Focus input on mount
  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  // Sync stealth mode state with backend on mount
  useEffect(() => {
    let unlisten: (() => void) | undefined;
    void (async () => {
      try {
        const { listen } = await import('@tauri-apps/api/event');
        unlisten = await listen<{ capture_exclusion_active: boolean }>('overlay-status-changed', (event) => {
          if (event.payload) {
            setStealthMode(Boolean(event.payload.capture_exclusion_active));
          }
        });
        const status = await invoke<{ capture_exclusion_active: boolean }>('get_overlay_status');
        if (status) {
          setStealthMode(Boolean(status.capture_exclusion_active));
        }
      } catch (err) {
        console.error('[OverlayView] Error syncing overlay status:', err);
      }
    })();
    return () => {
      if (unlisten) unlisten();
    };
  }, []);

  // Listen for Tauri live streaming chunks (Targeting only the currently active conversation item)
  useEffect(() => {
    let unlistenChunk: (() => void) | undefined;
    let unlistenDone: (() => void) | undefined;

    void (async () => {
      unlistenChunk = await listen<string>('overlay-stream-chunk', (event) => {
        const targetId = currentStreamingIdRef.current;
        if (!targetId) return;
        setConversation((prev) =>
          prev.map((item) =>
            item.id === targetId
              ? { ...item, answer: item.answer + event.payload }
              : item
          )
        );
      });

      unlistenDone = await listen<unknown>('overlay-stream-done', () => {
        const targetId = currentStreamingIdRef.current;
        if (targetId) {
          setConversation((prev) =>
            prev.map((item) =>
              item.id === targetId ? { ...item, isStreaming: false } : item
            )
          );
        }
        currentStreamingIdRef.current = null;
        setStreaming(false);
      });
    })();

    return () => {
      if (unlistenChunk) unlistenChunk();
      if (unlistenDone) unlistenDone();
    };
  }, []);

  // Poll for dual audio and screen OCR context
  useEffect(() => {
    const interval = window.setInterval(async () => {
      try {
        const audioStatus = await invoke<AudioCaptureStatus>('get_audio_capture_status');
        setMicActive(audioStatus.micActive);
        setLoopbackActive(audioStatus.loopbackActive);

        if (audioStatus.lastLoopbackTranscript && audioStatus.lastLoopbackTranscript.trim()) {
          const q = audioStatus.lastLoopbackTranscript.trim();
          setInterviewerText(q);

          // Auto-trigger assist only when speech has concluded (at least 2.5s silence)
          const nowMs = Date.now();
          const silenceDuration = nowMs - (audioStatus.lastSpeechTimestampMs || 0);
          if (autoAssist && !streaming && q.length > 20 && silenceDuration >= 2500 && q !== lastInterviewerRef.current) {
            lastInterviewerRef.current = q;
            void executeAssist('what_to_say', q);
          }
        }

        const screenStatus = await invoke<{ active: boolean; lastText?: string }>('get_screen_capture_status');
        setScreenActive(screenStatus.active);
        if (screenStatus.lastText) {
          setScreenText(screenStatus.lastText);
        }
      } catch (err) {
        // Ignore polling errors
      }
    }, 1000);
    return () => window.clearInterval(interval);
  }, [autoAssist, streaming]);

  // Global Overlay Keyboard Shortcuts (Alt+Q = Quick Answer, Alt+S = Solve Code, Alt+H = Ghost Mode, Alt+C = Clear History)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.altKey && (e.key === 'q' || e.key === 'Q')) {
        e.preventDefault();
        void executeAssist('what_to_say');
      } else if (e.altKey && (e.key === 's' || e.key === 'S')) {
        e.preventDefault();
        void executeAssist('solve_code', undefined, true);
      } else if (e.altKey && (e.key === 'h' || e.key === 'H')) {
        e.preventDefault();
        cycleOpacity();
      } else if (e.altKey && (e.key === 'c' || e.key === 'C')) {
        e.preventDefault();
        handleClear();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [streaming, promptText, interviewerText, opacityMode]);

  const clearQuestion = async () => {
    try {
      await invoke('clear_audio_transcript');
      await invoke('clear_screen_text');
      setInterviewerText('');
      setScreenText('');
      setPromptText('');
      lastInterviewerRef.current = '';
    } catch (err) {
      console.error('Error clearing question:', err);
    }
  };

  const handlePasteContextToInput = (text: string) => {
    setPromptText(text);
    inputRef.current?.focus();
  };

  const executeAssist = async (mode: string = 'what_to_say', customQuery?: string, includeVision?: boolean) => {
    // If currently streaming another item, cleanly mark it as finalized without losing its streamed content
    if (currentStreamingIdRef.current) {
      const prevId = currentStreamingIdRef.current;
      setConversation((prev) =>
        prev.map((item) =>
          item.id === prevId ? { ...item, isStreaming: false } : item
        )
      );
      currentStreamingIdRef.current = null;
    }

    const rawQuery = customQuery !== undefined ? customQuery : (promptText || interviewerText);
    const query = rawQuery.trim();

    // Determine the question title to display on the conversation card
    const displayQuestion =
      query ||
      (interviewerText.trim()
        ? interviewerText.trim()
        : screenText.trim()
        ? `Screen OCR: ${screenText.trim().substring(0, 80)}...`
        : 'Smart Assist');

    // Clear prompt input box but keep transcribed question visible in HUD!
    setPromptText('');
    setActiveMode(mode);
    setError(null);

    // Prepare complete conversation history of previous completed turns for backend LLM context
    const historyPayload: OverlayHistoryMessage[] = conversationRef.current
      .filter((item) => item.answer.trim().length > 0 && !item.error)
      .flatMap((item) => [
        { role: 'user', content: item.question },
        { role: 'assistant', content: item.answer },
      ]);

    const itemId = `hud-turn-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    const newItem: HudConversationItem = {
      id: itemId,
      question: displayQuestion,
      answer: '',
      mode,
      timestamp: Date.now(),
      isStreaming: true,
    };

    // Append new item to conversation list (preserving all previous answers!)
    setConversation((prev) => [...prev, newItem]);
    currentStreamingIdRef.current = itemId;
    setStreaming(true);

    const activeProvider = provider || localStorage.getItem('crackit_default_provider') || localStorage.getItem('mypersonalai_default_provider') || 'GEMINI';
    const savedModel = localStorage.getItem(`crackit_model_${activeProvider}`) || localStorage.getItem(`mypersonalai_model_${activeProvider}`) || (activeProvider === 'GEMINI' ? 'gemini-3.7-flash' : activeProvider === 'GROQ' ? 'llama-3.3-70b-versatile' : activeProvider === 'ANTHROPIC' ? 'claude-sonnet-4.6' : 'gpt-5.4');

    try {
      const finalResult = await invoke<string>('ask_overlay_assist', {
        input: {
          prompt: query,
          mode,
          provider: activeProvider,
          model: savedModel,
          includeScreenImage: includeVision || mode === 'solve_code' || mode === 'vision',
          history: historyPayload,
        },
      });

      if (finalResult && finalResult.trim()) {
        setConversation((prev) =>
          prev.map((item) =>
            item.id === itemId
              ? { ...item, answer: finalResult.trim(), isStreaming: false }
              : item
          )
        );
      } else {
        setConversation((prev) =>
          prev.map((item) =>
            item.id === itemId ? { ...item, isStreaming: false } : item
          )
        );
      }
    } catch (err) {
      const errMsg = typeof err === 'string' ? err : 'Failed to connect to AI Provider.';
      // Mark ONLY the current conversation item as failed and preserve all previous answers intact
      setConversation((prev) =>
        prev.map((item) =>
          item.id === itemId
            ? { ...item, isStreaming: false, error: errMsg }
            : item
        )
      );
      setError(errMsg);
    } finally {
      if (currentStreamingIdRef.current === itemId) {
        currentStreamingIdRef.current = null;
        setStreaming(false);
      }
    }
  };

  const handleStop = () => {
    const activeId = currentStreamingIdRef.current;
    if (activeId) {
      setConversation((prev) =>
        prev.map((item) =>
          item.id === activeId ? { ...item, isStreaming: false } : item
        )
      );
    }
    currentStreamingIdRef.current = null;
    setStreaming(false);
  };

  const handleClear = () => {
    setConversation([]);
    currentStreamingIdRef.current = null;
    setStreaming(false);
    setError(null);
    setPromptText('');
  };

  const handleCopyItem = (id: string, text: string) => {
    if (text) {
      void navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1500);
    }
  };

  const handleCopyLatest = () => {
    const lastItem = conversation[conversation.length - 1];
    if (lastItem && lastItem.answer) {
      void navigator.clipboard.writeText(lastItem.answer);
      setCopiedLatest(true);
      setTimeout(() => setCopiedLatest(false), 1500);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      void executeAssist(activeMode);
    } else if (e.key === 'Escape') {
      handleClear();
    }
  };

  const handleHeaderMouseDown = (e: React.MouseEvent<HTMLElement>) => {
    if (e.button !== 0) return;
    const target = e.target as HTMLElement;
    if (target.closest('button, input, textarea, select, a, [role="button"]')) {
      return;
    }
    try {
      void getCurrentWindow().startDragging();
    } catch (err) {
      console.error('[Overlay] Error dragging window:', err);
    }
  };

  const currentOpacity = opacityLevels[opacityMode];

  const modeLabels: Record<string, string> = {
    assist: 'Smart Assist',
    what_to_say: 'What should I say?',
    solve_code: 'Solve Code',
    vision: 'Snap & Solve',
    follow_ups: 'Follow-ups',
    recap: 'Recap',
  };

  return (
    <div
      className={`flex h-screen w-screen flex-col ${currentOpacity.bg} text-slate-100 ${currentOpacity.blur} shadow-2xl rounded-2xl border ${currentOpacity.border} overflow-hidden select-none cursor-default transition-all duration-200`}
      style={{
        fontFamily: "'Inter', system-ui, -apple-system, sans-serif",
        boxShadow: '0 25px 60px -15px rgba(0, 0, 0, 0.7), inset 0 1px 0 rgba(255, 255, 255, 0.15)',
        cursor: 'default',
      }}
    >
      {/* 1. Ultra-Compact Controls Header Bar (Height ~28px - Drag anywhere on header to move HUD) */}
      <header
        data-tauri-drag-region
        onMouseDown={handleHeaderMouseDown}
        className="flex h-7 items-center justify-between px-2.5 bg-black/40 border-b border-white/10 cursor-grab active:cursor-grabbing shrink-0 gap-1.5 overflow-x-auto scrollbar-none"
        title="Click and drag anywhere on this header bar to move HUD"
      >
        {/* Left Toggles: Stealth, Loopback, Mic, Screen, Auto */}
        <div data-tauri-drag-region className="flex items-center gap-1 shrink-0">
          <button
            onClick={toggleStealthMode}
            title={stealthMode ? 'Stealth ON (Invisible to screen shares). Click to toggle.' : 'Stealth OFF (Visible). Click to toggle.'}
            className={`flex items-center gap-1 rounded-full px-2 py-0.5 border text-[9px] font-medium transition-all ${
              stealthMode
                ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-400'
                : 'bg-amber-500/15 border-amber-500/30 text-amber-400'
            }`}
          >
            {stealthMode ? <ShieldCheck size={10} /> : <Eye size={10} />}
            <span>{stealthMode ? 'Stealth' : 'Visible'}</span>
          </button>

          {/* Interviewer Speaker Loopback Capture */}
          <button
            onClick={toggleLoopback}
            title={loopbackActive ? 'Interviewer Speaker Loopback Active. Click to Mute.' : 'Interviewer Loopback Muted. Click to Start.'}
            className={`flex items-center gap-1 rounded-full px-2 py-0.5 border text-[9px] font-medium transition-all ${
              loopbackActive
                ? 'bg-purple-500/25 border-purple-500/40 text-purple-300'
                : 'bg-white/5 border-white/10 text-slate-400 hover:bg-white/10'
            }`}
          >
            {loopbackActive ? <Headphones size={9} className="animate-pulse text-purple-400" /> : <VolumeX size={9} />}
            <span>{loopbackActive ? 'Interviewer ON' : 'Speaker OFF'}</span>
          </button>

          {/* Candidate Microphone Capture */}
          <button
            onClick={toggleMic}
            title={micActive ? 'Your Mic Listening. Click to Mute.' : 'Mic Muted. Click to Start.'}
            className={`flex items-center gap-1 rounded-full px-2 py-0.5 border text-[9px] font-medium transition-all ${
              micActive
                ? 'bg-emerald-500/20 border-emerald-500/35 text-emerald-300'
                : 'bg-white/5 border-white/10 text-slate-400 hover:bg-white/10'
            }`}
          >
            {micActive ? <Mic size={9} className="animate-pulse text-emerald-400" /> : <MicOff size={9} />}
            <span>{micActive ? 'Mic ON' : 'Muted'}</span>
          </button>

          {/* Screen OCR Capture */}
          <button
            onClick={toggleScreen}
            title={screenActive ? 'Screen OCR Active. Click to Stop.' : 'Screen OCR Idle. Click to Start.'}
            className={`flex items-center gap-1 rounded-full px-2 py-0.5 border text-[9px] font-medium transition-all ${
              screenActive
                ? 'bg-sky-500/20 border-sky-500/35 text-sky-300'
                : 'bg-white/5 border-white/10 text-slate-400 hover:bg-white/10'
            }`}
          >
            {screenActive ? <Monitor size={9} className="text-sky-400" /> : <MonitorOff size={9} />}
            <span>{screenActive ? 'OCR' : 'OCR Off'}</span>
          </button>

          {/* Auto-Assist Toggle */}
          <button
            onClick={toggleAutoAssist}
            title={autoAssist ? 'Auto-Assist ON (Auto-triggers answer when interviewer finishes speaking). Click to toggle.' : 'Auto-Assist OFF. Click to enable.'}
            className={`flex items-center gap-1 rounded-full px-2 py-0.5 border text-[9px] font-medium transition-all ${
              autoAssist
                ? 'bg-amber-500/20 border-amber-500/40 text-amber-300'
                : 'bg-white/5 border-white/10 text-slate-400 hover:bg-white/10'
            }`}
          >
            <Zap size={9} className={autoAssist ? 'text-amber-400' : 'text-slate-500'} />
            <span>{autoAssist ? 'Auto ON' : 'Auto OFF'}</span>
          </button>

          <button
            onClick={cycleOpacity}
            title={`HUD Background: ${currentOpacity.label}. Click to cycle transparency.`}
            className={`flex items-center gap-1 rounded-full px-2 py-0.5 border text-[9px] font-medium transition-all ${
              opacityMode === 0
                ? 'border-[#3a3f4d] bg-[#1c1f26] text-slate-200'
                : 'border-blue-500/30 bg-blue-500/15 text-blue-300'
            }`}
          >
            <Layers size={9} className={opacityMode === 0 ? 'text-slate-400' : 'text-blue-400'} />
            <span>{currentOpacity.shortLabel}</span>
          </button>
        </div>

        {/* Right Controls: Model select & Close */}
        <div className="flex items-center gap-1 shrink-0">
          <div className="bg-blue-600 text-white font-medium text-[9px] px-2 py-0.5 rounded-full shadow-sm">
            {modeLabels[activeMode] || 'Assistant'}
          </div>

          <select
            value={provider}
            onChange={(e) => {
              setProvider(e.target.value);
              localStorage.setItem('crackit_default_provider', e.target.value);
            }}
            className="rounded bg-black/50 px-1.5 py-0.5 text-[9px] font-medium text-slate-200 border border-white/10 outline-none hover:bg-slate-800 cursor-pointer"
          >
            <option value="GEMINI">Gemini</option>
            <option value="GROQ">Groq</option>
            <option value="OPENAI">OpenAI</option>
            <option value="ANTHROPIC">Claude</option>
          </select>

          <button
            onClick={async () => {
              if (onClose) {
                onClose();
              } else {
                try {
                  await invoke('hide_overlay');
                } catch (e) {
                  console.error('Failed to hide overlay:', e);
                }
              }
            }}
            title="Close HUD (Alt+I)"
            className="rounded p-0.5 text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X size={11} />
          </button>
        </div>
      </header>

      {/* 2. Live Interviewer Question Bar (Multi-line Full Sentence Rendering with Paste, Answer, Clear) */}
      <div className="flex items-start justify-between px-2.5 py-1.5 bg-black/50 border-b border-white/10 text-[10px] text-slate-300 gap-2 shrink-0 max-h-28 overflow-y-auto">
        <div className="flex items-start gap-2 flex-1 min-w-0">
          {interviewerText ? (
            <div className="bg-purple-500/20 border border-purple-500/35 px-2 py-1 rounded text-purple-100 font-medium flex items-start gap-1.5 w-full">
              <span className="shrink-0 text-purple-300 font-bold">🎧 Question:</span>
              <p className="break-words leading-relaxed select-text text-purple-100 flex-1 whitespace-pre-wrap">{interviewerText}</p>
            </div>
          ) : screenText ? (
            <div className="bg-sky-500/10 border border-sky-500/25 px-2 py-1 rounded text-sky-200 text-[9px] flex items-start gap-1.5 w-full">
              <span className="shrink-0 text-sky-300 font-bold">🖥️ OCR:</span>
              <p className="break-words leading-relaxed select-text flex-1 whitespace-pre-wrap">{screenText}</p>
            </div>
          ) : (
            <span className="text-slate-400 text-[10px] italic flex items-center gap-1.5 px-1 py-0.5">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400/80 animate-pulse" />
              Listening... waiting for interviewer question
            </span>
          )}
        </div>

        {(interviewerText || screenText) && (
          <div className="flex items-center gap-1.5 shrink-0 pt-0.5">
            <button
              onClick={() => handlePasteContextToInput(interviewerText || screenText)}
              disabled={streaming}
              title="Paste question into prompt input"
              className="text-[9px] font-medium text-sky-300 hover:text-white bg-sky-600/25 hover:bg-sky-600/40 px-2 py-0.5 rounded border border-sky-500/30 transition-colors cursor-pointer"
            >
              Paste
            </button>
            <button
              onClick={() => void executeAssist('what_to_say', interviewerText || screenText)}
              disabled={streaming}
              title="Generate answer"
              className="text-[9px] font-bold text-blue-300 hover:text-white bg-blue-600/30 hover:bg-blue-600/50 px-2 py-0.5 rounded border border-blue-500/30 transition-colors cursor-pointer"
            >
              ⚡ Answer
            </button>
            <button
              onClick={() => void clearQuestion()}
              title="Clear question & reset context pipeline"
              className="text-[9px] text-slate-400 hover:text-rose-300 bg-white/5 hover:bg-rose-500/20 px-2 py-0.5 rounded border border-white/10 transition-colors cursor-pointer"
            >
              ✕ Clear
            </button>
          </div>
        )}
      </div>

      {/* 3. Main Continuous Conversation History Viewport */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto px-3.5 py-2.5 min-h-0 select-text space-y-3">
        {error && (
          <div className="flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-2.5 text-xs text-rose-300">
            <AlertCircle size={13} className="shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {conversation.length === 0 && !streaming && !error && (
          <div className="flex flex-col items-center justify-center h-full text-center text-slate-500 py-8 select-none">
            <Sparkles size={22} className="text-slate-600 mb-2 animate-pulse" />
            <p className="text-xs font-medium text-slate-400">Ready for Interview</p>
            <p className="text-[10px] text-slate-500 mt-1 max-w-[280px]">
              Listen to interviewer audio, paste code, or type below and press Enter for assist.
            </p>
          </div>
        )}

        {conversation.map((item, idx) => {
          const isLatest = idx === conversation.length - 1;
          return (
            <div
              key={item.id}
              className={`rounded-xl p-3 border transition-all duration-200 ${
                isLatest
                  ? 'bg-white/[0.04] border-white/15 shadow-lg'
                  : 'bg-black/25 border-white/[0.07] opacity-90 hover:opacity-100'
              }`}
            >
              {/* Question Header */}
              <div className="flex items-start justify-between gap-2 pb-1.5 mb-1.5 border-b border-white/10 text-[10px]">
                <div className="flex items-start gap-1.5 min-w-0 flex-1">
                  <span className="font-bold text-sky-400 shrink-0 bg-sky-500/15 border border-sky-500/30 px-1.5 py-0.2 rounded text-[9px]">
                    Q{idx + 1}
                  </span>
                  <span className="text-slate-200 font-medium break-words select-text leading-tight" title={item.question}>
                    {item.question}
                  </span>
                </div>
                <div className="flex items-center gap-1 shrink-0 pt-0.5">
                  {item.mode && modeLabels[item.mode] && (
                    <span className="text-[8px] px-1.5 py-0.2 rounded bg-blue-500/20 text-blue-300 border border-blue-500/30 font-medium">
                      {modeLabels[item.mode]}
                    </span>
                  )}
                  {item.answer && !item.isStreaming && (
                    <button
                      onClick={() => handleCopyItem(item.id, item.answer)}
                      title="Copy answer"
                      className="p-1 rounded text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                    >
                      {copiedId === item.id ? <Check size={10} className="text-emerald-400" /> : <Copy size={10} />}
                    </button>
                  )}
                </div>
              </div>

              {/* Answer / Error Content */}
              {item.error ? (
                <div className="flex items-center gap-1.5 rounded-lg border border-rose-500/30 bg-rose-500/10 p-2 text-[10px] text-rose-300">
                  <AlertCircle size={12} className="shrink-0" />
                  <span>{item.error}</span>
                </div>
              ) : item.answer ? (
                <div
                  className="prose prose-invert prose-sm max-w-none leading-relaxed text-slate-100 font-normal select-text"
                  style={
                    {
                      fontSize: `${hudFontSize}px`,
                      lineHeight: `${Math.round(hudFontSize * 1.58)}px`,
                      '--tw-prose-body': '#f1f5f9',
                      '--tw-prose-headings': '#ffffff',
                      '--tw-prose-code': '#93c5fd',
                      '--tw-prose-bullets': '#94a3b8',
                    } as React.CSSProperties
                  }
                >
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>
                    {item.answer.startsWith('“') || item.answer.startsWith('"')
                      ? item.answer
                      : `“${item.answer}”`}
                  </ReactMarkdown>
                </div>
              ) : item.isStreaming ? (
                <div className="flex items-center gap-2 text-xs text-blue-400 py-1">
                  <Loader2 size={12} className="animate-spin text-blue-400" />
                  <span className="text-[11px]">Generating answer...</span>
                </div>
              ) : null}
            </div>
          );
        })}
      </div>

      {/* 4. Ultra-Compact Bottom Toolbar & Input Combined */}
      <footer className="px-2.5 pb-2 pt-0.5 shrink-0 space-y-1">
        {/* Quick Click Action Chips */}
        <div className="flex items-center justify-between px-1 text-[10px] text-slate-400">
          <div className="flex items-center gap-2">
            <button
              onClick={() => void executeAssist('what_to_say')}
              disabled={streaming}
              className="flex items-center gap-1 text-sky-400 hover:text-white transition-colors font-medium cursor-pointer"
            >
              <Wand2 size={11} />
              <span>What should I say?</span>
            </button>
            <span className="text-slate-600">•</span>
            <button
              onClick={() => void executeAssist('solve_code', undefined, true)}
              disabled={streaming}
              className="flex items-center gap-1 text-emerald-400 hover:text-white transition-colors font-medium cursor-pointer"
            >
              <Sparkles size={11} />
              <span>Solve Code</span>
            </button>
            <span className="text-slate-600">•</span>
            <button
              onClick={() => void executeAssist('vision', 'Analyze and solve the code or architecture diagram on my screen.', true)}
              disabled={streaming}
              title="Capture active screen & analyze with multimodal vision"
              className="flex items-center gap-1 text-sky-400 hover:text-white transition-colors font-medium cursor-pointer"
            >
              <Camera size={11} />
              <span>Snap & Solve</span>
            </button>
            <span className="text-slate-600">•</span>
            <button
              onClick={() => void executeAssist('follow_ups')}
              disabled={streaming}
              className="flex items-center gap-1 hover:text-white transition-colors cursor-pointer"
            >
              <HelpCircle size={11} className="text-indigo-400" />
              <span>Follow-ups</span>
            </button>
            <span className="text-slate-600">•</span>
            <button
              onClick={() => void executeAssist('recap')}
              disabled={streaming}
              className="flex items-center gap-1 hover:text-white transition-colors cursor-pointer"
            >
              <RefreshCw size={11} className="text-purple-400" />
              <span>Recap</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {/* Quick HUD Font Size Zoom */}
            <div className="flex items-center gap-0.5 rounded-full bg-white/5 px-1.5 py-0.5 border border-white/10 text-[9px] text-slate-400">
              <button
                onClick={() => changeHudFontSize(-1)}
                title="Decrease Font Size"
                className="hover:text-white px-1 font-bold transition-colors cursor-pointer"
              >
                A-
              </button>
              <span className="text-[8px] font-mono text-blue-300 font-semibold px-0.5">{hudFontSize}px</span>
              <button
                onClick={() => changeHudFontSize(1)}
                title="Increase Font Size"
                className="hover:text-white px-1 font-bold transition-colors cursor-pointer"
              >
                A+
              </button>
            </div>

            {conversation.length > 0 && conversation[conversation.length - 1].answer && !streaming && (
              <button
                onClick={handleCopyLatest}
                title="Copy latest answer"
                className="flex items-center gap-1 text-[9px] text-slate-400 hover:text-white bg-white/5 hover:bg-white/10 px-1.5 py-0.5 rounded border border-white/10 transition-colors cursor-pointer"
              >
                {copiedLatest ? <Check size={10} className="text-emerald-400" /> : <Copy size={10} />}
                <span>{copiedLatest ? 'Copied' : 'Copy'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Ultra-Slim Input Bar */}
        <div className="h-8 rounded-xl border border-white/15 bg-white/[0.06] px-2 flex items-center gap-1.5 focus-within:border-blue-500/50 focus-within:bg-white/[0.09] transition-all">
          <span className="flex items-center gap-1 rounded bg-white/10 px-1.5 py-0.5 text-[9px] font-medium text-slate-300">
            <Zap size={9} className="text-amber-400" />
            <span>Smart</span>
          </span>

          <input
            ref={inputRef}
            type="text"
            value={promptText}
            onChange={(e) => setPromptText(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Ask about screen or interview question, or Enter for Assist"
            disabled={streaming}
            className="flex-1 bg-transparent text-[11px] text-white placeholder:text-slate-500 outline-none"
          />

          {promptText && !streaming && (
            <button
              onClick={() => setPromptText('')}
              title="Clear input text"
              className="text-slate-400 hover:text-white p-0.5 cursor-pointer"
            >
              <X size={12} />
            </button>
          )}

          {streaming ? (
            <button
              onClick={handleStop}
              className="rounded-full bg-rose-600 hover:bg-rose-500 p-1 text-white shadow-md shadow-rose-600/30 flex items-center justify-center shrink-0 cursor-pointer"
            >
              <Square size={9} />
            </button>
          ) : (
            <button
              onClick={() => void executeAssist(activeMode)}
              disabled={streaming || (!promptText.trim() && !interviewerText && !screenText)}
              className="rounded-full bg-blue-600 hover:bg-blue-500 disabled:opacity-40 p-1 text-white shadow-md shadow-blue-600/30 flex items-center justify-center shrink-0 cursor-pointer"
            >
              <Play size={9} className="fill-white translate-x-0.5" />
            </button>
          )}
        </div>
      </footer>
    </div>
  );
}
