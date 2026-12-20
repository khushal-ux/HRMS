import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../../hooks/useAuth';
import { createExpense, deleteExpense, getCategories, getExpenses, updateExpense } from './expensesApi';
import type { ExpenseInput, ExpenseSaveInput, ExpenseStatus } from './types';

export interface ExpenseFilters {
  status?: ExpenseStatus | 'all';
  categoryId?: string;
  search?: string;
}

export const expenseKeys = {
  all: (employeeId: string) => ['expenses', employeeId] as const,
  list: (employeeId: string, filters: ExpenseFilters = {}) => ['expenses', employeeId, 'list', filters] as const,
  categories: () => ['expenses', 'categories'] as const,
};

export function useExpenseCategories() {
  return useQuery({ queryKey: expenseKeys.categories(), queryFn: getCategories });
}

export function useExpenses(filters: ExpenseFilters = {}) {
  const { user } = useAuth();
  return useQuery({
    queryKey: expenseKeys.list(user.employeeId, filters),
    queryFn: async () => {
      const expenses = await getExpenses(user.employeeId, filters.status);
      const search = filters.search?.trim().toLocaleLowerCase();
      return expenses.filter((expense) =>
        (!filters.status || filters.status === 'all' || (expense.status ?? 'Pending') === filters.status) &&
        (!filters.categoryId || filters.categoryId === 'all' || expense.categoryId === filters.categoryId) &&
        (!search || expense.title.toLocaleLowerCase().includes(search)),
      );
    },
  });
}

export function useCreateExpense() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ payload, status }: { payload: ExpenseInput; status: 'Draft' | 'Pending' }) => createExpense(user.employeeId, payload, status),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: expenseKeys.all(user.employeeId) }),
  });
}

export function useDeleteExpense() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteExpense(user.employeeId, id),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: expenseKeys.all(user.employeeId) }),
  });
}

export function useUpdateExpense() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: ExpenseSaveInput }) => updateExpense(user.employeeId, id, payload),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: expenseKeys.all(user.employeeId) }),
  });
}
