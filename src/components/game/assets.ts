import type { GameView } from '../../lib/types';
import { money } from '../ui';

/** Display name of a ticker: the fixed ETF name or the company from its news. */
export const assetName = (ticker: string, game: GameView) => game.assets[ticker]?.name ?? ticker;

/** Game price in dollars, or '' while the admin has not set a purchase price. */
export function assetPrice(ticker: string, game: GameView): string {
  const price = game.assets[ticker]?.price;
  return price == null ? '' : money(price);
}
