import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "./api";

/**
 * Personalizacion del entorno por usuario: paleta + blobs + grano.
 * Todo se traduce a variables CSS en <html>; el tema (claro/oscuro) sigue siendo independiente.
 */
export type PresetId = "aurora" | "oceano" | "atardecer" | "bosque" | "neon" | "grafito" | "custom";

export type Appearance = {
  preset: PresetId;
  customA: string; // color principal del blob (modo "custom")
  customB: string; // color secundario
  intensity: number; // 0.3 .. 1.5  (opacidad de los blobs)
  speed: number; // 0.2 .. 2.5  (velocidad de movimiento)
  grain: number; // 0 .. 2      (cantidad de ruido)
};

export const DEFAULT_APPEARANCE: Appearance = {
  preset: "aurora",
  customA: "#6622d6",
  customB: "#ff2a85",
  intensity: 1,
  speed: 1,
  grain: 1,
};

type Tone = { a: string; b: string; c: string; chatB: string; accent: string; glow: string; glow2: string };
type Preset = { id: PresetId; name: string; dark: Tone; light: Tone };

// accent / glow van como canales "r g b" (para rgb(var(--x) / alpha))
export const PRESETS: Preset[] = [
  {
    id: "aurora",
    name: "Aurora",
    dark: { a: "#6622d6", b: "#4a15a0", c: "#7b2fbe", chatB: "#ff2a85", accent: "196 172 255", glow: "63 24 130", glow2: "102 34 214" },
    light: { a: "#a98bff", b: "#ff9fd0", c: "#86d9ff", chatB: "#ff9fd0", accent: "98 52 210", glow: "63 24 130", glow2: "102 34 214" },
  },
  {
    id: "oceano",
    name: "Océano",
    dark: { a: "#0b63d1", b: "#0e7490", c: "#2563eb", chatB: "#22d3ee", accent: "56 189 248", glow: "12 74 150", glow2: "37 99 235" },
    light: { a: "#7cc4ff", b: "#8ff0e1", c: "#a5b4ff", chatB: "#7ee7f5", accent: "2 132 199", glow: "12 74 150", glow2: "37 99 235" },
  },
  {
    id: "atardecer",
    name: "Atardecer",
    dark: { a: "#d9480f", b: "#9d174d", c: "#f97316", chatB: "#fbbf24", accent: "251 191 36", glow: "154 52 18", glow2: "234 88 12" },
    light: { a: "#ffb38a", b: "#ff9fb8", c: "#ffd28a", chatB: "#ffc58a", accent: "194 100 10", glow: "154 52 18", glow2: "234 88 12" },
  },
  {
    id: "bosque",
    name: "Bosque",
    dark: { a: "#0f766e", b: "#166534", c: "#15803d", chatB: "#a3e635", accent: "163 230 53", glow: "17 94 89", glow2: "21 128 61" },
    light: { a: "#8de0c8", b: "#b6e39a", c: "#8ee0a8", chatB: "#c7ee8f", accent: "77 124 15", glow: "17 94 89", glow2: "21 128 61" },
  },
  {
    id: "neon",
    name: "Neón",
    dark: { a: "#be185d", b: "#6d28d9", c: "#db2777", chatB: "#f0abfc", accent: "244 114 182", glow: "131 24 67", glow2: "190 24 93" },
    light: { a: "#ff9ccb", b: "#c4a1ff", c: "#ffb6e1", chatB: "#e9b3ff", accent: "190 24 93", glow: "131 24 67", glow2: "190 24 93" },
  },
  {
    id: "grafito",
    name: "Grafito",
    dark: { a: "#475569", b: "#1e293b", c: "#64748b", chatB: "#94a3b8", accent: "148 163 184", glow: "51 65 85", glow2: "100 116 139" },
    light: { a: "#cbd5e1", b: "#e2e8f0", c: "#b6c2d6", chatB: "#c5cfdd", accent: "71 85 105", glow: "51 65 85", glow2: "100 116 139" },
  },
];

const HEX = /^#[0-9a-fA-F]{6}$/;
const clamp = (v: unknown, lo: number, hi: number, d: number) => (typeof v === "number" && isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);

export const sanitize = (raw: any): Appearance => {
  const o = raw && typeof raw === "object" ? raw : {};
  return {
    preset: [...PRESETS.map((p) => p.id), "custom"].includes(o.preset) ? o.preset : "aurora",
    customA: HEX.test(o.customA) ? o.customA : DEFAULT_APPEARANCE.customA,
    customB: HEX.test(o.customB) ? o.customB : DEFAULT_APPEARANCE.customB,
    intensity: clamp(o.intensity, 0.3, 1.5, 1),
    speed: clamp(o.speed, 0.2, 2.5, 1),
    grain: clamp(o.grain, 0, 2, 1),
  };
};

