import { INITIAL_CASH } from '../../lib/game';
import type { GameView } from '../../lib/types';
import { Card, Empty, money, SignedMoney, SignedPercent, Table, Td, Th } from '../ui';

export function RankingTab({ game }: { game: GameView }) {
  const advisorName = new Map(game.advisors.map((a) => [a.id, a.name]));
  const players = [...game.players].sort((a, b) => b.portfolio.equity - a.portfolio.equity);
  const closedRounds = game.rounds.filter((r) => r.status === 'closed').length;

  const advisors = game.advisors
    .map((advisor) => {
      const own = game.players.filter((p) => p.advisor_id === advisor.id);
      const equity = own.reduce((sum, p) => sum + p.portfolio.equity, 0);
      return {
        ...advisor,
        count: own.length,
        equity,
        returnPct: own.length ? (equity / (INITIAL_CASH * own.length) - 1) * 100 : 0,
      };
    })
    .filter((a) => a.count > 0)
    .sort((a, b) => b.returnPct - a.returnPct);

  return (
    <div className="space-y-6">
      <p className="text-sm text-ink/60">
        Rondas cerradas: {closedRounds} de {game.rounds.length}. Los valores se actualizan al cerrar cada ronda.
      </p>

      <Card title="Ranking de personas">
        {players.length ? (
          <Table
            head={
              <>
                <Th>#</Th>
                <Th>Persona</Th>
                <Th>Asesor</Th>
                <Th right>Valor</Th>
                <Th right>Rendimiento</Th>
                <Th right>Realizado</Th>
                <Th right>No realizado</Th>
              </>
            }
          >
            {players.map((p, i) => (
              <tr key={p.id} className={i < 3 ? 'bg-accent-soft/60' : undefined}>
                <Td className="font-semibold text-primary">{i + 1}</Td>
                <Td className="font-medium">{p.name}</Td>
                <Td className="text-ink/70">{advisorName.get(p.advisor_id)}</Td>
                <Td right className="font-semibold">
                  {money(p.portfolio.equity)}
                </Td>
                <Td right className="font-semibold">
                  <SignedPercent value={p.portfolio.returnPct} />
                </Td>
                <Td right>
                  <SignedMoney value={p.portfolio.realized} />
                </Td>
                <Td right>
                  <SignedMoney value={p.portfolio.unrealized} />
                </Td>
              </tr>
            ))}
          </Table>
        ) : (
          <Empty>Aún no hay personas registradas.</Empty>
        )}
      </Card>

      <Card title="Ranking de asesores (rendimiento promedio de sus personas)">
        {advisors.length ? (
          <Table
            head={
              <>
                <Th>#</Th>
                <Th>Asesor</Th>
                <Th right>Personas</Th>
                <Th right>Valor total</Th>
                <Th right>Rendimiento</Th>
              </>
            }
          >
            {advisors.map((a, i) => (
              <tr key={a.id}>
                <Td className="font-semibold text-primary">{i + 1}</Td>
                <Td className="font-medium">{a.name}</Td>
                <Td right>{a.count}</Td>
                <Td right>{money(a.equity)}</Td>
                <Td right className="font-semibold">
                  <SignedPercent value={a.returnPct} />
                </Td>
              </tr>
            ))}
          </Table>
        ) : (
          <Empty>Aún no hay asesores con personas.</Empty>
        )}
      </Card>
    </div>
  );
}
