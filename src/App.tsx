import Image from 'next/image';
import { useState } from 'react';
import logo from '@/Logo.png';
import { AdminTab } from './components/admin/AdminTab';
import { JuegoTab } from './components/game/JuegoTab';
import { RankingTab } from './components/game/RankingTab';
import { Alert } from './components/ui';
import { cn } from './lib/cn';
import { useGame } from './lib/useGame';

function AdvisorView({ tab }: { tab: 'juego' | 'ranking' }) {
  const { game, error, reload } = useGame();
  if (!game) return error ? <Alert>{error}</Alert> : <p className="text-sm text-ink/60">Cargando juego...</p>;
  return (
    <div className="space-y-4">
      {error && <Alert>{error}</Alert>}
      {tab === 'juego' ? <JuegoTab game={game} reload={reload} /> : <RankingTab game={game} />}
    </div>
  );
}

// Juego and Ranking are open to advisors (asesores) without a password. Administrador asks for one.
const TABS = [
  { key: 'juego', label: 'Juego' },
  { key: 'ranking', label: 'Ranking' },
  { key: 'admin', label: 'Administrador' },
] as const;

type TabKey = (typeof TABS)[number]['key'];

export default function App() {
  const [activeTab, setActiveTab] = useState<TabKey>('juego');

  return (
    <div className="min-h-screen flex flex-col">
      <div className="sticky top-0 z-50">
        <header className="border-b h-16 flex items-center gap-4 px-4 sm:px-8 glass-dark">
          <Image src={logo} alt="SynerGy" priority className="h-8 w-auto shrink-0" />
          <span className="h-6 w-px bg-sky/40" aria-hidden />
          <h1 className="text-lg font-semibold tracking-tight truncate text-white">Juego de Bolsa</h1>
        </header>
        <nav className="flex gap-1 border-b border-border px-4 sm:px-8 glass" aria-label="Secciones">
          {TABS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              aria-current={activeTab === tab.key ? 'page' : undefined}
              className={cn(
                'px-4 py-2.5 text-[10px] font-mono uppercase tracking-widest border-b-2 transition-all -mb-px',
                activeTab === tab.key ? 'border-accent text-accent' : 'border-transparent text-ink/60 hover:text-ink/80',
              )}
            >
              {tab.label}
            </button>
          ))}
        </nav>
      </div>
      <main className="flex-1 px-4 sm:px-8 py-8 mx-auto w-full max-w-6xl">
        {activeTab === 'admin' ? <AdminTab /> : <AdvisorView tab={activeTab} />}
      </main>
    </div>
  );
}
