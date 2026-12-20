export type Currency = 'INR' | 'USD' | 'EUR' | 'GBP';
export type ExpenseStatus = 'Draft' | 'Pending' | 'Approved' | 'Rejected';

export interface ExpenseInput {
  categoryId: string;
  title: string;
  expenseDate: string;
  currency: Currency;
  amount: number;
  exchangeRate?: number;
  comment?: string;
  receiptUrl?: string;
}

export type ExpenseSaveInput = Partial<ExpenseInput> & { status?: ExpenseStatus };

export interface Expense extends ExpenseInput {
  id: string;
  employeeId?: string;
  status?: ExpenseStatus;
  submittedAt?: string;
  approvedBy?: string | null;
  approvedAt?: string | null;
  rejectedBy?: string | null;
  rejectedAt?: string | null;
  rejectionReason?: string | null;
}

export interface ExpenseCategory {
  id: string;
  name: string;
}
