import { useState, type FormEvent } from 'react';
import { ApiError } from '../api/client';
import { useAuth } from '../context/AuthContext';

type AuthMode = 'login' | 'register';

export function AuthPage() {
  const { login, register } = useAuth();
  const [mode, setMode] = useState<AuthMode>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<number | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const switchMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    setErrorMessage(null);
    setErrorCode(null);
    setSuccessMessage(null);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setErrorCode(null);
    setSuccessMessage(null);
    setIsSubmitting(true);

    try {
      if (mode === 'register') {
        await register(name, email, password);
        setSuccessMessage(
          'Akun berhasil dibuat! Password sudah di-hash dengan bcrypt. Silakan masuk.',
        );
        setPassword('');
        setMode('login');
      } else {
        await login(email, password);
      }
    } catch (err) {
      if (err instanceof ApiError) {
        setErrorCode(err.status);
        setErrorMessage(err.message);
      } else {
        setErrorMessage('Tidak dapat terhubung ke server backend.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="auth-layout">
      <div className="auth-card">
        <div className="auth-brand">
          <div className="brand-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 2c1.8 2.6 3.5 4.8 3.5 7.4a3.5 3.5 0 1 1-7 0c0-1.4.6-2.7 1.4-4-.2 1.4.6 2.2 1.4 2.4-.5-2-.3-4.1.7-5.8z" />
              <path d="M4 16h16l-2 4H6l-2-4z" />
              <path d="M7 16v-2h10v2" />
            </svg>
          </div>
          <div>
            <h1>THE FORGE</h1>
            <p className="brand-subtitle">TaskVault Workspace · JWT Auth &amp; Gemini AI</p>
          </div>
        </div>

        <div className="security-badges">
          <span className="sec-pill">bcrypt Hash</span>
          <span className="sec-pill">JWT Bearer</span>
          <span className="sec-pill">Helmet Headers</span>
          <span className="sec-pill">Gemini AI HITL</span>
        </div>

        <div className="auth-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'login'}
            className={`auth-tab ${mode === 'login' ? 'active' : ''}`}
            onClick={() => switchMode('login')}
          >
            Masuk
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'register'}
            className={`auth-tab ${mode === 'register' ? 'active' : ''}`}
            onClick={() => switchMode('register')}
          >
            Daftar Akun
          </button>
        </div>

        {successMessage && (
          <div className="alert alert-success" role="status">
            {successMessage}
          </div>
        )}

        {errorMessage && (
          <div
            className={`alert ${errorCode === 429 ? 'alert-warning' : 'alert-error'}`}
            role="alert"
          >
            {errorCode && <span className="status-tag">HTTP {errorCode}</span>}
            <span>{errorMessage}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="auth-form">
          {mode === 'register' && (
            <div className="field">
              <label htmlFor="auth-name">Nama Lengkap</label>
              <input
                id="auth-name"
                type="text"
                placeholder="Contoh: Hafizh Arqa"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                minLength={2}
                maxLength={80}
                autoComplete="name"
              />
            </div>
          )}

          <div className="field">
            <label htmlFor="auth-email">Email</label>
            <input
              id="auth-email"
              type="email"
              placeholder="nama@email.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="email"
            />
          </div>

          <div className="field">
            <label htmlFor="auth-password">Password</label>
            <input
              id="auth-password"
              type="password"
              placeholder={
                mode === 'register' ? 'Minimal 8 karakter' : 'Masukkan password Anda'
              }
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={mode === 'register' ? 8 : 1}
              maxLength={72}
              autoComplete={
                mode === 'register' ? 'new-password' : 'current-password'
              }
            />
          </div>

          <button
            type="submit"
            className="btn btn-primary btn-full"
            disabled={isSubmitting}
          >
            {isSubmitting
              ? 'Memproses...'
              : mode === 'login'
                ? 'Masuk & Dapatkan JWT'
                : 'Daftar Sekarang'}
          </button>
        </form>

        <p className="auth-footer-note">
          Endpoint tugas diproteksi <code>JwtAuthGuard</code>. Password disimpan dalam
          bentuk hash <code>bcrypt</code> di PostgreSQL.
        </p>
      </div>
    </div>
  );
}
