import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import FloatingAICompanion from '../src/components/FloatingAICompanion';
import App from '../src/App';
import {
  buildScopedCompanionContext,
  canExecuteCompanionAction,
  getAIConnectionStatus,
  RIT_ORB_TOOLTIP,
  RIT_SUGGESTED_PROMPTS,
  RIT_WELCOME_MESSAGE,
  sendCompanionMessage,
} from '../src/lib/aiCompanion';
import {
  buildSpeechSegments,
  detectConversationLanguage,
  sanitizeTextForSpeech,
  selectBestSpeechVoice,
} from '../src/lib/ritVoice';
import useStore from '../src/store/useStore';

Element.prototype.scrollIntoView = vi.fn();

describe('Rit — Redesigned Bottom-Right Floating Personal AI Companion', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    window.localStorage.clear();

    const speakMock = vi.fn();
    const cancelMock = vi.fn();
    const mockVoices = [
      {
        name: 'Microsoft Swara Online (Natural) - Hindi (India)',
        voiceURI: 'Microsoft Swara',
        lang: 'hi-IN',
        default: false,
        localService: false,
      },
      {
        name: 'Microsoft Madhur Online (Natural) - Hindi (India)',
        voiceURI: 'Microsoft Madhur',
        lang: 'hi-IN',
        default: false,
        localService: false,
      },
      {
        name: 'Microsoft Zira - English (United States)',
        voiceURI: 'Microsoft Zira',
        lang: 'en-US',
        default: true,
        localService: true,
      },
      {
        name: 'Microsoft David - English (United States)',
        voiceURI: 'Microsoft David',
        lang: 'en-US',
        default: false,
        localService: true,
      },
    ] as unknown as SpeechSynthesisVoice[];

    Object.defineProperty(window, 'speechSynthesis', {
      configurable: true,
      value: {
        getVoices: () => mockVoices,
        speak: speakMock,
        cancel: cancelMock,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      },
    });

    class MockSpeechUtterance {
      text: string;
      lang = 'en-US';
      pitch = 1;
      rate = 1;
      voice: SpeechSynthesisVoice | null = null;
      onend: (() => void) | null = null;
      onerror: ((evt: { error?: string }) => void) | null = null;
      constructor(text: string) {
        this.text = text;
      }
    }

    Object.defineProperty(window, 'SpeechSynthesisUtterance', {
      configurable: true,
      value: MockSpeechUtterance,
    });

    useStore.setState((s) => ({
      activeView: 'dashboard',
      tasks: [
        {
          id: 't-1',
          title: 'Complete Systems Lab',
          priority: 'high',
          category: 'Academics',
          status: 'todo',
          dueDate: '2026-11-29',
          isCompleted: false,
          isOverdue: false,
          subtasks: [],
          createdAt: '2026-11-29T00:00:00.000Z',
          updatedAt: '2026-11-29T00:00:00.000Z',
        },
      ],
      goals: [
        {
          id: 'g-1',
          title: 'Ship Distributed Project',
          description: 'Finish milestone 2',
          priority: 'critical',
          type: 'short-term',
          category: 'Career',
          progress: 40,
          milestones: [],
          createdAt: '2026-11-01T00:00:00.000Z',
          updatedAt: '2026-11-29T00:00:00.000Z',
          isArchived: false,
        },
      ],
      habits: [
        {
          id: 'h-1',
          name: 'Morning Walk',
          category: 'Health',
          frequency: 'daily',
          targetDays: [0, 1, 2, 3, 4, 5, 6],
          color: '#42DCC0',
          icon: '⚡',
          streak: 3,
          longestStreak: 5,
          createdAt: '2026-11-20T00:00:00.000Z',
        },
      ],
      habitEntries: [],
      obsidianNotes: [
        {
          id: 'n-1',
          title: 'Private Journal',
          folder: 'Personal',
          content: 'Secret reflection text that should not leak unless requested',
          tags: [],
          createdAt: '2026-11-20T00:00:00.000Z',
          updatedAt: '2026-11-29T00:00:00.000Z',
        },
      ],
      settings: {
        ...s.settings,
        userName: 'Anamika',
        geminiApiKey: '',
        onboardingCompleted: true,
        ritCompanion: {
          voiceGender: 'female',
          voiceOnboardingCompleted: false,
          language: 'auto',
          autoSpeak: true,
          autoSendVoice: false,
          speechSpeed: 'normal',
        },
      },
    }));
  });

  it('opens Mint Orb into Glass AI Search Bar with mic, settings, send, and first-time voice setup', async () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <FloatingAICompanion />
      </MemoryRouter>
    );

    const orb = screen.getByRole('button', { name: RIT_ORB_TOOLTIP });
    expect(orb).toHaveAttribute('aria-expanded', 'false');
    expect(screen.getByRole('tooltip')).toHaveTextContent(RIT_ORB_TOOLTIP);

    fireEvent.click(orb);

    // Search bar appears cleanly with Ask Rit anything... placeholder and controls
    const searchRegion = screen.getByRole('region', { name: 'Rit AI Search Bar' });
    expect(searchRegion).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Ask Rit anything...')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Speak with microphone' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Rit settings' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Send to Rit' })).toBeInTheDocument();

    // First-time voice selection is shown neatly above the bar until chosen
    expect(screen.getByText('How would you like Rit to sound?')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Preview Boy Voice' }));
    expect(window.speechSynthesis.speak).toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: /Continue with Boy Voice/i }));

    await waitFor(() => {
      expect(screen.queryByText('How would you like Rit to sound?')).not.toBeInTheDocument();
    });
    expect(useStore.getState().settings.ritCompanion?.voiceOnboardingCompleted).toBe(true);
    expect(useStore.getState().settings.ritCompanion?.voiceGender).toBe('male');
  });

  it('opens settings inside Search Bar and updates voice, Hinglish language, auto-speak, and auto-send persistently', async () => {
    useStore.setState((s) => ({
      settings: {
        ...s.settings,
        ritCompanion: {
          voiceGender: 'female',
          voiceOnboardingCompleted: true,
          language: 'auto',
          autoSpeak: true,
          autoSendVoice: false,
          speechSpeed: 'normal',
        },
      },
    }));

    render(
      <MemoryRouter initialEntries={['/tasks']}>
        <FloatingAICompanion />
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole('button', { name: RIT_ORB_TOOLTIP }));
    expect(screen.queryByText('How would you like Rit to sound?')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Rit settings' }));
    expect(
      screen.getByRole('region', { name: 'Rit Voice & Language Settings' })
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Boy' }));
    fireEvent.click(screen.getByRole('button', { name: 'Hinglish' }));
    fireEvent.click(screen.getByRole('button', { name: 'Fast' }));

    const switches = screen.getAllByRole('switch');
    // Toggle auto-send voice input ON
    fireEvent.click(switches[1]);

    await waitFor(() => {
      const rit = useStore.getState().settings.ritCompanion;
      expect(rit?.voiceGender).toBe('male');
      expect(rit?.language).toBe('hinglish');
      expect(rit?.speechSpeed).toBe('fast');
      expect(rit?.autoSendVoice).toBe(true);
    });
  });

  it('transitions Search Bar -> Chat Panel on submit and replies locally out-of-the-box without requiring API keys', async () => {
    useStore.setState((s) => ({
      settings: {
        ...s.settings,
        geminiApiKey: '',
        ritCompanion: {
          voiceGender: 'female',
          voiceOnboardingCompleted: true,
          language: 'auto',
          autoSpeak: false,
          autoSendVoice: false,
          speechSpeed: 'normal',
        },
      },
    }));

    render(
      <MemoryRouter initialEntries={['/settings']}>
        <FloatingAICompanion />
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole('button', { name: RIT_ORB_TOOLTIP }));
    const searchInput = screen.getByPlaceholderText('Ask Rit anything...');
    fireEvent.change(searchInput, { target: { value: 'hi' } });
    fireEvent.submit(searchInput.closest('form')!);

    await waitFor(() => {
      expect(screen.getByRole('dialog', { name: 'Rit' })).toBeInTheDocument();
      expect(screen.getByText('hi')).toBeInTheDocument();
      expect(screen.queryByText('AI connection needed')).not.toBeInTheDocument();
      expect(screen.getByText(/Hey .*Rit/i)).toBeInTheDocument();
    });

    // Hinglish task focus query also resolves cleanly locally
    const chatTextarea = screen.getByLabelText('Message Rit');
    fireEvent.change(chatTextarea, { target: { value: 'Aaj kya focus karein?' } });
    fireEvent.submit(chatTextarea.closest('form')!);

    await waitFor(() => {
      expect(screen.getByText('Aaj kya focus karein?')).toBeInTheDocument();
      expect(screen.queryByText('AI connection needed')).not.toBeInTheDocument();
    });

    // Inline Gemini API key in Rit settings saves cleanly into store
    fireEvent.click(screen.getByRole('button', { name: 'Rit settings' }));
    const keyInput = screen.getByLabelText(/Gemini API Key/i);
    fireEvent.change(keyInput, { target: { value: 'demo-gemini-key' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => {
      expect(useStore.getState().settings.geminiApiKey).toBe('demo-gemini-key');
    });

    // Clearing returns to empty chat displaying welcome & starter prompts
    fireEvent.click(screen.getByRole('button', { name: 'Clear Rit conversation' }));
    expect(screen.getByText(RIT_WELCOME_MESSAGE)).toBeInTheDocument();
    for (const chip of RIT_SUGGESTED_PROMPTS) {
      expect(screen.getByRole('button', { name: chip })).toBeInTheDocument();
    }

    // Minimize collapses back to search bar; Close returns to orb
    fireEvent.click(screen.getByRole('button', { name: 'Minimize to search bar' }));
    expect(screen.getByRole('region', { name: 'Rit AI Search Bar' })).toBeInTheDocument();

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.getByRole('button', { name: RIT_ORB_TOOLTIP })).toBeInTheDocument();
  });

  it('handles speech recognition gracefully when unsupported or network-blocked with dismissible notice', async () => {
    useStore.setState((s) => ({
      settings: {
        ...s.settings,
        geminiApiKey: '',
        ritCompanion: {
          voiceGender: 'female',
          voiceOnboardingCompleted: true,
          language: 'auto',
          autoSpeak: true,
          autoSendVoice: false,
          speechSpeed: 'normal',
        },
      },
    }));

    // Unsupported browser shows clear notice with manual dismiss button
    delete (window as unknown as Record<string, unknown>).SpeechRecognition;
    delete (window as unknown as Record<string, unknown>).webkitSpeechRecognition;

    render(
      <MemoryRouter initialEntries={['/']}>
        <FloatingAICompanion />
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole('button', { name: RIT_ORB_TOOLTIP }));
    fireEvent.click(screen.getByRole('button', { name: 'Speak with microphone' }));

    await waitFor(() => {
      expect(
        screen.getByText(/Live speech recognition is unavailable in this browser/i)
      ).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Dismiss voice notice' }));
    expect(
      screen.queryByText(/Live speech recognition is unavailable in this browser/i)
    ).not.toBeInTheDocument();
  });

  it('sanitizes markdown/emojis, detects Hindi/English/Hinglish, and matches girl/boy voices cleanly', () => {
    const cleaned = sanitizeTextForSpeech(
      '### Plan ✨\n- Check **Lab** at https://example.com `npm test` 👍'
    );
    expect(cleaned).not.toContain('###');
    expect(cleaned).not.toContain('**');
    expect(cleaned).not.toContain('https://');
    expect(cleaned).not.toContain('✨');
    expect(cleaned).toContain('Plan');
    expect(cleaned).toContain('npm test');

    expect(detectConversationLanguage('Let us plan your day cleanly.')).toBe('en');
    expect(detectConversationLanguage('आज हमें कौन से काम पहले करने हैं?')).toBe('hi');
    expect(detectConversationLanguage('Aaj tumhare paas kaunse important tasks hain?')).toBe('hinglish');

    const mixed = buildSpeechSegments(
      "Let's plan your day. Aaj tumhare paas kaunse important tasks hain?",
      'auto'
    );
    expect(mixed.length).toBe(2);
    expect(mixed[0].lang).toBe('en-IN');
    expect(mixed[1].lang).toBe('hi-IN');

    const mockVoices = window.speechSynthesis.getVoices();
    expect(
      selectBestSpeechVoice({
        voices: mockVoices,
        voiceGender: 'female',
        targetLang: 'hi-IN',
      }).voice?.name
    ).toContain('Swara');
    expect(
      selectBestSpeechVoice({
        voices: mockVoices,
        voiceGender: 'male',
        targetLang: 'hi-IN',
      }).voice?.name
    ).toContain('Madhur');
  });

  it('scopes context strictly and mounts Rit once globally inside App shell', async () => {
    const state = useStore.getState();
    const goalContext = buildScopedCompanionContext('Review my goals', {
      ...state,
      academicSubjects: [],
      academicAssignments: [],
      academicExams: [],
      careerGoals: [],
      careerProjects: [],
      careerApplications: [],
      workoutSessions: [],
      fitnessGoals: [],
      settings: {
        userName: state.settings.userName,
        geminiApiKey: state.settings.geminiApiKey,
        defaultFocusDuration: state.settings.defaultFocusDuration,
        ritCompanion: state.settings.ritCompanion,
      },
    }, '/goals');

    expect(goalContext.domains).toContain('goals');
    expect(goalContext.data.notes).toBeUndefined();
    expect(canExecuteCompanionAction({
      id: 'act-1',
      description: 'Delete task',
      domain: 'tasks',
      requiresConfirmation: true,
      confirmed: false,
    })).toBe(false);
    const status = getAIConnectionStatus({ geminiApiKey: '' });
    expect(status.configured).toBe(true);
    expect(status.provider).toBe('none');
    expect(status.label).toBe('Local Intelligence active');

    // Without API key, sendCompanionMessage responds locally without failing
    const localReply = await sendCompanionMessage({
      prompt: 'hi',
      history: [],
      activeRoute: '/',
      languagePreference: 'auto',
      snapshot: {
        ...state,
        settings: {
          userName: 'Anamika',
          geminiApiKey: '',
          defaultFocusDuration: 25,
          ritCompanion: state.settings.ritCompanion,
        },
      },
    });
    expect(localReply.ok).toBe(true);
    expect(localReply.provider).toBe('local');

    // If Gemini API errors (e.g. quota/500), it falls back gracefully to local reply
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: false,
      status: 500,
    } as Response);

    const fallbackRes = await sendCompanionMessage({
      prompt: 'Plan my day',
      history: [],
      activeRoute: '/',
      languagePreference: 'en',
      snapshot: {
        ...state,
        settings: {
          userName: 'Anamika',
          geminiApiKey: 'bad-key',
          defaultFocusDuration: 25,
          ritCompanion: state.settings.ritCompanion,
        },
      },
    });
    expect(fallbackRes.ok).toBe(true);
    expect(fallbackRes.provider).toBe('local');

    vi.restoreAllMocks();

    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        candidates: [{ content: { parts: [{ text: 'Chalo, Complete Systems Lab se start karte hain.' }] } }],
      }),
    } as Response);

    const res = await sendCompanionMessage({
      prompt: 'Plan my day',
      history: [],
      activeRoute: '/',
      languagePreference: 'hinglish',
      snapshot: {
        ...state,
        settings: {
          userName: 'Anamika',
          geminiApiKey: 'test-key',
          defaultFocusDuration: 25,
          ritCompanion: state.settings.ritCompanion,
        },
      },
    });

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(res).toEqual({
      ok: true,
      provider: 'gemini',
      content: 'Chalo, Complete Systems Lab se start karte hain.',
    });

    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>
    );

    expect(screen.getAllByRole('button', { name: RIT_ORB_TOOLTIP })).toHaveLength(1);
  });
});
