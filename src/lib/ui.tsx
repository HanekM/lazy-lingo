import Ionicons from "@expo/vector-icons/Ionicons";
import * as Haptics from "expo-haptics";
import { useEffect, useState, type ComponentProps, type ReactNode } from "react";
import { ActivityIndicator, Image, Pressable, StyleSheet, Text, TextInput, View, type TextInputProps, type ViewStyle } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withTiming, type CSSTransitionProperties } from "react-native-reanimated";
import { EASE_IN_OUT, EASE_OUT_CSS } from "./motion";
import { C, F, T, themed } from "./theme";

export { C, F, T };
export type IconName = ComponentProps<typeof Ionicons>["name"];

type Tone = "sea" | "leaf" | "coral" | "sun" | "white";
const tones = (): Record<Tone, { face: string; edge: string; text: string }> => ({
  sea: { face: C.sea, edge: C.seaEdge, text: "#fff" },
  leaf: { face: C.leaf, edge: C.leafEdge, text: "#fff" },
  coral: { face: C.coral, edge: C.coralEdge, text: "#fff" },
  sun: { face: C.sun, edge: C.sunEdge, text: C.ink },
  white: { face: C.surface, edge: C.line, text: C.ink },
});

const EDGE = 4;

/**
 * Chunky button whose face sinks onto its darker edge while pressed.
 * Press feedback is a 90ms CSS transition on transform: felt, not watched.
 */
export function Button({ title, onPress, tone = "sea", icon, disabled, loading, style }: {
  title: string; onPress: () => void; tone?: Tone; icon?: IconName; disabled?: boolean; loading?: boolean; style?: ViewStyle;
}) {
  const [pressed, setPressed] = useState(false);
  const t = disabled ? { face: C.line, edge: C.line, text: C.inkSoft } : tones()[tone];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!(disabled || loading) }}
      onPress={onPress}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
      disabled={disabled || loading}
      pressRetentionOffset={16}
      style={[{ borderRadius: 16, backgroundColor: t.edge, paddingBottom: EDGE }, style]}
    >
      <Animated.View style={[s.btnFace, { backgroundColor: t.face, transform: [{ translateY: pressed ? EDGE : 0 }] }, tx.press]}>
        {loading ? (
          <ActivityIndicator color={t.text} />
        ) : (
          <>
            {icon && <Ionicons name={icon} size={20} color={t.text} />}
            <Text style={[s.btnText, { color: t.text }]}>{title}</Text>
          </>
        )}
      </Animated.View>
    </Pressable>
  );
}

/** Text-only button for secondary actions. */
export function LinkButton({ title, onPress, color = C.sea }: { title: string; onPress: () => void; color?: string }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} hitSlop={12} style={({ pressed }) => ({ minHeight: 44, justifyContent: "center", alignItems: "center", opacity: pressed ? 0.6 : 1 })}>
      <Text style={{ fontFamily: F.uiHeavy, fontSize: 15, color }}>{title}</Text>
    </Pressable>
  );
}

/** Round icon button (speaker, close). */
export function IconButton({ name, label, onPress, size = 44, tint = C.sea, bg = C.seaTint }: {
  name: IconName; label: string; onPress: () => void; size?: number; tint?: string; bg?: string;
}) {
  const [pressed, setPressed] = useState(false);
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} hitSlop={8} onPress={onPress} onPressIn={() => setPressed(true)} onPressOut={() => setPressed(false)}>
      <Animated.View
        style={[{ width: size, height: size, borderRadius: size / 2, backgroundColor: bg, alignItems: "center", justifyContent: "center", transform: [{ scale: pressed ? 0.92 : 1 }] }, tx.press]}
      >
        <Ionicons name={name} size={size * 0.5} color={tint} />
      </Animated.View>
    </Pressable>
  );
}

/** Outlined card with a thicker bottom edge, the same 3D language as the buttons. */
export function Card({ children, style, tone }: { children: ReactNode; style?: ViewStyle | ViewStyle[]; tone?: "sea" | "sun" }) {
  const border = tone === "sea" ? C.seaEdge : tone === "sun" ? C.sunEdge : C.line;
  const bg = tone === "sea" ? C.sea : tone === "sun" ? C.sun : C.surface;
  return <View style={[s.card, { borderColor: border, backgroundColor: bg }, style]}>{children}</View>;
}

/**
 * Segmented control with a pill that slides to the selection (220ms ease-in-out: it moves across, it doesn't enter).
 * Options are measured once; only translateX and width of the absolute, childless pill animate.
 */
