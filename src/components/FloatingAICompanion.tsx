import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import {
  AlertCircle,
  Check,
  Mic,
  MicOff,
  Minus,
  Play,
  RotateCcw,
  Send,
  Settings as SettingsIcon,
  SlidersHorizontal,
  Sparkles,
  Square,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import useStore from '../store/useStore';
import {
  getAIConnectionStatus,
  RIT_NAME,
  RIT_NOT_CONFIGURED_MESSAGE,
  RIT_ORB_TOOLTIP,
  RIT_SUBTITLE,
  RIT_SUGGESTED_PROMPTS,
  RIT_WELCOME_MESSAGE,
  sendCompanionMessage,
  type CompanionMessage,
} from '../lib/aiCompanion';
import {
  createSpeechRecognizer,
  detectConversationLanguage,
  isSpeechRecognitionSupported,
  isSpeechSynthesisSupported,
  loadStoredRitSettings,
  previewRitVoice,
  RIT_DEFAULT_SETTINGS,
  saveStoredRitSettings,
  speakRitText,
  stopRitSpeaking,
  summarizeSpeechCapabilities,
  type SpeechRecognitionInstance,
} from '../lib/ritVoice';
import type {
  RitCompanionSettings,
  RitLanguagePreference,
  RitSpeechSpeed,
  RitVoiceGender,
} from '../types';

function createMessageId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `rit-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export default function FloatingAICompanion() {
  const location = useLocation();
  const settings = useStore((s) => s.settings);
  const updateSettings = useStore((s) => s.updateSettings);
  const setActiveView = useStore((s) => s.setActiveView);

  const initialStoredRit = useMemo(() => loadStoredRitSettings(), []);
  const ritSettings: RitCompanionSettings = useMemo(() => {
    const fromStore = settings?.ritCompanion;
    if (fromStore) {
      return {
        ...RIT_DEFAULT_SETTINGS,
        ...initialStoredRit,
        ...fromStore,
        voiceOnboardingCompleted:
          Boolean(fromStore.voiceOnboardingCompleted) ||
          Boolean(initialStoredRit.voiceOnboardingCompleted),
      };
    }
    return { ...RIT_DEFAULT_SETTINGS, ...initialStoredRit };
  }, [settings?.ritCompanion, initialStoredRit]);

  const [isOpen, setIsOpen] = useState(false);
  const [showVoiceSettings, setShowVoiceSettings] = useState(false);
  const [selectedOnboardingVoice, setSelectedOnboardingVoice] = useState<RitVoiceGender>(
    ritSettings.voiceGender
  );
  const [previewingGender, setPreviewingGender] = useState<RitVoiceGender | null>(null);
  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(null);
  const [voiceFeedback, setVoiceFeedback] = useState<string | null>(null);

  const [inputValue, setInputValue] = useState('');
  const [messages, setMessages] = useState<CompanionMessage[]>([]);
  const [isResponding, setIsResponding] = useState(false);
  const [unconfiguredNotice, setUnconfiguredNotice] = useState<string | null>(null);
  const [sessionLanguage, setSessionLanguage] = useState<'en' | 'hi' | null>(null);

  const [isListening, setIsListening] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);
  const [speechCaps, setSpeechCaps] = useState(() => summarizeSpeechCapabilities());

  const orbRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const recognizerRef = useRef<SpeechRecognitionInstance | null>(null);
  const wasOpenRef = useRef(false);
  const justSubmittedAtRef = useRef(0);

  const connectionStatus = useMemo(
    () => getAIConnectionStatus({ geminiApiKey: settings?.geminiApiKey }),
    [settings?.geminiApiKey]
  );

  // Sync voice capability summary as browsers populate voices asynchronously
  useEffect(() => {
    setSpeechCaps(summarizeSpeechCapabilities());
    if (!isSpeechSynthesisSupported()) return;

    const handleVoicesChanged = () => {
      setSpeechCaps(summarizeSpeechCapabilities());
    };

    try {
      window.speechSynthesis.addEventListener?.('voiceschanged', handleVoicesChanged);
    } catch {
      // ignore listeners on partial polyfills
    }

    return () => {
      try {
        window.speechSynthesis.removeEventListener?.('voiceschanged', handleVoicesChanged);
      } catch {
        // ignore
      }
    };
  }, []);

  // Sync onboarding card state with loaded settings
  useEffect(() => {
    setSelectedOnboardingVoice(ritSettings.voiceGender);
  }, [ritSettings.voiceGender]);

  const persistRitSettings = useCallback(
    async (partial: Partial<RitCompanionSettings>) => {
      const merged: RitCompanionSettings = {
        ...ritSettings,
        ...partial,
      };
      saveStoredRitSettings(merged);
      await updateSettings({ ritCompanion: merged });
    },
    [ritSettings, updateSettings]
  );

  // Stop speech when closing or minimizing Rit
  const stopAllAudio = useCallback(() => {
    stopRitSpeaking();
    setPreviewingGender(null);
    setSpeakingMessageId(null);
    if (recognizerRef.current) {
      try {
        recognizerRef.current.abort();
      } catch {
        // ignore
      }
      recognizerRef.current = null;
      setIsListening(false);
    }
  }, []);

  const handleClose = useCallback(() => {
    stopAllAudio();
    setShowVoiceSettings(false);
    setIsOpen(false);
  }, [stopAllAudio]);

  // Focus composer on open (after onboarding) and restore focus to orb on close
  useEffect(() => {
    if (isOpen) {
      wasOpenRef.current = true;
      if (ritSettings.voiceOnboardingCompleted) {
        const timer = window.setTimeout(() => {
          inputRef.current?.focus();
        }, 120);
        return () => window.clearTimeout(timer);
      }
      return;
    }

    if (wasOpenRef.current) {
      wasOpenRef.current = false;
      orbRef.current?.focus();
    }
  }, [isOpen, ritSettings.voiceOnboardingCompleted]);

  // Escape closes settings popover first, then panel
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        if (showVoiceSettings) {
          setShowVoiceSettings(false);
        } else {
          handleClose();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, showVoiceSettings, handleClose]);

  // Scroll newest message into view
  useEffect(() => {
    if (!isOpen) return;
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isResponding, unconfiguredNotice, isOpen]);

  // Auto-resize composer textarea
  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 96)}px`;
  }, [inputValue]);

  // Clean up timers, requests, speech, and mic on unmount
  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      stopAllAudio();
    };
  }, [stopAllAudio]);

  const speakMessage = useCallback(
    (msgId: string, content: string, overrideSettings?: RitCompanionSettings) => {
      const activeSettings = overrideSettings || ritSettings;
      if (speakingMessageId === msgId) {
        stopRitSpeaking();
        setSpeakingMessageId(null);
        return;
      }

      const effectiveLang: RitLanguagePreference =
        activeSettings.language === 'auto'
          ? detectConversationLanguage(content, 'auto') === 'en'
            ? sessionLanguage || 'auto'
            : 'auto'
          : activeSettings.language;

      const res = speakRitText({
        text: content,
        voiceGender: activeSettings.voiceGender,
        language: effectiveLang,
        speechSpeed: activeSettings.speechSpeed,
        onStart: () => {
          setPreviewingGender(null);
          setSpeakingMessageId(msgId);
        },
        onEnd: () => {
          setSpeakingMessageId((curr) => (curr === msgId ? null : curr));
        },
        onError: (notice) => {
          setSpeakingMessageId(null);
          setVoiceFeedback(notice);
        },
      });

      if (res.fallbackNotice) {
        setVoiceFeedback(res.fallbackNotice);
      }
    },
    [ritSettings, sessionLanguage, speakingMessageId]
  );

  const handlePreviewVoice = (gender: RitVoiceGender) => {
    if (previewingGender === gender) {
      stopRitSpeaking();
      setPreviewingGender(null);
      return;
    }

    setVoiceFeedback(null);
    const res = previewRitVoice({
      voiceGender: gender,
      language: ritSettings.language,
      speechSpeed: ritSettings.speechSpeed,
      onStart: () => {
        setSpeakingMessageId(null);
        setPreviewingGender(gender);
      },
      onEnd: () => {
        setPreviewingGender((curr) => (curr === gender ? null : curr));
      },
      onError: (notice) => {
        setPreviewingGender(null);
        setVoiceFeedback(notice);
      },
    });

    if (res.fallbackNotice) {
      setVoiceFeedback(res.fallbackNotice);
    }
  };

  const handleCompleteOnboarding = async (skip = false) => {
    stopRitSpeaking();
    setPreviewingGender(null);
    await persistRitSettings({
      voiceGender: skip ? ritSettings.voiceGender : selectedOnboardingVoice,
      voiceOnboardingCompleted: true,
    });
  };

  const handleResetChat = () => {
    abortRef.current?.abort();
    stopAllAudio();
    setIsResponding(false);
    setMessages([]);
    setSessionLanguage(null);
    setUnconfiguredNotice(null);
    inputRef.current?.focus();
  };

  const handleOpenSettings = () => {
    handleClose();
    setActiveView('settings');
  };

  const handleToggleAutoSpeak = async () => {
    const nextAutoSpeak = !ritSettings.autoSpeak;
    if (!nextAutoSpeak) {
      stopRitSpeaking();
      setSpeakingMessageId(null);
    }
    await persistRitSettings({ autoSpeak: nextAutoSpeak });
  };

  const handleToggleMic = () => {
    setMicError(null);

    if (isListening && recognizerRef.current) {
      try {
        recognizerRef.current.stop();
      } catch {
        // ignore
      }
      setIsListening(false);
      return;
    }

    if (!isSpeechRecognitionSupported()) {
      setMicError('Voice input is not supported in this browser.');
      return;
    }

    stopRitSpeaking();
    setSpeakingMessageId(null);

    const recognizer = createSpeechRecognizer({
      language: ritSettings.language,
      onStart: () => {
        setIsListening(true);
        setMicError(null);
      },
      onTranscript: (transcript) => {
        if (transcript) {
          setInputValue(transcript);
        }
      },
      onError: (msg) => {
        setMicError(msg);
        setIsListening(false);
      },
      onEnd: () => {
        setIsListening(false);
        recognizerRef.current = null;
        inputRef.current?.focus();
      },
    });

    if (!recognizer) {
      setMicError('Microphone speech recognition is unavailable here.');
      return;
    }

    recognizerRef.current = recognizer;
    try {
      recognizer.start();
    } catch {
      setIsListening(false);
      setMicError('Could not start microphone listening right now.');
    }
  };

  const submitPrompt = async (rawPrompt: string) => {
    const trimmed = rawPrompt.trim();
    if (!trimmed || isResponding) return;

    if (isListening && recognizerRef.current) {
      try {
        recognizerRef.current.stop();
      } catch {
        // ignore
      }
      setIsListening(false);
    }

    const detectedPromptLang = detectConversationLanguage(trimmed, ritSettings.language);
    if (ritSettings.language === 'auto') {
      setSessionLanguage(detectedPromptLang === 'en' ? 'en' : 'hi');
    }

    const userMessage: CompanionMessage = {
      id: createMessageId(),
      role: 'user',
      content: trimmed,
      timestamp: new Date().toISOString(),
      status: 'sent',
    };

    const nextHistory = [...messages, userMessage];
    setMessages(nextHistory);
    setInputValue('');
    if (inputRef.current) {
      inputRef.current.value = '';
      inputRef.current.style.height = 'auto';
    }
    setUnconfiguredNotice(null);

    const storeState = useStore.getState();
    const snapshot = {
      tasks: storeState.tasks,
      goals: storeState.goals,
      habits: storeState.habits,
      habitEntries: storeState.habitEntries,
      academicSubjects: storeState.academicSubjects,
      academicAssignments: storeState.academicAssignments,
      academicExams: storeState.academicExams,
      careerGoals: storeState.careerGoals,
      careerProjects: storeState.careerProjects,
      careerApplications: storeState.careerApplications,
      workoutSessions: storeState.workoutSessions,
      fitnessGoals: storeState.fitnessGoals,
      obsidianNotes: storeState.obsidianNotes,
      settings: {
        userName: storeState.settings?.userName || '',
        geminiApiKey: storeState.settings?.geminiApiKey,
        defaultFocusDuration: storeState.settings?.defaultFocusDuration,
        ritCompanion: ritSettings,
      },
    };

    if (!connectionStatus.configured) {
      setUnconfiguredNotice(RIT_NOT_CONFIGURED_MESSAGE);
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setIsResponding(true);

    const effectiveLanguagePref: RitLanguagePreference =
      ritSettings.language === 'auto' && sessionLanguage && detectedPromptLang === 'en'
        ? 'auto'
        : ritSettings.language;

    const result = await sendCompanionMessage({
      prompt: trimmed,
      history: nextHistory,
      snapshot,
      activeRoute: location.pathname,
      languagePreference: effectiveLanguagePref,
      signal: controller.signal,
    });

    if (controller.signal.aborted) return;
    setIsResponding(false);

    if (result.ok) {
      const replyMsg: CompanionMessage = {
        id: createMessageId(),
        role: 'assistant',
        content: result.content,
        timestamp: new Date().toISOString(),
        status: 'sent',
        pendingAction: result.pendingAction,
      };
      setMessages((prev) => [...prev, replyMsg]);

      if (ritSettings.autoSpeak) {
        speakMessage(replyMsg.id, replyMsg.content);
      }
      return;
    }

    if (result.reason === 'not_configured') {
      setUnconfiguredNotice(RIT_NOT_CONFIGURED_MESSAGE);
      return;
    }

    setMessages((prev) => [
      ...prev,
      {
        id: createMessageId(),
        role: 'assistant',
        content:
          result.errorMessage ||
          'Unable to reach the configured AI service right now. Please try again.',
        timestamp: new Date().toISOString(),
        status: 'error',
      },
    ]);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void submitPrompt(inputValue);
  };

  const handleTextareaKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      e.stopPropagation();
      justSubmittedAtRef.current = Date.now();
      void submitPrompt(inputValue);
    }
  };

  const showOnboarding = !ritSettings.voiceOnboardingCompleted;

  return (
    <div
      className="ai-companion-root"
      data-companion="rit"
      data-open={isOpen ? 'true' : 'false'}
    >
      {/* Expandable Floating Chat / Onboarding Panel */}
      <section
        id="lifeos-ai-companion-panel"
        role="dialog"
        aria-label={RIT_NAME}
        aria-hidden={!isOpen}
        className={`ai-companion-panel ${isOpen ? 'is-open' : ''}`}
      >
        {/* Header */}
        <header className="ai-companion-header">
          <div className="ai-companion-header-identity">
            <span className="ai-companion-header-badge" aria-hidden="true">
              <Sparkles size={14} strokeWidth={2.2} />
            </span>
            <div className="ai-companion-header-text">
              <div className="ai-companion-title-row">
                <h2 className="ai-companion-title">{RIT_NAME}</h2>
                <span
                  className={`ai-companion-status-dot ${
                    connectionStatus.configured ? 'is-ready' : 'is-unconfigured'
                  }`}
                  title={connectionStatus.label}
                  aria-label={connectionStatus.label}
                />
              </div>
              <p className="ai-companion-subtitle">{RIT_SUBTITLE}</p>
            </div>
          </div>

          <div className="ai-companion-header-actions">
            {!showOnboarding && (
              <>
                <button
                  type="button"
                  className={`ai-companion-icon-btn ${ritSettings.autoSpeak ? 'is-active' : ''}`}
                  onClick={() => void handleToggleAutoSpeak()}
                  aria-label={
                    ritSettings.autoSpeak ? 'Mute auto-speak replies' : 'Enable auto-speak replies'
                  }
                  title={ritSettings.autoSpeak ? 'Auto-speak on' : 'Muted'}
                >
                  {ritSettings.autoSpeak ? <Volume2 size={14} /> : <VolumeX size={14} />}
                </button>
                <button
                  type="button"
                  className={`ai-companion-icon-btn ${showVoiceSettings ? 'is-active' : ''}`}
                  onClick={() => setShowVoiceSettings((prev) => !prev)}
                  aria-label="Rit voice settings"
                  aria-expanded={showVoiceSettings}
                  title="Voice settings"
                >
                  <SlidersHorizontal size={14} />
                </button>
              </>
            )}

            {messages.length > 0 && !showOnboarding && (
              <button
                type="button"
                className="ai-companion-icon-btn"
                onClick={handleResetChat}
                aria-label="Clear Rit conversation"
                title="Clear conversation"
              >
                <RotateCcw size={14} />
              </button>
            )}

            <button
              type="button"
              className="ai-companion-icon-btn"
              onClick={handleClose}
              aria-label="Minimize Rit"
              title="Minimize"
            >
              <Minus size={15} />
            </button>
            <button
              type="button"
              className="ai-companion-icon-btn"
              onClick={handleClose}
              aria-label="Close Rit"
              title="Close"
            >
              <X size={15} />
            </button>
          </div>
        </header>

        {/* Compact Voice Settings Drawer */}
        {!showOnboarding && showVoiceSettings && (
          <div className="rit-voice-settings-drawer" role="region" aria-label="Voice Settings">
            <div className="rit-settings-row">
              <span className="rit-settings-label">Voice</span>
              <div className="rit-segmented">
                {(['female', 'male'] as RitVoiceGender[]).map((gender) => (
                  <button
                    key={gender}
                    type="button"
                    className={`rit-seg-btn ${ritSettings.voiceGender === gender ? 'is-selected' : ''}`}
                    onClick={() => void persistRitSettings({ voiceGender: gender })}
                  >
                    {gender === 'female' ? 'Girl' : 'Boy'}
                  </button>
                ))}
                <button
                  type="button"
                  className="rit-seg-preview"
                  onClick={() => handlePreviewVoice(ritSettings.voiceGender)}
                  title="Preview current voice"
                >
                  {previewingGender === ritSettings.voiceGender ? (
                    <Square size={10} />
                  ) : (
                    <Play size={10} />
                  )}
                  <span>{previewingGender === ritSettings.voiceGender ? 'Stop' : 'Preview'}</span>
                </button>
              </div>
            </div>

            <div className="rit-settings-row">
              <span className="rit-settings-label">Language</span>
              <div className="rit-segmented">
                {(
                  [
                    { id: 'auto', label: 'Auto' },
                    { id: 'hi', label: 'Hindi' },
                    { id: 'en', label: 'English' },
                  ] as const
                ).map((langOpt) => (
                  <button
                    key={langOpt.id}
                    type="button"
                    className={`rit-seg-btn ${ritSettings.language === langOpt.id ? 'is-selected' : ''}`}
                    onClick={() => void persistRitSettings({ language: langOpt.id })}
                  >
                    {langOpt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="rit-settings-row">
              <span className="rit-settings-label">Speed</span>
              <div className="rit-segmented">
                {(['slow', 'normal', 'fast'] as RitSpeechSpeed[]).map((spd) => (
                  <button
                    key={spd}
                    type="button"
                    className={`rit-seg-btn ${ritSettings.speechSpeed === spd ? 'is-selected' : ''}`}
                    onClick={() => void persistRitSettings({ speechSpeed: spd })}
                  >
                    {spd[0].toUpperCase() + spd.slice(1)}
                  </button>
                ))}
              </div>
            </div>

            <div className="rit-settings-row">
              <span className="rit-settings-label">Auto-speak replies</span>
              <button
                type="button"
                role="switch"
                aria-checked={ritSettings.autoSpeak}
                className={`rit-switch ${ritSettings.autoSpeak ? 'is-on' : ''}`}
                onClick={() => void handleToggleAutoSpeak()}
              >
                {ritSettings.autoSpeak ? 'On' : 'Off'}
              </button>
            </div>

            {(voiceFeedback || (!speechCaps.hasHindiVoice && speechCaps.ttsSupported)) && (
              <p className="rit-settings-hint">
                {voiceFeedback ||
                  'Note: Native Hindi system voice not detected here; Rit will fall back to the closest available browser voice when needed.'}
              </p>
            )}
          </div>
        )}

        {/* First-Time Onboarding Screen */}
        {showOnboarding ? (
          <div className="rit-onboarding" aria-label="Choose Rit voice">
            <div className="rit-onboarding-intro">
              <span className="rit-onboarding-pill">First-time setup</span>
              <h3 className="rit-onboarding-heading">How would you like Rit to sound?</h3>
              <p className="rit-onboarding-copy">
                Pick a voice that feels comfortable for you. You can switch anytime in settings.
              </p>
            </div>

            <div className="rit-voice-cards">
              {(
                [
                  {
                    id: 'female' as RitVoiceGender,
                    title: 'Girl Voice',
                    desc: 'Soft, friendly, natural feminine voice • Warm and comforting',
                  },
                  {
                    id: 'male' as RitVoiceGender,
                    title: 'Boy Voice',
                    desc: 'Calm, friendly, natural masculine voice • Warm, relaxed, conversational',
                  },
                ] as const
              ).map((card) => {
                const isSelected = selectedOnboardingVoice === card.id;
                const isPlaying = previewingGender === card.id;
                return (
                  <div
                    key={card.id}
                    className={`rit-voice-card ${isSelected ? 'is-selected' : ''}`}
                    onClick={() => setSelectedOnboardingVoice(card.id)}
                  >
                    <div className="rit-voice-card-top">
                      <div>
                        <div className="rit-voice-card-title">{card.title}</div>
                        <div className="rit-voice-card-desc">{card.desc}</div>
                      </div>
                      {isSelected && (
                        <span className="rit-voice-check" aria-hidden="true">
                          <Check size={12} strokeWidth={2.5} />
                        </span>
                      )}
                    </div>

                    <div className="rit-voice-card-actions">
                      <button
                        type="button"
                        className="rit-preview-btn"
                        aria-label={`Preview ${card.title}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedOnboardingVoice(card.id);
                          handlePreviewVoice(card.id);
                        }}
                      >
                        {isPlaying ? <Square size={11} /> : <Volume2 size={12} />}
                        <span>{isPlaying ? 'Stop preview' : 'Preview voice'}</span>
                      </button>

                      <button
                        type="button"
                        className={`rit-select-hint-btn ${isSelected ? 'is-selected' : ''}`}
                        aria-pressed={isSelected}
                        aria-label={`Select ${card.title}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedOnboardingVoice(card.id);
                        }}
                      >
                        {isSelected ? 'Selected' : 'Select voice'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {voiceFeedback && <p className="rit-onboarding-notice">{voiceFeedback}</p>}
            {!speechCaps.ttsSupported && (
              <p className="rit-onboarding-notice">
                Voice playback isn’t supported in this browser, so Rit will stick to text mode cleanly.
              </p>
            )}

            <div className="rit-onboarding-footer">
              <button
                type="button"
                className="rit-skip-btn"
                onClick={() => void handleCompleteOnboarding(true)}
              >
                Skip for now
              </button>
              <button
                type="button"
                className="rit-continue-btn"
                onClick={() => void handleCompleteOnboarding(false)}
              >
                Continue with {selectedOnboardingVoice === 'female' ? 'Girl' : 'Boy'} Voice
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Connection Banner when backend/API key is not configured yet */}
            {!connectionStatus.configured && (
              <div className="ai-companion-config-strip" role="status">
                <AlertCircle size={13} className="ai-companion-config-icon" />
                <span>AI connection not configured yet</span>
                <button
                  type="button"
                  onClick={handleOpenSettings}
                  className="ai-companion-config-link"
                >
                  <SettingsIcon size={11} />
                  Settings
                </button>
              </div>
            )}

            {/* Messages Area */}
            <div className="ai-companion-messages" aria-live="polite">
              {messages.length === 0 ? (
                <div className="ai-companion-empty">
                  <div className="ai-companion-welcome-bubble">
                    <p style={{ margin: 0 }}>{RIT_WELCOME_MESSAGE}</p>
                    {speechCaps.ttsSupported && (
                      <button
                        type="button"
                        className="rit-bubble-speak-btn"
                        onClick={() => speakMessage('rit-welcome', RIT_WELCOME_MESSAGE)}
                        aria-label={
                          speakingMessageId === 'rit-welcome'
                            ? 'Stop speaking welcome'
                            : 'Listen to Rit welcome'
                        }
                      >
                        {speakingMessageId === 'rit-welcome' ? (
                          <>
                            <Square size={10} /> Stop
                          </>
                        ) : (
                          <>
                            <Volume2 size={11} /> Listen
                          </>
                        )}
                      </button>
                    )}
                  </div>

                  <div className="ai-companion-prompts" aria-label="Suggested prompts">
                    {RIT_SUGGESTED_PROMPTS.map((promptText) => (
                      <button
                        key={promptText}
                        type="button"
                        className="ai-companion-prompt-chip"
                        onClick={() => void submitPrompt(promptText)}
                      >
                        {promptText}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="ai-companion-thread">
                  {messages.map((msg) => (
                    <div
                      key={msg.id}
                      className={`ai-companion-bubble-row ${
                        msg.role === 'user' ? 'is-user' : 'is-assistant'
                      }`}
                    >
                      <div
                        className={`ai-companion-bubble ${
                          msg.role === 'user'
                            ? 'is-user'
                            : msg.status === 'error'
                            ? 'is-error'
                            : 'is-assistant'
                        }`}
                      >
                        <div>{msg.content}</div>
                        {msg.role === 'assistant' && speechCaps.ttsSupported && (
                          <button
                            type="button"
                            className="rit-bubble-speak-btn"
                            onClick={() => speakMessage(msg.id, msg.content)}
                            aria-label={
                              speakingMessageId === msg.id ? 'Stop speaking' : 'Play message voice'
                            }
                          >
                            {speakingMessageId === msg.id ? (
                              <>
                                <Square size={10} /> Stop
                              </>
                            ) : (
                              <>
                                <Volume2 size={11} /> Speak
                              </>
                            )}
                          </button>
                        )}
                      </div>
                    </div>
                  ))}

                  {isResponding && (
                    <div className="ai-companion-bubble-row is-assistant">
                      <div
                        className="ai-companion-bubble is-assistant ai-companion-typing"
                        aria-label="Rit is typing"
                      >
                        <span className="ai-companion-typing-dot" />
                        <span className="ai-companion-typing-dot" />
                        <span className="ai-companion-typing-dot" />
                      </div>
                    </div>
                  )}

                  {unconfiguredNotice && (
                    <div className="ai-companion-unconfigured-card" role="status">
                      <div className="ai-companion-unconfigured-title">
                        <AlertCircle size={14} />
                        <span>AI connection needed</span>
                      </div>
                      <p className="ai-companion-unconfigured-body">{unconfiguredNotice}</p>
                      <p className="ai-companion-unconfigured-meta">
                        To enable real AI replies, add your Gemini API key in{' '}
                        <strong>Settings</strong> or configure <code>VITE_AI_COMPANION_URL</code>.
                      </p>
                      <button
                        type="button"
                        className="ai-companion-unconfigured-btn"
                        onClick={handleOpenSettings}
                      >
                        <SettingsIcon size={12} />
                        Open Settings
                      </button>
                    </div>
                  )}

                  <div ref={messagesEndRef} />
                </div>
              )}
            </div>

            {/* Voice listening / mic status strip */}
            {(isListening || micError) && (
              <div className={`rit-mic-banner ${isListening ? 'is-listening' : 'is-error'}`} role="status">
                <span>
                  {isListening
                    ? 'Listening… speak in English, Hindi, or Hinglish'
                    : micError}
                </span>
                {isListening && (
                  <button
                    type="button"
                    className="rit-mic-cancel"
                    onClick={() => {
                      recognizerRef.current?.abort();
                      setIsListening(false);
                    }}
                  >
                    Cancel
                  </button>
                )}
              </div>
            )}

            {/* Composer */}
            <form className="ai-companion-composer" onSubmit={handleSubmit}>
              <textarea
                ref={inputRef}
                rows={1}
                className="ai-companion-input ai-companion-textarea"
                value={inputValue}
                onChange={(e) => {
                  const nextVal = e.target.value;
                  if (nextVal === '\n' && Date.now() - justSubmittedAtRef.current < 150) {
                    setInputValue('');
                    return;
                  }
                  setInputValue(nextVal);
                }}
                onKeyDown={handleTextareaKeyDown}
                placeholder="Message Rit (English, हिंदी, or Hinglish)…"
                aria-label="Message Rit"
                disabled={isResponding}
              />

              {speechCaps.sttSupported && (
                <button
                  type="button"
                  className={`rit-mic-btn ${isListening ? 'is-listening' : ''}`}
                  onClick={handleToggleMic}
                  aria-label={isListening ? 'Stop listening' : 'Speak with microphone'}
                  title={isListening ? 'Stop listening' : 'Voice input'}
                  disabled={isResponding}
                >
                  {isListening ? <MicOff size={15} /> : <Mic size={15} />}
                </button>
              )}

              <button
                type="submit"
                className="ai-companion-send-btn"
                disabled={!inputValue.trim() || isResponding}
                aria-label="Send message to Rit"
                title="Send message"
              >
                <Send size={15} strokeWidth={2.2} />
              </button>
            </form>
          </>
        )}
      </section>

      {/* The Mint AI Orb */}
      <div className="ai-companion-orb-wrap">
        <button
          ref={orbRef}
          type="button"
          className={`ai-companion-orb ${isOpen ? 'is-open' : ''}`}
          onClick={() => (isOpen ? handleClose() : setIsOpen(true))}
          aria-label={isOpen ? 'Minimize Rit' : RIT_ORB_TOOLTIP}
          aria-expanded={isOpen}
          aria-controls="lifeos-ai-companion-panel"
        >
          <span className="ai-companion-orb-surface" aria-hidden="true">
            <span className="ai-companion-orb-pulse" />
            <span className="ai-companion-orb-core">
              <Sparkles size={20} strokeWidth={2.1} />
            </span>
          </span>
        </button>

        {!isOpen && (
          <span className="ai-companion-tooltip" role="tooltip">
            {RIT_ORB_TOOLTIP}
          </span>
        )}
      </div>
    </div>
  );
}
