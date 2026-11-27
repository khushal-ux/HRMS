import seedUsers from '../../data/users.json';
import { readJSON, writeJSON } from '../../utils/storage';
import { todayISO } from '../../utils/date';

/** The user object exposed to the app. It never contains the password. */
export interface HrmsUser {
  id: string;
  employeeId: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  role: string;
  department: string;
  designation: string;
  employmentType: string;
  joiningDate: string;
  managerId?: string | null;
  location?: string;
  status: string;
}

interface RegisteredUser extends HrmsUser {
  password: string;
}

/** Password shared by every seeded demo employee (mock authentication only). */
export const DEMO_PASSWORD = 'Welcome@123';

const REGISTERED_KEY = 'hrms:v2:registered-users';
const SESSION_KEY = 'hrms:v2:session';
const HR_ROLES = ['HR Manager', 'HR Admin'];

const seeded = seedUsers as HrmsUser[];

function readRegistered(): RegisteredUser[] {
  return readJSON<RegisteredUser[]>(REGISTERED_KEY, []);
}

function toPublicUser(user: HrmsUser): HrmsUser {
  // Explicit copy so a stored password can never leak into React state.
  const { id, employeeId, firstName, lastName, email, phone, role, department, designation, employmentType, joiningDate, managerId, location, status } = user;
  return { id, employeeId, firstName, lastName, email, phone, role, department, designation, employmentType, joiningDate, managerId, location, status };
}

/** Seeded employees (users.json) plus employees registered in this browser. */
export function getAllEmployees(): HrmsUser[] {
  return [...seeded, ...readRegistered()].map(toPublicUser);
}

export function getDemoAccounts(): HrmsUser[] {
  return seeded.map(toPublicUser);
}

export function isHrUser(user: Pick<HrmsUser, 'role'> | null | undefined): boolean {
  return Boolean(user && HR_ROLES.includes(user.role));
}

export function getCurrentUser(): HrmsUser | null {
  const sessionId = readJSON<string | null>(SESSION_KEY, null);
  if (!sessionId) return null;
  const user = getAllEmployees().find((item) => item.id === sessionId);
  return user && user.status === 'Active' ? user : null;
}

export function loginUser(email: string, password: string): HrmsUser {
  const normalized = email.trim().toLowerCase();
  const seededMatch = seeded.find((item) => item.email.toLowerCase() === normalized);
  const registeredMatch = readRegistered().find((item) => item.email.toLowerCase() === normalized);

  const user = seededMatch
    ? password === DEMO_PASSWORD ? seededMatch : null
    : registeredMatch && registeredMatch.password === password ? registeredMatch : null;

  if (!user) throw new Error('Email or password is incorrect.');
  if (user.status !== 'Active') throw new Error('This employee account is inactive. Please contact HR.');
  writeJSON(SESSION_KEY, user.id);
  return toPublicUser(user);
}

export function registerUser(input: {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  department: string;
  designation: string;
}): HrmsUser {
  const email = input.email.trim().toLowerCase();
  if (getAllEmployees().some((user) => user.email.toLowerCase() === email)) {
    throw new Error('An account with this email already exists.');
  }
  const all = getAllEmployees();
  const nextNumber = Math.max(1000, ...all.map((user) => Number(user.employeeId.replace(/\D/g, '')) || 0)) + 1;
  const user: RegisteredUser = {
    id: `USR-${nextNumber}`,
    employeeId: `EMP-${nextNumber}`,
    firstName: input.firstName.trim(),
    lastName: input.lastName.trim(),
    email,
    role: 'Employee',
    department: input.department,
    designation: input.designation.trim(),
    employmentType: 'Full-time',
    joiningDate: todayISO(),
    managerId: null,
    location: 'India',
    status: 'Active',
    password: input.password,
  };
  writeJSON(REGISTERED_KEY, [...readRegistered(), user]);
  writeJSON(SESSION_KEY, user.id);
  return toPublicUser(user);
}

export function logoutUser(): void {
  try {
    localStorage.removeItem(SESSION_KEY);
  } catch {
    /* ignore */
  }
}
