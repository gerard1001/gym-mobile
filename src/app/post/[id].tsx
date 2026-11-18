import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useLocalSearchParams } from 'expo-router';
import { Linking, Pressable, RefreshControl, View } from 'react-native';
import { ErrorBox, Loading, Screen, Text } from '@/components/ui';
import { defineStrings, useStrings } from '@/i18n';
import { errorMessage } from '@/lib/api';
import { mediaUrl } from '@/lib/config';
import { instantDate } from '@/lib/format';
import { usePost } from '@/lib/queries';
import { radius, spacing, useColors } from '@/theme';

const S = defineStrings({
  en: { video: 'Watch the video', membersOnly: 'For members' },
  fr: { video: 'Voir la vidéo', membersOnly: 'Réservé aux membres' },
  rw: { video: 'Reba videwo', membersOnly: 'Ku banyamuryango' },
});

/** Photos placed inside the article (src is made for this reader). */
function contentImages(html: string): string[] {
  return [...html.matchAll(/<img\b[^>]*?\ssrc="([^"]+)"/gi)].map((m) => m[1].replace(/&amp;/g, '&'));
}

/** YouTube / Vimeo videos in the article, as links to open in their app or the browser. */
function contentVideos(html: string): string[] {
  return [...html.matchAll(/data-video="(youtube|vimeo):([\w-]+)"/g)].map(([, site, id]) =>
    site === 'youtube' ? `https://www.youtube.com/watch?v=${id}` : `https://vimeo.com/${id}`,
  );
}

/** One gym post in full. The app shows the plain text the server prepares; photos and videos follow it. */
export default function Post() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const post = usePost(id);
  const s = useStrings(S);
  const c = useColors();

  if (post.isPending) return <Loading />;
  if (post.error) {
    return (
      <Screen edges={['bottom']}>
        <ErrorBox message={errorMessage(post.error)} onRetry={() => void post.refetch()} />
      </Screen>
    );
  }
  const p = post.data;
  const photos = [...new Set([...contentImages(p.content), ...p.images.map((i) => i.url)])].filter((u) => u !== p.cover?.url);
  const videos = contentVideos(p.content);

  return (
    <Screen edges={['bottom']} refreshControl={<RefreshControl refreshing={post.isRefetching} onRefresh={() => void post.refetch()} />}>
      {p.cover ? <Image source={{ uri: mediaUrl(p.cover.url) }} style={{ height: 200, borderRadius: radius.md }} contentFit="cover" /> : null}
      <View style={{ gap: spacing.xs }}>
        <Text variant="title">{p.title}</Text>
        <Text variant="small" muted>
          {instantDate(p.publishAt ?? p.createdAt)}
          {p.visibility === 'MEMBERS' ? ` · ${s.membersOnly}` : ''}
        </Text>
      </View>
      {p.text
        .split(/\n{2,}/)
        .map((para) => para.trim())
        .filter(Boolean)
        .map((para, i) => (
          <Text key={i} selectable>
            {para}
          </Text>
        ))}
      {photos.map((u) => (
        <Image key={u} source={{ uri: mediaUrl(u) }} style={{ width: '100%', aspectRatio: 4 / 3, borderRadius: radius.md }} contentFit="cover" />
      ))}
      {videos.map((u) => (
        <Pressable
          key={u}
          accessibilityRole="link"
          onPress={() => void Linking.openURL(u)}
          style={({ pressed }) => ({
            flexDirection: 'row',
            alignItems: 'center',
            gap: spacing.sm,
            padding: spacing.md,
            minHeight: 48,
            borderRadius: radius.md,
            backgroundColor: c.surfaceMuted,
            opacity: pressed ? 0.7 : 1,
          })}
        >
          <Ionicons name="play-circle" size={24} color={c.primary} />
          <Text variant="label" style={{ color: c.primary }}>
            {s.video}
          </Text>
        </Pressable>
      ))}
    </Screen>
  );
}
