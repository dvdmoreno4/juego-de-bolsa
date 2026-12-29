import { db, unwrap } from './api';
import { computePortfolio, FIXED_ASSETS, PriceBook, type Decision, type News, type PriceMove, type Round } from './game';
import type { Advisor, GameView } from './types';

export type GameData = {
  rounds: Round[];
  news: News[];
  moves: PriceMove[];
  advisors: Advisor[];
  players: { id: number; advisor_id: number; name: string }[];
  decisions: Decision[];
};

const num = (value: unknown) => (value === null || value === undefined ? null : Number(value));

export async function loadGame(): Promise<GameData> {
  const client = db();
  const [rounds, news, moves, advisors, players, decisions] = await Promise.all([
    client.from('rounds').select('number, status').order('number'),
    client.from('news').select('id, round_number, ticker, company, title, body').order('round_number').order('id'),
    client.from('price_moves').select('round_number, ticker, pct'),
    client.from('advisors').select('id, name').order('name'),
    client.from('players').select('id, advisor_id, name').order('name'),
    client.from('decisions').select('id, player_id, round_number, ticker, action, amount, created_at').order('id'),
  ]);
  return {
    rounds: unwrap(rounds) as Round[],
    news: unwrap(news) as News[],
    moves: (unwrap(moves) as PriceMove[]).map((m) => ({ ...m, pct: Number(m.pct) })),
    advisors: unwrap(advisors) as Advisor[],
    players: unwrap(players) as GameData['players'],
    decisions: (unwrap(decisions) as Decision[]).map((d) => ({ ...d, amount: num(d.amount) })),
  };
}

export const openRound = (data: GameData) => data.rounds.find((r) => r.status === 'open') ?? null;

export const priceBook = (data: GameData) => new PriceBook(data.rounds, data.moves);

export function toView(data: GameData, { admin }: { admin: boolean }): GameView {
  const prices = priceBook(data);
  const visibleRounds = new Set(data.rounds.filter((r) => admin || r.status !== 'pending').map((r) => r.number));
  const news = data.news.filter((n) => visibleRounds.has(n.round_number));
  const tickers = new Set([...data.news.map((n) => n.ticker), ...FIXED_ASSETS.map((a) => a.ticker)]);

  return {
    rounds: data.rounds,
    news,
    moves: data.moves,
    prices: Object.fromEntries([...tickers].map((t) => [t, prices.current(t)])),
    advisors: data.advisors,
    players: data.players.map((player) => {
      const decisions = data.decisions.filter((d) => d.player_id === player.id);
      return { ...player, decisions, portfolio: computePortfolio(decisions, prices) };
    }),
  };
}
