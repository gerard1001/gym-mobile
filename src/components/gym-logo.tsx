import { Image } from 'expo-image';
import { useState } from 'react';
import { View } from 'react-native';
import { Text } from '@/components/ui';
import { reachableUrl } from '@/lib/config';
import { useColors } from '@/theme';

type Gym = { name: string; logoUrl?: string | null; brandColor?: string | null };

/** The gym's logo, or its first letter on its brand colour when there is no logo or it can't load. */
export function GymLogo({ gym, size, radius }: { gym: Gym; size: number; radius?: number }) {
  const c = useColors();
  const [failed, setFailed] = useState<string | null>(null);
  const box = { width: size, height: size, borderRadius: radius ?? size / 4 };
  const uri = gym.logoUrl ? reachableUrl(gym.logoUrl) : null;
  if (uri && failed !== uri) {
    return (
      <Image
        source={{ uri }}
        style={box}
        contentFit="cover"
        accessibilityIgnoresInvertColors
        onError={() => setFailed(uri)}
      />
    );
  }
  return (
    <View style={[box, { backgroundColor: gym.brandColor ?? c.primary, alignItems: 'center', justifyContent: 'center' }]}>
      <Text variant="label" style={{ color: '#fff', fontSize: size * 0.5, lineHeight: size * 0.6 }}>
        {gym.name.slice(0, 1).toUpperCase()}
      </Text>
    </View>
  );
}
