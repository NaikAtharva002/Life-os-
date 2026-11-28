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
  RIT_NOT_CONFIGURED_MESSAGE,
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

describe('Rit — Global Floating Personal AI Companion', () => {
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
          speechSpeed: 'normal',
        },
      },
    }));
  });

  it('shows Mint AI Orb with Talk to Rit tooltip and opens voice onboarding on first launch', async () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <FloatingAICompanion />
      </MemoryRouter>
    );

    const orb = screen.getByRole('button', { name: RIT_ORB_TOOLTIP });
    expect(orb).toHaveAttribute('aria-expanded', 'false');
    expect(screen.getByRole('tooltip')).toHaveTextContent(RIT_ORB_TOOLTIP);

    fireEvent.click(orb);

    expect(orb).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText('How would you like Rit to sound?')).toBeInTheDocument();
    expect(screen.getByText('Girl Voice')).toBeInTheDocument();
    expect(screen.getByText('Boy Voice')).toBeInTheDocument();

    const boyPreviewBtn = screen.getByRole('button', { name: 'Preview Boy Voice' });
    fireEvent.click(boyPreviewBtn);
    expect(window.speechSynthesis.speak).toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: /Continue with Boy Voice/i }));

    await waitFor(() => {
      expect(screen.getByText(RIT_WELCOME_MESSAGE)).toBeInTheDocument();
    });
    expect(useStore.getState().settings.ritCompanion?.voiceOnboardingCompleted).toBe(true);
    expect(useStore.getState().settings.ritCompanion?.voiceGender).toBe('male');
  });

  it('opens directly into Rit chat on subsequent visits and allows changing voice settings', async () => {
    useStore.setState((s) => ({
      settings: {
        ...s.settings,
        ritCompanion: {
          voiceGender: 'female',
          voiceOnboardingCompleted: true,
          language: 'auto',
          autoSpeak: true,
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
    expect(screen.getByText(RIT_WELCOME_MESSAGE)).toBeInTheDocument();

    for (const chip of RIT_SUGGESTED_PROMPTS) {
      expect(screen.getByRole('button', { name: chip })).toBeInTheDocument();
    }

    fireEvent.click(screen.getByRole('button', { name: 'Rit voice settings' }));
    expect(screen.getByRole('region', { name: 'Voice Settings' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Boy' }));
    fireEvent.click(screen.getByRole('button', { name: 'Hindi' }));

    await waitFor(() => {
      expect(useStore.getState().settings.ritCompanion?.voiceGender).toBe('male');
      expect(useStore.getState().settings.ritCompanion?.language).toBe('hi');
    });

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('region', { name: 'Voice Settings' })).not.toBeInTheDocument();

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.getByRole('button', { name: RIT_ORB_TOOLTIP })).toHaveAttribute('aria-expanded', 'false');
    expect(window.speechSynthesis.cancel).toHaveBeenCalled();
  });

  it('shows honest unconfigured message instead of fake replies and supports Enter vs Shift+Enter', async () => {
    useStore.setState((s) => ({
      settings: {
        ...s.settings,
        ritCompanion: {
          voiceGender: 'female',
          voiceOnboardingCompleted: true,
          language: 'auto',
          autoSpeak: false,
          speechSpeed: 'normal',
        },
      },
    }));

    render(
      <MemoryRouter initialEntries={['/']}>
        <FloatingAICompanion />
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole('button', { name: RIT_ORB_TOOLTIP }));
    fireEvent.click(screen.getByRole('button', { name: '✨ Plan my day' }));

    await waitFor(() => {
      expect(screen.getByText('✨ Plan my day')).toBeInTheDocument();
      expect(screen.getByText(RIT_NOT_CONFIGURED_MESSAGE)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Open Settings/i })).toBeInTheDocument();
    });

    const composer = screen.getByLabelText('Message Rit');
    fireEvent.change(composer, { target: { value: 'Aaj kya focus karein?' } });
    fireEvent.keyDown(composer, { key: 'Enter', shiftKey: true });
    expect((composer as HTMLTextAreaElement).value).toBe('Aaj kya focus karein?');

    fireEvent.keyDown(composer, { key: 'Enter', shiftKey: false });
    await waitFor(() => {
      expect(screen.getByText('Aaj kya focus karein?')).toBeInTheDocument();
    });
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
    expect(cleaned).toContain('Lab');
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
    const girlHindi = selectBestSpeechVoice({
      voices: mockVoices,
      voiceGender: 'female',
      targetLang: 'hi-IN',
    });
    expect(girlHindi.voice?.name).toContain('Swara');

    const boyHindi = selectBestSpeechVoice({
      voices: mockVoices,
      voiceGender: 'male',
      targetLang: 'hi-IN',
    });
    expect(boyHindi.voice?.name).toContain('Madhur');

    const fallbackMissingHindi = selectBestSpeechVoice({
      voices: mockVoices.filter((v) => v.lang.startsWith('en')),
      voiceGender: 'female',
      targetLang: 'hi-IN',
    });
    expect(fallbackMissingHindi.voice?.name).toContain('Zira');
    expect(fallbackMissingHindi.fallbackNotice).toBeTruthy();
  });

  it('scopes context strictly and sends language preference when Gemini key is configured', async () => {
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
    expect(goalContext.data.finance).toBeUndefined();

    expect(
      canExecuteCompanionAction({
        id: 'act-1',
        description: 'Delete task',
        domain: 'tasks',
        requiresConfirmation: true,
        confirmed: false,
      })
    ).toBe(false);

    expect(getAIConnectionStatus({ geminiApiKey: '' }).configured).toBe(false);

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
      languagePreference: 'auto',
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
  });

  it('mounts Rit once globally across routes inside App shell', () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>
    );

    const orbs = screen.getAllByRole('button', { name: RIT_ORB_TOOLTIP });
    expect(orbs).toHaveLength(1);
  });
});
