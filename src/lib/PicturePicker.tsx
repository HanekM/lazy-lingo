import Ionicons from "@expo/vector-icons/Ionicons";
import { useAction } from "convex/react";
import { useState } from "react";
import { Image, Pressable, Text, View } from "react-native";
import Animated from "react-native-reanimated";
import { api } from "@convex/_generated/api";
import { stagger } from "./motion";
import { Button, C, Field, T } from "./ui";

export type Picture = { url: string; credit: string };

/** Search Openverse and pick one picture. Used by Add word and Change picture. */
export function PicturePicker({ initialQuery, value, onChange }: { initialQuery: string; value: Picture | null; onChange: (p: Picture | null) => void }) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Picture[] | null>(null);
  const [busy, setBusy] = useState(false);
  const search = useAction(api.images.search);
  const q = (query || initialQuery).trim();

  async function find() {
    setBusy(true);
    try {
      setResults(await search({ query: q }));
    } catch {
      setResults([]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={{ gap: 10 }}>
      <View style={{ flexDirection: "row", gap: 8, alignItems: "flex-start" }}>
        <Field
          style={{ flex: 1 }}
          value={query}
          onChangeText={setQuery}
          placeholder={initialQuery || "Search in English"}
          accessibilityLabel="Picture search, in English"
          autoCapitalize="none"
          returnKeyType="search"
          onSubmitEditing={() => q && find()}
        />
        <Button title="Find" icon="search" tone="white" onPress={find} loading={busy} disabled={!q} />
      </View>
      {results?.length === 0 && <Text style={T.muted}>No pictures for “{q}”. Try a simpler English word.</Text>}
      {results && results.length > 0 && (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
          {results.map((img, i) => {
            const on = img.url === value?.url;
            return (
              <Animated.View key={img.url} entering={stagger(i)}>
                <Pressable
                  accessibilityRole="radio"
                  accessibilityState={{ checked: on }}
                  accessibilityLabel={`Picture ${i + 1}`}
                  onPress={() => onChange(on ? null : img)}
                  style={{ borderRadius: 18, borderWidth: 3, borderColor: on ? C.sea : "transparent", padding: 2 }}
                >
                  <Image source={{ uri: img.url }} style={{ width: 96, height: 96, borderRadius: 13, backgroundColor: C.line }} />
                  {on && (
                    <View style={{ position: "absolute", top: 6, right: 6, backgroundColor: C.surface, borderRadius: 12 }}>
                      <Ionicons name="checkmark-circle" size={24} color={C.sea} />
                    </View>
                  )}
                </Pressable>
              </Animated.View>
            );
          })}
        </View>
      )}
      {value && <Text style={T.small}>Photo: {value.credit}</Text>}
    </View>
  );
}
