import seedUsers from '../../data/users.json';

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
  password?: string;
}

const USERS_KEY = 'hrms_users_v1';
const SESSION_KEY = 'hrms_current_user_v1';
const seeded = seedUsers as HrmsUser[];

function readUsers(): HrmsUser[] {
  try {
    const stored = localStorage.getItem(USERS_KEY);
    if (stored) return JSON.parse(stored) as HrmsUser[];
  } catch { /* fall back to seed data */ }
  const initial = seeded.map((user) => ({ ...user, password: 'Welcome@123' }));
  localStorage.setItem(USERS_KEY, JSON.stringify(initial));
  return initial;
}

function saveUsers(users: HrmsUser[]) {
  localStorage.setItem(USERS_KEY, JSON.stringify(users));
}

export function getAllUsers(): HrmsUser[] {
  return readUsers();
}

export function getCurrentUser(): HrmsUser | null {
  try {
    const session = localStorage.getItem(SESSION_KEY);
    if (!session) return null;
    const sessionUser = JSON.parse(session) as HrmsUser;
    return readUsers().find((user) => user.id === sessionUser.id) ?? null;
  } catch { return null; }
}

export function loginUser(email: string, password: string): HrmsUser {
  const user = readUsers().find((item) => item.email.toLowerCase() === email.trim().toLowerCase() && item.password === password);
  if (!user) throw new Error('Email or password is incorrect.');
  if (user.status !== 'Active') throw new Error('This employee account is inactive. Please contact HR.');
  localStorage.setItem(SESSION_KEY, JSON.stringify(user));
  return user;
}

export function registerUser(input: { firstName: string; lastName: string; email: string; password: string; department: string; designation: string }): HrmsUser {
  const users = readUsers();
  if (users.some((user) => user.email.toLowerCase() === input.email.trim().toLowerCase())) {
    throw new Error('An account with this email already exists.');
  }
  const nextNumber = Math.max(1000, ...users.map((user) => Number(user.employeeId.replace(/\D/g, '')) || 0)) + 1;
  const user: HrmsUser = {
    id: `USR-${nextNumber}`, employeeId: `EMP-${nextNumber}`,
    firstName: input.firstName.trim(), lastName: input.lastName.trim(), email: input.email.trim(),
    role: 'Employee', department: input.department, designation: input.designation,
    employmentType: 'Full-time', joiningDate: new Date().toISOString().slice(0, 10),
    managerId: null, location: 'India', status: 'Active', password: input.password,
  };
  saveUsers([...users, user]);
  localStorage.setItem(SESSION_KEY, JSON.stringify(user));
  return user;
}

export function logoutUser() {
  localStorage.removeItem(SESSION_KEY);
}
