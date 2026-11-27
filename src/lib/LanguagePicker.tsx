import Ionicons from "@expo/vector-icons/Ionicons";
import { useMemo, useState } from "react";
import { FlatList, Pressable, Text, View } from "react-native";
import Animated from "react-native-reanimated";
import { LANGUAGES } from "@convex/lib/languages";
import { C, F, Field, s, T, tx } from "./ui";

/** Searchable two-column grid of flag cards. Matches English and native names. */
export function LanguagePicker({ value, onChange, exclude }: { value: string; onChange: (code: string) => void; exclude?: string }) {
  const [q, setQ] = useState("");
  const shown = useMemo(() => {
    const needle = q.trim().toLocaleLowerCase();
    return LANGUAGES.filter(
      (l) => l.code !== exclude && (!needle || l.name.toLocaleLowerCase().includes(needle) || l.native.toLocaleLowerCase().includes(needle)),
    );
  }, [q, exclude]);

  return (
    <View style={{ flex: 1, gap: 12 }}>
      <Field placeholder={`Search ${LANGUAGES.length} languages`} value={q} onChangeText={setQ} autoCorrect={false} accessibilityLabel="Search languages" />
      <FlatList
        data={shown}
        numColumns={2}
        keyExtractor={(l) => l.code}
        keyboardShouldPersistTaps="handled"
        columnWrapperStyle={{ gap: 10 }}
        contentContainerStyle={{ gap: 10, paddingBottom: 24 }}
        ListEmptyComponent={<Text style={[T.muted, { padding: 16 }]}>No language matches “{q}”.</Text>}
        renderItem={({ item: l }) => {
          const on = l.code === value;
          return (
            <Pressable accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={l.name} onPress={() => onChange(l.code)} style={{ flex: 1 }}>
              <Animated.View
                style={[
                  s.card,
                  { minHeight: 92, gap: 4, borderColor: on ? C.sea : C.line, backgroundColor: on ? C.seaTint : C.surface },
                  tx.color,
                ]}
              >
                <Text style={{ fontSize: 30 }}>{l.flag}</Text>
                <Text style={{ fontFamily: F.uiHeavy, fontSize: 16, color: C.ink }} numberOfLines={1}>
                  {l.name}
                </Text>
                {l.native !== l.name && (
                  <Text style={T.small} numberOfLines={1}>
                    {l.native}
                  </Text>
                )}
                {on && <Ionicons name="checkmark-circle" size={22} color={C.sea} style={{ position: "absolute", top: 10, right: 10 }} />}
              </Animated.View>
            </Pressable>
          );
        }}
      />
    </View>
  );
}