export function Segments<V extends string | number>({ options, value, onChange }: {
  options: { value: V; label: string }[]; value: V; onChange: (v: V) => void;
}) {
  const [layouts, setLayouts] = useState<Record<string, { x: number; width: number }>>({});
  const x = useSharedValue(0);
  const w = useSharedValue(0);
  const placed = useSharedValue(false);

  useEffect(() => {
    const l = layouts[String(value)];
    if (!l) return;
    if (!placed.get()) {
      // First layout: jump into place, nothing to animate from.
      x.set(l.x);
      w.set(l.width);
      placed.set(true);
    } else {
      x.set(withTiming(l.x, { duration: 220, easing: EASE_IN_OUT }));
      w.set(withTiming(l.width, { duration: 220, easing: EASE_IN_OUT }));
    }
  }, [value, layouts, x, w, placed]);

  const pill = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }], width: w.get(), opacity: w.get() > 0 ? 1 : 0 }));

  return (
    <View style={s.seg} accessibilityRole="tablist">
      <Animated.View pointerEvents="none" style={[{ position: "absolute", top: 3, bottom: 3, left: 0, borderRadius: 11, backgroundColor: C.surface, borderWidth: 1, borderColor: C.line }, pill]} />
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={String(o.value)}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            onLayout={(e) => {
              const { x: lx, width } = e.nativeEvent.layout;
              setLayouts((prev) => ({ ...prev, [String(o.value)]: { x: lx, width } }));
            }}
            onPress={() => {
              if (!on) Haptics.selectionAsync().catch(() => {});
              onChange(o.value);
            }}
            style={s.segItem}
          >
            <Text style={[s.segText, on && { color: C.ink }]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export const Field = (props: TextInputProps) => <TextInput placeholderTextColor={C.inkSoft} {...props} style={[s.input, props.style]} />;

/** Five-step level meter. Sun once the word counts as learned. */
export function LevelPips({ level, max, learned }: { level: number; max: number; learned: boolean }) {
  return (
    <View accessibilityLabel={`Level ${level} of ${max}${learned ? ", learned" : ""}`} style={{ flexDirection: "row", gap: 3 }}>
      {Array.from({ length: max }, (_, i) => (
        <View key={i} style={{ width: 7, height: 14, borderRadius: 3, backgroundColor: i < level ? (learned ? C.sun : C.sea) : C.line }} />
      ))}
    </View>
  );
}

/** A bar that fills to `value` (0..1). The fill is absolute and childless, so animating its width is cheap. */
export function ProgressBar({ value, color = C.leaf, height = 14 }: { value: number; color?: string; height?: number }) {
  const pct = `${Math.round(Math.min(Math.max(value, 0), 1) * 100)}%` as const;
  return (
    <View style={{ height, borderRadius: height / 2, backgroundColor: C.line, overflow: "hidden" }} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: Math.round(value * 100) }}>
      <Animated.View style={[{ position: "absolute", left: 0, top: 0, bottom: 0, width: pct, borderRadius: height / 2, backgroundColor: color }, tx.width]} />
      <Animated.View style={[{ position: "absolute", left: 6, top: 3, height: 4, width: pct, maxWidth: "94%", borderRadius: 2, backgroundColor: "rgba(255,255,255,0.35)" }, tx.width]} />
    </View>
  );
}

/** Picture or, when there is none, the word's first letter on a tint. */
export function Thumb({ uri, label, size = 52 }: { uri?: string; label: string; size?: number }) {
  return uri ? (
    <Image source={{ uri }} style={{ width: size, height: size, borderRadius: 14, backgroundColor: C.line }} accessibilityIgnoresInvertColors />
  ) : (
    <View style={{ width: size, height: size, borderRadius: 14, backgroundColor: C.seaTint, alignItems: "center", justifyContent: "center" }}>
      <Text style={{ fontFamily: F.display, fontSize: size * 0.4, color: C.sea }}>{label.charAt(0).toLocaleUpperCase()}</Text>
    </View>
  );
}

export const s = themed(() => StyleSheet.create({
  page: { flex: 1, backgroundColor: C.bg },
  body: { paddingHorizontal: 16, gap: 12 },
  btnFace: { minHeight: 52, borderRadius: 16, paddingHorizontal: 20, flexDirection: "row", gap: 8, alignItems: "center", justifyContent: "center" },
  btnText: { fontFamily: F.uiHeavy, fontSize: 17 },
  card: { borderRadius: 20, borderWidth: 2, borderBottomWidth: 4, padding: 14 },
  seg: { flexDirection: "row", backgroundColor: C.line, borderRadius: 14, padding: 3 },
  segItem: { flex: 1, minHeight: 38, alignItems: "center", justifyContent: "center" },
  segText: { fontFamily: F.uiBold, fontSize: 14, color: C.inkSoft },
  input: { backgroundColor: C.surface, borderWidth: 2, borderColor: C.line, borderRadius: 14, paddingHorizontal: 14, minHeight: 52, fontSize: 17, fontFamily: F.ui, color: C.ink },
}));

// CSS transitions (Reanimated 4) for Animated views: press feedback, selection colour, progress fills.
export const tx = {
  press: { transitionProperty: "transform", transitionDuration: "90ms", transitionTimingFunction: EASE_OUT_CSS } satisfies CSSTransitionProperties,
  color: { transitionProperty: ["backgroundColor", "borderColor"], transitionDuration: "150ms" } satisfies CSSTransitionProperties,
  width: { transitionProperty: "width", transitionDuration: "450ms", transitionTimingFunction: EASE_OUT_CSS } satisfies CSSTransitionProperties,
};
