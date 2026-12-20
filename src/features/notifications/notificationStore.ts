import { readJSON, writeJSON } from '../../utils/storage';

export interface HrmsNotification { id: string; recipientId: string; message: string; createdAt: string; read: boolean; href?: string; }
export const NOTIFICATIONS_STORAGE_KEY = 'hrms:v2:notifications';
const KEY = NOTIFICATIONS_STORAGE_KEY;
function readAll(): HrmsNotification[] { return readJSON(KEY, []); }
export function notifyUser(recipientId: string | null | undefined, message: string, href?: string): void {
  if (!recipientId) return;
  const items = readAll();
  writeJSON(KEY, [{ id: `NTF-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, recipientId, message, createdAt: new Date().toISOString(), read: false, href }, ...items].slice(0, 100));
  window.dispatchEvent(new Event('hrms:notifications-updated'));
}
export function getUserNotifications(userId: string): HrmsNotification[] { return readAll().filter((item) => item.recipientId === userId); }
export function markNotificationsRead(userId: string): void {
  writeJSON(KEY, readAll().map((item) => item.recipientId === userId ? { ...item, read: true } : item));
  window.dispatchEvent(new Event('hrms:notifications-updated'));
}
