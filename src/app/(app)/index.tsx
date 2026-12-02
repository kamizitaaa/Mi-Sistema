import { useCallback, useEffect, useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { Dialog } from '@/components/dialog';
import { PrimaryButton } from '@/components/primary-button';
import { ScreenHero } from '@/components/screen-hero';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BottomTabInset, MaxContentWidth, Spacing, Typeface } from '@/constants/theme';
import { useAuth } from '@/context/auth-context';
import { useTheme } from '@/hooks/use-theme';
import { formatNoteDate, formatToday, getDisplayName, getGreeting } from '@/lib/format';
import {
  fetchNotes,
  friendlyMessage,
  loadNotesFast,
  saveNotesCache,
  type FetchResult,
  type Note,
} from '@/lib/notes-cache';
import { supabase } from '@/lib/supabase';

export default function NotesScreen() {
  const theme = useTheme();
  const { session } = useAuth();
  const [notes, setNotes] = useState<Note[]>([]);
  const [title, setTitle] = useState('');
  const [focused, setFocused] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [offline, setOffline] = useState(false);

  // Edit window
  const [editing, setEditing] = useState<Note | null>(null);
  const [draft, setDraft] = useState('');
  const [saving, setSaving] = useState(false);
  const [dialogError, setDialogError] = useState<string | null>(null);

  // Delete confirmation window
  const [deleting, setDeleting] = useState<Note | null>(null);
  const [removing, setRemoving] = useState(false);

  const name = getDisplayName(session?.user.email) || 'bienvenido';
  const today = useMemo(() => formatToday(), []);
  const greeting = useMemo(() => getGreeting(), []);

  const userId = session?.user.id ?? '';

  const showResult = useCallback((result: FetchResult) => {
    setOffline(result.offline);
    if (result.error) {
      setError(result.error);
    } else {
      setError(null);
      setNotes(result.notes);
    }
  }, []);

  const loadNotes = useCallback(() => fetchNotes(userId).then(showResult), [userId, showResult]);

  useEffect(() => {
    loadNotesFast(userId, showResult);
  }, [userId, showResult]);

  async function addNote() {
    const text = title.trim();
    if (!text) return;
    setError(null);
    // user_id is filled by the database (default auth.uid())
    const { error: insertError } = await supabase.from('notes').insert({ title: text });
    if (insertError) {
      setError(friendlyMessage(insertError.message));
      return;
    }
    setTitle('');
    loadNotes();
  }

  function openEdit(note: Note) {
    setEditing(note);
    setDraft(note.title);
    setDialogError(null);
  }

  async function saveEdit() {
    if (!editing) return;
    const text = draft.trim();
    if (!text) {
      setDialogError('La nota no puede estar vacía.');
      return;
    }

    setSaving(true);
    setDialogError(null);
    // .select() returns the changed rows, so we can tell when the database blocked the update.
    const { data, error: updateError } = await supabase
      .from('notes')
      .update({ title: text })
      .eq('id', editing.id)
      .select('id');
    setSaving(false);

    if (updateError) {
      setDialogError(friendlyMessage(updateError.message));
      return;
    }
    if (!data || data.length === 0) {
      setDialogError('No se pudo guardar. Falta correr el SQL de actualizar en Supabase.');
      return;
    }

    const updated = notes.map((note) => (note.id === editing.id ? { ...note, title: text } : note));
    setNotes(updated);
    saveNotesCache(userId, updated);
    setEditing(null);
  }

  async function confirmDelete() {
    if (!deleting) return;
    setRemoving(true);
    const { error: deleteError } = await supabase.from('notes').delete().eq('id', deleting.id);
    setRemoving(false);

    if (deleteError) {
      setError(friendlyMessage(deleteError.message));
    } else {
      const remaining = notes.filter((note) => note.id !== deleting.id);
      setNotes(remaining);
      saveNotesCache(userId, remaining);
    }
    setDeleting(null);
  }

  const counter = notes.length === 1 ? '1 nota guardada' : `${notes.length} notas guardadas`;

  const header = (
    <View>
      <ScreenHero intro={`${greeting},`} title={name} detail={today} />

      <View style={styles.column}>
        <View
          style={[
            styles.composer,
            { backgroundColor: theme.backgroundElement, borderColor: focused ? theme.action : 'transparent' },
          ]}>
          <TextInput
            style={[styles.input, { color: theme.text }]}
            placeholder="¿Qué quieres recordar?"
            placeholderTextColor={theme.textSecondary}
            value={title}
            onChangeText={setTitle}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            onSubmitEditing={addNote}
            returnKeyType="done"
          />
          <PrimaryButton label="Guardar" onPress={addNote} style={styles.saveButton} />
        </View>

        {error && (
          <ThemedText type="small" style={{ color: theme.danger }}>
            {error}
          </ThemedText>
        )}

        {offline && (
          <View style={[styles.offlineBanner, { backgroundColor: theme.backgroundSelected }]}>
            <ThemedText type="small">Sin conexión. Mostrando tus últimas notas guardadas.</ThemedText>
          </View>
        )}

        <View style={[styles.counter, { backgroundColor: theme.accent }]}>
          <ThemedText type="smallBold" style={{ color: theme.onAccent }}>
            {counter}
          </ThemedText>
        </View>
      </View>
    </View>
  );

  return (
    <ThemedView style={styles.container}>
      <FlatList
        data={notes}
        keyExtractor={(note) => note.id}
        ListHeaderComponent={header}
        contentContainerStyle={{ paddingBottom: BottomTabInset + Spacing.five }}
        ListEmptyComponent={
          <View style={styles.column}>
            <ThemedText themeColor="textSecondary">
              Aquí aparecerán tus notas. Escribe la primera arriba y toca Guardar.
            </ThemedText>
          </View>
        }
        renderItem={({ item }) => {
          const when = formatNoteDate(item.created_at);
          return (
            <View style={styles.column}>
              <View style={[styles.note, { backgroundColor: theme.backgroundElement }]}>
                <View
                  style={[styles.marker, { backgroundColor: when === 'hoy' ? theme.accent : theme.backgroundSelected }]}
                />
                <View style={styles.noteBody}>
                  <ThemedText style={styles.noteTitle}>{item.title}</ThemedText>
                  <ThemedText type="small" themeColor="textSecondary">
                    {when}
                  </ThemedText>
                </View>
                <View style={styles.actions}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Editar nota ${item.title}`}
                    onPress={() => openEdit(item)}
                    hitSlop={8}>
                    <ThemedText type="smallBold" style={{ color: theme.action }}>
                      Editar
                    </ThemedText>
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Eliminar nota ${item.title}`}
                    onPress={() => setDeleting(item)}
                    hitSlop={8}>
                    <ThemedText type="smallBold" style={{ color: theme.danger }}>
                      Eliminar
                    </ThemedText>
                  </Pressable>
                </View>
              </View>
            </View>
          );
        }}
      />

      <Dialog
        visible={editing !== null}
        title="Editar nota"
        confirmLabel="Guardar"
        busy={saving}
        onConfirm={saveEdit}
        onCancel={() => setEditing(null)}>
        <TextInput
          accessibilityLabel="Texto de la nota"
          autoFocus
          style={[
            styles.editInput,
            { backgroundColor: theme.background, color: theme.text, borderColor: theme.backgroundSelected },
          ]}
          value={draft}
          onChangeText={setDraft}
          onSubmitEditing={saveEdit}
          returnKeyType="done"
        />
        {dialogError && (
          <ThemedText type="small" style={{ color: theme.danger }}>
            {dialogError}
          </ThemedText>
        )}
      </Dialog>

      <Dialog
        visible={deleting !== null}
        title="¿Eliminar esta nota?"
        message={deleting ? `"${deleting.title}" se borrará y no se puede recuperar.` : undefined}
        confirmLabel="Sí, eliminar"
        danger
        busy={removing}
        onConfirm={confirmDelete}
        onCancel={() => setDeleting(null)}
      />
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  column: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: Spacing.three,
    gap: Spacing.three,
    marginBottom: Spacing.two,
  },
  composer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    padding: Spacing.two,
    paddingLeft: Spacing.three,
    borderRadius: 20,
    borderWidth: 2,
    marginTop: -32,
    boxShadow: '0 8px 24px rgba(11, 31, 58, 0.18)',
  },
  input: { flex: 1, fontFamily: Typeface.medium, fontSize: 16, paddingVertical: 12, outlineStyle: 'none' as never },
  saveButton: { minHeight: 46, paddingVertical: 10, paddingHorizontal: Spacing.three, borderRadius: 14 },
  offlineBanner: { borderRadius: Spacing.three, paddingHorizontal: Spacing.three, paddingVertical: Spacing.two },
  counter: { alignSelf: 'flex-start', borderRadius: 999, paddingHorizontal: 14, paddingVertical: 6 },
  note: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    borderRadius: 16,
    paddingVertical: Spacing.three,
    paddingRight: Spacing.three,
    overflow: 'hidden',
  },
  marker: { width: 6, alignSelf: 'stretch', marginVertical: -Spacing.three, borderRadius: 0 },
  noteBody: { flex: 1, gap: 2 },
  noteTitle: { fontFamily: Typeface.semibold },
  actions: { alignItems: 'flex-end', gap: Spacing.one },
  editInput: {
    borderWidth: 2,
    borderRadius: Spacing.three,
    paddingHorizontal: Spacing.three,
    paddingVertical: 12,
    fontSize: 16,
    fontFamily: Typeface.medium,
    outlineStyle: 'none' as never,
  },
});
