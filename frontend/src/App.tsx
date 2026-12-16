import { AuthPage } from './components/AuthPage';
import { Dashboard } from './components/Dashboard';
import { useAuth } from './context/AuthContext';

export default function App() {
  const { user, token, isCheckingSession } = useAuth();

  if (isCheckingSession) {
    return (
      <div className="loading-screen">
        <div className="spinner" />
        <p>Memverifikasi sesi JWT...</p>
      </div>
    );
  }

  return user && token ? <Dashboard /> : <AuthPage />;
}
