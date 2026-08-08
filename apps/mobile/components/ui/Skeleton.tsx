import { useEffect, useRef } from "react";
import { Animated } from "react-native";

interface Props {
  width?: number | "auto" | `${number}%`;
  height?: number;
  className?: string;
  rounded?: number;
}

export function Skeleton({ width = "100%", height = 14, rounded = 8, className = "" }: Props) {
  const opacity = useRef(new Animated.Value(0.5)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 1, duration: 700, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 0.5, duration: 700, useNativeDriver: true })
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [opacity]);

  return (
    <Animated.View
      className={`bg-surface-muted ${className}`.trim()}
      style={{ width, height, borderRadius: rounded, opacity }}
    />
  );
}
