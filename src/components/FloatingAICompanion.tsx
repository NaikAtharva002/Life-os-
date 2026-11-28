import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import {
  AlertCircle,
  ArrowUp,
  Check,
  Maximize2,
  Mic,
  MicOff,
  Minus,
  Play,
  RotateCcw,
  Settings,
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

type RitStage = 'closed' | 'search' | 'chat';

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

  const [stage, setStage] = useState<RitStage>('closed');
  const [showSettingsPanel, setShowSettingsPanel] = useState(false);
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
  const [micStatusMessage, setMicStatusMessage] = useState<string | null>(null);
  const [speechCaps, setSpeechCaps] = useState(() => summarizeSpeechCapabilities());

  const orbRef = useRef<HTMLButtonElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const chatInputRef = useRef<HTMLTextAreaElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const recognizerRef = useRef<SpeechRecognitionInstance | null>(null);
  const prevStageRef = useRef<RitStage>('closed');
  const justSubmittedAtRef = useRef(0);
  const autoSendVoiceRef = useRef(ritSettings.autoSendVoice);
  const submitPromptRef = useRef<(raw: string) => Promise<void>>(async () => {});

  const connectionStatus = useMemo(
    () => getAIConnectionStatus({ geminiApiKey: settings?.geminiApiKey }),
    [settings?.geminiApiKey]
  );

  useEffect(() => {
    autoSendVoiceRef.current = ritSettings.autoSendVoice;
  }, [ritSettings.autoSendVoice]);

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

  const handleCloseToOrb = useCallback(() => {
    stopAllAudio();
    setShowSettingsPanel(false);
    setStage('closed');
  }, [stopAllAudio]);

  const handleMinimizeToSearch = useCallback(() => {
    setShowSettingsPanel(false);
    setStage('search');
  }, []);

  // Manage focus smoothly across transitions: closed -> search -> chat -> closed
  useEffect(() => {
    const prev = prevStageRef.current;
    prevStageRef.current = stage;

    if (stage === 'search') {
      const timer = window.setTimeout(() => {
        searchInputRef.current?.focus();
      }, 90);
      return () => window.clearTimeout(timer);
    }

    if (stage === 'chat') {
      const timer = window.setTimeout(() => {
        chatInputRef.current?.focus();
      }, 110);
      return () => window.clearTimeout(timer);
    }

    if (prev !== 'closed') {
      orbRef.current?.focus();
    }
  }, [stage]);

  // Escape closes settings popover first, then collapses back toward orb
  useEffect(() => {
    if (stage === 'closed') return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        if (showSettingsPanel) {
          setShowSettingsPanel(false);
        } else {
          handleCloseToOrb();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [stage, showSettingsPanel, handleCloseToOrb]);

  useEffect(() => {
    if (stage !== 'chat') return;
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isResponding, unconfiguredNotice, stage]);

  useEffect(() => {
    const el = chatInputRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 96)}px`;
  }, [inputValue, stage]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      stopAllAudio();
    };
  }, [stopAllAudio]);

  const speakMessage = useCallback(
    (msgId: string, content: string) => {
      if (speakingMessageId === msgId) {
        stopRitSpeaking();
        setSpeakingMessageId(null);
        return;
      }

      const effectiveLang: RitLanguagePreference =
        ritSettings.language === 'auto'
          ? detectConversationLanguage(content, 'auto') === 'en'
            ? sessionLanguage || 'auto'
            : 'auto'
          : ritSettings.language;

      const res = speakRitText({
        text: content,
        voiceGender: ritSettings.voiceGender,
        language: effectiveLang,
        speechSpeed: ritSettings.speechSpeed,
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

  const handleStopSpeaking = () => {
    stopRitSpeaking();
    setPreviewingGender(null);
    setSpeakingMessageId(null);
  };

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
    chatInputRef.current?.focus();
  };

  const handleOpenAppSettings = () => {
    handleCloseToOrb();
    setActiveView('settings');
  };

  const handleToggleAutoSpeak = async () => {
    const nextAutoSpeak = !ritSettings.autoSpeak;
    if (!nextAutoSpeak) {
      handleStopSpeaking();
    }
    await persistRitSettings({ autoSpeak: nextAutoSpeak });
  };

  const submitPrompt = useCallback(
    async (rawPrompt: string) => {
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

      // Transition smoothly from Glass AI Search Bar -> Full Chat Experience
      setStage('chat');
      setShowSettingsPanel(false);
      setMicStatusMessage(null);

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
      if (searchInputRef.current) {
        searchInputRef.current.value = '';
      }
      if (chatInputRef.current) {
        chatInputRef.current.value = '';
        chatInputRef.current.style.height = 'auto';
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
    },
    [
      connectionStatus.configured,
      isListening,
      isResponding,
      location.pathname,
      messages,
      ritSettings,
      sessionLanguage,
      speakMessage,
    ]
  );

  useEffect(() => {
    submitPromptRef.current = submitPrompt;
  }, [submitPrompt]);

  const handleToggleMic = () => {
    setMicStatusMessage(null);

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
      setMicStatusMessage(
        'Voice input is not supported in this browser. You can still type to Rit.'
      );
      return;
    }

    handleStopSpeaking();

    const recognizer = createSpeechRecognizer({
      language: ritSettings.language,
      onStart: () => {
        setIsListening(true);
        setMicStatusMessage(null);
      },
      onTranscript: (transcript, isFinal) => {
        if (!transcript) return;
        setInputValue(transcript);
        if (isFinal && autoSendVoiceRef.current) {
          void submitPromptRef.current(transcript);
        }
      },
      onError: (msg) => {
        setMicStatusMessage(msg);
        setIsListening(false);
      },
      onEnd: () => {
        setIsListening(false);
        recognizerRef.current = null;
        if (stage === 'search') {
          searchInputRef.current?.focus();
        } else if (stage === 'chat') {
          chatInputRef.current?.focus();
        }
      },
    });

    if (!recognizer) {
      setMicStatusMessage('Speech recognition is unavailable on this device.');
      return;
    }

    recognizerRef.current = recognizer;
    try {
      recognizer.start();
    } catch {
      setIsListening(false);
      setMicStatusMessage('Could not start microphone listening right now.');
    }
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

  const isSpeaking = speakingMessageId !== null || previewingGender !== null;
  const showFirstTimeVoiceSetup = !ritSettings.voiceOnboardingCompleted && stage !== 'closed';

  const settingsPopoverNode = showSettingsPanel && (
    <div
      className="rit-settings-popover"
      role="region"
      aria-label="Rit Voice & Language Settings"
    >
      <div className="rit-settings-popover-header">
        <span>Voice &amp; Speech Settings</span>
        <button
          type="button"
          className="rit-mini-icon-btn"
          onClick={() => setShowSettingsPanel(false)}
          aria-label="Close settings"
        >
          <X size={13} />
        </button>
      </div>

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
            title="Preview selected voice"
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
        <div className="rit-segmented rit-segmented-wrap">
          {(
            [
              { id: 'auto', label: 'Auto' },
              { id: 'en', label: 'English' },
              { id: 'hi', label: 'Hindi' },
              { id: 'hinglish', label: 'Hinglish' },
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
        <span className="rit-settings-label">Speak responses</span>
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

      <div className="rit-settings-row">
        <span className="rit-settings-label">Auto-send voice input</span>
        <button
          type="button"
          role="switch"
          aria-checked={ritSettings.autoSendVoice}
          className={`rit-switch ${ritSettings.autoSendVoice ? 'is-on' : ''}`}
          onClick={() =>
            void persistRitSettings({ autoSendVoice: !ritSettings.autoSendVoice })
          }
        >
          {ritSettings.autoSendVoice ? 'On' : 'Off'}
        </button>
      </div>

      {(voiceFeedback || (!speechCaps.hasHindiVoice && speechCaps.ttsSupported)) && (
        <p className="rit-settings-hint">
          {voiceFeedback ||
            'Native Hindi voice unavailable on this device — Rit uses the closest compatible voice automatically.'}
        </p>
      )}
    </div>
  );

  const firstTimeVoiceNode = showFirstTimeVoiceSetup && (
    <div
      className="rit-first-voice-card"
      role="region"
      aria-label="Choose Rit voice"
    >
      <div className="rit-first-voice-head">
        <div>
          <span className="rit-onboarding-pill">First-time setup</span>
          <h3 className="rit-onboarding-heading">How would you like Rit to sound?</h3>
        </div>
        <button
          type="button"
          className="rit-skip-btn"
          onClick={() => void handleCompleteOnboarding(true)}
        >
          Skip
        </button>
      </div>

      <div className="rit-voice-grid">
        {(
          [
            {
              id: 'female' as RitVoiceGender,
              title: 'Girl Voice',
              desc: 'Warm & comforting',
            },
            {
              id: 'male' as RitVoiceGender,
              title: 'Boy Voice',
              desc: 'Calm & conversational',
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
                    <Check size={11} strokeWidth={2.6} />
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
                  {isPlaying ? <Square size={10} /> : <Volume2 size={11} />}
                  <span>{isPlaying ? 'Stop' : 'Preview'}</span>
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
                  {isSelected ? 'Selected' : 'Select'}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <button
        type="button"
        className="rit-continue-btn rit-continue-full"
        onClick={() => void handleCompleteOnboarding(false)}
      >
        Continue with {selectedOnboardingVoice === 'female' ? 'Girl' : 'Boy'} Voice
      </button>
    </div>
  );

  return (
    <div
      className={`ai-companion-root stage-${stage}`}
      data-companion="rit"
      data-stage={stage}
      data-open={stage !== 'closed' ? 'true' : 'false'}
    >
      {/* Stage 3: Full Floating Chat Panel */}
      {stage === 'chat' && (
        <section
          id="lifeos-ai-companion-panel"
          role="dialog"
          aria-label={RIT_NAME}
          className="ai-companion-panel is-open"
        >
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
              {isSpeaking && (
                <button
                  type="button"
                  className="rit-stop-speaking-pill"
                  onClick={handleStopSpeaking}
                  aria-label="Stop speaking"
                  title="Stop speaking"
                >
                  <Square size={10} />
                  <span>Stop</span>
                </button>
              )}

              <button
                type="button"
                className={`ai-companion-icon-btn ${ritSettings.autoSpeak ? 'is-active' : ''}`}
                onClick={() => void handleToggleAutoSpeak()}
                aria-label={
                  ritSettings.autoSpeak ? 'Mute voice replies' : 'Enable voice replies'
                }
                title={ritSettings.autoSpeak ? 'Auto-speak on' : 'Muted'}
              >
                {ritSettings.autoSpeak ? <Volume2 size={14} /> : <VolumeX size={14} />}
              </button>

              <button
                type="button"
                className={`ai-companion-icon-btn ${showSettingsPanel ? 'is-active' : ''}`}
                onClick={() => setShowSettingsPanel((prev) => !prev)}
                aria-label="Rit settings"
                aria-expanded={showSettingsPanel}
                title="Voice & Language Settings"
              >
                <Settings size={14} />
              </button>

              {messages.length > 0 && (
                <button
                  type="button"
                  className="ai-companion-icon-btn"
                  onClick={handleResetChat}
                  aria-label="Clear Rit conversation"
                  title="Clear chat"
                >
                  <RotateCcw size={14} />
                </button>
              )}

              <button
                type="button"
                className="ai-companion-icon-btn"
                onClick={handleMinimizeToSearch}
                aria-label="Minimize to search bar"
                title="Minimize to search bar"
              >
                <Minus size={15} />
              </button>

              <button
                type="button"
                className="ai-companion-icon-btn"
                onClick={handleCloseToOrb}
                aria-label="Close Rit"
                title="Close"
              >
                <X size={15} />
              </button>
            </div>
          </header>

          {firstTimeVoiceNode}
          {settingsPopoverNode}

          {!connectionStatus.configured && (
            <div className="ai-companion-config-strip" role="status">
              <AlertCircle size={13} className="ai-companion-config-icon" />
              <span>AI connection not configured yet</span>
              <button
                type="button"
                onClick={handleOpenAppSettings}
                className="ai-companion-config-link"
              >
                <Settings size={11} />
                Settings
              </button>
            </div>
          )}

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
                              <Volume2 size={11} /> Play voice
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
                      Add your Gemini API key in <strong>Settings</strong> or set{' '}
                      <code>VITE_AI_COMPANION_URL</code> to enable live AI replies.
                    </p>
                    <button
                      type="button"
                      className="ai-companion-unconfigured-btn"
                      onClick={handleOpenAppSettings}
                    >
                      <Settings size={12} />
                      Open Settings
                    </button>
                  </div>
                )}

                <div ref={messagesEndRef} />
              </div>
            )}
          </div>

          {(isListening || micStatusMessage) && (
            <div
              className={`rit-mic-banner ${isListening ? 'is-listening' : 'is-error'}`}
              role="status"
            >
              <div className="rit-listening-status-left">
                {isListening && (
                  <span className="rit-waveform" aria-hidden="true">
                    <span />
                    <span />
                    <span />
                  </span>
                )}
                <span>
                  {isListening
                    ? 'Listening… (English, Hindi, Hinglish)'
                    : micStatusMessage}
                </span>
              </div>
              {isListening && (
                <button
                  type="button"
                  className="rit-mic-cancel"
                  onClick={() => {
                    recognizerRef.current?.abort();
                    setIsListening(false);
                  }}
                >
                  Stop
                </button>
              )}
            </div>
          )}

          <form className="ai-companion-composer" onSubmit={handleSubmit}>
            <textarea
              ref={chatInputRef}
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
              placeholder="Ask Rit anything..."
              aria-label="Message Rit"
              disabled={isResponding}
            />

            <button
              type="button"
              className={`rit-mic-btn ${isListening ? 'is-listening' : ''}`}
              onClick={handleToggleMic}
              aria-label={isListening ? 'Stop listening' : 'Speak with microphone'}
              title={
                isListening
                  ? 'Stop listening'
                  : speechCaps.sttSupported
                  ? 'Speak to Rit'
                  : 'Voice input unavailable in this browser'
              }
              disabled={isResponding}
            >
              {isListening ? <MicOff size={15} /> : <Mic size={15} />}
            </button>

            <button
              type="submit"
              className="ai-companion-send-btn"
              disabled={!inputValue.trim() || isResponding}
              aria-label="Send message to Rit"
              title="Send message"
            >
              <ArrowUp size={16} strokeWidth={2.4} />
            </button>
          </form>
        </section>
      )}

      {/* Stage 2: Glass 3D AI Search Bar anchored at bottom-right */}
      {stage === 'search' && (
        <div
          className="rit-search-shell"
          role="region"
          aria-label="Rit AI Search Bar"
        >
          {firstTimeVoiceNode}
          {settingsPopoverNode}

          {(isListening || micStatusMessage) && (
            <div
              className={`rit-search-status-pill ${isListening ? 'is-listening' : 'is-error'}`}
              role="status"
            >
              {isListening && (
                <span className="rit-waveform" aria-hidden="true">
                  <span />
                  <span />
                  <span />
                </span>
              )}
              <span>
                {isListening
                  ? 'Listening... speak in English, Hindi, or Hinglish'
                  : micStatusMessage}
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
                  Stop
                </button>
              )}
            </div>
          )}

          <form
            className={`rit-search-bar ${isListening ? 'is-listening' : ''}`}
            onSubmit={handleSubmit}
          >
            <button
              type="button"
              className="rit-search-orb-trigger"
              onClick={() => setStage('chat')}
              aria-label="Open full Rit chat"
              title="Open Rit chat"
            >
              <Sparkles size={15} strokeWidth={2.2} />
            </button>

            <input
              ref={searchInputRef}
              type="text"
              className="rit-search-input"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              placeholder="Ask Rit anything..."
              aria-label="Ask Rit anything"
              disabled={isResponding}
            />

            <button
              type="button"
              className={`rit-bar-icon-btn rit-bar-mic-btn ${isListening ? 'is-listening' : ''}`}
              onClick={handleToggleMic}
              aria-label={isListening ? 'Stop listening' : 'Speak with microphone'}
              title={isListening ? 'Stop listening' : 'Voice input'}
              disabled={isResponding}
            >
              {isListening ? <MicOff size={16} /> : <Mic size={16} />}
            </button>

            <button
              type="button"
              className={`rit-bar-icon-btn ${showSettingsPanel ? 'is-active' : ''}`}
              onClick={() => setShowSettingsPanel((prev) => !prev)}
              aria-label="Rit settings"
              aria-expanded={showSettingsPanel}
              title="Rit voice & language settings"
            >
              <Settings size={15} />
            </button>

            <button
              type="submit"
              className="rit-bar-send-btn"
              disabled={!inputValue.trim() || isResponding}
              aria-label="Send to Rit"
              title="Send"
            >
              <ArrowUp size={16} strokeWidth={2.4} />
            </button>

            <button
              type="button"
              className="rit-bar-icon-btn rit-bar-expand-btn"
              onClick={() => setStage('chat')}
              aria-label="Expand Rit chat"
              title="Open chat panel"
            >
              <Maximize2 size={13} />
            </button>

            <button
              type="button"
              className="rit-bar-icon-btn"
              onClick={handleCloseToOrb}
              aria-label="Minimize Rit"
              title="Minimize to orb"
            >
              <X size={14} />
            </button>
          </form>
        </div>
      )}

      {/* Stage 1: Tiny Floating 3D Mint Orb (bottom-right) */}
      {stage === 'closed' && (
        <div className="ai-companion-orb-wrap">
          <span className="ai-companion-tooltip" role="tooltip">
            {RIT_ORB_TOOLTIP}
          </span>
          <button
            ref={orbRef}
            type="button"
            className="ai-companion-orb"
            onClick={() => setStage('search')}
            aria-label={RIT_ORB_TOOLTIP}
            aria-expanded="false"
          >
            <span className="ai-companion-orb-surface" aria-hidden="true">
              <span className="ai-companion-orb-pulse" />
              <span className="ai-companion-orb-core">
                <Sparkles size={21} strokeWidth={2.1} />
              </span>
            </span>
          </button>
        </div>
      )}
    </div>
  );
}