// mezcla hex con blanco (modo claro de colores propios)
const mixWhite = (hex: string, amount: number) => {
  const n = parseInt(hex.slice(1), 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => Math.round(c + (255 - c) * amount));
  return "#" + ch.map((c) => c.toString(16).padStart(2, "0")).join("");
};
const toChannels = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return `${(n >> 16) & 255} ${(n >> 8) & 255} ${n & 255}`;
};

const toneVars = (t: Tone, k: "dark" | "light") => ({
  [`--u-a-${k}`]: t.a,
  [`--u-b-${k}`]: t.b,
  [`--u-c-${k}`]: t.c,
  [`--u-chatb-${k}`]: t.chatB,
  [`--u-accent-${k}`]: t.accent,
  [`--u-glow-${k}`]: t.glow,
  [`--u-glow2-${k}`]: t.glow2,
});

/** Variables CSS que representan una apariencia (ambos modos a la vez) */
export const appearanceVars = (a: Appearance): Record<string, string> => {
  let dark: Tone, light: Tone;
  if (a.preset === "custom") {
    const base = PRESETS[0];
    dark = { ...base.dark, a: a.customA, b: a.customB, c: a.customA, chatB: a.customB };
    light = {
      ...base.light,
      a: mixWhite(a.customA, 0.38),
      b: mixWhite(a.customB, 0.42),
      c: mixWhite(a.customA, 0.5),
      chatB: mixWhite(a.customB, 0.42),
      glow: toChannels(a.customA),
      glow2: toChannels(a.customA),
    };
    dark.glow = toChannels(a.customA);
    dark.glow2 = toChannels(a.customA);
  } else {
    const p = PRESETS.find((x) => x.id === a.preset) || PRESETS[0];
    dark = p.dark;
    light = p.light;
  }
  return {
    ...toneVars(dark, "dark"),
    ...toneVars(light, "light"),
    "--blob-opacity": String(a.intensity),
    "--blob-speed": String(a.speed),
    "--grain-mult": String(a.grain),
  };
};

const LS_STATE = "pako-appearance";
const LS_VARS = "pako-appearance-vars"; // lo lee el script de index.html antes del primer pintado

export const applyAppearance = (a: Appearance) => {
  const vars = appearanceVars(a);
  const root = document.documentElement;
  for (const [k, v] of Object.entries(vars)) root.style.setProperty(k, v);
  try {
    localStorage.setItem(LS_VARS, JSON.stringify(vars));
    localStorage.setItem(LS_STATE, JSON.stringify(a));
  } catch {}
};

export const readLocal = (): Appearance => {
  try {
    const raw = localStorage.getItem(LS_STATE);
    return raw ? sanitize(JSON.parse(raw)) : DEFAULT_APPEARANCE;
  } catch {
    return DEFAULT_APPEARANCE;
  }
};

/** Sincroniza con el servidor al iniciar sesion (el servidor manda si ya hay algo guardado) */
export const syncAppearanceFromServer = async () => {
  try {
    const res = await api.user.getAppearance();
    if (res?.data) {
      const a = sanitize(res.data);
      applyAppearance(a);
      window.dispatchEvent(new CustomEvent("pako-appearance", { detail: a }));
    } else {
      // primera vez en este usuario: sube lo que ya tenga en el dispositivo
      const local = readLocal();
      if (JSON.stringify(local) !== JSON.stringify(DEFAULT_APPEARANCE)) await api.user.saveAppearance(local);
    }
  } catch {
    /* sin red: se queda con lo local */
  }
};

export function useAppearance() {
  const [appearance, setState] = useState<Appearance>(readLocal);
  const [saved, setSaved] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => {
    const on = (e: Event) => setState((e as CustomEvent<Appearance>).detail);
    window.addEventListener("pako-appearance", on);
    return () => window.removeEventListener("pako-appearance", on);
  }, []);

  const update = useCallback((patch: Partial<Appearance>) => {
    setState((prev) => {
      const next = sanitize({ ...prev, ...patch });
      applyAppearance(next); // efecto inmediato
      window.clearTimeout(timer.current);
      setSaved("saving");
      timer.current = window.setTimeout(async () => {
        try {
          await api.user.saveAppearance(next);
          setSaved("saved");
        } catch {
          setSaved("error");
        }
      }, 600);
      return next;
    });
  }, []);

  const reset = useCallback(() => update({ ...DEFAULT_APPEARANCE }), [update]);
  return { appearance, update, reset, saved };
}
