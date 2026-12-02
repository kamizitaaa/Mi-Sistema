import AsyncStorage from '@react-native-async-storage/async-storage';

import { supabase } from '@/lib/supabase';

export type Note = { id: string; title: string; created_at: string };

export type FetchResult = {
  notes: Note[];
  /** true when the notes come from the saved copy because there is no connection */
  offline: boolean;
  error: string | null;
};

const cacheKey = (userId: string) => `notes-cache:${userId}`;

async function readCache(userId: string): Promise<Note[] | null> {
  try {
    const saved = await AsyncStorage.getItem(cacheKey(userId));
    return saved ? (JSON.parse(saved) as Note[]) : null;
  } catch {
    return null;
  }
}

/** Saves the latest list on the device, so it can be shown without internet. */
export async function saveNotesCache(userId: string, notes: Note[]) {
  try {
    await AsyncStorage.setItem(cacheKey(userId), JSON.stringify(notes));
  } catch {
    // Saving the copy is a bonus. If it fails, the app still works.
  }
}

/** Loads the notes from Supabase. Without connection, it uses the last saved copy. */
export async function fetchNotes(userId: string): Promise<FetchResult> {
  const { data, error } = await supabase
    .from('notes')
    .select('id, title, created_at')
    .order('created_at', { ascending: false });

  if (!error) {
    const notes = data ?? [];
    await saveNotesCache(userId, notes);
    return { notes, offline: false, error: null };
  }

  // A network failure has no database error code. Real database errors do.
  const isNetworkError = !error.code;
  const cached = isNetworkError ? await readCache(userId) : null;
  if (cached) return { notes: cached, offline: true, error: null };

  return { notes: [], offline: false, error: friendlyMessage(error.message) };
}

/** Turns the browser's "Failed to fetch" into a message the user understands. */
export function friendlyMessage(message: string): string {
  return /failed to fetch|network request failed/i.test(message)
    ? 'Sin conexión. Inténtalo de nuevo cuando tengas internet.'
    : message;
}

/**
 * Opens the notes screen quickly: shows the saved copy right away, then replaces it
 * with the fresh list from Supabase (or keeps the copy and marks it offline).
 * Without internet, Supabase retries a few times before giving up, so waiting for it would feel slow.
 */
export async function loadNotesFast(userId: string, onResult: (result: FetchResult) => void) {
  let finished = false;

  readCache(userId).then((cached) => {
    if (cached && !finished) onResult({ notes: cached, offline: false, error: null });
  });

  const result = await fetchNotes(userId);
  finished = true;
  onResult(result);
}
