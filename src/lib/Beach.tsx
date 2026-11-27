import type { ReactNode } from "react";
import { View, type ViewStyle } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from "react-native-svg";
import { C, themeName } from "./theme";

const STARS = [[8, 30, 1.2], [22, 62, 0.9], [37, 22, 1.4], [51, 48, 1], [63, 18, 0.8], [44, 78, 1.1], [15, 85, 0.9], [72, 66, 1.2]] as const;

/**
 * Flat beach scene used as the header of every main screen: sky, sun with a soft glow,
 * three layers of sea with a foam line, and a sand bank. Pure decoration; content sits on the sky.
 */
export function Beach({ height = 230, children, style }: { height?: number; children?: ReactNode; style?: ViewStyle }) {
  const insets = useSafeAreaInsets();
  const total = height + insets.top;
  return (
    <View style={[{ height: total, overflow: "hidden", borderBottomLeftRadius: 32, borderBottomRightRadius: 32, backgroundColor: C.sky }, style]}>
      <Svg width="100%" height="100%" style={{ position: "absolute" }} accessible={false}>
        <Defs>
          <LinearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={C.skyTop} />
            <Stop offset="1" stopColor={C.sky} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#sky)" />
      </Svg>

      {/* Stars at night */}
      {themeName() === "night" && (
        <Svg width="100%" height={total * 0.6} style={{ position: "absolute" }} accessible={false}>
          {STARS.map(([x, y, r], i) => (
            <Circle key={i} cx={`${x}%`} cy={`${y}%`} r={r} fill="#fff" opacity={0.7} />
          ))}
        </Svg>
      )}

      {/* Sun by day, moon by night */}
      <Svg width={150} height={150} style={{ position: "absolute", right: -26, top: insets.top - 34 }} accessible={false}>
        <Circle cx={75} cy={75} r={66} fill={C.orb} opacity={0.18} />
        <Circle cx={75} cy={75} r={50} fill={C.orb} opacity={0.3} />
        <Circle cx={75} cy={75} r={36} fill={C.orb} />
      </Svg>

      {/* Sea and sand, stretched across the width */}
      <Svg width="100%" height={86} viewBox="0 0 400 86" preserveAspectRatio="none" style={{ position: "absolute", left: 0, right: 0, bottom: 0 }} accessible={false}>
        <Path d="M0 22 C60 8 120 8 180 20 S300 34 400 16 V86 H0 Z" fill={C.seaLight} />
        <Path d="M0 38 C70 24 140 28 210 38 S330 50 400 32 V86 H0 Z" fill={C.sea} />
        <Path d="M0 38 C70 24 140 28 210 38 S330 50 400 32" stroke="#fff" strokeOpacity={0.55} strokeWidth={2} fill="none" />
        <Path d="M0 56 C80 46 160 50 240 58 S350 66 400 54 V86 H0 Z" fill={C.seaDeep} />
        <Path d="M180 86 C230 62 330 58 400 66 V86 Z" fill={C.sand} />
        <Path d="M188 82 C236 64 330 61 400 69" stroke="#fff" strokeOpacity={0.5} strokeWidth={2} fill="none" />
      </Svg>

      <View style={{ paddingTop: insets.top + 10, paddingHorizontal: 16, gap: 6 }}>{children}</View>
    </View>
  );
}
