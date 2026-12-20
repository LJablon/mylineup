// Plays an operator's wave video: MP4/HLS through expo-video, YouTube/Vimeo through an embed.
import { Image } from 'expo-image';
import { useEvent } from 'expo';
import { useVideoPlayer, VideoView } from 'expo-video';
import { createElement, useEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { WebView } from 'react-native-webview';
import type { Media } from '../lib/types';
import { BUNDLED_VIDEOS } from './bundledVideos';
import { colors, fonts } from './theme';

// YouTube refuses to play (error 153) unless the embedding app identifies itself as https://<app id>.
const APP_REFERER = 'https://com.mylineup.app';

export function embedUrl(media: Media, autoplay: boolean) {
  const url = new URL(media.embedUrl!);
  url.searchParams.set('autoplay', autoplay ? '1' : '0');
  url.searchParams.set('playsinline', '1');
  url.searchParams.set('loop', '1');
  if (media.kind === 'youtube') {
    url.hostname = 'www.youtube-nocookie.com';
    url.searchParams.set('mute', '1');
    url.searchParams.set('playlist', media.videoId!);
    url.searchParams.set('rel', '0');
  } else {
    url.searchParams.set('muted', '1');
    url.searchParams.set('autopause', '0');
  }
  return url.href;
}

interface Props {
  media?: Media;
  poster?: number | string;
  autoplay?: boolean;
  mirrored?: boolean;
  height?: number;
  label: string;
}

/** Shows the poster with a play button until tapped (or plays immediately when autoplay is set). */
export function WaveVideo({ media, poster, autoplay = false, mirrored = false, height = 200, label }: Props) {
  const [started, setStarted] = useState(autoplay);
  const box = [styles.box, { height }];
  if (!media || !started) {
    return (
      <View style={box}>
        {poster != null ? (
          <Image
            source={typeof poster === 'string' ? { uri: poster } : poster}
            style={[StyleSheet.absoluteFill, mirrored && { transform: [{ scaleX: -1 }] }]}
            contentFit="cover"
            accessibilityLabel={label}
          />
        ) : null}
        {media ? (
          <Pressable accessibilityRole="button" accessibilityLabel="Play wave video" onPress={() => setStarted(true)} style={styles.play}>
            <Text style={styles.playIcon}>▶</Text>
          </Pressable>
        ) : (
          <Text style={styles.unavailable}>Wave video coming soon</Text>
        )}
      </View>
    );
  }
  if (media.kind === 'mp4' || media.kind === 'hls') return <NativeVideo media={media} mirrored={mirrored} height={height} />;
  const uri = embedUrl(media, true);
  return (
    <View style={box}>
      {Platform.OS === 'web' ? (
        createElement('iframe', {
          src: uri,
          title: label,
          allow: 'autoplay; fullscreen; picture-in-picture; encrypted-media',
          style: { border: 0, width: '100%', height: '100%' },
        })
      ) : (
        <WebView
          source={{ uri, headers: { Referer: APP_REFERER } }}
          // The box centers its children, which would collapse the player to zero width.
          containerStyle={styles.embed}
          style={{ backgroundColor: 'black' }}
          allowsInlineMediaPlayback
          mediaPlaybackRequiresUserAction={false}
          allowsFullscreenVideo
        />
      )}
    </View>
  );
}

function NativeVideo({ media, mirrored, height }: { media: Media; mirrored: boolean; height: number }) {
  const player = useVideoPlayer(
    (media.bundledClip && BUNDLED_VIDEOS[media.bundledClip]) ?? (media.kind === 'hls' ? { uri: media.videoUrl!, contentType: 'hls' } : { uri: media.videoUrl! }),
    (p) => {
      p.muted = true;
      p.loop = true;
      p.play();
    },
  );
  // Start again once the view is attached: on web, play() inside the setup callback runs before the <video> exists.
  useEffect(() => {
    player.play();
  }, [player]);
  const { isPlaying } = useEvent(player, 'playingChange', { isPlaying: player.playing });
  const { muted } = useEvent(player, 'mutedChange', { muted: player.muted });
  return (
    <View style={[styles.box, { height }]}>
      {/* Mirrored previews flip the picture only, so controls are drawn separately and stay readable. */}
      <View style={[StyleSheet.absoluteFill, mirrored && { transform: [{ scaleX: -1 }] }]} testID={mirrored ? 'mirrored-video' : undefined}>
        <VideoView player={player} style={StyleSheet.absoluteFill} contentFit="cover" nativeControls={!mirrored} surfaceType="textureView" />
      </View>
      {mirrored ? (
        <View style={styles.controls}>
          <Pressable accessibilityRole="button" accessibilityLabel={isPlaying ? 'Pause video' : 'Play video'} onPress={() => (isPlaying ? player.pause() : player.play())} style={styles.ctl}>
            <Text style={styles.ctlText}>{isPlaying ? 'Ⅱ' : '▶'}</Text>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={muted ? 'Unmute video' : 'Mute video'} onPress={() => {
              // expo-video's player is a mutable native object; assigning `muted` is its documented API.
              // eslint-disable-next-line react-hooks/immutability
              player.muted = !muted;
            }} style={styles.ctl}>
            <Text style={styles.ctlText}>{muted ? 'Sound' : 'Mute'}</Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { width: '100%', borderRadius: 16, overflow: 'hidden', backgroundColor: colors.deep, alignItems: 'center', justifyContent: 'center' },
  embed: { alignSelf: 'stretch' },
  play: { width: 58, height: 58, borderRadius: 29, backgroundColor: 'rgba(255,255,255,0.92)', alignItems: 'center', justifyContent: 'center' },
  playIcon: { color: colors.blue, fontSize: 22, marginLeft: 4 },
  unavailable: { color: colors.white, fontFamily: fonts.bold, fontSize: 12, backgroundColor: 'rgba(7,60,88,0.7)', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 },
  controls: { position: 'absolute', bottom: 10, left: 10, flexDirection: 'row', gap: 8 },
  ctl: { backgroundColor: 'rgba(7,60,88,0.8)', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 6 },
  ctlText: { color: colors.white, fontFamily: fonts.bold, fontSize: 12 },
});
