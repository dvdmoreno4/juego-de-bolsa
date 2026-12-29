import { ApiError, check, db, unwrap } from './api';
import { computePortfolio, FIXED_ASSETS, PriceBook, START_PRICE, type Decision, type News, type PriceMove, type Round } from './game';
import { getQuote } from './market';
import type { Advisor, AssetPrice, GameView } from './types';

export type GameData = {
  rounds: Round[];
  news: News[];
  moves: PriceMove[];
  advisors: Advisor[];
  players: { id: number; advisor_id: number; name: string }[];
  decisions: Decision[];
  assetPrices: AssetPrice[];
};

const num = (value: unknown) => (value === null || value === undefined ? null : Number(value));

export async function loadGame(): Promise<GameData> {
  const client = db();
  const [rounds, news, moves, advisors, players, decisions, assetPrices] = await Promise.all([
    client.from('rounds').select('number, status').order('number'),
    client.from('news').select('id, round_number, ticker, company, title, body').order('round_number').order('id'),
    client.from('price_moves').select('round_number, ticker, pct'),
    client.from('advisors').select('id, name').order('name'),
    client.from('players').select('id, advisor_id, name').order('name'),
    client.from('decisions').select('id, player_id, round_number, ticker, action, amount, created_at').order('id'),
    client.from('asset_prices').select('ticker, name, start_price, currency'),
  ]);
  return {
    rounds: unwrap(rounds) as Round[],
    news: unwrap(news) as News[],
    moves: (unwrap(moves) as PriceMove[]).map((m) => ({ ...m, pct: Number(m.pct) })),
    advisors: unwrap(advisors) as Advisor[],
    players: unwrap(players) as GameData['players'],
    decisions: (unwrap(decisions) as Decision[]).map((d) => ({ ...d, amount: num(d.amount) })),
    // Tolerates a database where supabase/schema.sql has not been re-run yet (table missing).
    assetPrices: assetPrices.error
      ? (console.error(assetPrices.error.message), [])
      : (assetPrices.data as AssetPrice[]).map((a) => ({ ...a, start_price: Number(a.start_price) })),
  };
}

export const openRound = (data: GameData) => data.rounds.find((r) => r.status === 'open') ?? null;

export const priceBook = (data: GameData) => new PriceBook(data.rounds, data.moves);

/** Stores the current Yahoo price of every ticker that has none yet. Throws if Yahoo cannot price one. */
export async function captureStartPrices(data: GameData, tickers: string[]) {
  const known = new Set(data.assetPrices.map((a) => a.ticker));
  const missing = [...new Set(tickers)].filter((t) => !known.has(t));
  if (!missing.length) return;
  const quotes = await Promise.all(missing.map(async (ticker) => [ticker, await getQuote(ticker)] as const));
  const failed = quotes.filter(([, quote]) => !quote).map(([ticker]) => ticker);
  if (failed.length) throw new ApiError(502, `Yahoo Finance no devolvió precio para ${failed.join(', ')}. Intenta de nuevo.`);
  const rows = quotes.map(([ticker, quote]) => ({ ticker, name: quote!.name, start_price: quote!.price, currency: quote!.currency }));
  check(await db().from('asset_prices').upsert(rows, { onConflict: 'ticker', ignoreDuplicates: true }));
}

export function toView(data: GameData, { admin }: { admin: boolean }): GameView {
  const prices = priceBook(data);
  const visibleRounds = new Set(data.rounds.filter((r) => admin || r.status !== 'pending').map((r) => r.number));
  const news = data.news.filter((n) => visibleRounds.has(n.round_number));
  const tickers = new Set([...news.map((n) => n.ticker), ...FIXED_ASSETS.map((a) => a.ticker)]);
  const stored = new Map(data.assetPrices.map((a) => [a.ticker, a]));

  return {
    rounds: data.rounds,
    news,
    moves: data.moves,
    assets: Object.fromEntries(
      [...tickers].map((ticker) => {
        const asset = stored.get(ticker);
        const index = prices.current(ticker);
        const name = FIXED_ASSETS.find((a) => a.ticker === ticker)?.name ?? news.find((n) => n.ticker === ticker)?.company ?? asset?.name ?? ticker;
        return [
          ticker,
          {
            name,
            startPrice: asset?.start_price ?? null,
            price: asset ? (asset.start_price * index) / START_PRICE : null,
            changePct: (index / START_PRICE - 1) * 100,
            currency: asset?.currency ?? null,
          },
        ];
      }),
    ),
    advisors: data.advisors,
    players: data.players.map((player) => {
      const decisions = data.decisions.filter((d) => d.player_id === player.id);
      return { ...player, decisions, portfolio: computePortfolio(decisions, prices) };
    }),
  };
}
