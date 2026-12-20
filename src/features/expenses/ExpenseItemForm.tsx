import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, useWatch } from 'react-hook-form';
import { z } from 'zod';
import { subMonths } from 'date-fns';
import { useExpenseCategories } from './useExpenses';
import { todayISO, parseISODate, toLocalISODate } from '../../utils/date';
import type { ExpenseInput } from './types';
import ReceiptUploadModal from './ReceiptUploadModal';
import { useState } from 'react';

const expenseSchema = z.object({
  categoryId: z.string().min(1, 'Please select a category'),
  title: z.string().trim().min(2, 'Title must be at least 2 characters'),
  expenseDate: z.string().min(1, 'Please select the expense date').refine((value) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const [year, month, day] = value.split('-').map(Number);
    const parsed = new Date(Date.UTC(year, month - 1, day));
    return parsed.getUTCFullYear() === year && parsed.getUTCMonth() === month - 1 && parsed.getUTCDate() === day;
  }, 'Enter a valid expense date'),
  currency: z.enum(['INR', 'USD', 'EUR', 'GBP']),
  amount: z.coerce.number().positive('Amount must be greater than zero'),
  exchangeRate: z.union([z.literal(''), z.coerce.number().finite()]).optional(),
  comment: z.string().max(500, 'Comment cannot exceed 500 characters').optional(),
  receiptUrl: z.string().optional(),
}).superRefine((value, ctx) => {
  const today = todayISO();
  const earliest = subMonths(parseISODate(today), 3);
  if (value.expenseDate < toLocalISODate(earliest) || value.expenseDate > today) {
    ctx.addIssue({ code: 'custom', path: ['expenseDate'], message: 'Expense date must be within the last 3 months and cannot be in the future.' });
  }
  if (value.currency !== 'INR' && (typeof value.exchangeRate !== 'number' || value.exchangeRate <= 0)) {
    ctx.addIssue({ code: 'custom', path: ['exchangeRate'], message: 'A valid exchange rate greater than zero is required for foreign currencies' });
  }
});

type ExpenseFormInput = z.input<typeof expenseSchema>;
export type ExpenseFormValues = z.output<typeof expenseSchema>;

interface ExpenseItemFormProps {
  onSubmit?: (values: ExpenseFormValues, status: 'Draft' | 'Pending') => void | Promise<unknown>;
  initialValues?: Partial<ExpenseInput>;
  isDraftEdit?: boolean;
  serverError?: string;
}

const fieldClass = 'mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100';
const labelClass = 'block text-sm font-medium text-slate-700';

