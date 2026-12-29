import assert from 'node:assert/strict';
import { test } from 'node:test';
import { computePortfolio, GameRuleError, PriceBook, tickersToPrice, tradableTickers, type Decision, type News, type Round } from './game.ts';

const rounds = (closed: number): Round[] =>
  [1, 2, 3, 4, 5].map((number) => ({ number, status: number <= closed ? 'closed' : number === closed + 1 ? 'open' : 'pending' }));

let nextId = 1;
const d = (round: number, ticker: string, action: Decision['action'], amount: number | null = null): Decision => ({
  id: nextId++,
  player_id: 1,
  round_number: round,
  ticker,
  action,
  amount,
  created_at: `2026-01-0${round}T00:00:${String(nextId).padStart(2, '0')}Z`,
});

const close = (actual: number, expected: number) => assert.ok(Math.abs(actual - expected) < 1e-6, `${actual} != ${expected}`);

test('starts with 10k cash and no positions', () => {
  const p = computePortfolio([], new PriceBook(rounds(0), []));
  assert.equal(p.cash, 10_000);
  assert.equal(p.equity, 10_000);
  assert.equal(p.returnPct, 0);
});

test('open long gains with the move and stays unrealized', () => {
  const prices = new PriceBook(rounds(1), [{ round_number: 1, ticker: 'AAPL', pct: 10 }]);
  const p = computePortfolio([d(1, 'AAPL', 'buy', 5000)], prices);
  close(p.cash, 5000);
  close(p.unrealized, 500);
  close(p.equity, 10_500);
  close(p.returnPct, 5);
});

test('selling a long freezes its return; later moves do not change it', () => {
  const prices = new PriceBook(rounds(3), [
    { round_number: 1, ticker: 'AAPL', pct: 10 },
    { round_number: 2, ticker: 'AAPL', pct: 50 },
    { round_number: 3, ticker: 'AAPL', pct: -40 },
  ]);
  // Bought in round 1 at 100, sold in round 3 at the price left by round 2: 100 * 1.1 * 1.5 = 165.
  const p = computePortfolio([d(1, 'AAPL', 'buy', 1000), d(3, 'AAPL', 'sell')], prices);
  assert.equal(p.openPositions.length, 0);
  close(p.realized, 650);
  close(p.closedPositions[0].pct, 65);
  close(p.equity, 10_650);
});

test('selling without shares opens a short that gains when price falls', () => {
  const prices = new PriceBook(rounds(2), [
    { round_number: 1, ticker: 'TSLA', pct: -20 },
    { round_number: 2, ticker: 'TSLA', pct: -10 },
  ]);
  const open = computePortfolio([d(1, 'TSLA', 'sell', 2000)], prices);
  close(open.cash, 8000);
  // Price 100 -> 72: short of 20 units gains 20 * 28 = 560.
  close(open.unrealized, 560);
  close(open.equity, 10_560);

  const covered = computePortfolio([d(1, 'TSLA', 'sell', 2000), d(2, 'TSLA', 'buy')], prices);
  // Covered in round 2 at the price after round 1 (80): gain 20 * 20 = 400, frozen.
  close(covered.realized, 400);
  close(covered.cash, 10_400);
  assert.equal(covered.closedPositions[0].side, 'short');
});

test('SH moves opposite to SPY', () => {
  const prices = new PriceBook(rounds(1), [{ round_number: 1, ticker: 'SPY', pct: 5 }]);
  close(prices.current('SH'), 95);
  const p = computePortfolio([d(1, 'SH', 'buy', 1000)], prices);
  close(p.unrealized, -50);
});

test('cannot spend more than the cash available', () => {
  const prices = new PriceBook(rounds(0), []);
  assert.throws(() => computePortfolio([d(1, 'SPY', 'buy', 6000), d(1, 'GLD', 'buy', 5000)], prices), GameRuleError);
  assert.throws(() => computePortfolio([d(1, 'SPY', 'buy', 0)], prices), GameRuleError);
});

test('hold and none change nothing', () => {
  const p = computePortfolio([d(1, 'SPY', 'hold'), d(1, 'GLD', 'none')], new PriceBook(rounds(1), []));
  assert.equal(p.equity, 10_000);
});

test('ticker lists', () => {
  const news: News[] = [
    { id: 1, round_number: 1, ticker: 'aapl', company: 'Apple', title: '', body: '' },
    { id: 2, round_number: 2, ticker: 'MSFT', company: 'Microsoft', title: '', body: '' },
  ];
  assert.deepEqual(tradableTickers(news, 1), ['AAPL', 'SPY', 'GLD', 'SH']);
  assert.deepEqual(tickersToPrice(news, 2), ['AAPL', 'MSFT', 'SPY', 'GLD']);
});
