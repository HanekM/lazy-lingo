import Ionicons from "@expo/vector-icons/Ionicons";
import { useSignInWithUsernamePassword, useSignUpWithUsernamePassword } from "@convex-dev/auth/methods/username-password/react";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from "react-native";
import Animated, { useReducedMotion } from "react-native-reanimated";
import { api } from "@convex/_generated/api";
import { Beach } from "./Beach";
import { FADE_IN, SHAKE, unlessReduced } from "./motion";
import { Button, C, F, Field, s, Segments, T } from "./ui";

const MESSAGES: Record<string, string> = {
  INVALID_CREDENTIALS: "Wrong email or password.",
  USER_NOT_FOUND: "No account with this email yet. Choose “Create account”.",
  RATE_LIMITED: "Too many attempts. Try again in a minute.",
  OTHER_ERROR: "Can't reach the server. Check your connection and try again.",
};

export default function SignIn() {
  const [mode, setMode] = useState<"in" | "up">("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<{ text: string; n: number } | null>(null);
  const signIn = useSignInWithUsernamePassword(api.auth);
  const signUp = useSignUpWithUsernamePassword(api.auth);
  const pending = signIn.pending || signUp.pending;
  const reduced = useReducedMotion();

  async function submit() {
    const creds = { username: email.trim().toLowerCase(), password };
    const res = mode === "in" ? await signIn.signIn(creds) : await signUp.signUp(creds);
    if (res.status !== "complete") {
      const code = res.userError.error;
      setError((e) => ({ text: MESSAGES[code] ?? code.replaceAll("_", " ").toLowerCase(), n: (e?.n ?? 0) + 1 }));
    }
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={s.page}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 32 }}>
        <Beach height={270}>
          <View style={{ gap: 10, marginTop: 28 }}>
            <View style={{ width: 64, height: 64, borderRadius: 20, backgroundColor: C.sea, borderBottomWidth: 5, borderColor: C.seaEdge, alignItems: "center", justifyContent: "center" }}>
              <Ionicons name="leaf" size={32} color="#fff" />
            </View>
            <Text style={[T.hero, { fontSize: 36, lineHeight: 44 }]}>LazyLingo</Text>
            <Text style={[T.body, { maxWidth: 250 }]}>Learn words in short lessons, with pictures and real pronunciation.</Text>
          </View>
        </Beach>
        <View style={[s.body, { paddingTop: 20, gap: 14 }]}>
        <Segments options={[{ value: "in", label: "Sign in" }, { value: "up", label: "Create account" }]} value={mode} onChange={setMode} />
        <Field placeholder="Email" accessibilityLabel="Email" autoCapitalize="none" autoComplete="email" keyboardType="email-address" textContentType="username" value={email} onChangeText={setEmail} />
        <Field
          placeholder="Password"
          accessibilityLabel="Password"
          secureTextEntry
          autoComplete={mode === "in" ? "current-password" : "new-password"}
          textContentType={mode === "in" ? "password" : "newPassword"}
          value={password}
          onChangeText={setPassword}
          onSubmitEditing={submit}
        />
        {error && (
          <Animated.View key={error.n} entering={FADE_IN} style={[{ flexDirection: "row", gap: 8, alignItems: "center", backgroundColor: C.coralTint, borderRadius: 12, padding: 12 }, unlessReduced(reduced, SHAKE)]}>
            <Ionicons name="alert-circle" size={20} color={C.coralEdge} />
            <Text style={{ flex: 1, fontFamily: F.uiBold, fontSize: 15, color: C.coralEdge }}>{error.text}</Text>
          </Animated.View>
        )}
        <Button title={mode === "in" ? "Sign in" : "Create account"} onPress={submit} loading={pending} disabled={!email.includes("@") || !password} />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
