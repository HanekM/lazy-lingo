import { useAuthActions } from "@convex-dev/auth/react";
import { useMutation, useQuery } from "convex/react";
import * as Clipboard from "expo-clipboard";
import { router } from "expo-router";
import { useState } from "react";
import { Alert, Modal, ScrollView, Switch, Text, View } from "react-native";
import { api } from "@convex/_generated/api";
import { lang } from "@convex/lib/languages";
import { Beach } from "@/lib/Beach";
import { useCourses } from "@/lib/course";
import { LanguagePicker } from "@/lib/LanguagePicker";
import { setSoundsEnabled, sfx, soundsEnabled } from "@/lib/sfx";
import { useThemePref, type ThemePref } from "@/lib/themePref";
import { Button, C, Card, F, IconButton, s, Segments, T } from "@/lib/ui";

export default function You() {
  const courses = useCourses();
  const token = useQuery(api.mcpTokens.getMine);
  const regenerate = useMutation(api.mcpTokens.regenerate);
  const setNativeLang = useMutation(api.courses.setNativeLang);
  const { signOut } = useAuthActions();
  const [copied, setCopied] = useState(false);
  const [picking, setPicking] = useState(false);
  const [sounds, setSounds] = useState(soundsEnabled);
  const { pref, setPref } = useThemePref();
  const url = token ? `${process.env.EXPO_PUBLIC_CONVEX_SITE_URL}/mcp/${token}` : null;
  const native = lang(courses?.nativeLang ?? "en");

  function newLink() {
    if (!token) return regenerate();
    Alert.alert("Replace your link?", "The old link stops working. Paste the new one into Claude or ChatGPT.", [
      { text: "Cancel", style: "cancel" },
      { text: "Replace link", style: "destructive", onPress: () => { setCopied(false); regenerate(); } },
    ]);
  }

  return (
    <ScrollView style={s.page} contentContainerStyle={{ paddingBottom: 40 }}>
      <Beach height={130}>
        <Text style={[T.hero, { marginTop: 8 }]}>You</Text>
      </Beach>
      <View style={[s.body, { marginTop: 16, gap: 14 }]}>

      <Card style={{ gap: 12 }}>
        <Text style={T.h2}>Languages</Text>
        <Row label="I speak" value={`${native.flag} ${native.name}`} />
        <Button title="Change my language" tone="white" onPress={() => setPicking(true)} />
        <Button title={`Courses (${courses?.courses.length ?? 0})`} tone="white" icon="albums" onPress={() => router.push("/courses")} />
      </Card>

      <Card style={{ gap: 10 }}>
        <Text style={T.h2}>Appearance</Text>
        <Segments<ThemePref>
          options={[
            { value: "system", label: "Auto" },
            { value: "day", label: "☀️ Day" },
            { value: "night", label: "🌙 Night" },
          ]}
          value={pref}
          onChange={setPref}
        />
        <Text style={T.small}>Auto follows your phone's dark mode.</Text>
      </Card>

      <Card style={{ gap: 8 }}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: 44 }}>
          <View style={{ flex: 1 }}>
            <Text style={T.bodyBold}>Sound effects</Text>
            <Text style={T.small}>Chimes and vibration for right and wrong answers</Text>
          </View>
          <Switch
            value={sounds}
            accessibilityLabel="Sound effects"
            trackColor={{ true: C.sea, false: C.line }}
            onValueChange={(on) => {
              setSounds(on);
              setSoundsEnabled(on);
              if (on) sfx.correct();
            }}
          />
        </View>
      </Card>

      <Card style={{ gap: 10 }}>
        <Text style={T.h2}>Import words with AI</Text>
        <Text style={T.body}>Add this link as a custom connector in Claude or ChatGPT, with no authentication. Then share a photo or PDF and ask it to add the words to your course.</Text>
        {url && (
          <Text selectable style={{ fontFamily: F.ui, fontSize: 13, color: C.ink, backgroundColor: C.bg, padding: 10, borderRadius: 10 }}>
            {url}
          </Text>
        )}
        {url && (
          <Button
            title={copied ? "Copied" : "Copy link"}
            icon={copied ? "checkmark" : "copy"}
            tone={copied ? "leaf" : "sea"}
            onPress={async () => {
              await Clipboard.setStringAsync(url);
              setCopied(true);
            }}
          />
        )}
        <Button title={token ? "Replace link" : "Create link"} tone="white" onPress={newLink} disabled={token === undefined} />
        <Text style={T.small}>Keep the link private: anyone who has it can add words to your account.</Text>
      </Card>

      <Button title="Sign out" tone="white" icon="log-out" onPress={() => signOut()} />
      </View>

      <Modal visible={picking} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setPicking(false)}>
        <View style={[s.page, s.body, { paddingTop: 16 }]}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            <Text style={T.h2}>Your language</Text>
            <IconButton name="close" label="Close" size={40} bg={C.line} tint={C.ink} onPress={() => setPicking(false)} />
          </View>
          <LanguagePicker
            value={native.code}
            onChange={async (code) => {
              await setNativeLang({ code });
              setPicking(false);
            }}
          />
        </View>
      </Modal>
    </ScrollView>
  );
}

const Row = ({ label, value }: { label: string; value: string }) => (
  <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", minHeight: 32 }}>
    <Text style={T.muted}>{label}</Text>
    <Text style={T.bodyBold}>{value}</Text>
  </View>
);
