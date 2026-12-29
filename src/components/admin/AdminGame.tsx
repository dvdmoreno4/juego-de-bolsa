import { useEffect, useState, type FormEvent } from 'react';
import { api, errorMessage } from '../../lib/apiClient';
import { FIXED_ASSETS, INVERSE_TICKER, MIN_NEWS_PER_ROUND, tickersToPrice, tradableTickers, type News, type Round } from '../../lib/game';
import type { GameView } from '../../lib/types';
import { mutate, useGame } from '../../lib/useGame';
import { assetName, assetPrice } from '../game/assets';
import { NewsList } from '../game/NewsList';
import {
  Alert,
  Card,
  dangerButton,
  Empty,
  Field,
  inputClass,
  linkButton,
  money,
  primaryButton,
  RoundBadge,
  secondaryButton,
  SignedPercent,
} from '../ui';

const ADMIN_PATH = '/api/admin/game';

type SearchResult = { symbol: string; name: string; exchange: string | null; type: string };
type Company = { symbol: string; name: string };

/** Yahoo Finance company search. Picking a result fills ticker and name; the admin sets the price. */
function CompanyPicker({ value, onPick, locked = false }: { value: Company | null; onPick: (company: Company | null) => void; locked?: boolean }) {
  const [term, setTerm] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const query = term.trim();
    if (!query || value) {
      setResults([]);
      return;
    }
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const { results } = await api<{ results: SearchResult[] }>(`/api/market/search?q=${encodeURIComponent(query)}`);
        setResults(results);
        setError(results.length ? '' : 'Yahoo Finance no encontró resultados');
      } catch (e) {
        setError(errorMessage(e));
      } finally {
        setSearching(false);
      }
    }, 350);
    return () => clearTimeout(timer);
  }, [term, value]);

  function pick(result: SearchResult) {
    setError('');
    setResults([]);
    onPick({ symbol: result.symbol, name: result.name });
  }

  if (value) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-sky bg-surface px-3 py-2">
        <div className="text-sm">
          <span className="rounded bg-accent-soft px-1.5 py-0.5 font-mono font-semibold text-primary">{value.symbol}</span>{' '}
          <span className="font-medium">{value.name}</span>
        </div>
        {locked ? (
          <span className="text-xs text-ink/50">No se puede cambiar: la ronda ya se abrió</span>
        ) : (
          <button type="button" className={linkButton} onClick={() => onPick(null)}>
            Cambiar
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="relative space-y-1">
      <input
        className={inputClass}
        value={term}
        onChange={(e) => setTerm(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            if (results[0]) pick(results[0]);
          }
        }}
        placeholder="Busca por nombre o ticker: Apple, AAPL..."
        autoComplete="off"
      />
      {searching && <p className="text-xs text-ink/50">Buscando en Yahoo Finance...</p>}
      {error && <p className="text-xs text-danger">{error}</p>}
      {results.length > 0 && (
        <ul className="absolute z-10 mt-1 max-h-72 w-full overflow-auto rounded-lg border border-border bg-surface shadow-lg">
          {results.map((r) => (
            <li key={r.symbol}>
              <button type="button" className="flex w-full items-center gap-3 px-3 py-2 text-left text-sm hover:bg-accent-soft" onClick={() => pick(r)}>
                <span className="w-20 shrink-0 font-mono font-semibold text-primary">{r.symbol}</span>
                <span className="flex-1 truncate">{r.name}</span>
                <span className="shrink-0 text-xs text-ink/50">
                  {r.type === 'ETF' ? 'ETF · ' : ''}
                  {r.exchange}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Creates an event, or edits `initial`. With `lockCompany` the company cannot change (round already opened). */
function NewsForm({
  round,
  game,
  reload,
  onDone,
  initial,
  lockCompany = false,
}: {
  round: number;
  game: GameView;
  reload: () => Promise<void>;
  onDone: () => void;
  initial?: News;
  lockCompany?: boolean;
}) {
  const empty = { company: initial?.company ?? '', price: '', title: initial?.title ?? '', body: initial?.body ?? '' };
  const [form, setForm] = useState(empty);
  const [company, setCompany] = useState<Company | null>(initial ? { symbol: initial.ticker, name: initial.company } : null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (key: keyof typeof empty) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const currentPrice = company ? game.assets[company.symbol]?.startPrice ?? null : null;

  function pickCompany(next: Company | null) {
    setCompany(next);
    setForm((f) => ({ ...f, company: next?.name ?? '' }));
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!company) {
      setError('Elige la empresa en el buscador de Yahoo Finance');
      return;
    }
    setBusy(true);
    const payload = { round, ticker: company.symbol, ...form, price: form.price || undefined };
    const message = initial
      ? await mutate(reload, `/api/admin/news/${initial.id}`, 'PATCH', payload)
      : await mutate(reload, '/api/admin/news', 'POST', payload);
    setError(message);
    setBusy(false);
    if (!message) onDone();
  }

  return (
    <form onSubmit={submit} className="space-y-3 rounded-xl border border-dashed border-sky bg-accent-soft/40 p-4">
      <p className="text-xs font-semibold uppercase tracking-wider text-primary">{initial ? 'Editar evento' : 'Nuevo evento'}</p>
      <Field label="Empresa (Yahoo Finance)">
        <CompanyPicker value={company} onPick={pickCompany} locked={lockCompany} />
      </Field>
      {company && (
        <div className="grid gap-3 sm:grid-cols-[2fr_1fr]">
          <Field label="Nombre a mostrar">
            <input className={inputClass} value={form.company} onChange={set('company')} maxLength={120} required />
          </Field>
          <Field label="Precio de compra (USD)">
            <input
              className={inputClass}
              type="number"
              min="0.01"
              step="0.01"
              inputMode="decimal"
              value={form.price}
              onChange={set('price')}
              placeholder={currentPrice !== null ? `Actual ${money(currentPrice)}` : 'ej. 150'}
              required={currentPrice === null}
            />
          </Field>
        </div>
      )}
      {currentPrice !== null && <p className="text-xs text-ink/60">{company?.symbol} ya tiene precio en el juego. Déjalo vacío para mantenerlo.</p>}
      <Field label="Titular">
        <input className={inputClass} value={form.title} onChange={set('title')} maxLength={200} required />
      </Field>
      <Field label="Detalle (opcional)">
        <textarea className={inputClass} rows={3} value={form.body} onChange={set('body')} maxLength={2000} />
      </Field>
      {error && <Alert>{error}</Alert>}
      <div className="flex gap-2">
        <button type="submit" className={primaryButton} disabled={busy}>
          {busy ? 'Guardando...' : 'Guardar evento'}
        </button>
        <button type="button" className={secondaryButton} onClick={onDone} disabled={busy}>
          Cancelar
        </button>
      </div>
    </form>
  );
}

function CloseForm({ round, game, reload }: { round: Round; game: GameView; reload: () => Promise<void> }) {
  const tickers = tickersToPrice(game.news, round.number);
  const [moves, setMoves] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!window.confirm(`¿Cerrar la ronda ${round.number}? Se aplican los movimientos y ya no se podrán registrar decisiones en ella.`)) return;
    setBusy(true);
    setError(await mutate(reload, `/api/admin/rounds/${round.number}`, 'POST', { action: 'close', moves }));
    setBusy(false);
  }

  const spy = Number(moves.SPY);

  return (
    <form onSubmit={submit} className="space-y-3 rounded-xl border border-border bg-bg p-4">
      <p className="text-xs font-semibold uppercase tracking-wider text-primary">Cerrar ronda: movimiento de cada activo (%)</p>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {tickers.map((ticker) => (
          <Field key={ticker} label={`${ticker} · ${assetName(ticker, game)}${assetPrice(ticker, game) ? ` · ${assetPrice(ticker, game)}` : ''}`}>
            <input
              className={inputClass}
              type="number"
              step="0.01"
              min="-99.99"
              inputMode="decimal"
              placeholder="ej. 5 o -3.5"
              value={moves[ticker] ?? ''}
              onChange={(e) => setMoves((m) => ({ ...m, [ticker]: e.target.value }))}
              required
            />
          </Field>
        ))}
      </div>
      <p className="text-xs text-ink/60">
        {INVERSE_TICKER} se mueve al contrario de SPY
        {moves.SPY !== undefined && moves.SPY !== '' && Number.isFinite(spy) ? (
          <>
            : <SignedPercent value={-spy} />
          </>
        ) : (
          '.'
        )}{' '}
        Las empresas de rondas anteriores siguen moviéndose: pon 0 si no cambian.
      </p>
      {error && <Alert>{error}</Alert>}
      <button type="submit" className={primaryButton} disabled={busy}>
        {busy ? 'Cerrando...' : `Cerrar ronda ${round.number}`}
      </button>
    </form>
  );
}

function PriceRow({ ticker, game, reload }: { ticker: string; game: GameView; reload: () => Promise<void> }) {
  const asset = game.assets[ticker];
  const [value, setValue] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function save(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    const message = await mutate(reload, '/api/admin/assets', 'POST', { ticker, price: value });
    setError(message);
    if (!message) setValue('');
    setBusy(false);
  }

  const missing = asset?.startPrice == null;

  return (
    <li className={`rounded-lg border bg-surface p-3 ${missing ? 'border-danger/40' : 'border-border'}`}>
      <form onSubmit={save} className="space-y-2">
        <div>
          <p className="font-mono text-sm font-semibold text-primary">{ticker}</p>
          <p className="truncate text-xs text-ink/60" title={asset?.name ?? ticker}>
            {asset?.name ?? ticker}
          </p>
        </div>
        <p className="text-sm tabular-nums">
          {missing ? (
            <span className="font-medium text-danger">Sin precio</span>
          ) : (
            <>
              <span className="font-semibold">{money(asset.startPrice!)}</span>
              {asset.price != null && asset.price !== asset.startPrice && <span className="block text-xs text-ink/50">ahora {money(asset.price)}</span>}
            </>
          )}
        </p>
        <div className="flex gap-1.5">
          <input
            className={`${inputClass} min-w-0 px-2 py-1.5`}
            type="number"
            min="0.01"
            step="0.01"
            inputMode="decimal"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder="Precio"
            aria-label={`Precio de compra de ${ticker}`}
            required
          />
          <button type="submit" className={`${secondaryButton} px-2 py-1.5 text-xs`} disabled={busy}>
            {busy ? '...' : 'Guardar'}
          </button>
        </div>
        {error && <p className="text-xs text-danger">{error}</p>}
      </form>
    </li>
  );
}

/** Purchase prices of the wildcard ETFs and of every news ticker. */
function PricesPanel({ game, reload }: { game: GameView; reload: () => Promise<void> }) {
  const tickers = [...FIXED_ASSETS.map((a) => a.ticker as string), ...new Set(game.news.map((n) => n.ticker))];
  return (
    <Card title="Precios de compra">
      <p className="text-xs text-ink/60">
        Precio inicial de cada activo en el juego. SPY, GLD y SH se necesitan antes de abrir la ronda 1. Las ganancias y pérdidas salen del % que pones al cerrar cada
        ronda, así que cambiar un precio solo cambia los dólares que se muestran.
      </p>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
        {[...new Set(tickers)].map((ticker) => (
          <PriceRow key={ticker} ticker={ticker} game={game} reload={reload} />
        ))}
      </ul>
    </Card>
  );
}

function RoundPanel({ round, game, reload }: { round: Round; game: GameView; reload: () => Promise<void> }) {
  const news = game.news.filter((n) => n.round_number === round.number);
  const [error, setError] = useState('');
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const previousClosed = round.number === 1 || game.rounds.find((r) => r.number === round.number - 1)?.status === 'closed';
  const missing = tradableTickers(game.news, round.number).filter((t) => game.assets[t]?.startPrice == null);
  const hasNews = news.length >= MIN_NEWS_PER_ROUND;
  const canOpen = round.status === 'pending' && previousClosed && hasNews && !missing.length && !game.rounds.some((r) => r.status === 'open');
  const decisions = game.players.reduce((sum, p) => sum + p.decisions.filter((d) => d.round_number === round.number).length, 0);

  async function open() {
    if (!window.confirm(`¿Abrir la ronda ${round.number}? Los asesores verán sus noticias.`)) return;
    setError(await mutate(reload, `/api/admin/rounds/${round.number}`, 'POST', { action: 'open' }));
  }

  async function removeNews(id: number) {
    setError(await mutate(reload, `/api/admin/news/${id}`, 'DELETE'));
  }

  return (
    <Card
      title={<RoundBadge number={round.number} status={round.status} />}
      actions={
        round.status === 'pending' ? (
          <button type="button" className={primaryButton} onClick={open} disabled={!canOpen}>
            Abrir ronda
          </button>
        ) : (
          <span className="text-xs text-ink/60">{decisions} decisión(es) registradas</span>
        )
      }
    >
      {news.length ? (
        <NewsList
          news={news}
          game={game}
          onEdit={(id) => {
            setAdding(false);
            setEditingId(id);
          }}
          onDelete={round.status === 'pending' ? removeNews : undefined}
          editor={(item) =>
            item.id === editingId ? (
              <NewsForm
                round={round.number}
                game={game}
                reload={reload}
                initial={item}
                lockCompany={round.status !== 'pending'}
                onDone={() => setEditingId(null)}
              />
            ) : null
          }
        />
      ) : (
        <Empty>Sin eventos todavía.</Empty>
      )}
      {round.status === 'pending' &&
        (adding ? (
          <NewsForm round={round.number} game={game} reload={reload} onDone={() => setAdding(false)} />
        ) : (
          <button type="button" className={secondaryButton} onClick={() => { setEditingId(null); setAdding(true); }}>
            + Agregar evento
          </button>
        ))}
      {round.status === 'pending' && hasNews && missing.length > 0 && (
        <p className="text-xs text-danger">Falta el precio de compra de {missing.join(', ')}. Ponlo en "Precios de compra".</p>
      )}
      {round.status === 'pending' && !canOpen && hasNews && !missing.length && (
        <p className="text-xs text-ink/60">Se podrá abrir cuando la ronda anterior esté cerrada.</p>
      )}
      {round.status === 'open' && <CloseForm round={round} game={game} reload={reload} />}
      {round.status === 'closed' && (
        <p className="text-xs text-ink/60">
          Movimientos:{' '}
          {game.moves
            .filter((m) => m.round_number === round.number)
            .map((m) => (
              <span key={m.ticker} className="mr-3">
                <span className="font-mono">{m.ticker}</span> <SignedPercent value={m.pct} />
              </span>
            ))}
        </p>
      )}
      {error && <Alert>{error}</Alert>}
    </Card>
  );
}

export function AdminGame() {
  const { game, error, reload } = useGame(ADMIN_PATH);
  const [actionError, setActionError] = useState('');

  if (!game) return error ? <Alert>{error}</Alert> : <p className="text-sm text-ink/60">Cargando juego...</p>;

  async function removeAdvisor(id: number, name: string) {
    if (!window.confirm(`¿Borrar al asesor ${name}? Se borran también sus personas y sus decisiones.`)) return;
    setActionError(await mutate(reload, `/api/advisors/${id}`, 'DELETE'));
  }

  async function reset() {
    if (!window.confirm('¿Reiniciar el juego? Se borran todas las decisiones y movimientos, y las 5 rondas vuelven a pendiente. Asesores, personas y noticias se conservan.')) return;
    setActionError(await mutate(reload, '/api/admin/reset', 'POST'));
  }

  return (
    <div className="space-y-6">
      {(error || actionError) && <Alert>{actionError || error}</Alert>}

      <PricesPanel game={game} reload={reload} />

      <div className="space-y-4">
        {game.rounds.map((round) => (
          <RoundPanel key={round.number} round={round} game={game} reload={reload} />
        ))}
      </div>

      <Card title={`Asesores (${game.advisors.length})`}>
        {game.advisors.length ? (
          <ul className="divide-y divide-border/60">
            {game.advisors.map((a) => (
              <li key={a.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                <span>
                  <span className="font-medium">{a.name}</span>
                  <span className="ml-2 text-ink/50">{game.players.filter((p) => p.advisor_id === a.id).length} persona(s)</span>
                </span>
                <button type="button" className={secondaryButton} onClick={() => removeAdvisor(a.id, a.name)}>
                  Borrar
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <Empty>Los asesores se registran desde la pestaña Juego.</Empty>
        )}
      </Card>

      <Card title="Reiniciar juego">
        <p className="text-sm text-ink/70">Borra todas las decisiones y movimientos de precio. Conserva asesores, personas y noticias.</p>
        <button type="button" className={dangerButton} onClick={reset}>
          Reiniciar juego
        </button>
      </Card>
    </div>
  );
}
