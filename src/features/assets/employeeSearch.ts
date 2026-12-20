import type { HrmsUser } from '../auth/auth';

export interface EmployeeSearchResult {
  /** Best matches first, capped at `limit`. */
  results: HrmsUser[];
  /** How many employees matched in total (can be more than results.length). */
  total: number;
}

const normalize = (value: string) => value.toLowerCase();

/**
 * Finds employees as the admin types. Every word typed must match somewhere in the
 * employee's name, employee ID, email, department or designation, so "priya eng",
 * "1002" and "emp1002" all work. People whose first or last name starts with the
 * first word typed are listed first.
 */
export function searchEmployees(employees: HrmsUser[], query: string, limit = 8): EmployeeSearchResult {
  const words = normalize(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return { results: [], total: 0 };

  const matches = employees.filter((person) => {
    const text = normalize([person.firstName, person.lastName, person.employeeId, person.email, person.department, person.designation].join(' '));
    // Second copy without hyphens so "emp1002" finds "EMP-1002".
    const haystack = `${text} ${text.replace(/-/g, '')}`;
    return words.every((word) => haystack.includes(word) || haystack.includes(word.replace(/-/g, '')));
  });

  const startsWithFirstWord = (person: HrmsUser) => normalize(person.firstName).startsWith(words[0]) || normalize(person.lastName).startsWith(words[0]);
  const sorted = [...matches].sort((a, b) => {
    const rank = Number(!startsWithFirstWord(a)) - Number(!startsWithFirstWord(b));
    return rank !== 0 ? rank : `${a.firstName} ${a.lastName}`.localeCompare(`${b.firstName} ${b.lastName}`);
  });

  return { results: sorted.slice(0, limit), total: sorted.length };
}