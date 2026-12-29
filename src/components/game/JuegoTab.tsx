import { useEffect, useState, type FormEvent } from 'react';
import { api, errorMessage } from '../../lib/apiClient';
import { FIXED_ASSETS } from '../../lib/game';
import type { GameView } from '../../lib/types';
import { mutate } from '../../lib/useGame';
import { Alert, Card, Empty, Field, inputClass, money, RoundBadge, secondaryButton, SignedPercent, Table, Td, Th } from '../ui';
import { NewsList } from './NewsList';
import { PlayerCard } from './PlayerCard';

const STORAGE_KEY = 'jb_advisor_id';

function NameForm({ label, placeholder, button, onSubmit }: { label: string; placeholder: string; button: string; onSubmit: (name: string) => Promise<string> }) {
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    const message = await onSubmit(name);
    setError(message);
    if (!message) setName('');
    setBusy(false);
  }

  return (
    <form onSubmit={submit} className="space-y-2">
      <div className="flex items-end gap-2">
        <Field label={label} className="flex-1">
          <input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} placeholder={placeholder} maxLength={80} required />
        </Field>
        <button type="submit" className={secondaryButton} disabled={busy}>
          {button}
        </button>
      </div>
      {error && <Alert>{error}</Alert>}
    </form>
  );
}

/** Assets with a Yahoo start price: start price, game price now and change so far. */
function PricesCard({ game }: { game: GameView }) {
  const rows = Object.entries(game.assets).filter(([, a]) => a.startPrice !== null);
  if (!rows.length) return null;
  return (
    <Card title="Precios">
      <Table
        head={
          <>
            <Th>Activo</Th>
            <Th>Nombre</Th>
            <Th right>Precio inicial (Yahoo)</Th>
            <Th right>Precio en el juego</Th>
            <Th right>Cambio</Th>
          </>
        }
      >
        {rows.map(([ticker, a]) => (
          <tr key={ticker}>
            <Td className="font-mono font-semibold">{ticker}</Td>
            <Td className="text-ink/70">{a.name}</Td>
            <Td right>{money(a.startPrice!)}</Td>
            <Td right className="font-semibold">
              {money(a.price!)}
            </Td>
            <Td right>
              <SignedPercent value={a.changePct} />
            </Td>
          </tr>
        ))}
      </Table>
      <p className="text-xs text-ink/50">El precio inicial es el de Yahoo Finance al abrir la ronda en que el activo entró al juego. Después se mueve con el % que pone el administrador al cerrar cada ronda.</p>
    </Card>
  );
}

export function JuegoTab({ game, reload }: { game: GameView; reload: () => Promise<void> }) {
  const [advisorId, setAdvisorId] = useState<number | null>(null);

  useEffect(() => {
    const saved = Number(window.localStorage.getItem(STORAGE_KEY));
    if (saved) setAdvisorId(saved);
  }, []);

  function selectAdvisor(id: number | null) {
    setAdvisorId(id);
    if (id) window.localStorage.setItem(STORAGE_KEY, String(id));
    else window.localStorage.removeItem(STORAGE_KEY);
  }

  const advisor = game.advisors.find((a) => a.id === advisorId) ?? null;
  const round = game.rounds.find((r) => r.status === 'open') ?? null;
  const players = advisor ? game.players.filter((p) => p.advisor_id === advisor.id) : [];
  const roundNews = round ? game.news.filter((n) => n.round_number === round.number) : [];
  const pastNews = game.news.filter((n) => !round || n.round_number < round.number);

  async function createAdvisor(name: string) {
    try {
      const { advisor: created } = await api<{ advisor: { id: number } }>('/api/advisors', 'POST', { name });
      await reload();
      selectAdvisor(created.id);
      return '';
    } catch (e) {
      return errorMessage(e);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2">
        {game.rounds.map((r) => (
          <RoundBadge key={r.number} number={r.number} status={r.status} />
        ))}
      </div>

      <Card title={round ? `Ronda ${round.number}: noticias` : 'Noticias'}>
        {round ? (
          <NewsList news={roundNews} game={game} />
        ) : (
          <Empty>{game.rounds.every((r) => r.status === 'closed') ? 'El juego terminó. Revisa el Ranking.' : 'Esperando a que el administrador abra la siguiente ronda.'}</Empty>
        )}
        <p className="text-xs text-ink/60">
          Comodines en todas las rondas: {FIXED_ASSETS.map((a) => `${a.ticker} (${a.name})`).join(', ')}.
        </p>
      </Card>

      <PricesCard game={game} />

      <Card title="Asesor">
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="Seleccionar asesor">
            <select className={inputClass} value={advisor?.id ?? ''} onChange={(e) => selectAdvisor(e.target.value ? Number(e.target.value) : null)}>
              <option value="">Elige tu nombre</option>
              {game.advisors.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </Field>
          <NameForm label="¿No estás en la lista?" placeholder="Nombre del asesor" button="Agregar asesor" onSubmit={createAdvisor} />
        </div>
      </Card>

      {advisor && (
        <Card title={`Personas de ${advisor.name} (${players.length})`}>
          <NameForm
            label="Agregar persona"
            placeholder="Nombre de la persona"
            button="Agregar"
            onSubmit={(name) => mutate(reload, '/api/players', 'POST', { advisorId: advisor.id, name })}
          />
          {players.length ? (
            <ul className="space-y-2">
              {players.map((player) => (
                <PlayerCard key={player.id} player={player} round={round} game={game} reload={reload} />
              ))}
            </ul>
          ) : (
            <Empty>Este asesor aún no tiene personas.</Empty>
          )}
        </Card>
      )}

      {pastNews.length > 0 && (
        <Card title="Noticias de rondas anteriores">
          <NewsList news={pastNews} game={game} />
        </Card>
      )}
    </div>
  );
}
