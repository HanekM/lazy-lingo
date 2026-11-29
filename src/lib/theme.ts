// LazyLingo: sea and nature colours, chunky shapes. Each accent has a darker "edge" for the 3D press look and a light tint.
// Two palettes: Day (sunny beach) and Night (moonlit beach). `C` and `T` always read the active one,
// and the root layout remounts the app when the theme changes so every style is recomputed.

const day = {
  ink: "#13262E",
  inkSoft: "#5C717A",
  line: "#E2EAEC",
  bg: "#F1F8F8",
  surface: "#FFFFFF",
  raised: "#FFFFFF", // fields and white buttons, one step above cards
  skyTop: "#9FE3EC", // beach scene
  sky: "#DDF6F6",
  seaLight: "#7FD6DE",
  seaDeep: "#0A7F8C",
  sand: "#F6DDA8",
  orb: "#FFB020", // the sun
  skyInk: "#0B7F8A", // accent text on the beach sky
  sea: "#0FA3B1",
  seaEdge: "#0B7F8A",
  seaTint: "#DCF4F5",
  leaf: "#3FBF6F",
  leafEdge: "#2C9A55",
  leafTint: "#E4F7EB",
  coral: "#EF5A5F",
  coralEdge: "#C9434A",
  coralTint: "#FDE8E8",
  sun: "#FFB020",
  sunEdge: "#DB9000",
  sunTint: "#FFF3D6",
};

const night: typeof day = {
  ink: "#E6F2F3",
  inkSoft: "#93AAB1",
  line: "#34505A",
  bg: "#0B181D",
  surface: "#132429",
  raised: "#1E3740",
  skyTop: "#081F33",
  sky: "#123A4C",
  seaLight: "#1D6F7E",
  seaDeep: "#0A4D59",
  sand: "#B89A63",
  orb: "#EFEBD6", // the moon
  skyInk: "#9FE3EC",
  sea: "#1FB6C4",
  seaEdge: "#127F8A",
  seaTint: "#123B42",
  leaf: "#46C878",
  leafEdge: "#2B9455",
  leafTint: "#153427",
  coral: "#F26A6E",
  coralEdge: "#C0454B",
  coralTint: "#3B1E22",
  sun: "#FFBE34",
  sunEdge: "#D8960E",
  sunTint: "#3A2D0F",
};

export type ThemeName = "day" | "night";
const palettes = { day, night };
let active: ThemeName = "day";

export const themeName = () => active;
export function setTheme(name: ThemeName) {
  active = name;
}

/** Active palette. Read it during render (never capture it at module load). */
export const C = new Proxy({} as typeof day, { get: (_, k) => palettes[active][k as keyof typeof day] });

export const F = {
  display: "Unbounded_700Bold",
  displayHeavy: "Unbounded_800ExtraBold",
  ui: "Manrope_500Medium",
  uiBold: "Manrope_700Bold",
  uiHeavy: "Manrope_800ExtraBold",
  letters: "AtkinsonHyperlegible_700Bold", // spelling tiles: I, l, 1 and ! look different
};

const makeType = () =>
  ({
    hero: { fontFamily: F.displayHeavy, fontSize: 30, lineHeight: 38, color: C.ink },
    h1: { fontFamily: F.display, fontSize: 24, lineHeight: 31, color: C.ink },
    h2: { fontFamily: F.display, fontSize: 18, lineHeight: 24, color: C.ink },
    word: { fontFamily: F.uiHeavy, fontSize: 19, lineHeight: 25, color: C.ink },
    wordBig: { fontFamily: F.uiHeavy, fontSize: 34, lineHeight: 42, color: C.ink },
    body: { fontFamily: F.ui, fontSize: 16, lineHeight: 23, color: C.ink },
    bodyBold: { fontFamily: F.uiBold, fontSize: 16, lineHeight: 23, color: C.ink },
    muted: { fontFamily: F.ui, fontSize: 15, lineHeight: 21, color: C.inkSoft },
    label: { fontFamily: F.uiBold, fontSize: 14, lineHeight: 19, color: C.inkSoft },
    small: { fontFamily: F.ui, fontSize: 13, lineHeight: 18, color: C.inkSoft },
  }) as const;

/** Memoizes a style factory per theme, exposed as a plain object that always reads the active theme. */
export function themed<S extends object>(make: () => S): S {
  const cache: Partial<Record<ThemeName, S>> = {};
  return new Proxy({} as S, { get: (_, k) => (cache[active] ??= make())[k as keyof S] });
}

// Type scale. Headings in Unbounded; everything read at length (and the words themselves) in Manrope.
export const T = themed(makeType);
