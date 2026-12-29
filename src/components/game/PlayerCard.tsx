import { ChevronDown, ChevronRight, Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { cn } from '../../lib/cn';
import { ACTION_LABELS, INITIAL_CASH, tradableTickers, type Action, type Round } from '../../lib/game';
import type { GameView, PlayerView } from '../../lib/types';
import { mutate } from '../../lib/useGame';
import { Alert, Empty, Field, inputClass, linkButton, money, primaryButton, SignedMoney, SignedPercent, Table, Td, Th } from '../ui';
import { assetName, assetPrice } from './assets';

const SIDE_LABEL = { long: 'Compra', short: 'Venta en corto' } as const;

function DecisionForm({
  player,
  round,
  game,
  reload,
}: {
  player: PlayerView;
  round: Round;
  game: GameView;
  reload: () => Promise<void>;
}) {
  const decided = new Set(player.decisions.filter((d) => d.round_number === round.number).map((d) => d.ticker));
  const tickers = tradableTickers(game.news, round.number).filter((t) => !decided.has(t));
  const [ticker, setTicker] = useState('');
  const [action, setAction] = useState<Action>('buy');
  const [amount, setAmount] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const selected = tickers.includes(ticker) ? ticker : (tickers[0] ?? '');
  const position = player.portfolio.openPositions.find((p) => p.ticker === selected);
  const closing = position && ((action === 'sell' && position.side === 'long') || (action === 'buy' && position.side === 'short'));
  const needsAmount = (action === 'buy' || action === 'sell') && !closing;

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    const message = await mutate(reload, '/api/decisions', 'POST', {
      playerId: player.id,
      ticker: selected,
      action,
      amount: needsAmount ? amount : undefined,
    });
    setError(message);
    if (!message) setAmount('');
    setBusy(false);
  }

  if (!tickers.length) return <Empty>Ya hay una decisión para cada activo en esta ronda.</Empty>;

  return (
    <form onSubmit={submit} className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-[2fr_1.3fr_1fr_auto] sm:items-end">
        <Field label="Activo">
          <select className={inputClass} value={selected} onChange={(e) => setTicker(e.target.value)}>
            {tickers.map((t) => (
              <option key={t} value={t}>
                {t} · {assetName(t, game)}{assetPrice(t, game) && ` · ${assetPrice(t, game)}`}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Decisión">
          <select className={inputClass} value={action} onChange={(e) => setAction(e.target.value as Action)}>
            {(Object.keys(ACTION_LABELS) as Action[]).map((a) => (
              <option key={a} value={a}>
                {ACTION_LABELS[a]}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Monto (USD)">
          <input
            className={inputClass}
            type="number"
            min="0.01"
            step="0.01"
            inputMode="decimal"
            placeholder={needsAmount ? `Máx. ${money(player.portfolio.cash)}` : 'No aplica'}
            value={needsAmount ? amount : ''}
            onChange={(e) => setAmount(e.target.value)}
            disabled={!needsAmount}
            required={needsAmount}
          />
        </Field>
        <button type="submit" className={primaryButton} disabled={busy || !selected}>
          {busy ? 'Guardando...' : 'Registrar'}
        </button>
      </div>
      {position && (
        <p className="text-xs text-ink/60">
          Tiene {SIDE_LABEL[position.side].toLowerCase()} en {selected} por {money(position.cost)}.{' '}
          {closing ? 'Esta decisión cierra toda la posición y congela su rendimiento.' : 'Esta decisión agrega a la posición.'}
        </p>
      )}
      {!position && action === 'sell' && <p className="text-xs text-ink/60">Sin acciones de {selected}: abre una venta en corto, gana si el precio baja.</p>}
      {error && <Alert>{error}</Alert>}
    </form>
  );
}

export function PlayerCard({
  player,
  round,
  game,
  reload,
}: {
  player: PlayerView;
  round: Round | null;
  game: GameView;
  reload: () => Promise<void>;
}) {
  const [expanded, setExpanded] = useState(false);
  const [error, setError] = useState('');
  const { portfolio } = player;
  const roundDecisions = round ? player.decisions.filter((d) => d.round_number === round.number) : [];

  async function removePlayer() {
    if (!window.confirm(`¿Quitar a ${player.name}? Se borran también sus decisiones.`)) return;
    setError(await mutate(reload, `/api/players/${player.id}`, 'DELETE'));
  }

  async function removeDecision(id: number) {
    setError(await mutate(reload, `/api/decisions/${id}`, 'DELETE'));
  }

  return (
    <li className="rounded-xl border border-border bg-surface">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
        <button
          type="button"
          className="flex min-w-40 flex-1 items-center gap-2 text-left font-semibold"
          onClick={() => setExpanded((v) => !v)}
          aria-expanded={expanded}
        >
          {expanded ? <ChevronDown className="size-4 text-accent" aria-hidden /> : <ChevronRight className="size-4 text-accent" aria-hidden />}
          {player.name}
          {round && (
            <span className={cn('ml-2 rounded-full px-2 py-0.5 text-[11px] font-medium', roundDecisions.length ? 'bg-accent-soft text-primary' : 'bg-bg text-ink/50')}>
              {roundDecisions.length ? `${roundDecisions.length} decisión(es)` : 'Sin decisión'}
            </span>
          )}
        </button>
        <dl className="flex flex-wrap gap-x-6 gap-y-1 text-sm tabular-nums">
          <div>
            <dt className="text-[11px] uppercase tracking-wider text-ink/50">Valor</dt>
            <dd className="font-semibold">{money(portfolio.equity)}</dd>
          </div>
          <div>
            <dt className="text-[11px] uppercase tracking-wider text-ink/50">Rendimiento</dt>
            <dd className="font-semibold">
              <SignedPercent value={portfolio.returnPct} />
            </dd>
          </div>
          <div>
            <dt className="text-[11px] uppercase tracking-wider text-ink/50">Efectivo</dt>
            <dd>{money(portfolio.cash)}</dd>
          </div>
        </dl>
        <button type="button" className="p-1 text-ink/40 hover:text-danger" onClick={removePlayer} aria-label={`Quitar a ${player.name}`}>
          <Trash2 className="size-4" aria-hidden />
        </button>
      </div>

      {expanded && (
        <div className="space-y-5 border-t border-border px-4 py-4">
          {error && <Alert>{error}</Alert>}

          {round ? (
            <section className="space-y-3">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-primary">Decisiones de la ronda {round.number}</h4>
              {roundDecisions.length > 0 && (
                <ul className="flex flex-wrap gap-2">
                  {roundDecisions.map((d) => (
                    <li key={d.id} className="inline-flex items-center gap-2 rounded-full border border-sky bg-accent-soft px-3 py-1 text-xs">
                      <span className="font-mono font-semibold">{d.ticker}</span>
                      {ACTION_LABELS[d.action]}
                      {d.amount !== null && <span className="text-ink/60">{money(d.amount)}</span>}
                      <button type="button" className={linkButton} onClick={() => removeDecision(d.id)}>
                        Borrar
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              <DecisionForm player={player} round={round} game={game} reload={reload} />
            </section>
          ) : (
            <Empty>No hay una ronda abierta. Las decisiones se registran cuando el administrador abre una ronda.</Empty>
          )}

          <section className="space-y-2">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-primary">Posiciones abiertas</h4>
            {portfolio.openPositions.length ? (
              <Table
                head={
                  <>
                    <Th>Activo</Th>
                    <Th>Tipo</Th>
                    <Th right>Precio</Th>
                    <Th right>Invertido</Th>
                    <Th right>Valor actual</Th>
                    <Th right>Rendimiento</Th>
                  </>
                }
              >
                {portfolio.openPositions.map((p) => (
                  <tr key={p.ticker}>
                    <Td className="font-mono font-semibold">{p.ticker}</Td>
                    <Td>{SIDE_LABEL[p.side]}</Td>
                    <Td right>{assetPrice(p.ticker, game) || '-'}</Td>
                    <Td right>{money(p.cost)}</Td>
                    <Td right>{money(p.value)}</Td>
                    <Td right>
                      <SignedMoney value={p.pnl} /> (<SignedPercent value={p.pct} />)
                    </Td>
                  </tr>
                ))}
              </Table>
            ) : (
              <Empty>Sin posiciones abiertas.</Empty>
            )}
          </section>

          <section className="space-y-2">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-primary">Rendimientos congelados</h4>
            {portfolio.closedPositions.length ? (
              <Table
                head={
                  <>
                    <Th>Activo</Th>
                    <Th>Tipo</Th>
                    <Th>Rondas</Th>
                    <Th right>Invertido</Th>
                    <Th right>Resultado</Th>
                  </>
                }
              >
                {portfolio.closedPositions.map((p, i) => (
                  <tr key={`${p.ticker}-${i}`}>
                    <Td className="font-mono font-semibold">{p.ticker}</Td>
                    <Td>{SIDE_LABEL[p.side]}</Td>
                    <Td>
                      {p.openedRound} → {p.closedRound}
                    </Td>
                    <Td right>{money(p.cost)}</Td>
                    <Td right>
                      <SignedMoney value={p.pnl} /> (<SignedPercent value={p.pct} />)
                    </Td>
                  </tr>
                ))}
              </Table>
            ) : (
              <Empty>Aún no hay posiciones cerradas.</Empty>
            )}
          </section>

          <p className="text-xs text-ink/50">
            Capital inicial {money(INITIAL_CASH)} · Realizado <SignedMoney value={portfolio.realized} /> · No realizado{' '}
            <SignedMoney value={portfolio.unrealized} />
          </p>
        </div>
      )}
    </li>
  );
}
