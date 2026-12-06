import React from "react";
import { Check, Loader2, RotateCcw, AlertTriangle } from "lucide-react";
import { useAppearance, PRESETS, PresetId, DEFAULT_APPEARANCE } from "../../lib/appearance";
import { useTheme } from "../../lib/theme";
import { NoisyBlob, GrainOverlay } from "../effects/NoisyBlob";
import { Surface, Eyebrow, GhostButton, Segmented, ColorPicker } from "../ui/kit";
import { ThemeSegmented } from "../ui/ThemeSwitch";

const SPEEDS: { id: string; label: string; v: number }[] = [
  { id: "quiet", label: "Quieto", v: 0.25 },
  { id: "soft", label: "Suave", v: 0.6 },
  { id: "normal", label: "Normal", v: 1 },
  { id: "lively", label: "Vivo", v: 1.8 },
];
const nearestSpeed = (v: number) => SPEEDS.reduce((b, s) => (Math.abs(s.v - v) < Math.abs(b.v - v) ? s : b)).id;

const Slider = ({
  label,
  value,
  min,
  max,
  step,
  onChange,
  format,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
  format: (v: number) => string;
}) => (
  <label className="block">
    <span className="flex items-center justify-between mb-2">
      <span className="text-white/80 text-[14px] font-medium">{label}</span>
      <span className="text-white/55 text-[12px] tabular-nums font-mono">{format(value)}</span>
    </span>
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(parseFloat(e.target.value))}
      className="w-full h-2 rounded-full appearance-none cursor-pointer bg-white/[0.1] accent-[rgb(var(--cyan))]"
    />
  </label>
);

