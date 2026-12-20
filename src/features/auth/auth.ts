import seedUsers from '../../data/users.json';
import { readJSON, writeJSON } from '../../utils/storage';
import { todayISO } from '../../utils/date';
import { apiClient } from '../../api/client';
import { getErrorMessage } from '../../utils/apiError';
import { clearApiAuthSession, getApiAuthSession, saveApiAuthSession } from './authSession';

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
  reportingManagerId?: string | null;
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
const USER_OVERRIDES_KEY = 'hrms:v2:user-overrides';
export const USER_ROLES = { employee: 'Employee', manager: 'Manager', hr: 'HR Manager', admin: 'Admin' } as const;
const HR_ROLES = ['HR Manager', 'HR Admin', 'HR', 'HR_MANAGER', 'HR_ADMIN'];

export function isOnboardingApiEnabled(): boolean {
  return true;
}

type RegisterInput = {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  department: string;
  designation: string;
};

type BackendAuthResponse = {
  token: string;
  user: Record<string, unknown>;
};

function mapBackendUser(raw: Record<string, unknown>): HrmsUser {
  const stringValue = (camel: string, snake: string, fallback = '') => {
    const value = raw[camel] ?? raw[snake];
    return typeof value === 'string' ? value : fallback;
  };
  const nullableString = (camel: string, snake: string): string | null => {
    const value = raw[camel] ?? raw[snake];
    return typeof value === 'string' ? value : null;
  };

  return {
    id: stringValue('id', 'id'),
    employeeId: stringValue('employeeId', 'employee_code', stringValue('id', 'id')),
    firstName: stringValue('firstName', 'first_name'),
    lastName: stringValue('lastName', 'last_name'),
    email: stringValue('email', 'email'),
    phone: stringValue('phone', 'phone'),
    role: stringValue('role', 'role', 'Employee'),
    department: stringValue('department', 'department'),
    designation: stringValue('designation', 'designation'),
    employmentType: stringValue('employmentType', 'employment_type', 'Full-time'),
    joiningDate: stringValue('joiningDate', 'joining_date'),
    managerId: nullableString('managerId', 'manager_id'),
    reportingManagerId: nullableString('reportingManagerId', 'reporting_manager_id') ?? nullableString('managerId', 'manager_id'),
    location: stringValue('location', 'location'),
    status: stringValue('status', 'status', 'Active'),
  };
}

async function loginWithBackend(email: string, password: string): Promise<HrmsUser> {
  try {
    const { data } = await apiClient.post<BackendAuthResponse>('/auth/login', { email, password });
    if (!data?.token || !data.user) throw new Error('The server returned an incomplete login response.');
    const user = mapBackendUser(data.user);
    saveApiAuthSession({ token: data.token, user });
    try {
      localStorage.removeItem(SESSION_KEY);
    } catch {
      // The backend session remains usable when local storage cleanup is unavailable.
    }
    return user;
  } catch (error) {
    throw new Error(getErrorMessage(error, 'Unable to sign in right now.'), { cause: error });
  }
}

const seeded = seedUsers as HrmsUser[];

function readRegistered(): RegisteredUser[] {
  return readJSON<RegisteredUser[]>(REGISTERED_KEY, []);
}

function toPublicUser(user: HrmsUser): HrmsUser {
  // Explicit copy so a stored password can never leak into React state.
  const { id, employeeId, firstName, lastName, email, phone, role, department, designation, employmentType, joiningDate, managerId, reportingManagerId, location, status } = user;
  return { id, employeeId, firstName, lastName, email, phone, role, department, designation, employmentType, joiningDate, managerId: reportingManagerId ?? managerId, reportingManagerId: reportingManagerId ?? managerId, location, status };
}

function readUserOverrides(): Record<string, Partial<HrmsUser>> { return readJSON(USER_OVERRIDES_KEY, {}); }

/** Seeded employees (users.json) plus employees registered in this browser. */
export function getAllEmployees(): HrmsUser[] {
  const overrides = readUserOverrides();
  return [...seeded, ...readRegistered()].map((user) => toPublicUser({ ...user, ...overrides[user.id] }));
}

