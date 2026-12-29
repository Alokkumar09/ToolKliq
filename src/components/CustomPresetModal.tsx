import React, { useCallback, useEffect, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '../hooks/useApp';
import type { ExamPreset, ImageOutputFormat, PresetCategory } from '../types';

interface CustomPresetModalProps {
  visible: boolean;
  editingPreset?: ExamPreset | null;
  onClose: () => void;
}

const CATEGORIES: ReadonlyArray<{ key: PresetCategory; label: string }> = [
  { key: 'photo', label: 'Photo' },
  { key: 'signature', label: 'Signature' },
  { key: 'passport', label: 'Passport' },
  { key: 'thumb', label: 'Thumb' },
];

const FORMATS: readonly ImageOutputFormat[] = ['JPEG', 'PNG', 'WEBP', 'BMP', 'ICO'];

export const CustomPresetModal: React.FC<CustomPresetModalProps> = React.memo(
  ({ visible, editingPreset, onClose }) => {
    const insets = useSafeAreaInsets();
    const { theme, saveCustomPreset, deleteCustomPreset, showToast } = useApp();

    const [name, setName] = useState('');
    const [authority, setAuthority] = useState('');
    const [category, setCategory] = useState<PresetCategory>('photo');
    const [minKB, setMinKB] = useState('20');
    const [maxKB, setMaxKB] = useState('50');
    const [widthPx, setWidthPx] = useState('200');
    const [heightPx, setHeightPx] = useState('230');
    const [format, setFormat] = useState<ImageOutputFormat>('JPEG');
    const [requiresStamp, setRequiresStamp] = useState(false);

    useEffect(() => {
      if (!visible) {
        return;
      }
      if (editingPreset) {
        setName(editingPreset.name);
        setAuthority(editingPreset.authority);
        setCategory(editingPreset.category);
        setMinKB(String(editingPreset.minKB));
        setMaxKB(String(editingPreset.maxKB));
        setWidthPx(String(editingPreset.widthPx));
        setHeightPx(String(editingPreset.heightPx));
        setFormat(editingPreset.format);
        setRequiresStamp(Boolean(editingPreset.requiresStamp));
      } else {
        setName('');
        setAuthority('');
        setCategory('photo');
        setMinKB('20');
        setMaxKB('50');
        setWidthPx('200');
        setHeightPx('230');
        setFormat('JPEG');
        setRequiresStamp(false);
      }
    }, [editingPreset, visible]);

    const handleSave = useCallback(() => {
      const cleanName = name.trim();
      if (!cleanName) {
        showToast('Please enter a name (like SSC 2027 Photo).', 'error');
        return;
      }
      const loKB = parseFloat(minKB) || 0;
      const hiKB = parseFloat(maxKB) || 0;
      const w = Math.round(parseFloat(widthPx) || 0);
      const h = Math.round(parseFloat(heightPx) || 0);
      if (loKB < 0 || hiKB <= 0 || loKB > hiKB) {
        showToast('Please check the KB size (Max should be bigger than Min).', 'error');
        return;
      }
      if (w < 24 || h < 24) {
        showToast('Width and height need to be at least 24 px.', 'error');
        return;
      }

      const id =
        editingPreset?.isCustom && editingPreset.id
          ? editingPreset.id
          : `custom_${Date.now()}`;
      const preset: ExamPreset = {
        id,
        name: cleanName,
        shortName: cleanName.slice(0, 16),
        authority: authority.trim() || 'Custom Exam Spec',
        category,
        minKB: loKB,
        maxKB: hiKB,
        widthPx: w,
        heightPx: h,
        format,
        requiresStamp,
        description: `Custom preset (${loKB}–${hiKB} KB, ${w}×${h} px)`,
        tags: [cleanName.toLowerCase(), authority.trim().toLowerCase(), category, 'custom'].filter(
          Boolean,
        ),
        aspectHint: `${w} × ${h} px`,
        isCustom: true,
      };
      saveCustomPreset(preset);
      onClose();
    }, [
      authority,
      category,
      editingPreset,
      format,
      heightPx,
      maxKB,
      minKB,
      name,
      onClose,
      requiresStamp,
      saveCustomPreset,
      showToast,
      widthPx,
    ]);

    const handleDelete = useCallback(() => {
      if (editingPreset?.isCustom) {
        deleteCustomPreset(editingPreset.id);
        onClose();
      }
    }, [deleteCustomPreset, editingPreset, onClose]);

    if (!visible) {
      return null;
    }

    return (
      <Modal
        visible
        transparent
        animationType="slide"
        onRequestClose={onClose}
        statusBarTranslucent>
        <View style={[styles.backdrop, { backgroundColor: theme.colors.overlay }]}>
          <Pressable style={styles.dismissArea} onPress={onClose} />
          <View
            style={[
              styles.sheet,
              {
                backgroundColor: theme.colors.surface,
                borderColor: theme.colors.border,
                paddingBottom: Math.max(18, insets.bottom + 14),
              },
            ]}>
            <View style={[styles.handle, { backgroundColor: theme.colors.border }]} />

            <Text style={[styles.title, { color: theme.colors.text }]}>
              {editingPreset?.isCustom ? 'Edit My Size' : 'Add Your Own Size'}
            </Text>
            <Text style={[styles.subtitle, { color: theme.colors.textMuted }]}>
              Saved on your phone for any new exam form rule
            </Text>

            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.form}>
              <View>
                <Text style={[styles.label, { color: theme.colors.textMuted }]}>NAME</Text>
                <TextInput
                  value={name}
                  onChangeText={setName}
                  placeholder="e.g. SSC CGL 2027 Photo"
                  placeholderTextColor={theme.colors.textMuted}
                  style={[
                    styles.input,
                    {
                      backgroundColor: theme.colors.surfaceMuted,
                      borderColor: theme.colors.border,
                      color: theme.colors.text,
                    },
                  ]}
                />
              </View>

              <View>
                <Text style={[styles.label, { color: theme.colors.textMuted }]}>
                  EXAM NAME (OPTIONAL)
                </Text>
                <TextInput
                  value={authority}
                  onChangeText={setAuthority}
                  placeholder="e.g. NTA / State PSC / SSC"
                  placeholderTextColor={theme.colors.textMuted}
                  style={[
                    styles.input,
                    {
                      backgroundColor: theme.colors.surfaceMuted,
                      borderColor: theme.colors.border,
                      color: theme.colors.text,
                    },
                  ]}
                />
              </View>

              <View>
                <Text style={[styles.label, { color: theme.colors.textMuted }]}>TYPE</Text>
                <View style={styles.chipRow}>
                  {CATEGORIES.map(item => {
                    const active = category === item.key;
                    return (
                      <Pressable
                        key={item.key}
                        onPress={() => setCategory(item.key)}
                        style={[
                          styles.chip,
                          {
                            backgroundColor: active
                              ? theme.colors.primary
                              : theme.colors.surfaceMuted,
                            borderColor: active ? theme.colors.primary : theme.colors.border,
                          },
                        ]}>
                        <Text
                          style={[
                            styles.chipText,
                            {
                              color: active
                                ? theme.colors.primaryText
                                : theme.colors.textSecondary,
                            },
                          ]}>
                          {item.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              <View style={styles.twoCol}>
                <View style={styles.col}>
                  <Text style={[styles.label, { color: theme.colors.textMuted }]}>MIN KB</Text>
                  <TextInput
                    value={minKB}
                    onChangeText={setMinKB}
                    keyboardType="numeric"
                    style={[
                      styles.input,
                      {
                        backgroundColor: theme.colors.surfaceMuted,
                        borderColor: theme.colors.border,
                        color: theme.colors.text,
                      },
                    ]}
                  />
                </View>
                <View style={styles.col}>
                  <Text style={[styles.label, { color: theme.colors.textMuted }]}>MAX KB</Text>
                  <TextInput
                    value={maxKB}
                    onChangeText={setMaxKB}
                    keyboardType="numeric"
                    style={[
                      styles.input,
                      {
                        backgroundColor: theme.colors.surfaceMuted,
                        borderColor: theme.colors.border,
                        color: theme.colors.text,
                      },
                    ]}
                  />
                </View>
              </View>

              <View style={styles.twoCol}>
                <View style={styles.col}>
                  <Text style={[styles.label, { color: theme.colors.textMuted }]}>WIDTH (PX)</Text>
                  <TextInput
                    value={widthPx}
                    onChangeText={setWidthPx}
                    keyboardType="numeric"
                    style={[
                      styles.input,
                      {
                        backgroundColor: theme.colors.surfaceMuted,
                        borderColor: theme.colors.border,
                        color: theme.colors.text,
                      },
                    ]}
                  />
                </View>
                <View style={styles.col}>
                  <Text style={[styles.label, { color: theme.colors.textMuted }]}>
                    HEIGHT (PX)
                  </Text>
                  <TextInput
                    value={heightPx}
                    onChangeText={setHeightPx}
                    keyboardType="numeric"
                    style={[
                      styles.input,
                      {
                        backgroundColor: theme.colors.surfaceMuted,
                        borderColor: theme.colors.border,
                        color: theme.colors.text,
                      },
                    ]}
                  />
                </View>
              </View>

              <View>
                <Text style={[styles.label, { color: theme.colors.textMuted }]}>FORMAT</Text>
                <View style={styles.chipRow}>
                  {FORMATS.map(fmt => {
                    const active = format === fmt;
                    return (
                      <Pressable
                        key={fmt}
                        onPress={() => setFormat(fmt)}
                        style={[
                          styles.chip,
                          {
                            backgroundColor: active
                              ? theme.colors.primary
                              : theme.colors.surfaceMuted,
                            borderColor: active ? theme.colors.primary : theme.colors.border,
                          },
                        ]}>
                        <Text
                          style={[
                            styles.chipText,
                            {
                              color: active
                                ? theme.colors.primaryText
                                : theme.colors.textSecondary,
                            },
                          ]}>
                          {fmt}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              <View style={styles.switchRow}>
                <Text style={[styles.switchLabel, { color: theme.colors.text }]}>
                  Add Name & Date strip below photo
                </Text>
                <Switch
                  value={requiresStamp}
                  onValueChange={setRequiresStamp}
                  trackColor={{ false: theme.colors.border, true: theme.colors.primary }}
                  thumbColor="#FFFFFF"
                />
              </View>
            </ScrollView>

            <View style={styles.actions}>
              <Pressable
                onPress={handleSave}
                style={({ pressed }) => [
                  styles.saveBtn,
                  {
                    backgroundColor: pressed ? theme.colors.primaryPressed : theme.colors.primary,
                  },
                ]}>
                <Text style={[styles.saveBtnText, { color: theme.colors.primaryText }]}>
                  Save Size
                </Text>
              </Pressable>

              <View style={styles.secondaryRow}>
                {editingPreset?.isCustom ? (
                  <Pressable
                    onPress={handleDelete}
                    style={[
                      styles.secondaryBtn,
                      {
                        backgroundColor: theme.colors.dangerSoft,
                        borderColor: theme.colors.danger,
                      },
                    ]}>
                    <Text style={[styles.secondaryBtnText, { color: theme.colors.danger }]}>
                      Delete
                    </Text>
                  </Pressable>
                ) : null}
                <Pressable
                  onPress={onClose}
                  style={[
                    styles.secondaryBtn,
                    {
                      backgroundColor: theme.colors.surfaceMuted,
                      borderColor: theme.colors.border,
                    },
                  ]}>
                  <Text style={[styles.secondaryBtnText, { color: theme.colors.text }]}>
                    Cancel
                  </Text>
                </Pressable>
              </View>
            </View>
          </View>
        </View>
      </Modal>
    );
  },
);

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  dismissArea: {
    flex: 1,
  },
  sheet: {
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    borderTopWidth: 1,
    maxHeight: '88%',
    paddingHorizontal: 18,
    paddingTop: 10,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 12,
  },
  title: {
    fontSize: 19,
    fontWeight: '800',
  },
  subtitle: {
    fontSize: 12,
    marginTop: 2,
    marginBottom: 12,
  },
  form: {
    gap: 12,
    paddingBottom: 12,
  },
  label: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.6,
    marginBottom: 5,
  },
  input: {
    height: 44,
    borderRadius: 11,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontSize: 14,
    fontWeight: '600',
  },
  twoCol: {
    flexDirection: 'row',
    gap: 10,
  },
  col: {
    flex: 1,
  },
  chipRow: {
    flexDirection: 'row',
    gap: 8,
    flexWrap: 'wrap',
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '700',
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  switchLabel: {
    fontSize: 13,
    fontWeight: '600',
  },
  actions: {
    gap: 8,
    paddingTop: 6,
  },
  saveBtn: {
    height: 50,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtnText: {
    fontSize: 15,
    fontWeight: '800',
  },
  secondaryRow: {
    flexDirection: 'row',
    gap: 8,
  },
  secondaryBtn: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
});
