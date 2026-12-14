import { describe, expect, test, beforeEach } from 'bun:test';
import {
  getUnreadCount,
  markSectionChecked,
  NOTIFICATIONS_UPDATED_EVENT,
} from '../src/lib/notifications';

const store = new Map<string, string>();
const dispatched: string[] = [];

const mockStorage = {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => {
    store.set(k, v);
  },
  removeItem: (k: string) => {
    store.delete(k);
  },
  clear: () => store.clear(),
  key: (i: number) => Array.from(store.keys())[i] ?? null,
  get length() {
    return store.size;
  },
};

(globalThis as unknown as { window: unknown }).window = {
  localStorage: mockStorage,
  dispatchEvent: (ev: { type: string }) => {
    dispatched.push(ev.type);
    return true;
  },
};
(globalThis as unknown as { localStorage: unknown }).localStorage = mockStorage;
(globalThis as unknown as { CustomEvent: unknown }).CustomEvent = class {
  type: string;
  constructor(type: string) {
    this.type = type;
  }
};

describe('notifications unread tracking', () => {
  beforeEach(() => {
    store.clear();
    dispatched.length = 0;
  });

  test('caps initial unread count at 9 and clears after markSectionChecked', () => {
    const items = Array.from({ length: 12 }, (_, i) => ({
      date: `2026-01-0${(i % 9) + 1}T00:00:00Z`,
    }));

    expect(getUnreadCount('notes', items)).toBe(9);

    markSectionChecked('notes');
    expect(dispatched).toContain(NOTIFICATIONS_UPDATED_EVENT);
    expect(getUnreadCount('notes', items)).toBe(0);
  });

  test('counts items added after lastCheckedNotes', () => {
    markSectionChecked('notes');
    const futureItem = { date: new Date(Date.now() + 60_000).toISOString() };
    const pastItem = { date: '2020-01-01T00:00:00Z' };

    expect(getUnreadCount('notes', [pastItem, futureItem])).toBe(1);
  });
});
