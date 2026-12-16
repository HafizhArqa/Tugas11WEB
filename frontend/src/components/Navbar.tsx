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
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M12 2L4 5v6c0 5.55 3.84 10.74 8 12 4.16-1.26 8-6.45 8-12V5l-8-3z" />
              <path d="M9 12l2 2 4-4" />
            </svg>
          </div>
          <div>
            <span className="brand-title">TaskVault</span>
            <span className="brand-tag">JWT Protected</span>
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
              Dikirim otomatis pada setiap request CRUD ke <code>/api/tasks</code>
            </span>
          </div>
        </div>
      )}
    </header>
  );
}
