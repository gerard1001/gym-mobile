import { Ionicons } from '@expo/vector-icons';
import { View } from 'react-native';
import { useLanguage } from '@/i18n';
import { STATUS_TONE, statusLabel, type StatusTone } from '@/lib/format';
import type { MembershipStatus } from '@/shared';
import { radius, spacing, useColors, type Colors } from '@/theme';
import { Text } from './ui';

export function toneColors(tone: StatusTone, c: Colors) {
  switch (tone) {
    case 'good':
      return { fg: c.success, bg: c.successSoft, icon: 'checkmark-circle' as const };
    case 'warn':
      return { fg: c.warning, bg: c.warningSoft, icon: 'time' as const };
    case 'bad':
      return { fg: c.danger, bg: c.dangerSoft, icon: 'close-circle' as const };
    default:
      return { fg: c.textMuted, bg: c.surfaceMuted, icon: 'pause-circle' as const };
  }
}

/** Small pill: "Active", "Expired", … (colour + icon + word, never colour alone). */
export function StatusBadge({ status }: { status: MembershipStatus }) {
  const c = useColors();
  useLanguage(); // re-render on language change
  const label = statusLabel(status);
  const tone = STATUS_TONE[status];
  const t = toneColors(tone, c);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: t.bg, paddingHorizontal: spacing.sm, paddingVertical: 4, borderRadius: radius.sm, alignSelf: 'flex-start' }}>
      <Ionicons name={t.icon} size={16} color={t.fg} />
      <Text variant="label" style={{ color: t.fg }}>
        {label}
      </Text>
    </View>
  );
}
