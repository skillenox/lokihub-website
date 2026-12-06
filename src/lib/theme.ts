import { useCallback, useEffect, useState } from "react";

export type ThemePref = "dark" | "light" | "system";
export type ResolvedTheme = "dark" | "light";

const KEY = "pako-theme";
const mq = () => window.matchMedia("(prefers-color-scheme: dark)");

export const readPref = (): ThemePref => {
  try {
    const v = localStorage.getItem(KEY);
    return v === "light" || v === "system" || v === "dark" ? v : "dark";
  } catch {
    return "dark";
  }
};

const resolve = (p: ThemePref): ResolvedTheme => (p === "system" ? (mq().matches ? "dark" : "light") : p);

/** Aplica el tema al <html>: atributo para el CSS + color-scheme + meta theme-color */
export const applyTheme = (p: ThemePref) => {
  const t = resolve(p);
  const el = document.documentElement;
  el.setAttribute("data-theme", t);
  el.style.colorScheme = t;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", t === "dark" ? "#10082a" : "#f4f1fd");
  return t;
};

export function useTheme() {
  const [pref, setPrefState] = useState<ThemePref>(readPref);
  const [resolved, setResolved] = useState<ResolvedTheme>(() => resolve(readPref()));

  const setPref = useCallback((p: ThemePref) => {
    try {
      localStorage.setItem(KEY, p);
    } catch {}
    setPrefState(p);
    setResolved(applyTheme(p));
    window.dispatchEvent(new CustomEvent("pako-theme", { detail: p }));
  }, []);

  // otras instancias del hook (header, opciones) y cambios del sistema
  useEffect(() => {
    const onCustom = (e: Event) => {
      const p = (e as CustomEvent<ThemePref>).detail;
      setPrefState(p);
      setResolved(resolve(p));
    };
    const onSystem = () => {
      if (readPref() === "system") setResolved(applyTheme("system"));
    };
    window.addEventListener("pako-theme", onCustom);
    const m = mq();
    m.addEventListener("change", onSystem);
    return () => {
      window.removeEventListener("pako-theme", onCustom);
      m.removeEventListener("change", onSystem);
    };
  }, []);

  const toggle = useCallback(() => setPref(resolved === "dark" ? "light" : "dark"), [resolved, setPref]);
  return { pref, resolved, setPref, toggle };
}
