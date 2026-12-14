import { describe, expect, test, beforeEach, afterEach } from 'bun:test';
import {
  getNotes,
  getBytes,
  saveCustomNote,
  deleteCustomNote,
  saveCustomByte,
  deleteCustomByte,
  invalidateAllContentCaches,
} from '../src/lib/dataLoader';

const store = new Map<string, string>();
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

const originalFetch = globalThis.fetch;

describe('dataLoader offline fallback and custom content', () => {
  beforeEach(() => {
    store.clear();
    invalidateAllContentCaches();
    (globalThis as unknown as { window: unknown }).window = {
      localStorage: mockStorage,
      dispatchEvent: () => true,
    };
    (globalThis as unknown as { localStorage: unknown }).localStorage = mockStorage;
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith('/data/notes.json')) {
        return new Response(
          JSON.stringify([{ id: 'n1', topic: 'OS', title: 'Static Note' }]),
          { status: 200 },
        );
      }
      if (url.endsWith('/data/bytes.json')) {
        return new Response(
          JSON.stringify([{ id: 'b1', topic: 'OS', title: 'Static Byte', content: 'hi' }]),
          { status: 200 },
        );
      }
      return new Response('[]', { status: 200 });
    }) as typeof fetch;
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  test('merges static notes with custom local edits taking precedence', async () => {
    saveCustomNote({ id: 'n1', topic: 'OS', title: 'Edited Note', source: 'Local' });
    const notes = await getNotes();
    expect(notes).toHaveLength(1);
    expect(notes[0].title).toBe('Edited Note');

    deleteCustomNote('n1');
    const reverted = await getNotes();
    expect(reverted[0].title).toBe('Static Note');
  });

  test('normalizes videoUrls on bytes and supports custom byte CRUD', async () => {
    saveCustomByte({
      id: 'b2',
      topic: 'DB',
      title: 'Custom Byte',
      content: 'Body',
      videoUrl: 'https://www.youtube.com/embed/dQw4w9WgXcQ',
      source: 'Local',
    });
    const bytes = await getBytes();
    const custom = bytes.find(b => b.id === 'b2');
    expect(custom?.videoUrls).toEqual(['https://www.youtube.com/embed/dQw4w9WgXcQ']);

    deleteCustomByte('b2');
    const afterDelete = await getBytes();
    expect(afterDelete.find(b => b.id === 'b2')).toBeUndefined();
  });
});
