import { useEffect, useState } from 'react';
import { Bell, ChevronDown, LogOut } from 'lucide-react';
import { getUserNotifications, markNotificationsRead, NOTIFICATIONS_STORAGE_KEY, type HrmsNotification } from '../features/notifications/notificationStore';
import { navigate } from '../routes/navigation';

export interface TopbarProps { section?: string; pageName?: string; userName?: string; userRole?: string; userId?: string; onLogout?: () => void; }

export default function Topbar({ section = 'Workspace', pageName = 'Overview', userName = 'Alex Morgan', userRole = 'HR Manager', userId = '', onLogout }: TopbarProps) {
  const [notifications, setNotifications] = useState<HrmsNotification[]>([]);
  const [showNotifications, setShowNotifications] = useState(false);
  useEffect(() => {
    const refresh = () => setNotifications(getUserNotifications(userId));
    const refreshFromStorage = (event: StorageEvent) => {
      if (event.key === NOTIFICATIONS_STORAGE_KEY || event.key === null) refresh();
    };
    refresh();
    window.addEventListener('hrms:notifications-updated', refresh);
    window.addEventListener('storage', refreshFromStorage);
    return () => {
      window.removeEventListener('hrms:notifications-updated', refresh);
      window.removeEventListener('storage', refreshFromStorage);
    };
  }, [userId]);
  const unread = notifications.filter((item) => !item.read).length;
  const initials = userName.split(' ').map((part) => part[0]).slice(0, 2).join('').toUpperCase();
  return (
    <header className="sticky top-0 z-10 flex h-16 items-center justify-between border-b border-slate-200 bg-white px-6 max-sm:px-3">
      <div className="flex items-center gap-2 text-sm">
        <span className="text-slate-500">{section}</span><span className="text-slate-300">/</span>
        <strong className="font-semibold text-slate-800">{pageName}</strong>
      </div>
      <div className="flex items-center gap-3">
        <div className="relative"><button type="button" aria-label={`Notifications${unread ? `, ${unread} unread` : ''}`} aria-expanded={showNotifications} onClick={() => { setShowNotifications((shown) => !shown); if (!showNotifications) markNotificationsRead(userId); }} className="relative rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-800">
          <Bell size={20} />{unread > 0 && <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white ring-2 ring-white">{unread}</span>}
        </button>{showNotifications && <div className="absolute right-0 top-12 z-30 w-80 rounded-xl border border-slate-200 bg-white p-3 shadow-xl"><div className="flex items-center justify-between border-b border-slate-100 pb-2"><p className="text-sm font-semibold text-slate-800">Notifications</p><button onClick={() => setShowNotifications(false)} className="text-xs text-slate-500">Close</button></div>{notifications.length ? <ul className="max-h-80 divide-y divide-slate-100 overflow-y-auto">{notifications.slice(0, 12).map((item) => <li key={item.id} className="py-1 text-sm text-slate-700">{item.href ? <button type="button" onClick={() => { setShowNotifications(false); navigate(item.href!); }} className="w-full rounded-md py-2 text-left transition hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"><p>{item.message}</p><time className="mt-1 block text-xs text-slate-400">{new Date(item.createdAt).toLocaleString()}</time></button> : <div className="py-2"><p>{item.message}</p><time className="mt-1 block text-xs text-slate-400">{new Date(item.createdAt).toLocaleString()}</time></div>}</li>)}</ul> : <p className="py-6 text-center text-sm text-slate-500">You're all caught up.</p>}</div>}</div>
        <button type="button" className="flex items-center gap-2 rounded-lg p-1.5 transition hover:bg-slate-50">
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-indigo-100 text-xs font-bold text-indigo-700">{initials || 'AM'}</span>
          <span className="text-left max-sm:hidden"><span className="block text-sm font-semibold text-slate-800">{userName}</span><span className="block text-xs text-slate-500">{userRole}</span></span>
          <ChevronDown size={16} className="text-slate-400 max-sm:hidden" />
        </button>
        {onLogout && <button type="button" onClick={onLogout} title="Sign out" className="rounded-lg p-2 text-slate-500 transition hover:bg-rose-50 hover:text-rose-600"><LogOut size={18}/></button>}
      </div>
    </header>
  );
}
