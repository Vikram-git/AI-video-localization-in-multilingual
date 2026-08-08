import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { useVideoPlayer, VideoView } from "expo-video";

interface Props {
  uri: string;
  /** When true, playback starts as soon as the player is ready */
  autoPlay?: boolean;
  style?: StyleProp<ViewStyle>;
}

/**
 * expo-video replacement for deprecated expo-av `Video`.
 * Parent should pass `key={uri}` if the URL can change without remounting the parent.
 */
export function LocalizedVideoView({ uri, autoPlay = false, style }: Props) {
  const player = useVideoPlayer(uri, (p) => {
    p.loop = false;
    if (autoPlay) {
      p.play();
    } else {
      p.pause();
    }
  });

  return (
    <View style={[styles.fill, style]}>
      <VideoView
        style={StyleSheet.absoluteFill}
        player={player}
        nativeControls
        contentFit="contain"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: {
    width: "100%",
    height: "100%"
  }
});
