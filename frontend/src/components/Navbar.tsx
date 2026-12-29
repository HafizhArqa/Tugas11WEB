import { useState } from 'react';
import { useAuth } from '../context/AuthContext';

export function Navbar() {
  const { user, token, logout } = useAuth();
  const [showTokenPreview, setShowTokenPreview] = useState(false);

  const truncatedToken = token
    ? `${token.slice(0, 28)}...${token.slice(-14)}`
    : '';

  return (
    <header className="navbar">
      <div className="navbar-inner">
        <div className="navbar-brand">
          <div className="brand-icon small" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 2c1.8 2.6 3.5 4.8 3.5 7.4a3.5 3.5 0 1 1-7 0c0-1.4.6-2.7 1.4-4-.2 1.4.6 2.2 1.4 2.4-.5-2-.3-4.1.7-5.8z" />
              <path d="M4 16h16l-2 4H6l-2-4z" />
              <path d="M7 16v-2h10v2" />
            </svg>
          </div>
          <div>
            <span className="brand-title">THE FORGE</span>
            <span className="brand-tag">TaskVault · JWT + Gemini AI</span>
          </div>
        </div>

        <div className="navbar-actions">
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => setShowTokenPreview((prev) => !prev)}
            title="Lihat status JWT aktif"
          >
            {showTokenPreview ? 'Tutup Info JWT' : 'JWT Aktif'}
          </button>

          <div className="user-chip">
            <div className="user-avatar" aria-hidden="true">
              {user?.name?.charAt(0).toUpperCase() || 'U'}
            </div>
            <div className="user-meta">
              <span className="user-name">{user?.name}</span>
              <span className="user-email">{user?.email}</span>
            </div>
          </div>

          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={logout}
          >
            Keluar
          </button>
        </div>
      </div>

      {showTokenPreview && (
        <div className="jwt-banner">
          <div className="jwt-banner-inner">
            <span>
              <strong>Header Aktif:</strong>{' '}
              <code>Authorization: Bearer {truncatedToken}</code>
            </span>
            <span className="jwt-hint">
              Dikirim otomatis pada setiap request ke <code>/api/tasks</code> dan{' '}
              <code>/api/ai/task-draft</code>
            </span>
          </div>
        </div>
      )}
    </header>
  );
}
