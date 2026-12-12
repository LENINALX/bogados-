import React, { useEffect, useRef } from "react";
import { Animated, StyleSheet, Text, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { StatusBar } from "expo-status-bar";
import { colors } from "../theme";

type Props = { message?: string };

export function AppLoader({ message = "Preparando tu espacio…" }: Props) {
  const pulse = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 850, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0, duration: 850, useNativeDriver: true }),
      ]),
    );
    animation.start();
    return () => animation.stop();
  }, [pulse]);

  const scale = pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.08] });
  const opacity = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.72, 1] });

  return (
    <View style={s.container} accessibilityRole="progressbar" accessibilityLabel={message}>
      <StatusBar style="dark" />
      <Animated.View style={[s.mark, { transform: [{ scale }], opacity }]}>
        <Feather name="feather" size={27} color={colors.surface} />
      </Animated.View>
      <Text style={s.brand}>bogados</Text>
      <View style={s.dots}>
        {[0, 1, 2].map((dot) => (
          <Animated.View
            key={dot}
            style={[
              s.dot,
              {
                opacity: pulse.interpolate({
                  inputRange: [0, 1],
                  outputRange: [dot === 1 ? 0.45 : 0.8, dot === 1 ? 1 : 0.35],
                }),
              },
            ]}
          />
        ))}
      </View>
      <Text style={s.message}>{message}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.canvas },
  mark: { width: 58, height: 58, borderRadius: 19, backgroundColor: colors.pine, alignItems: "center", justifyContent: "center" },
  brand: { color: colors.ink, fontSize: 24, fontWeight: "700", letterSpacing: -0.8, marginTop: 16 },
  dots: { flexDirection: "row", gap: 6, marginTop: 23 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.pine },
  message: { color: colors.muted, fontSize: 13, marginTop: 12 },
});
