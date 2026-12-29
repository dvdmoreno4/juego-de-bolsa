import type { Decision, News, Portfolio, PriceMove, Round } from './game';

export type Advisor = { id: number; name: string };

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
  /** Current price index per ticker (starts at 100). */
  prices: Record<string, number>;
  advisors: Advisor[];
  players: PlayerView[];
};
