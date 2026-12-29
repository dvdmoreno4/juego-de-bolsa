import type { GameView } from '../../lib/types';
import { money } from '../ui';

/** Display name of a ticker: the fixed ETF name, the company from its news, or Yahoo's name. */
export const assetName = (ticker: string, game: GameView) => game.assets[ticker]?.name ?? ticker;

/** Game price in dollars, or '' while the asset's round has not opened (no Yahoo price yet). */
export function assetPrice(ticker: string, game: GameView): string {
  const price = game.assets[ticker]?.price;
  return price == null ? '' : money(price);
}
