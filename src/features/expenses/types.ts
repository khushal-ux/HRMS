export type Currency = 'INR' | 'USD' | 'EUR' | 'GBP';

export interface Expense {
  id: string;
  userId?: string;
  categoryId: string;
  title: string;
  expenseDate: string;
  currency: Currency;
  amount: number;
  exchangeRate?: number;
  comment?: string;
  status?: 'Draft' | 'Pending' | 'Approved' | 'Rejected';
  receiptUrl?: string;
}

export interface ExpenseCategory {
  id: string;
  name: string;
}
