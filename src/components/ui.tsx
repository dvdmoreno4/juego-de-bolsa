import type { ReactNode } from 'react';
import { cn } from '../lib/cn';

export const inputClass =
  'w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm outline-none focus:border-accent focus:ring-2 focus:ring-accent/20 disabled:opacity-60';

export const primaryButton =
  'rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-accent transition-colors disabled:opacity-50 disabled:cursor-not-allowed';

export const secondaryButton =
  'rounded-lg border border-border bg-surface px-3 py-2 text-sm font-medium text-ink hover:bg-accent-soft transition-colors disabled:opacity-50';

export const dangerButton =
  'rounded-lg border border-danger/30 bg-surface px-3 py-2 text-sm font-medium text-danger hover:bg-danger/5 transition-colors disabled:opacity-50';

export const linkButton = 'text-xs font-medium text-ink/50 hover:text-danger transition-colors disabled:opacity-50';

const moneyFormat = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 2 });
const pctFormat = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const money = (value: number) => moneyFormat.format(value);
export const percent = (value: number) => `${value > 0 ? '+' : ''}${pctFormat.format(value)}%`;

const tone = (value: number) => cn(value > 0.004 && 'text-success', value < -0.004 && 'text-danger');

export function SignedMoney({ value }: { value: number }) {
  return (
    <span className={tone(value)}>
      {value > 0.004 ? '+' : ''}
      {money(value)}
    </span>
  );
}

export function SignedPercent({ value }: { value: number }) {
  return <span className={tone(value)}>{percent(value)}</span>;
}

export function Field({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return (
    <label className={cn('block space-y-1', className)}>
      <span className="text-[11px] font-medium uppercase tracking-wider text-ink/60">{label}</span>
      {children}
    </label>
  );
}

export function Card({ title, actions, children, className }: { title?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn('rounded-xl border border-border bg-surface p-4 sm:p-5 space-y-4', className)}>
      {(title || actions) && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          {title && <h3 className="text-sm font-semibold tracking-tight text-primary">{title}</h3>}
          {actions}
        </div>
      )}
      {children}
    </section>
  );
}

export function Alert({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="rounded-lg border border-danger/30 bg-danger/5 px-3 py-2 text-sm text-danger">
      {children}
    </p>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="text-sm text-ink/50">{children}</p>;
}

export function Th({ children, right = false }: { children?: ReactNode; right?: boolean }) {
  return (
    <th scope="col" className={cn('px-3 py-2 text-[11px] font-medium uppercase tracking-wider text-ink/50', right ? 'text-right' : 'text-left')}>
      {children}
    </th>
  );
}

export function Td({ children, right = false, className }: { children?: ReactNode; right?: boolean; className?: string }) {
  return <td className={cn('px-3 py-2 text-sm tabular-nums', right && 'text-right', className)}>{children}</td>;
}

export function Table({ head, children }: { head: ReactNode; children: ReactNode }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse">
        <thead className="border-b border-border">
          <tr>{head}</tr>
        </thead>
        <tbody className="divide-y divide-border/60">{children}</tbody>
      </table>
    </div>
  );
}

const STATUS_STYLE = {
  pending: 'bg-bg text-ink/50 border-border',
  open: 'bg-accent text-white border-accent',
  closed: 'bg-accent-soft text-primary border-sky',
} as const;

const STATUS_LABEL = { pending: 'Pendiente', open: 'Abierta', closed: 'Cerrada' } as const;

export function RoundBadge({ number, status }: { number: number; status: keyof typeof STATUS_STYLE }) {
  return (
    <span className={cn('inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium', STATUS_STYLE[status])}>
      Ronda {number}
      <span className="opacity-80">· {STATUS_LABEL[status]}</span>
    </span>
  );
}
