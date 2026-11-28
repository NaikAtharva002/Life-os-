import React from 'react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import LifeOsLogoReveal from '../src/components/LifeOsLogoReveal';
import LandingPage from '../src/pages/LandingPage';
import { AuthProvider } from '../src/contexts/AuthContext';
import App from '../src/App';

describe('Cinematic Landing Page, Animated Logo & Smart Auth', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    vi.useRealTimers();
    localStorage.clear();
  });

  it('renders the LIFE OS logo emblem, wordmark, and tagline and completes reveal', async () => {
    const onComplete = vi.fn();
    render(<LifeOsLogoReveal mode="returning" onComplete={onComplete} />);

    expect(screen.getByRole('img', { name: /LIFE OS LOS emblem/i })).toBeInTheDocument();
    expect(screen.getByText('YOUR LIFE. ONE OPERATING SYSTEM.')).toBeInTheDocument();

    await waitFor(() => expect(onComplete).toHaveBeenCalledTimes(1), { timeout: 3000 });
  });

  it('renders Midnight Aurora landing hero, four dimensions, and opens AuthModal on Get Started', async () => {
    render(
      <AuthProvider>
        <LandingPage mode="visitor" />
      </AuthProvider>
    );

    expect(screen.getByText(/finally in sync/i)).toBeInTheDocument();
    expect(screen.getByText('PHYSICAL')).toBeInTheDocument();
    expect(screen.getByText('MENTAL')).toBeInTheDocument();
    expect(screen.getByText('EMOTIONAL')).toBeInTheDocument();
    expect(screen.getByText('WORKLOAD')).toBeInTheDocument();

    const getStartedBtns = screen.getAllByRole('button', { name: /Get Started/i });
    fireEvent.click(getStartedBtns[0]);

    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText(/Create your account/i)).toBeInTheDocument();
  });

  it('routes unauthenticated visitors to LandingPage and allows workspace entry', async () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>
    );

    expect(await screen.findByText(/finally in sync/i)).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole('button', { name: /Get Started/i })[0]);

    const nameInput = await screen.findByLabelText(/Your Name/i);
    fireEvent.change(nameInput, { target: { value: 'Atharva' } });
    fireEvent.click(screen.getByRole('button', { name: /Enter LIFE OS/i }));

    await waitFor(
      () => {
        expect(screen.getByLabelText(/Primary Sidebar Navigation/i)).toBeInTheDocument();
      },
      { timeout: 4000 }
    );
  });

  it('automatically transitions returning authenticated users from concise intro to Dashboard', async () => {
    localStorage.setItem(
      'lifeos_workspace_session_v1',
      JSON.stringify({
        uid: 'local-personal-os',
        displayName: 'Atharva',
        email: null,
        photoURL: null,
        provider: 'local-workspace',
      })
    );

    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>
    );

    expect(await screen.findByText(/Entering your LIFE OS workspace/i)).toBeInTheDocument();

    await waitFor(
      () => {
        expect(screen.getByLabelText(/Primary Sidebar Navigation/i)).toBeInTheDocument();
      },
      { timeout: 4000 }
    );
  });
});
