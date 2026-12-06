import React from "react";
import { Moon, Sun, Monitor } from "lucide-react";
import { useTheme, ThemePref } from "../../lib/theme";

/** Boton redondo sol/luna (header) */
export const ThemeToggle = ({ className = "" }: { className?: string }) => {
  const { resolved, toggle } = useTheme();
  const dark = resolved === "dark";
  return (
    <button
      onClick={toggle}
      aria-label={dark ? "Cambiar a modo claro" : "Cambiar a modo oscuro"}
      title={dark ? "Modo claro" : "Modo oscuro"}
      className={`relative w-11 h-11 rounded-xl flex items-center justify-center text-white/60 hover:text-white hover:bg-white/[0.06] transition-colors overflow-hidden ${className}`}
    >
      <Sun className={`absolute w-[18px] h-[18px] transition-all duration-500 ${dark ? "opacity-0 -rotate-90 scale-50" : "opacity-100 rotate-0 scale-100"}`} />
      <Moon className={`absolute w-[18px] h-[18px] transition-all duration-500 ${dark ? "opacity-100 rotate-0 scale-100" : "opacity-0 rotate-90 scale-50"}`} />
    </button>
  );
};

const OPTS: { id: ThemePref; label: string; icon: React.ElementType }[] = [
  { id: "dark", label: "Oscuro", icon: Moon },
  { id: "light", label: "Claro", icon: Sun },
  { id: "system", label: "Sistema", icon: Monitor },
];

/** Selector de tres opciones (Opciones) */
export const ThemeSegmented = () => {
  const { pref, setPref } = useTheme();
  return (
    <div className="grid grid-cols-3 gap-1 p-1 rounded-2xl bg-white/[0.04] border border-line" role="radiogroup" aria-label="Apariencia">
      {OPTS.map((o) => (
        <button
          key={o.id}
          role="radio"
          aria-checked={pref === o.id}
          onClick={() => setPref(o.id)}
          className={`flex items-center justify-center gap-2 min-h-[40px] rounded-xl text-[13px] font-semibold transition-all ${
            pref === o.id ? "seg-on border border-transparent text-white" : "text-white/55 hover:text-white/80"
          }`}
        >
          <o.icon className="w-4 h-4" />
          {o.label}
        </button>
      ))}
    </div>
  );
};