export function getDemoAccounts(): HrmsUser[] {
  return seeded.map(toPublicUser);
}

export function isHrUser(user: Pick<HrmsUser, 'role'> | null | undefined): boolean {
  return Boolean(user && HR_ROLES.includes(user.role));
}

export function isManagerUser(user: Pick<HrmsUser, 'role'> | null | undefined): boolean {
  return Boolean(user && ['Manager', 'MANAGER', 'Team Lead'].includes(user.role));
}

export function isAdminUser(user: Pick<HrmsUser, 'role'> | null | undefined): boolean {
  return Boolean(user && ['Admin', 'ADMIN', 'Managing Director'].includes(user.role));
}

export function getReportingManagers(): HrmsUser[] { return getAllEmployees().filter((user) => isManagerUser(user) && user.status === 'Active'); }

export function updateReportingManager(userId: string, reportingManagerId: string): HrmsUser {
  if (!isAdminUser(getCurrentUser())) throw new Error('Only Admin users can change reporting relationships.');
  const users = getAllEmployees();
  const target = users.find((user) => user.id === userId);
  const manager = users.find((user) => user.id === reportingManagerId);
  if (!target) throw new Error('User not found.');
  if (!manager || !isManagerUser(manager) || manager.status !== 'Active') throw new Error('Select an existing active manager.');
  if (target.id === manager.id) throw new Error('A user cannot report to themselves.');
  if (isAdminUser(target)) throw new Error('The Admin account does not require a reporting manager.');
  let ancestor: HrmsUser | undefined = manager;
  const visited = new Set<string>();
  while (ancestor && !visited.has(ancestor.id)) {
    if (ancestor.id === target.id) throw new Error('This reporting assignment would create a management cycle.');
    visited.add(ancestor.id);
    const nextId: string | null | undefined = ancestor.reportingManagerId ?? ancestor.managerId;
    ancestor = nextId ? users.find((user) => user.id === nextId) : undefined;
  }
  const overrides = readUserOverrides();
  overrides[userId] = { ...overrides[userId], managerId: manager.id, reportingManagerId: manager.id };
  writeJSON(USER_OVERRIDES_KEY, overrides);
  return { ...target, managerId: manager.id, reportingManagerId: manager.id };
}

export function getCurrentUser(): HrmsUser | null {
  if (isOnboardingApiEnabled()) {
    const user = getApiAuthSession()?.user ?? null;
    return user && ['Active', 'On Leave'].includes(user.status) ? user : null;
  }

  const sessionId = readJSON<string | null>(SESSION_KEY, null);
  if (!sessionId) return null;
  const user = getAllEmployees().find((item) => item.id === sessionId);
  return user && user.status === 'Active' ? user : null;
}

export async function loginUser(email: string, password: string): Promise<HrmsUser> {
  if (isOnboardingApiEnabled()) return loginWithBackend(email, password);
  return loginMockUser(email, password);
}

function loginMockUser(email: string, password: string): HrmsUser {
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

export async function registerUser(input: RegisterInput): Promise<HrmsUser> {
  if (isOnboardingApiEnabled()) {
    try {
      await apiClient.post('/auth/register', input);
      return await loginWithBackend(input.email, input.password);
    } catch (error) {
      throw new Error(getErrorMessage(error, 'Unable to create your account right now.'), { cause: error });
    }
  }
  return registerMockUser(input);
}

function registerMockUser(input: RegisterInput): HrmsUser {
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
    role: USER_ROLES.employee,
    department: input.department,
    designation: input.designation.trim(),
    employmentType: 'Full-time',
    joiningDate: todayISO(),
    managerId: getReportingManagers()[0]?.id ?? null,
    reportingManagerId: getReportingManagers()[0]?.id ?? null,
    location: 'India',
    status: 'Active',
    password: input.password,
  };
  writeJSON(REGISTERED_KEY, [...readRegistered(), user]);
  writeJSON(SESSION_KEY, user.id);
  return toPublicUser(user);
}

export function logoutUser(): void {
  clearApiAuthSession();
  try {
    localStorage.removeItem(SESSION_KEY);
  } catch {
    /* ignore */
  }
}
