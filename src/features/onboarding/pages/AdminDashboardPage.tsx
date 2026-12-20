
import React, { useMemo, useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';

import AdminEmployeeTable from '../components/AdminEmployeeTable';
import {
  getAdminEmployees,
  sendOnboardingReminder,
} from '../api/adminApi';
import type { AdminEmployee } from '../types/admin.types';

const PAGE_SIZE = 5;

const AdminDashboardPage: React.FC = () => {
  const [completionBelow, setCompletionBelow] = useState(100);
  const [currentPage, setCurrentPage] = useState(1);
  const [toast, setToast] = useState('');

  const {
    data: employees = [],
    isLoading,
    isError,
  } = useQuery({
    queryKey: ['admin-onboarding-employees'],
    queryFn: getAdminEmployees,
  });

  const reminderMutation = useMutation({
    mutationFn: (employeeId: string) =>
      sendOnboardingReminder(employeeId),
    onSuccess: (_, employeeId) => {
      const employee = employees.find((item) => item.id === employeeId);
      setToast(`Reminder sent to ${employee?.name ?? 'employee'}`);
    },
  });

  const filteredEmployees = useMemo(
    () =>
      employees.filter(
        (employee) => employee.completion_pct < completionBelow
      ),
    [employees, completionBelow]
  );

  const totalPages = Math.max(
    1,
    Math.ceil(filteredEmployees.length / PAGE_SIZE)
  );

  const paginatedEmployees = filteredEmployees.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  );

  const handleFilterChange = (value: number) => {
    setCompletionBelow(value);
    setCurrentPage(1);
  };

  const handleReminder = (employee: AdminEmployee) => {
    setToast('');
    reminderMutation.mutate(employee.id);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          Onboarding Admin Dashboard
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Monitor employee onboarding progress and send reminders.
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="mb-3 flex items-center justify-between">
          <label
            htmlFor="completion-filter"
            className="text-sm font-semibold text-slate-700"
          >
            Filter by completion below
          </label>
          <span className="text-sm font-semibold text-indigo-600">
            {completionBelow}%
          </span>
        </div>

        <input
          id="completion-filter"
          type="range"
          min="0"
          max="100"
          step="5"
          value={completionBelow}
          onChange={(event) =>
            handleFilterChange(Number(event.target.value))
          }
          className="w-full accent-indigo-600"
        />

        <div className="flex justify-between text-xs text-slate-400">
          <span>0%</span>
          <span>100%</span>
        </div>
      </div>

      {isLoading && (
        <p className="rounded-xl bg-white p-6 text-center text-slate-500">
          Loading employees...
        </p>
      )}

      {isError && (
        <p className="rounded-xl bg-white p-6 text-center text-red-600">
          Unable to load employees. Please try again.
        </p>
      )}

      {!isLoading && !isError && (
        <>
          <AdminEmployeeTable
            employees={paginatedEmployees}
            onSendReminder={handleReminder}
          />

          <div className="flex items-center justify-between">
            <p className="text-sm text-slate-500">
              Showing {filteredEmployees.length === 0 ? 0 : (currentPage - 1) * PAGE_SIZE + 1}
              {' - '}
              {Math.min(currentPage * PAGE_SIZE, filteredEmployees.length)}
              {' of '}
              {filteredEmployees.length} employees
            </p>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={currentPage === 1}
                onClick={() => setCurrentPage((page) => page - 1)}
                className="rounded-lg border border-slate-200 px-3 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-40"
              >
                Previous
              </button>

              <span className="text-sm text-slate-600">
                Page {currentPage} of {totalPages}
              </span>

              <button
                type="button"
                disabled={currentPage >= totalPages}
                onClick={() => setCurrentPage((page) => page + 1)}
                className="rounded-lg border border-slate-200 px-3 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        </>
      )}

      {reminderMutation.isPending && (
        <p className="text-sm text-slate-500">Sending reminder...</p>
      )}

      {reminderMutation.isError && (
        <p className="text-sm text-red-600">
          Unable to send reminder. Please try again.
        </p>
      )}

      {toast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 rounded-lg bg-green-600 px-5 py-3 text-sm font-medium text-white shadow-lg"
        >
          {toast}
        </div>
      )}
    </div>
  );
};

export default AdminDashboardPage;
