import React, { useState } from 'react';
import {
  Cloud,
  KeyRound,
  Link2,
  Lock,
  LogOut,
  Mail,
  ShieldCheck,
  Smartphone,
  UserCheck,
  X,
} from 'lucide-react';
import { authService, type AuthUser } from '../../lib/authService';
import { isSupabaseConfigured } from '../../lib/supabaseClient';
import { store } from '../../lib/storage';
import { syncEngine } from '../../lib/sync/syncEngine';
import {
  getFinanceAccountLink,
  linkFinanceAccountToLifeOs,
  unlinkFinanceAccountFromLifeOs,
} from '../../../../lib/unifiedAuth';
import useStore from '../../../../store/useStore';

interface FinanceAuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAuthChanged: () => void;
}

export const FinanceAuthModal: React.FC<FinanceAuthModalProps> = ({
  isOpen,
  onClose,
  onAuthChanged,
}) => {
  const settings = useStore((s) => s.settings);
  const addToast = useStore((s) => s.addToast);

  const [tab, setTab] = useState<'status' | 'email' | 'phone'>('status');
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState(settings.userEmail || '');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState(settings.userName || '');
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!isOpen) return null;

  const activeUser = store.getUser();
  const session = authService.getCurrentSession();
  const existingLink = getFinanceAccountLink();
  const isLinkedToCurrent = existingLink?.financeUserId === activeUser.id;
  const isGuest = !session || session.user.id === 'usr_me';

  const applyAuthenticatedUser = async (user: AuthUser) => {
    store.updateUser({
      id: user.id,
      display_name: user.display_name || settings.userName || 'Friend',
      email: user.email || '',
    });
    if (isSupabaseConfigured) {
      await syncEngine.triggerSync().catch(() => {});
    }
    onAuthChanged();
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res =
        mode === 'register'
          ? await authService.register({ email, password, display_name: displayName })
          : await authService.login({ email, password });

      if (!res.success || !res.user) {
        setError(res.error || 'Authentication failed.');
        return;
      }

      await applyAuthenticatedUser(res.user);
      addToast({
        type: 'success',
        title: mode === 'register' ? 'PAISA Account Created' : 'Signed In to PAISA',
        message: isSupabaseConfigured
          ? 'Authenticated via Supabase Cloud Sync.'
          : 'Authenticated in encrypted local vault.',
      });
      setTab('status');
    } finally {
      setBusy(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError(null);
    setBusy(true);
    try {
      const res = await authService.signInWithGoogle();
      if (res.url) {
        window.location.assign(res.url);
        return;
      }
      if (!res.success || !res.user) {
        setError(res.error || 'Google sign-in unavailable right now.');
        return;
      }
      await applyAuthenticatedUser(res.user);
      addToast({ type: 'success', title: 'Google Session Connected' });
      setTab('status');
    } finally {
      setBusy(false);
    }
  };

  const handleSendOtp = async () => {
    setError(null);
    const res = await authService.sendPhoneOtp(phone);
    if (!res.success) {
      setError(res.error || 'Could not send OTP.');
      return;
    }
    setOtpSent(true);
    addToast({
      type: 'info',
      title: 'OTP Dispatched',
      message: res.testOtp
        ? `Local verification mode active (use test code ${res.testOtp}).`
        : `Verification code sent to ${res.formattedPhone}.`,
    });
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await authService.verifyPhoneOtp(phone, otp);
      if (!res.success || !res.user) {
        setError(res.error || 'Verification failed.');
        return;
      }
      await applyAuthenticatedUser(res.user);
      addToast({ type: 'success', title: 'Phone Verified' });
      setTab('status');
    } finally {
      setBusy(false);
    }
  };

  const handleExplicitLink = () => {
    linkFinanceAccountToLifeOs({
      financeUserId: activeUser.id,
      financeEmail: activeUser.email,
      financeDisplayName: activeUser.display_name,
    });
    addToast({
      type: 'success',
      title: 'Account Linked',
      message: `PAISA identity (${activeUser.display_name}) explicitly linked to LIFE OS profile.`,
    });
    onAuthChanged();
  };

  const handleUnlink = () => {
    unlinkFinanceAccountFromLifeOs();
    addToast({
      type: 'info',
      title: 'Link Cleared',
      message: 'LIFE OS profile and PAISA account link removed without deleting financial data.',
    });
    onAuthChanged();
  };

  const handleSignOut = () => {
    authService.logout();
    store.updateUser({ id: 'usr_me', display_name: settings.userName || 'My Account', email: '' });
    addToast({
      type: 'info',
      title: 'Signed Out of PAISA Cloud/Vault',
      message: 'Switched back to isolated local Finance vault.',
    });
    onAuthChanged();
  };

  return (
    <div
      className="fixed inset-0 z-[140] flex items-center justify-center p-4 bg-black/55 backdrop-blur-sm"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="PAISA Account & Sync"
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--border-default)] bg-[var(--bg-subtle)]">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-5 h-5 text-[var(--status-success)]" />
            <div>
              <h3 className="text-sm font-bold text-[var(--text-primary)]">
                PAISA Account & Cloud Sync
              </h3>
              <p className="text-[11px] text-[var(--text-secondary)]">
                Tenant-isolated financial ledger ·{' '}
                {isSupabaseConfigured ? 'Supabase Cloud Ready' : 'Local-First Mode'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Finance Account dialog"
            className="btn btn-ghost btn-icon"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation Pills */}
        <div className="flex gap-1.5 px-5 pt-4">
          {[
            { id: 'status' as const, label: 'Session & Linking' },
            { id: 'email' as const, label: 'Email / Vault' },
            { id: 'phone' as const, label: 'Phone OTP' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setError(null);
                setTab(item.id);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                tab === item.id
                  ? 'bg-[var(--accent-primary)] text-white'
                  : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="p-5 space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-[var(--status-danger-bg)] text-[var(--status-danger)] text-xs font-medium">
              {error}
            </div>
          )}

          {tab === 'status' && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-default)] space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[var(--text-secondary)]">
                    Active PAISA Identity
                  </span>
                  <span className="badge badge-silver font-tabular">
                    {isSupabaseConfigured && !isGuest
                      ? 'Supabase RLS Sync'
                      : !isGuest
                      ? 'Local SHA-256 Vault'
                      : 'Local Workspace Vault'}
                  </span>
                </div>
                <div className="text-sm font-bold text-[var(--text-primary)]">
                  {activeUser.display_name || 'Local Finance Vault'}
                </div>
                <div className="text-xs text-[var(--text-secondary)] font-mono-tabular">
                  {activeUser.email || activeUser.id}
                </div>
              </div>

              <div className="p-4 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-default)] space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold flex items-center gap-1.5 text-[var(--text-primary)]">
                    <Link2 className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                    Explicit LIFE OS Identity Link
                  </span>
                  <span
                    className={`badge ${isLinkedToCurrent ? 'badge-success' : 'badge-warning'}`}
                  >
                    {isLinkedToCurrent ? 'Explicitly Linked' : 'Not Linked'}
                  </span>
                </div>
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                  {isLinkedToCurrent
                    ? `LIFE OS profile "${settings.userName || 'Student'}" is explicitly linked to PAISA account ${existingLink?.financeEmail || existingLink?.financeUserId}.`
                    : 'PAISA accounts and local LIFE OS profiles remain separate unless explicitly linked here. Private finance records are never exposed to Campus club or admin workspaces.'}
                </p>
                <div className="flex flex-wrap gap-2">
                  {!isLinkedToCurrent ? (
                    <button type="button" onClick={handleExplicitLink} className="btn btn-secondary btn-sm">
                      <UserCheck className="w-3.5 h-3.5" />
                      Link to Current LIFE OS Profile
                    </button>
                  ) : (
                    <button type="button" onClick={handleUnlink} className="btn btn-ghost btn-sm">
                      Unlink Profile Reference
                    </button>
                  )}
                  {isSupabaseConfigured && (
                    <button
                      type="button"
                      onClick={() => void syncEngine.triggerSync()}
                      className="btn btn-secondary btn-sm"
                    >
                      <Cloud className="w-3.5 h-3.5" />
                      Sync Now
                    </button>
                  )}
                  {!isGuest && (
                    <button type="button" onClick={handleSignOut} className="btn btn-danger btn-sm">
                      <LogOut className="w-3.5 h-3.5" />
                      Sign Out
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {tab === 'email' && (
            <form onSubmit={handleEmailSubmit} className="space-y-3">
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setMode('login')}
                  className={`flex-1 py-1.5 rounded-lg text-xs font-semibold border ${
                    mode === 'login'
                      ? 'border-[var(--accent-primary)] bg-[var(--accent-subtle)] text-[var(--accent-primary)]'
                      : 'border-[var(--border-default)] text-[var(--text-secondary)]'
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => setMode('register')}
                  className={`flex-1 py-1.5 rounded-lg text-xs font-semibold border ${
                    mode === 'register'
                      ? 'border-[var(--accent-primary)] bg-[var(--accent-subtle)] text-[var(--accent-primary)]'
                      : 'border-[var(--border-default)] text-[var(--text-secondary)]'
                  }`}
                >
                  Create Account
                </button>
              </div>

              {mode === 'register' && (
                <div>
                  <label className="label">Display Name</label>
                  <input
                    className="input"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Your name"
                    required
                  />
                </div>
              )}

              <div>
                <label className="label flex items-center gap-1.5">
                  <Mail className="w-3 h-3" /> Email Address
                </label>
                <input
                  type="email"
                  className="input"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@domain.com"
                  required
                />
              </div>

              <div>
                <label className="label flex items-center gap-1.5">
                  <Lock className="w-3 h-3" /> Password
                </label>
                <input
                  type="password"
                  className="input"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Strong password (8+ chars, mixed case & number)"
                  required
                />
              </div>

              <div className="flex flex-wrap gap-2 pt-1">
                <button type="submit" disabled={busy} className="btn btn-primary btn-md flex-1">
                  {busy ? 'Authenticating...' : mode === 'register' ? 'Register PAISA Account' : 'Sign In'}
                </button>
                <button
                  type="button"
                  onClick={handleGoogleSignIn}
                  disabled={busy}
                  className="btn btn-secondary btn-md"
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  Google OAuth
                </button>
              </div>
            </form>
          )}

          {tab === 'phone' && (
            <form onSubmit={handleVerifyOtp} className="space-y-3">
              <div>
                <label className="label flex items-center gap-1.5">
                  <Smartphone className="w-3 h-3" /> Indian Mobile Number (+91)
                </label>
                <div className="flex gap-2">
                  <input
                    className="input flex-1"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="9876543210"
                    required
                  />
                  <button type="button" onClick={handleSendOtp} className="btn btn-secondary btn-sm">
                    Send OTP
                  </button>
                </div>
              </div>

              {otpSent && (
                <div>
                  <label className="label">6-Digit OTP</label>
                  <input
                    className="input font-mono-tabular"
                    value={otp}
                    onChange={(e) => setOtp(e.target.value)}
                    placeholder="Enter 6-digit code"
                    required
                  />
                </div>
              )}

              <button type="submit" disabled={busy || !otpSent} className="btn btn-primary btn-md w-full">
                Verify & Connect Phone
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
