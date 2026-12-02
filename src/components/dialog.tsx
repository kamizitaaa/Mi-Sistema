import type { PropsWithChildren } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, View } from 'react-native';

import { PrimaryButton } from '@/components/primary-button';
import { ThemedText } from '@/components/themed-text';
import { Spacing, Typeface } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type DialogProps = PropsWithChildren<{
  visible: boolean;
  title: string;
  message?: string;
  confirmLabel: string;
  cancelLabel?: string;
  /** Red confirm button, for actions that cannot be undone. */
  danger?: boolean;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}>;

/**
 * Pop-up window with Cancel and Confirm buttons.
 * Alert.alert does not work on the web, so we use our own Modal for every platform.
 */
export function Dialog({
  visible,
  title,
  message,
  confirmLabel,
  cancelLabel = 'Cancelar',
  danger,
  busy,
  onConfirm,
  onCancel,
  children,
}: DialogProps) {
  const theme = useTheme();

  return (
    <Modal transparent animationType="fade" visible={visible} onRequestClose={onCancel}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.center}>
        <Pressable
          accessible={false}
          style={[StyleSheet.absoluteFill, styles.backdrop]}
          onPress={busy ? undefined : onCancel}
        />

        <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
          <ThemedText style={styles.title}>{title}</ThemedText>
          {message ? <ThemedText themeColor="textSecondary">{message}</ThemedText> : null}
          {children}

          <View style={styles.buttons}>
            <Pressable
              accessibilityRole="button"
              disabled={busy}
              onPress={onCancel}
              style={({ pressed }) => [
                styles.cancel,
                { borderColor: theme.backgroundSelected },
                pressed && styles.pressed,
              ]}>
              <ThemedText style={styles.cancelText}>{cancelLabel}</ThemedText>
            </Pressable>

            <PrimaryButton
              label={confirmLabel}
              busy={busy}
              onPress={onConfirm}
              style={[styles.confirm, danger && { backgroundColor: theme.danger }]}
            />
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: Spacing.three },
  backdrop: { backgroundColor: 'rgba(11, 31, 58, 0.55)' },
  card: {
    width: '100%',
    maxWidth: 420,
    borderRadius: 24,
    padding: Spacing.four,
    gap: Spacing.three,
  },
  title: { fontFamily: Typeface.extrabold, fontSize: 22, lineHeight: 28 },
  buttons: { flexDirection: 'row', gap: Spacing.two, marginTop: Spacing.two },
  cancel: {
    flex: 1,
    minHeight: 52,
    borderRadius: Spacing.three,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelText: { fontFamily: Typeface.semibold },
  confirm: { flex: 1, paddingHorizontal: Spacing.three },
  pressed: { opacity: 0.7 },
});
