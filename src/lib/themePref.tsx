import { DarkTheme, DefaultTheme, ThemeProvider } from "expo-router";
import * as SecureStore from "expo-secure-store";
import * as SystemUI from "expo-system-ui";
import { StatusBar } from "expo-status-bar";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useColorScheme, View } from "react-native";
import { C, setTheme, type ThemeName } from "./theme";

export type ThemePref = "system" | ThemeName;
const KEY = "theme_pref";
const Ctx = createContext<{ pref: ThemePref; setPref: (p: ThemePref) => void }>({ pref: "system", setPref: () => {} });
export const useThemePref = () => useContext(Ctx);

// The theme switch remounts the app; remember to land back on the You tab where it was flipped.
let returnToSettings = false;
export function consumeReturnToSettings() {
  const r = returnToSettings;
  returnToSettings = false;
  return r;
}

/** Resolves Day/Night from the saved preference or the system, and remounts the app when it changes. */
export function AppTheme({ children }: { children: ReactNode }) {
  const system = useColorScheme();
  const [pref, setPrefState] = useState<ThemePref>("system");
  useEffect(() => {
    SecureStore.getItemAsync(KEY)
      .then((v) => {
        if (v === "day" || v === "night" || v === "system") setPrefState(v);
      })
      .catch(() => {});
  }, []);
  const setPref = (p: ThemePref) => {
    returnToSettings = true;
    setPrefState(p);
    SecureStore.setItemAsync(KEY, p).catch(() => {});
  };

  const name: ThemeName = pref === "system" ? (system === "dark" ? "night" : "day") : pref;
  setTheme(name); // before children render, so every style reads the right palette
  useEffect(() => {
    SystemUI.setBackgroundColorAsync(C.bg).catch(() => {});
  }, [name]);
  const base = name === "night" ? DarkTheme : DefaultTheme;
  const nav = { ...base, colors: { ...base.colors, background: C.bg, card: C.surface, text: C.ink, border: C.line, primary: C.sea } };

  return (
    <Ctx.Provider value={{ pref, setPref }}>
      <ThemeProvider value={nav}>
        <StatusBar style={name === "night" ? "light" : "dark"} />
        <View key={name} style={{ flex: 1, backgroundColor: C.bg }}>
          {children}
        </View>
      </ThemeProvider>
    </Ctx.Provider>
  );
}
