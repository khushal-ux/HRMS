import type { Expense } from './types';
import { inrAmount, originalAmount } from './currencyFormat';

const flags: Record<Expense['currency'], string> = { INR: '🇮🇳', USD: '🇺🇸', EUR: '🇪🇺', GBP: '🇬🇧' };

export default function CurrencyDisplay({ expense }: { expense: Pick<Expense, 'currency' | 'amount' | 'exchangeRate'> }) {
  const isForeign = expense.currency !== 'INR';
  const rate = Number(expense.exchangeRate);
  const exchangeLabel = isForeign && Number.isFinite(rate) && rate > 0
    ? `1 ${expense.currency} = ${inrAmount(rate)} INR`
    : undefined;
  return <span
    tabIndex={exchangeLabel ? 0 : undefined}
    title={exchangeLabel}
    aria-label={`${flags[expense.currency]} ${expense.currency} ${originalAmount(expense.amount)}${exchangeLabel ? `. Exchange rate: ${exchangeLabel}` : ''}`}
    className={exchangeLabel ? 'rounded-sm focus:outline-none focus:ring-2 focus:ring-indigo-400' : undefined}
  >
    {flags[expense.currency]} {expense.currency} {originalAmount(expense.amount)} <span aria-hidden="true">→</span> {inrAmount(isForeign && (!Number.isFinite(rate) || rate <= 0) ? Number.NaN : expense.currency === 'INR' ? expense.amount : expense.amount * rate)}
  </span>;
}
