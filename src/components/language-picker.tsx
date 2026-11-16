import { Pressable, StyleSheet, View } from 'react-native';
import { LANGUAGE_NAMES, LANGUAGES, useLanguage } from '@/i18n';
import { radius, spacing, TAP, useColors } from '@/theme';
import { Text } from './ui';

/** Three big buttons: English · Français · Kinyarwanda (each in its own language, so anyone finds theirs). */
export function LanguagePicker() {
  const { lang, setLang } = useLanguage();
  const c = useColors();
  return (
    <View style={{ flexDirection: 'row', gap: spacing.sm }} accessibilityRole="radiogroup">
      {LANGUAGES.map((l) => {
        const on = l === lang;
        return (
          <Pressable
            key={l}
            accessibilityRole="radio"
            accessibilityState={{ selected: on }}
            onPress={() => setLang(l)}
            style={[styles.option, { borderColor: on ? c.primary : c.border, backgroundColor: on ? c.primary : c.surface }]}
          >
            <Text variant="label" style={{ color: on ? c.onPrimary : c.text }} numberOfLines={1} adjustsFontSizeToFit>
              {LANGUAGE_NAMES[l]}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  option: { flex: 1, minHeight: TAP, borderRadius: radius.md, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.xs },
});