export const AppearancePanel = () => {
  const { appearance: a, update, reset, saved } = useAppearance();
  const { resolved } = useTheme();

  return (
    <div className="space-y-6">
      {/* vista previa en vivo: usa las mismas variables que el resto de la app */}
      <div
        className="ticks relative overflow-hidden rounded-[2rem] h-[190px] sm:h-[210px] [isolation:isolate] [-webkit-mask-image:linear-gradient(black,black)] [mask-image:linear-gradient(black,black)]"
        style={{ background: "rgb(var(--panel))", boxShadow: "var(--glass-shadow), inset 0 0 0 1px var(--glass-edge)" }}
      >
        <NoisyBlob color="var(--blob-a)" size={320} blur={50} className="blob-float opacity-[0.7] -top-[30%] -left-[8%]" />
        <NoisyBlob color="var(--blob-b)" size={280} blur={55} className="blob-float-alt opacity-[0.55] -bottom-[30%] -right-[4%]" />
        <GrainOverlay />
        <div className="relative z-10 h-full p-6 flex flex-col justify-between">
          <span className="eyebrow">Vista previa</span>
          <div>
            <span className="eyebrow block mb-1">Patrimonio total</span>
            <span className="font-display font-bold text-white text-[2.6rem] sm:text-[3.2rem] leading-none tabular-nums">$12,480</span>
          </div>
        </div>
      </div>

      <Surface className="p-5 rounded-3xl">
        <Eyebrow className="mb-3">Tema</Eyebrow>
        <ThemeSegmented />
      </Surface>

      <Surface className="p-5 rounded-3xl">
        <Eyebrow className="mb-4">Paleta</Eyebrow>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {PRESETS.map((p) => {
            const t = resolved === "dark" ? p.dark : p.light;
            const on = a.preset === p.id;
            return (
              <button
                key={p.id}
                onClick={() => update({ preset: p.id })}
                aria-pressed={on}
                className={`group text-left rounded-2xl p-2 border transition-all ${on ? "border-cyan-neon/70 bg-white/[0.08]" : "border-line hover:bg-white/[0.05]"}`}
              >
                <span className="relative block h-16 rounded-xl overflow-hidden" style={{ background: resolved === "dark" ? "#15093a" : "#f4f0ff" }}>
                  <span className="absolute w-14 h-14 rounded-full -left-2 -top-3" style={{ background: t.a, filter: "blur(14px)", opacity: 0.9 }} />
                  <span className="absolute w-12 h-12 rounded-full -right-2 -bottom-3" style={{ background: t.b, filter: "blur(14px)", opacity: 0.85 }} />
                  <span className="absolute w-8 h-8 rounded-full right-5 top-1" style={{ background: t.c, filter: "blur(12px)", opacity: 0.6 }} />
                  {on && (
                    <span className="absolute right-1.5 top-1.5 w-5 h-5 rounded-full bg-cyan-neon text-snow flex items-center justify-center">
                      <Check className="w-3 h-3" strokeWidth={3} />
                    </span>
                  )}
                </span>
                <span className="flex items-center gap-2 mt-2 px-1 text-[13px] font-semibold text-white">
                  <span className="w-2 h-2 rounded-full" style={{ background: `rgb(${t.accent})` }} />
                  {p.name}
                </span>
              </button>
            );
          })}
          {/* propia */}
          <button
            onClick={() => update({ preset: "custom" })}
            aria-pressed={a.preset === "custom"}
            className={`text-left rounded-2xl p-2 border transition-all ${a.preset === "custom" ? "border-cyan-neon/70 bg-white/[0.08]" : "border-line hover:bg-white/[0.05]"}`}
          >
            <span className="relative block h-16 rounded-xl overflow-hidden" style={{ background: resolved === "dark" ? "#15093a" : "#f4f0ff" }}>
              <span className="absolute w-14 h-14 rounded-full -left-2 -top-3" style={{ background: a.customA, filter: "blur(14px)", opacity: 0.9 }} />
              <span className="absolute w-12 h-12 rounded-full -right-2 -bottom-3" style={{ background: a.customB, filter: "blur(14px)", opacity: 0.85 }} />
              {a.preset === "custom" && (
                <span className="absolute right-1.5 top-1.5 w-5 h-5 rounded-full bg-cyan-neon text-snow flex items-center justify-center">
                  <Check className="w-3 h-3" strokeWidth={3} />
                </span>
              )}
            </span>
            <span className="block mt-2 px-1 text-[13px] font-semibold text-white">Propia</span>
          </button>
        </div>

        {a.preset === "custom" && (
          <div className="mt-5 grid sm:grid-cols-2 gap-5 pt-5 border-t border-line">
            {(
              [
                ["Blob principal", "customA", a.customA],
                ["Blob secundario", "customB", a.customB],
              ] as const
            ).map(([label, key, val]) => (
              <div key={key}>
                <div className="flex items-center justify-between mb-2.5">
                  <span className="text-white/80 text-[14px] font-medium">{label}</span>
                  <label className="flex items-center gap-2 text-[12px] text-white/55 font-mono cursor-pointer">
                    {val.toUpperCase()}
                    <input
                      type="color"
                      value={val}
                      onChange={(e) => update({ [key]: e.target.value } as any)}
                      className="w-8 h-8 rounded-lg bg-transparent border border-white/[0.15] cursor-pointer p-0.5"
                      aria-label={`Elegir ${label.toLowerCase()}`}
                    />
                  </label>
                </div>
                <ColorPicker value={val} onChange={(c) => update({ [key]: c } as any)} />
              </div>
            ))}
          </div>
        )}
      </Surface>

      <Surface className="p-5 rounded-3xl space-y-6">
        <Eyebrow>Blobs y ruido</Eyebrow>
        <Slider label="Intensidad de los blobs" value={a.intensity} min={0.3} max={1.5} step={0.05} onChange={(v) => update({ intensity: v })} format={(v) => `${Math.round(v * 100)}%`} />
        <div>
          <span className="block text-white/80 text-[14px] font-medium mb-2">Movimiento</span>
          <Segmented options={SPEEDS.map((s) => ({ id: s.id, label: s.label }))} value={nearestSpeed(a.speed)} onChange={(id) => update({ speed: SPEEDS.find((s) => s.id === id)!.v })} />
        </div>
        <Slider label="Cantidad de ruido (grano)" value={a.grain} min={0} max={2} step={0.05} onChange={(v) => update({ grain: v })} format={(v) => (v === 0 ? "Sin ruido" : `${Math.round(v * 100)}%`)} />
      </Surface>

      <div className="flex items-center justify-between gap-3 pb-2">
        <span className="text-[13px] flex items-center gap-2 min-h-[24px]" aria-live="polite">
          {saved === "saving" && (
            <span className="text-white/55 flex items-center gap-2">
              <Loader2 className="w-3.5 h-3.5 animate-spin" /> Guardando…
            </span>
          )}
          {saved === "saved" && (
            <span className="text-[rgb(var(--ok))] flex items-center gap-2">
              <Check className="w-3.5 h-3.5" /> Guardado en tu cuenta
            </span>
          )}
          {saved === "error" && (
            <span className="text-pink-neon flex items-center gap-2">
              <AlertTriangle className="w-3.5 h-3.5" /> Sin conexión: se guardó solo en este dispositivo
            </span>
          )}
        </span>
        <GhostButton onClick={reset} disabled={JSON.stringify(a) === JSON.stringify(DEFAULT_APPEARANCE)}>
          <RotateCcw className="w-4 h-4" /> Restablecer
        </GhostButton>
      </div>
    </div>
  );
};

export type { PresetId };
