import { useCallback, useEffect, useState } from 'react';
import { api, errorMessage } from './apiClient';
import type { GameView } from './types';

const POLL_MS = 10_000;

/** Loads the game and refreshes it every 10 s, so advisors see a round open without reloading the page. */
export function useGame(path: '/api/game' | '/api/admin/game' = '/api/game') {
  const [game, setGame] = useState<GameView | null>(null);
  const [error, setError] = useState('');

  const reload = useCallback(async () => {
    try {
      setGame(await api<GameView>(path));
      setError('');
    } catch (e) {
      setError(errorMessage(e));
    }
  }, [path]);

  useEffect(() => {
    void reload();
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') void reload();
    }, POLL_MS);
    return () => clearInterval(timer);
  }, [reload]);

  return { game, error, reload };
}

/** Runs a mutation, then reloads. Returns the error message, or '' on success. */
export async function mutate(reload: () => Promise<void>, path: string, method: string, body?: unknown): Promise<string> {
  try {
    await api(path, method, body);
    await reload();
    return '';
  } catch (e) {
    return errorMessage(e);
  }
}
