import { Newspaper } from 'lucide-react';
import type { News } from '../../lib/game';
import type { GameView } from '../../lib/types';
import { SignedPercent } from '../ui';
import { assetPrice } from './assets';

/** News cards with the asset's game price. Once the round is closed, each card shows how much its asset moved. */
export function NewsList({ news, game, onDelete }: { news: News[]; game: GameView; onDelete?: (id: number) => void }) {
  return (
    <ul className="grid gap-3 md:grid-cols-2">
      {news.map((item) => {
        const move = game.moves.find((m) => m.round_number === item.round_number && m.ticker === item.ticker);
        const price = assetPrice(item.ticker, game);
        return (
          <li key={item.id} className="rounded-xl border border-border bg-surface p-4 space-y-2">
            <div className="flex items-start justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-accent">
                <Newspaper className="size-4" aria-hidden />
                <span className="rounded bg-accent-soft px-1.5 py-0.5 font-mono text-primary">{item.ticker}</span>
                <span className="text-ink/60">{item.company}</span>
                {price && <span className="font-semibold text-ink tabular-nums">{price}</span>}
              </div>
              {move && (
                <span className="text-sm font-semibold">
                  <SignedPercent value={move.pct} />
                </span>
              )}
            </div>
            <p className="font-semibold leading-snug">{item.title}</p>
            {item.body && <p className="text-sm text-ink/70 whitespace-pre-line">{item.body}</p>}
            {onDelete && (
              <button type="button" className="text-xs font-medium text-danger hover:underline" onClick={() => onDelete(item.id)}>
                Borrar noticia
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );
}
