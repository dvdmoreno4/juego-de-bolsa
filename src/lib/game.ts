// Game engine: pure functions, shared by API routes and the browser.
//
// Every asset starts at a price index of 100. When the admin closes a round, each asset moves by the
// percentage the admin entered for it. Decisions taken during round r execute at the price left by
// the rounds closed before r. The inverse ETF always moves opposite to SPY.

export const ROUNDS = 5;
/** A round needs at least this many news items (events) to open. There is no maximum. */
export const MIN_NEWS_PER_ROUND = 1;
export const INITIAL_CASH = 10_000;
export const START_PRICE = 100;

export const INVERSE_TICKER = 'SH';
export const FIXED_ASSETS = [
  { ticker: 'SPY', name: 'SPDR S&P 500 ETF' },
  { ticker: 'GLD', name: 'SPDR Gold Shares' },
  { ticker: INVERSE_TICKER, name: 'ProShares Short S&P 500 (inverso del SPY)' },
] as const;
/** Assets whose move the admin types when closing a round. SH is derived from SPY. */
export const ADMIN_PRICED_FIXED = ['SPY', 'GLD'] as const;

export type RoundStatus = 'pending' | 'open' | 'closed';
export type Action = 'buy' | 'sell' | 'hold' | 'none';

export const ACTION_LABELS: Record<Action, string> = {
  buy: 'Comprar',
  sell: 'Vender',
  hold: 'Mantener',
  none: 'No hacer nada',
};

export type Round = { number: number; status: RoundStatus };
export type News = { id: number; round_number: number; ticker: string; company: string; title: string; body: string };
export type PriceMove = { round_number: number; ticker: string; pct: number };
export type Decision = {
  id: number;
  player_id: number;
  round_number: number;
  ticker: string;
  action: Action;
  amount: number | null;
  created_at: string;
};

export type OpenPosition = {
  ticker: string;
  side: 'long' | 'short';
  /** Dollars put in. For a short this is the collateral set aside. */
  cost: number;
  value: number;
  pnl: number;
  pct: number;
  openedRound: number;
};

export type ClosedPosition = {
  ticker: string;
  side: 'long' | 'short';
  cost: number;
  pnl: number;
  pct: number;
  openedRound: number;
  closedRound: number;
};

export type Portfolio = {
  cash: number;
  openPositions: OpenPosition[];
  closedPositions: ClosedPosition[];
  realized: number;
  unrealized: number;
  equity: number;
  returnPct: number;
};

export class GameRuleError extends Error {}

const EPSILON = 1e-6;

export const normalizeTicker = (ticker: string) => ticker.trim().toUpperCase();

/** Price index per ticker after each closed round: prices.get(ticker)[k] = price after round k (k = 0 is the start). */
export class PriceBook {
  private readonly moves = new Map<string, number>();
  readonly lastClosed: number;

  constructor(rounds: Round[], moves: PriceMove[]) {
    const closed = rounds.filter((r) => r.status === 'closed').map((r) => r.number);
    this.lastClosed = closed.length ? Math.max(...closed) : 0;
    for (const move of moves) this.moves.set(`${move.round_number}:${normalizeTicker(move.ticker)}`, Number(move.pct));
  }

  /** Percentage move of a ticker in a closed round. SH mirrors SPY. Missing moves count as 0. */
  pct(ticker: string, round: number): number {
    if (round > this.lastClosed) return 0;
    if (ticker === INVERSE_TICKER) return -(this.moves.get(`${round}:SPY`) ?? 0);
    return this.moves.get(`${round}:${ticker}`) ?? 0;
  }

  /** Price after `round` rounds have closed (capped at the last closed round). */
  priceAfter(ticker: string, round: number): number {
    let price = START_PRICE;
    for (let k = 1; k <= Math.min(round, this.lastClosed); k++) price *= 1 + this.pct(ticker, k) / 100;
    return price;
  }

  /** Price at which a decision taken in `round` executes. */
  executionPrice(ticker: string, round: number): number {
    return this.priceAfter(ticker, round - 1);
  }

  current(ticker: string): number {
    return this.priceAfter(ticker, this.lastClosed);
  }
}

