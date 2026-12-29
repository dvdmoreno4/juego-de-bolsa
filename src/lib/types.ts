import type { Decision, News, Portfolio, PriceMove, Round } from './game';

export type Advisor = { id: number; name: string };

export type AssetPrice = { ticker: string; name: string; start_price: number; currency: string | null };

export type AssetView = {
  name: string;
  /** Real Yahoo Finance price when the asset entered the game. */
  startPrice: number | null;
  /** Start price moved by the admin's % of every closed round. */
  price: number | null;
  /** Cumulative % change in the game so far. */
  changePct: number;
  currency: string | null;
};

export type PlayerView = {
  id: number;
  advisor_id: number;
  name: string;
  portfolio: Portfolio;
  decisions: Decision[];
};

export type GameView = {
  rounds: Round[];
  /** For advisors: only news of open or closed rounds. For the admin: all news. */
  news: News[];
  moves: PriceMove[];
  /** Per ticker: Yahoo name and start price (null until its round opens) and the game price now. */
  assets: Record<string, AssetView>;
  advisors: Advisor[];
  players: PlayerView[];
};
