import { Ionicons } from '@expo/vector-icons';
import type { ComponentProps, ComponentRef, ReactElement, ReactNode } from 'react';
import { forwardRef } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text as RNText,
  TextInput,
  View,
  type RefreshControlProps,
  type StyleProp,
  type TextInputProps,
  type TextProps,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';
import { defineStrings, useStrings } from '@/i18n';
import { radius, spacing, TAP, type, useColors } from '@/theme';

const S = defineStrings({
  en: { retry: 'Try again', back: 'Back' },
  fr: { retry: 'Réessayer', back: 'Retour' },
  rw: { retry: 'Ongera ugerageze', back: 'Subira inyuma' },
});

type IconName = ComponentProps<typeof Ionicons>['name'];

export function Text({ variant = 'body', muted, style, ...rest }: TextProps & { variant?: keyof typeof type; muted?: boolean }) {
  const c = useColors();
  return <RNText {...rest} style={[type[variant], { color: muted ? c.textMuted : c.text }, style]} />;
}

/** Page wrapper: safe area, background, optional scroll + pull to refresh, keyboard aware. */
export function Screen({
  children,
  scroll = true,
  edges = ['top', 'bottom'],
  refreshControl,
  contentStyle,
}: {
  children: ReactNode;
  scroll?: boolean;
  edges?: Edge[];
  refreshControl?: ReactElement<RefreshControlProps>;
  contentStyle?: StyleProp<ViewStyle>;
}) {
  const c = useColors();
  const content = [styles.content, contentStyle];
  return (
    <SafeAreaView edges={edges} style={{ flex: 1, backgroundColor: c.background }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {scroll ? (
          <ScrollView contentContainerStyle={content} keyboardShouldPersistTaps="handled" refreshControl={refreshControl}>
            {children}
          </ScrollView>
        ) : (
          <View style={[{ flex: 1 }, content]}>{children}</View>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

type ButtonKind = 'primary' | 'pop' | 'secondary' | 'ghost' | 'danger';

export function Button({
  title,
  onPress,
  kind = 'primary',
  icon,
  loading,
  disabled,
  style,
}: {
  title: string;
  onPress?: () => void;
  kind?: ButtonKind;
  icon?: IconName;
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const c = useColors();
  const look: Record<ButtonKind, { bg: string; fg: string; border?: string }> = {
    primary: { bg: c.primary, fg: c.onPrimary },
    pop: { bg: c.pop, fg: c.onPop },
    secondary: { bg: c.surface, fg: c.primary, border: c.border },
    ghost: { bg: 'transparent', fg: c.primary },
    danger: { bg: c.surface, fg: c.danger, border: c.border },
  };
  const { bg, fg, border } = look[kind];
  const off = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!off, busy: !!loading }}
      onPress={onPress}
      disabled={off}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: bg, borderColor: border ?? bg, opacity: off ? 0.55 : pressed ? 0.85 : 1 },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <>
          {icon ? <Ionicons name={icon} size={20} color={fg} /> : null}
          <RNText style={[type.heading, { color: fg }]}>{title}</RNText>
        </>
      )}
    </Pressable>
  );
}

export const Field = forwardRef<ComponentRef<typeof TextInput>, TextInputProps & { label: string; error?: string; hint?: string }>(function Field(
  { label, error, hint, style, ...rest },
  ref,
) {
  const c = useColors();
  return (
    <View style={{ gap: spacing.xs }}>
      <Text variant="label">{label}</Text>
      <TextInput
        ref={ref}
        placeholderTextColor={c.textMuted}
        {...rest}
        style={[
          styles.input,
          type.heading,
          { color: c.text, backgroundColor: c.surface, borderColor: error ? c.danger : c.border },
          style,
        ]}
      />
      {error ? (
        <Text variant="small" style={{ color: c.danger }}>
          {error}
        </Text>
      ) : hint ? (
        <Text variant="small" muted>
          {hint}
        </Text>
      ) : null}
    </View>
  );
});

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const c = useColors();
  return <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.border }, style]}>{children}</View>;
}

/** An error with a way forward. */
export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  const c = useColors();
  const s = useStrings(S);
  return (
    <View style={[styles.card, { backgroundColor: c.dangerSoft, borderColor: c.dangerSoft, gap: spacing.sm }]}>
      <View style={{ flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start' }}>
        <Ionicons name="alert-circle" size={22} color={c.danger} />
        <Text style={{ flex: 1 }}>{message}</Text>
      </View>
      {onRetry ? <Button title={s.retry} kind="secondary" icon="refresh" onPress={onRetry} /> : null}
    </View>
  );
}

/** A small note (e.g. "Showing saved info, you're offline"). */
export function Notice({ icon = 'information-circle', children }: { icon?: IconName; children: ReactNode }) {
  const c = useColors();
  return (
    <View style={[styles.notice, { backgroundColor: c.surfaceMuted }]}>
      <Ionicons name={icon} size={18} color={c.textMuted} />
      <Text variant="small" muted style={{ flex: 1 }}>
        {children}
      </Text>
    </View>
  );
}

export function Loading() {
  const c = useColors();
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: c.background }}>
      <ActivityIndicator size="large" color={c.primary} />
    </View>
  );
}

/** A tappable list row with icon, label and chevron (48dp+). */
export function Row({ icon, label, detail, onPress, danger }: { icon: IconName; label: string; detail?: string; onPress?: () => void; danger?: boolean }) {
  const c = useColors();
  const fg = danger ? c.danger : c.text;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.row, { backgroundColor: pressed ? c.surfaceMuted : c.surface }]}
    >
      <Ionicons name={icon} size={22} color={danger ? c.danger : c.primary} />
      <View style={{ flex: 1 }}>
        <Text style={{ color: fg, fontWeight: '600' }}>{label}</Text>
        {detail ? (
          <Text variant="small" muted>
            {detail}
          </Text>
        ) : null}
      </View>
      {onPress && !danger ? <Ionicons name="chevron-forward" size={20} color={c.textMuted} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.md, gap: spacing.md, flexGrow: 1 },
  button: {
    minHeight: TAP + 4,
    borderRadius: radius.md,
    borderWidth: 1,
    paddingHorizontal: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  input: { minHeight: TAP + 4, borderWidth: 1.5, borderRadius: radius.md, paddingHorizontal: spacing.md },
  card: { borderRadius: radius.lg, borderWidth: 1, padding: spacing.md },
  notice: { flexDirection: 'row', gap: spacing.sm, alignItems: 'center', padding: spacing.sm, borderRadius: radius.sm },
  row: { minHeight: TAP + 8, flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
});

/**
 * A visible "‹ Back" pill for screens without a header. `color` = text on a coloured screen
 * (the door result): the pill then turns translucent white instead of grey.
 */
export function BackButton({ onPress, label, color }: { onPress: () => void; label?: string; color?: string }) {
  const c = useColors();
  const s = useStrings(S);
  const fg = color ?? c.text;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label ?? s.back}
      hitSlop={6}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        alignSelf: 'flex-start',
        gap: 2,
        minHeight: 40,
        paddingLeft: spacing.sm,
        paddingRight: spacing.md,
        borderRadius: 999,
        backgroundColor: color ? 'rgba(255,255,255,0.2)' : c.surfaceMuted,
        opacity: pressed ? 0.6 : 1,
      })}
    >
      <Ionicons name="chevron-back" size={20} color={fg} />
      <Text variant="label" style={{ color: fg }}>{label ?? s.back}</Text>
    </Pressable>
  );
}
