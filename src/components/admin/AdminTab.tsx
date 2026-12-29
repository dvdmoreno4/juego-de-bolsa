import { useEffect, useState, type FormEvent } from 'react';
import { api, errorMessage } from '../../lib/apiClient';

const inputClass =
  'w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm outline-none focus:border-accent focus:ring-2 focus:ring-accent/20';
const primaryButton =
  'rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-accent transition-colors disabled:opacity-60';
const secondaryButton =
  'rounded-lg border border-border bg-surface px-4 py-2 text-sm font-medium text-ink hover:bg-accent-soft transition-colors';

function LoginForm({ onLoggedIn }: { onLoggedIn: () => void }) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api('/api/auth', 'POST', { password });
      setPassword('');
      onLoggedIn();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="glass rounded-xl p-6 space-y-4 max-w-sm mx-auto mt-12">
      <h2 className="text-lg font-semibold tracking-tight">Acceso de administrador</h2>
      <label className="block space-y-1.5">
        <span className="text-xs font-medium text-ink/70">Contraseña</span>
        <input
          className={inputClass}
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoFocus
          required
        />
      </label>
      {error && (
        <p role="alert" className="text-xs text-danger">
          {error}
        </p>
      )}
      <button type="submit" className={`${primaryButton} w-full`} disabled={busy}>
        {busy ? 'Entrando...' : 'Entrar'}
      </button>
    </form>
  );
}

export function AdminTab() {
  const [authenticated, setAuthenticated] = useState<boolean | null>(null);

  useEffect(() => {
    api<{ authenticated: boolean }>('/api/auth')
      .then((session) => setAuthenticated(session.authenticated))
      .catch(() => setAuthenticated(false));
  }, []);

  async function logout() {
    await api('/api/auth', 'DELETE').catch(() => undefined);
    setAuthenticated(false);
  }

  if (authenticated === null) return <p className="text-sm text-ink/60">Cargando...</p>;
  if (!authenticated) return <LoginForm onLoggedIn={() => setAuthenticated(true)} />;

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-lg font-semibold tracking-tight">Panel de administrador</h2>
        <button type="button" className={secondaryButton} onClick={logout}>
          Cerrar sesión
        </button>
      </div>
      <p className="text-sm text-ink/60">Herramientas de administración: pendiente.</p>
    </section>
  );
}
