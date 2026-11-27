import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { useExpenseCategories } from './useExpenses';
import { todayISO } from '../../utils/date';
import type { ExpenseInput } from './types';

const expenseSchema = z.object({
  categoryId: z.string().min(1, 'Please select a category'),
  title: z.string().trim().min(2, 'Title must be at least 2 characters'),
  expenseDate: z.string().min(1, 'Please select the expense date'),
  currency: z.enum(['INR', 'USD', 'EUR', 'GBP']),
  amount: z.coerce.number().positive('Amount must be greater than zero'),
  exchangeRate: z.union([z.literal(''), z.coerce.number().positive('Exchange rate must be greater than zero')]).optional(),
  comment: z.string().max(500, 'Comment cannot exceed 500 characters').optional(),
}).superRefine((value, ctx) => {
  if (value.currency !== 'INR' && (value.exchangeRate === '' || value.exchangeRate === undefined)) {
    ctx.addIssue({ code: 'custom', path: ['exchangeRate'], message: 'Exchange rate is required for foreign currencies' });
  }
});

type ExpenseFormInput = z.input<typeof expenseSchema>;
export type ExpenseFormValues = z.output<typeof expenseSchema>;

interface ExpenseItemFormProps {
  onSubmit?: (values: ExpenseFormValues) => void | Promise<unknown>;
  initialValues?: Partial<ExpenseInput>;
  submitLabel?: string;
}

const fieldClass = 'mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100';
const labelClass = 'block text-sm font-medium text-slate-700';

export default function ExpenseItemForm({ onSubmit, initialValues, submitLabel = 'Save expense' }: ExpenseItemFormProps) {
  const categoryQuery = useExpenseCategories();
  const categories = categoryQuery.data ?? [];
  const categoryError = categoryQuery.isError ? 'Could not load categories. Please try again later.' : '';
  const emptyValues = () => ({ categoryId: initialValues?.categoryId ?? '', title: initialValues?.title ?? '', currency: initialValues?.currency ?? 'INR' as const, expenseDate: initialValues?.expenseDate ?? todayISO(), amount: initialValues?.amount, exchangeRate: initialValues?.exchangeRate ?? '' as const, comment: initialValues?.comment ?? '' });
  const { register, handleSubmit, watch, reset, formState: { errors, isSubmitting } } = useForm<ExpenseFormInput, unknown, ExpenseFormValues>({
    resolver: zodResolver(expenseSchema),
    defaultValues: emptyValues(),
  });
  const currency = watch('currency');

  async function submit(values: ExpenseFormValues) {
    try {
      await onSubmit?.(values);
      reset(emptyValues());
    } catch {
      /* the parent shows the error */
    }
  }

  return (
    <form onSubmit={handleSubmit(submit)} className="space-y-5" noValidate>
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
          <input id="expenseDate" type="date" {...register('expenseDate')} className={fieldClass} />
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
      <div className="flex justify-end">
        <button type="submit" disabled={isSubmitting} className="rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60">
          {isSubmitting ? 'Saving...' : submitLabel}
        </button>
      </div>
    </form>
  );
}
