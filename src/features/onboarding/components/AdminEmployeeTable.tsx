
import React from 'react';
import type { AdminEmployee } from '../types/admin.types';

interface AdminEmployeeTableProps {
  employees: AdminEmployee[];
  onSendReminder: (employee: AdminEmployee) => void;
}

const AdminEmployeeTable: React.FC<AdminEmployeeTableProps> = ({
  employees,
  onSendReminder,
}) => {
  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
      <table className="w-full text-left text-sm">
        <thead className="bg-slate-50 text-slate-600">
          <tr>
            <th className="px-5 py-4 font-semibold">Employee</th>
            <th className="px-5 py-4 font-semibold">Department</th>
            <th className="px-5 py-4 font-semibold">Date of Joining</th>
            <th className="px-5 py-4 font-semibold">Days Since Joining</th>
            <th className="px-5 py-4 font-semibold">Completion</th>
            <th className="px-5 py-4 font-semibold">Incomplete Sections</th>
            <th className="px-5 py-4 font-semibold">Action</th>
          </tr>
        </thead>

        <tbody className="divide-y divide-slate-100">
          {employees.length === 0 ? (
            <tr>
              <td colSpan={7} className="px-5 py-8 text-center text-slate-500">
                No employees found.
              </td>
            </tr>
          ) : (
            employees.map((employee) => (
              <tr key={employee.id} className="hover:bg-slate-50">
                <td className="px-5 py-4 font-medium text-slate-900">
                  {employee.name}
                </td>

                <td className="px-5 py-4 text-slate-600">
                  {employee.department}
                </td>

                <td className="px-5 py-4 text-slate-600">
                  {employee.date_of_joining}
                </td>

                <td className="px-5 py-4 text-slate-600">
                  {employee.days_since_joining}
                </td>

                <td className="min-w-40 px-5 py-4">
                  <div className="flex items-center gap-2">
                    <div className="h-2 w-24 overflow-hidden rounded-full bg-slate-200">
                      <div
                        className="h-full rounded-full bg-indigo-600"
                        style={{ width: `${employee.completion_pct}%` }}
                      />
                    </div>
                    <span className="text-slate-600">
                      {employee.completion_pct}%
                    </span>
                  </div>
                </td>

                <td className="px-5 py-4">
                  <div className="flex flex-wrap gap-1">
                    {employee.incomplete_sections.length > 0 ? (
                      employee.incomplete_sections.map((section) => (
                        <span
                          key={section}
                          className="rounded-full bg-amber-50 px-2 py-1 text-xs text-amber-700"
                        >
                          {section}
                        </span>
                      ))
                    ) : (
                      <span className="text-xs text-green-600">
                        All completed
                      </span>
                    )}
                  </div>
                </td>

                <td className="px-5 py-4">
                  <button
                    type="button"
                    onClick={() => onSendReminder(employee)}
                    className="whitespace-nowrap rounded-lg bg-indigo-600 px-3 py-2 text-xs font-medium text-white hover:bg-indigo-700"
                  >
                    Send Reminder
                  </button>
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
};

export default AdminEmployeeTable;