/** Tickers a player can trade in a round: news tickers from that round and earlier, plus SPY, GLD and SH. */
export function tradableTickers(news: News[], round: number): string[] {
  const fromNews = news.filter((n) => n.round_number <= round).map((n) => normalizeTicker(n.ticker));
  return [...new Set([...fromNews, ...FIXED_ASSETS.map((a) => a.ticker)])];
}

/** Tickers whose move the admin must type to close a round. */
export function tickersToPrice(news: News[], round: number): string[] {
  const fromNews = news.filter((n) => n.round_number <= round).map((n) => normalizeTicker(n.ticker));
  return [...new Set([...fromNews, ...ADMIN_PRICED_FIXED])];
}

const byOrder = (a: Decision, b: Decision) =>
  a.round_number - b.round_number || a.created_at.localeCompare(b.created_at) || a.id - b.id;

/**
 * Replays a player's decisions in order. Throws GameRuleError when a decision is not allowed, so the
 * same function validates a new decision (replay with it added) and a deletion (replay without it).
 *
 * - Comprar with no position, or with a long one: opens or adds to a long position with `amount` dollars.
 * - Comprar with a short position: closes the short and freezes its return.
 * - Vender with a long position: closes the long and freezes its return.
 * - Vender with no position, or with a short one: opens or adds to a short (sells without holding shares).
 *   The `amount` is set aside from cash as collateral.
 * - Mantener / No hacer nada: no effect on the portfolio.
 */
export function computePortfolio(decisions: Decision[], prices: PriceBook): Portfolio {
  let cash = INITIAL_CASH;
  let realized = 0;
  const open = new Map<string, { side: 'long' | 'short'; units: number; cost: number; openedRound: number }>();
  const closedPositions: ClosedPosition[] = [];

  for (const decision of [...decisions].sort(byOrder)) {
    if (decision.action === 'hold' || decision.action === 'none') continue;
    const ticker = normalizeTicker(decision.ticker);
    const price = prices.executionPrice(ticker, decision.round_number);
    const position = open.get(ticker);
    const closing =
      position && ((decision.action === 'buy' && position.side === 'short') || (decision.action === 'sell' && position.side === 'long'));

    if (position && closing) {
      const marketValue = position.units * price;
      const pnl = position.side === 'long' ? marketValue - position.cost : position.cost - marketValue;
      cash += position.cost + pnl;
      realized += pnl;
      closedPositions.push({
        ticker,
        side: position.side,
        cost: position.cost,
        pnl,
        pct: (pnl / position.cost) * 100,
        openedRound: position.openedRound,
        closedRound: decision.round_number,
      });
      open.delete(ticker);
      continue;
    }

    const amount = Number(decision.amount);
    if (!Number.isFinite(amount) || amount <= 0) throw new GameRuleError('Indica un monto mayor que 0');
    if (amount > cash + EPSILON) {
      throw new GameRuleError(`Efectivo insuficiente: disponible $${cash.toFixed(2)}, monto $${amount.toFixed(2)}`);
    }
    const side = decision.action === 'buy' ? 'long' : 'short';
    cash -= amount;
    if (position) {
      position.units += amount / price;
      position.cost += amount;
    } else {
      open.set(ticker, { side, units: amount / price, cost: amount, openedRound: decision.round_number });
    }
  }

  const openPositions: OpenPosition[] = [...open.entries()].map(([ticker, p]) => {
    const marketValue = p.units * prices.current(ticker);
    const pnl = p.side === 'long' ? marketValue - p.cost : p.cost - marketValue;
    return { ticker, side: p.side, cost: p.cost, value: p.cost + pnl, pnl, pct: (pnl / p.cost) * 100, openedRound: p.openedRound };
  });
  const unrealized = openPositions.reduce((sum, p) => sum + p.pnl, 0);
  const equity = cash + openPositions.reduce((sum, p) => sum + p.value, 0);

  return {
    cash,
    openPositions,
    closedPositions,
    realized,
    unrealized,
    equity,
    returnPct: (equity / INITIAL_CASH - 1) * 100,
  };
}
