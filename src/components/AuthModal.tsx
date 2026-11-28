import React, { useState } from 'react';
import {
  ArrowRight,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { formatAuthError } from '../services/authService';
import './AuthModal.css';

interface AuthModalProps {
  isOpen: boolean;
  initialMode?: 'signup' | 'signin';
  onClose: () => void;
  onSuccess?: () => void;
}

export default function AuthModal({
  isOpen,
  initialMode = 'signup',
  onClose,
  onSuccess,
}: AuthModalProps) {
  const {
    isFirebaseConfigured,
    signInWithGoogle,
    signInWithEmail,
    signUpWithEmail,
    resetPassword,
    enterLocalWorkspace,
  } = useAuth();

  const [mode, setMode] = useState<'signup' | 'signin' | 'reset'>(initialMode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  if (!isOpen) return null;

  const switchMode = (next: 'signup' | 'signin' | 'reset') => {
    setMode(next);
    setError(null);
    setInfoMessage(null);
  };

  const handleGoogle = async () => {
    setError(null);
    setInfoMessage(null);
    setSubmitting(true);
    try {
      await signInWithGoogle();
      onSuccess?.();
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMessage(null);

    if (!isFirebaseConfigured) {
      // Honest local-first Personal OS entry (no fake password check or storage)
      if (mode === 'signup' && !name.trim() && !email.trim()) {
        setError('Please enter your name or email to personalize your workspace.');
        return;
      }
      enterLocalWorkspace(name.trim() || email.split('@')[0] || 'Explorer', email);
      onSuccess?.();
      return;
    }

    if (!email.trim()) {
      setError('Please enter your email address.');
      return;
    }

    if (mode === 'reset') {
      setSubmitting(true);
      try {
        await resetPassword(email);
        setInfoMessage('Password reset email sent. Check your inbox.');
      } catch (err) {
        setError(formatAuthError(err));
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    if (mode === 'signup' && password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'signup') {
        await signUpWithEmail(email, password, name);
      } else {
        await signInWithEmail(email, password);
      }
      onSuccess?.();
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="auth-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      onClick={onClose}
    >
      <div className="auth-modal-panel" onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          className="auth-modal-close"
          onClick={onClose}
          aria-label="Close authentication modal"
        >
          <X size={16} />
        </button>

        <div className="auth-modal-header">
          <div className="auth-modal-badge">
            <Sparkles size={12} />
            LIFE OS Access
          </div>
          <h2 id="auth-modal-title" className="auth-modal-title">
            {mode === 'signup'
              ? 'Create your account'
              : mode === 'signin'
              ? 'Welcome back'
              : 'Reset password'}
          </h2>
          <p className="auth-modal-subtitle">
            {mode === 'signup'
              ? 'Enter your personal operating system for Physical, Mental, Emotional & Workload balance.'
              : mode === 'signin'
              ? 'Sign in to continue where you left off.'
              : 'Enter your email and we will send a recovery link.'}
          </p>
        </div>

        {mode !== 'reset' && (
          <div className="auth-tabs" role="tablist" aria-label="Authentication mode">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'signup'}
              className={`auth-tab-btn ${mode === 'signup' ? 'is-active' : ''}`}
              onClick={() => switchMode('signup')}
            >
              Sign Up
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'signin'}
              className={`auth-tab-btn ${mode === 'signin' ? 'is-active' : ''}`}
              onClick={() => switchMode('signin')}
            >
              Sign In
            </button>
          </div>
        )}

        {isFirebaseConfigured && mode !== 'reset' && (
          <>
            <button
              type="button"
              className="auth-google-btn"
              onClick={handleGoogle}
              disabled={submitting}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                />
              </svg>
              Continue with Google
            </button>

            <div className="auth-divider">or continue with email</div>
          </>
        )}

        {!isFirebaseConfigured && (
          <div className="auth-local-box" style={{ marginBottom: '14px' }}>
            <strong style={{ color: '#42DCC0' }}>Local-First Personal OS:</strong> Cloud
            authentication (Firebase) is not configured in this environment, so your data stays
            encrypted in your browser&apos;s IndexedDB without storing any passwords.
          </div>
        )}

        {error && (
          <div className="auth-error" role="alert" style={{ marginBottom: '12px' }}>
            {error}
          </div>
        )}
        {infoMessage && (
          <div className="auth-success" role="status" style={{ marginBottom: '12px' }}>
            {infoMessage}
          </div>
        )}

        <form className="auth-form" onSubmit={handleSubmit} noValidate>
          {(mode === 'signup' || !isFirebaseConfigured) && (
            <div className="auth-field">
              <label htmlFor="auth-name" className="auth-label">
                {isFirebaseConfigured ? 'Full Name (optional)' : 'Your Name'}
              </label>
              <div className="auth-input-wrap">
                <User size={15} className="auth-input-icon" />
                <input
                  id="auth-name"
                  type="text"
                  className="auth-input"
                  placeholder="Atharva"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  autoComplete="name"
                />
              </div>
            </div>
          )}

          <div className="auth-field">
            <label htmlFor="auth-email" className="auth-label">
              {isFirebaseConfigured ? 'Email' : 'Email (optional for profile)'}
            </label>
            <div className="auth-input-wrap">
              <Mail size={15} className="auth-input-icon" />
              <input
                id="auth-email"
                type="email"
                className="auth-input"
                placeholder="you@domain.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                required={isFirebaseConfigured}
              />
            </div>
          </div>

          {isFirebaseConfigured && mode !== 'reset' && (
            <div className="auth-field">
              <label htmlFor="auth-password" className="auth-label">
                Password
              </label>
              <div className="auth-input-wrap">
                <Lock size={15} className="auth-input-icon" />
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  className="auth-input"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                  required
                />
                <button
                  type="button"
                  className="auth-eye-btn"
                  onClick={() => setShowPassword((p) => !p)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </div>
          )}

          {isFirebaseConfigured && mode === 'signup' && (
            <div className="auth-field">
              <label htmlFor="auth-confirm-password" className="auth-label">
                Confirm Password
              </label>
              <div className="auth-input-wrap">
                <Lock size={15} className="auth-input-icon" />
                <input
                  id="auth-confirm-password"
                  type={showPassword ? 'text' : 'password'}
                  className="auth-input"
                  placeholder="••••••••"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  autoComplete="new-password"
                  required
                />
              </div>
            </div>
          )}

          {isFirebaseConfigured && mode === 'signin' && (
            <div className="auth-row-between">
              <button
                type="button"
                className="auth-link-btn"
                onClick={() => switchMode('reset')}
              >
                Forgot password?
              </button>
            </div>
          )}

          <button type="submit" className="auth-submit-btn" disabled={submitting}>
            {submitting ? (
              <>
                <Loader2 size={16} className="animate-spin" />
                Authenticating…
              </>
            ) : !isFirebaseConfigured ? (
              <>
                Enter LIFE OS
                <ArrowRight size={16} />
              </>
            ) : mode === 'signup' ? (
              <>
                Create Account
                <ArrowRight size={16} />
              </>
            ) : mode === 'signin' ? (
              <>
                Sign In
                <ArrowRight size={16} />
              </>
            ) : (
              'Send Reset Link'
            )}
          </button>
        </form>

        <div className="auth-footer-switch">
          {mode === 'signup' ? (
            <>
              Already have an account?{' '}
              <button
                type="button"
                className="auth-link-btn"
                onClick={() => switchMode('signin')}
              >
                Sign In
              </button>
            </>
          ) : (
            <>
              New to LIFE OS?{' '}
              <button
                type="button"
                className="auth-link-btn"
                onClick={() => switchMode('signup')}
              >
                Create an account
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
