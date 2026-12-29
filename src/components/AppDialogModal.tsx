import React, { useCallback } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { useApp } from '../hooks/useApp';
import type { ThemeTokens } from '../types';

export type DialogTone = 'success' | 'error' | 'warning' | 'info';

export interface AppDialogPayload {
  title: string;
  message: string;
  tone?: DialogTone;
  confirmText?: string;
  cancelText?: string;
  destructive?: boolean;
  onConfirm?: () => void;
  onCancel?: () => void;
}

const DialogIcon = React.memo<{ tone: DialogTone; color: string }>(({ tone, color }) => {
  switch (tone) {
    case 'success':
      return (
        <Svg width={28} height={28} viewBox="0 0 24 24" fill="none">
          <Path
            d="M5 12.5l4.5 4.5L19 7.5"
            stroke={color}
            strokeWidth={2.8}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </Svg>
      );
    case 'error':
      return (
        <Svg width={28} height={28} viewBox="0 0 24 24" fill="none">
          <Path
            d="M7 7l10 10M17 7L7 17"
            stroke={color}
            strokeWidth={2.8}
            strokeLinecap="round"
          />
        </Svg>
      );
    case 'warning':
      return (
        <Svg width={28} height={28} viewBox="0 0 24 24" fill="none">
          <Path
            d="M12 8v5.2"
            stroke={color}
            strokeWidth={2.8}
            strokeLinecap="round"
          />
          <Circle cx="12" cy="17" r="1.4" fill={color} />
        </Svg>
      );
    case 'info':
    default:
      return (
        <Svg width={28} height={28} viewBox="0 0 24 24" fill="none">
          <Circle cx="12" cy="7.5" r="1.4" fill={color} />
          <Path
            d="M12 11v6"
            stroke={color}
            strokeWidth={2.8}
            strokeLinecap="round"
          />
        </Svg>
      );
  }
});

function resolveTonePalette(tone: DialogTone, theme: ThemeTokens) {
  switch (tone) {
    case 'success':
      return { main: theme.colors.success, soft: theme.colors.successSoft };
    case 'error':
      return { main: theme.colors.danger, soft: theme.colors.dangerSoft };
    case 'warning':
      return { main: theme.colors.warning, soft: theme.colors.warningSoft };
    case 'info':
    default:
      return { main: theme.colors.primary, soft: theme.colors.primarySoft };
  }
}

export const AppDialogModal: React.FC = React.memo(() => {
  const { dialog, closeDialog, theme, t } = useApp();

  const handleCancel = useCallback(() => {
    const cb = dialog?.onCancel;
    closeDialog();
    cb?.();
  }, [closeDialog, dialog?.onCancel]);

  const handleConfirm = useCallback(() => {
    const cb = dialog?.onConfirm;
    closeDialog();
    cb?.();
  }, [closeDialog, dialog?.onConfirm]);

  if (!dialog) {
    return null;
  }

  const tone: DialogTone = dialog.tone ?? (dialog.destructive ? 'error' : 'info');
  const palette = resolveTonePalette(tone, theme);
  const showCancel = Boolean(dialog.cancelText);
  const confirmBg = dialog.destructive ? theme.colors.danger : theme.colors.primary;
  const confirmFg = '#FFFFFF';

  return (
    <Modal
      visible
      transparent
      animationType="fade"
      onRequestClose={handleCancel}
      statusBarTranslucent>
      <View style={[styles.backdrop, { backgroundColor: theme.colors.overlay }]}>
        <Pressable style={styles.dismissArea} onPress={handleCancel} />
        <View
          style={[
            styles.card,
            {
              backgroundColor: theme.colors.surface,
              borderColor: theme.colors.border,
            },
          ]}>
          <View style={[styles.iconRing, { backgroundColor: palette.soft }]}>
            <DialogIcon tone={tone} color={palette.main} />
          </View>

          <Text style={[styles.title, { color: theme.colors.text }]}>{dialog.title}</Text>
          <Text style={[styles.message, { color: theme.colors.textSecondary }]}>
            {dialog.message}
          </Text>

          <View style={styles.actions}>
            {showCancel ? (
              <Pressable
                onPress={handleCancel}
                style={({ pressed }) => [
                  styles.btn,
                  {
                    backgroundColor: pressed
                      ? theme.colors.surfaceElevated
                      : theme.colors.surfaceMuted,
                    borderColor: theme.colors.border,
                  },
                ]}>
                <Text style={[styles.btnText, { color: theme.colors.text }]}>
                  {dialog.cancelText}
                </Text>
              </Pressable>
            ) : null}

            <Pressable
              onPress={handleConfirm}
              style={({ pressed }) => [
                styles.btn,
                styles.primaryBtn,
                {
                  backgroundColor: confirmBg,
                  borderColor: confirmBg,
                  opacity: pressed ? 0.85 : 1,
                },
              ]}>
              <Text style={[styles.btnText, { color: confirmFg }]}>
                {dialog.confirmText ?? t.common.done}
              </Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
});

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 26,
  },
  dismissArea: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  card: {
    width: '100%',
    maxWidth: 360,
    borderRadius: 24,
    borderWidth: 1,
    paddingHorizontal: 22,
    paddingTop: 24,
    paddingBottom: 20,
    alignItems: 'center',
    elevation: 10,
    shadowColor: '#000000',
    shadowOpacity: 0.22,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
  },
  iconRing: {
    width: 58,
    height: 58,
    borderRadius: 29,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
    textAlign: 'center',
    letterSpacing: -0.2,
  },
  message: {
    fontSize: 13.5,
    lineHeight: 20,
    textAlign: 'center',
    marginTop: 8,
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
    width: '100%',
    marginTop: 22,
  },
  btn: {
    flex: 1,
    height: 46,
    borderRadius: 13,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtn: {
    elevation: 2,
  },
  btnText: {
    fontSize: 14,
    fontWeight: '800',
  },
});
