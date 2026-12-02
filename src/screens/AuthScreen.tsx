import { useState, type FormEvent } from 'react';
import { PetAvatar } from '../components/PetAvatar';
import type { PlayerProfile } from '../game/types';
import { signInWithEmail, signUpWithEmail } from '../services/pawpularityApi';

interface AuthScreenProps {
  localCandidate: PlayerProfile | null;
  onUseLocalDemo: () => void;
}

export function AuthScreen({ localCandidate, onUseLocalDemo }: AuthScreenProps) {
  const [tab, setTab] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const cleanEmail = email.trim();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setLoading(true);
    setError(null);
    setNotice(null);

    try {
      if (tab === 'signin') {
        const { error: authError } = await signInWithEmail(cleanEmail, password);
        if (authError) {
          setError(authError.message);
        }
      } else {
        const { data, error: authError } = await signUpWithEmail(cleanEmail, password);
        if (authError) {
          setError(authError.message);
        } else if (!data.session) {
          setNotice(
            'Account created! Check your email inbox to confirm your address, then sign in.',
          );
          setTab('signin');
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to authenticate right now.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="auth-layout">
      <aside className="auth-story" aria-label="Welcome to Pawpularity">
        <div className="auth-glow" />
        <span className="eyebrow">A little world of your own</span>
        <h1>Meet the friend who’s always happy to see you.</h1>
        <p>Care, play, and grow together—one small moment at a time.</p>
        <div className="auth-pet">
          <PetAvatar species="fox" mood="happy" name="Pip" size={270} />
          <span className="auth-pet-note">“I saved you the sunny spot.”</span>
        </div>
      </aside>
      <section className="card" aria-labelledby="auth-heading">
        <div style={{ textAlign: 'center', marginBottom: '18px' }}>
          <span
            style={{
              display: 'inline-block',
              padding: '5px 12px',
              borderRadius: '999px',
              background: 'var(--coral-soft)',
              color: '#a83c23',
              fontWeight: 800,
              fontSize: '0.84rem',
            }}
          >
            Pawpularity Online
          </span>
          <h1 id="auth-heading" style={{ margin: '10px 0 6px', fontSize: '1.75rem', fontWeight: 800 }}>
            {tab === 'signin' ? 'Welcome back!' : 'Create your player account'}
          </h1>
          <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.94rem' }}>
            Save your pet online, get a database-verified Player ID, and visit friends across devices.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Account mode"
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: '8px',
            marginBottom: '18px',
          }}
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'signin'}
            className={`btn ${tab === 'signin' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => {
              setTab('signin');
              setError(null);
            }}
          >
            Sign In
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'signup'}
            className={`btn ${tab === 'signup' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => {
              setTab('signup');
              setError(null);
            }}
          >
            Sign Up
          </button>
        </div>

        {localCandidate && (
          <div className="card-soft" style={{ marginBottom: '16px', fontSize: '0.88rem' }}>
            <strong>Local pet ready to migrate:</strong> After signing in for the first time, you
            can import <strong>{localCandidate.pet.name}</strong> from this browser.
          </div>
        )}

        <form onSubmit={handleSubmit} className="stack-col" noValidate>
          <div className="field-group">
            <label htmlFor="auth-email" className="field-label">
              Email address
            </label>
            <input
              id="auth-email"
              type="email"
              className="text-input"
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={loading}
              required
            />
          </div>

          <div className="field-group">
            <label htmlFor="auth-password" className="field-label">
              Password
            </label>
            <input
              id="auth-password"
              type="password"
              className="text-input"
              autoComplete={tab === 'signin' ? 'current-password' : 'new-password'}
              placeholder="At least 6 characters"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={loading}
              required
            />
          </div>

          {error && (
            <div className="feedback-banner error" role="alert">
              <span>{error}</span>
            </div>
          )}

          {notice && (
            <div className="feedback-banner success" role="status">
              <span>{notice}</span>
            </div>
          )}

          <button type="submit" className="btn btn-primary" disabled={loading}>
            {loading
              ? 'Please wait...'
              : tab === 'signin'
                ? 'Sign In'
                : 'Create Account'}
          </button>
        </form>

        <div
          style={{
            marginTop: '18px',
            paddingTop: '16px',
            borderTop: '1px solid var(--border-warm)',
            textAlign: 'center',
          }}
        >
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={onUseLocalDemo}
            disabled={loading}
          >
            Or continue in Local Demo Mode
          </button>
        </div>
      </section>
    </div>
  );
}