export default function ExpenseItemForm({ onSubmit, initialValues, isDraftEdit = false, serverError }: ExpenseItemFormProps) {
  const [showReceiptModal, setShowReceiptModal] = useState(false);
  const categoryQuery = useExpenseCategories();
  const categories = categoryQuery.data ?? [];
  const categoryError = categoryQuery.isError ? 'Could not load categories. Please try again later.' : '';
  const emptyValues = () => ({ categoryId: initialValues?.categoryId ?? '', title: initialValues?.title ?? '', currency: initialValues?.currency ?? 'INR' as const, expenseDate: initialValues?.expenseDate ?? todayISO(), amount: initialValues?.amount, exchangeRate: initialValues?.exchangeRate ?? '' as const, comment: initialValues?.comment ?? '', receiptUrl: initialValues?.receiptUrl ?? '' });
  const { register, handleSubmit, control, reset, setValue, formState: { errors, isSubmitting } } = useForm<ExpenseFormInput, unknown, ExpenseFormValues>({
    resolver: zodResolver(expenseSchema),
    defaultValues: emptyValues(),
  });
  const currency = useWatch({ control, name: 'currency' });
  const receiptUrl = useWatch({ control, name: 'receiptUrl' });

  async function submit(values: ExpenseFormValues, status: 'Draft' | 'Pending') {
    try {
      await onSubmit?.(values, status);
      reset(emptyValues());
    } catch {
      /* the parent shows the error */
    }
  }

  return (
    <form onSubmit={handleSubmit((values) => submit(values, 'Pending'))} className="space-y-5" noValidate>
      {serverError && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{serverError}</p>}
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label className={labelClass} htmlFor="categoryId">Category</label>
          <select id="categoryId" {...register('categoryId')} className={fieldClass}>
            <option value="">Select a category</option>
            {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
          </select>
          {categoryError && <p className="mt-1 text-xs text-rose-600">{categoryError}</p>}
          {errors.categoryId && <p className="mt-1 text-xs text-rose-600">{errors.categoryId.message}</p>}
        </div>
        <div>
          <label className={labelClass} htmlFor="title">Expense title</label>
          <input id="title" placeholder="e.g. Client meeting lunch" {...register('title')} className={fieldClass} />
          {errors.title && <p className="mt-1 text-xs text-rose-600">{errors.title.message}</p>}
        </div>
        <div>
          <label className={labelClass} htmlFor="expenseDate">Expense date</label>
          <input id="expenseDate" type="date" min={toLocalISODate(subMonths(parseISODate(todayISO()), 3))} max={todayISO()} {...register('expenseDate')} className={fieldClass} />
          {errors.expenseDate && <p className="mt-1 text-xs text-rose-600">{errors.expenseDate.message}</p>}
        </div>
        <div>
          <label className={labelClass} htmlFor="currency">Currency</label>
          <select id="currency" {...register('currency')} className={fieldClass}>
            {(['INR', 'USD', 'EUR', 'GBP'] as const).map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
        </div>
        <div>
          <label className={labelClass} htmlFor="amount">Amount</label>
          <input id="amount" type="number" min="0" step="0.01" placeholder="0.00" {...register('amount')} className={fieldClass} />
          {errors.amount && <p className="mt-1 text-xs text-rose-600">{errors.amount.message}</p>}
        </div>
        {currency !== 'INR' && <div>
          <label className={labelClass} htmlFor="exchangeRate">Exchange rate (to INR)</label>
          <input id="exchangeRate" type="number" min="0" step="0.0001" placeholder="Enter exchange rate" {...register('exchangeRate')} className={fieldClass} />
          {errors.exchangeRate && <p className="mt-1 text-xs text-rose-600">{errors.exchangeRate.message}</p>}
        </div>}
      </div>
      <div>
        <label className={labelClass} htmlFor="comment">Comment</label>
        <textarea id="comment" rows={3} placeholder="Add any additional details..." {...register('comment')} className={fieldClass} />
        {errors.comment && <p className="mt-1 text-xs text-rose-600">{errors.comment.message}</p>}
      </div>
      <div className="rounded-lg border border-slate-200 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-sm font-medium text-slate-700">Receipt attachment</p>{receiptUrl ? <a href={receiptUrl} target="_blank" rel="noreferrer" className="mt-1 block max-w-xs truncate text-xs text-indigo-700 hover:underline">{receiptUrl.startsWith('blob:') ? 'Receipt uploaded' : receiptUrl}</a> : <p className="mt-1 text-xs text-slate-500">No receipt attached</p>}</div><button type="button" onClick={() => setShowReceiptModal(true)} className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">{receiptUrl ? 'Replace receipt' : 'Attach receipt'}</button></div>
      </div>
      <div className="flex flex-wrap justify-end gap-2">
        {(isDraftEdit || !initialValues) && <button type="button" disabled={isSubmitting} onClick={() => void handleSubmit((values) => submit(values, 'Draft'))()} className="rounded-lg border border-slate-200 px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60">{isSubmitting ? 'Saving...' : isDraftEdit ? 'Update draft' : 'Save as draft'}</button>}
        <button type="submit" disabled={isSubmitting} className="rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60">
          {isSubmitting ? 'Saving...' : 'Submit expense'}
        </button>
      </div>
      {showReceiptModal && <ReceiptUploadModal onClose={() => setShowReceiptModal(false)} onUploaded={(s3URL) => { setValue('receiptUrl', s3URL, { shouldDirty: true }); setShowReceiptModal(false); }} />}
    </form>
  );
}
