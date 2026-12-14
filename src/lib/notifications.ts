const NOTIFICATION_KEY = 'cs_exam_prep_notifications';
export const NOTIFICATIONS_UPDATED_EVENT = 'cs-prep-notifications-updated';

interface NotificationState {
  lastCheckedNotes: string;
  lastCheckedBytes: string;
  lastCheckedExam: string;
}

const defaultNotifications: NotificationState = {
  lastCheckedNotes: '',
  lastCheckedBytes: '',
  lastCheckedExam: '',
};

function getState(): NotificationState {
  if (typeof window === 'undefined') return { ...defaultNotifications };
  try {
    const raw = localStorage.getItem(NOTIFICATION_KEY);
    return raw ? { ...defaultNotifications, ...JSON.parse(raw) } : { ...defaultNotifications };
  } catch {
    return { ...defaultNotifications };
  }
}

function saveState(state: NotificationState): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(NOTIFICATION_KEY, JSON.stringify(state));
    window.dispatchEvent(new CustomEvent(NOTIFICATIONS_UPDATED_EVENT));
  } catch { /* ignore */ }
}

export function markSectionChecked(section: 'notes' | 'bytes' | 'exam'): void {
  const state = getState();
  const key = section === 'notes' ? 'lastCheckedNotes' : section === 'bytes' ? 'lastCheckedBytes' : 'lastCheckedExam';
  state[key] = new Date().toISOString();
  saveState(state);
}

export function getUnreadCount(
  section: 'notes' | 'bytes' | 'exam',
  items: { date?: string }[]
): number {
  const state = getState();
  const key = section === 'notes' ? 'lastCheckedNotes' : section === 'bytes' ? 'lastCheckedBytes' : 'lastCheckedExam';
  const lastChecked = state[key];
  if (!lastChecked) return Math.min(items.length, 9);
  return items.filter(item => item.date && item.date > lastChecked).length;
}
