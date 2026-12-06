import React from "react";
import { CalendarDays, Check, ChevronDown, Loader2, X } from "lucide-react";
import { fmtDay, todayISO } from "../../lib/dates";

/**
 * Kit visual compartido por las pestañas (categorias, cuentas, suscripciones, tarjetas).
 * Paleta del blob: morado de la marca, acento lila para texto, rosa = negativo.
 * Superficies planas sobre el grano (nada de vidrio ni degradados en los controles).
 * Regla de legibilidad: texto secundario >= white/50, nunca por debajo de white/40.
 */

export const fmtMoney = (n: number, opts: { sign?: boolean } = {}) => {
  const abs = Math.abs(Math.round(n));
  const body = "$" + abs.toLocaleString("es-US", { maximumFractionDigits: 0 });
  if (n < 0) return "-" + body;
  return opts.sign && n > 0 ? "+" + body : body;
};

/** "#rrggbb" + alpha 0..1 -> rgba() (soporta #rgb y colores invalidos) */
export const withAlpha = (hex: string, a: number) => {
  let h = (hex || "").replace("#", "");
  if (h.length === 3) h = h.split("").map((c) => c + c).join("");
  if (!/^[0-9a-fA-F]{6}$/.test(h)) return `rgba(255,255,255,${a})`;
  const n = parseInt(h, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
};

export const PAGE_WRAP = "pt-2 lg:pt-4 pb-6 lg:pb-12 min-h-[70vh]";

export const PageHeader = ({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: React.ReactNode;
  action?: React.ReactNode;
}) => (
  <div className="flex items-end justify-between gap-4 mb-6">
    <div className="min-w-0">
      <h2 className="font-display text-[1.6rem] sm:text-[1.85rem] leading-tight font-bold tracking-tight text-white">{title}</h2>
      {subtitle && <p className="text-white/55 text-[13px] mt-1">{subtitle}</p>}
    </div>
    {action}
  </div>
);

/** Boton primario: solido con el color de la marca (.btn-primary en index.css) */
export const PrimaryButton = ({
  children,
  className = "",
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement>) => (
  <button
    {...rest}
    className={`shrink-0 inline-flex items-center justify-center gap-2 px-4 min-h-[44px] rounded-2xl text-snow text-sm font-semibold border border-line btn-primary hover:brightness-110 active:scale-95 transition-all disabled:opacity-40 disabled:pointer-events-none ${className}`}
  >
    {children}
  </button>
);

export const GhostButton = ({
  children,
  className = "",
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement>) => (
  <button
    {...rest}
    className={`inline-flex items-center justify-center gap-2 px-4 min-h-[40px] rounded-xl text-white/80 hover:text-white text-sm font-semibold bg-white/[0.06] hover:bg-white/[0.1] border border-line active:scale-95 transition-all disabled:opacity-40 ${className}`}
  >
    {children}
  </button>
);

/** Superficie de vidrio. `tint` tinta suavemente el borde/fondo con un color de usuario */
export const Surface = ({
  children,
  className = "",
  tint,
  style,
  ...rest
}: {
  tint?: string;
} & React.HTMLAttributes<HTMLDivElement>) => (
  <div
    {...rest}
    className={`glass-card rounded-2xl ${className}`}
    style={{
      ...(tint
        ? {
            background: `linear-gradient(${withAlpha(tint, 0.06)}, ${withAlpha(tint, 0.06)}), var(--surface)`,
          }
        : null),
      ...style,
    }}
  >
    {children}
  </div>
);

export const Eyebrow = ({ children, className = "" }: { children: React.ReactNode; className?: string }) => (
  <span className={`block text-white/55 text-[13px] font-medium ${className}`}>
    {children}
  </span>
);

export const StatTile = ({
  label,
  value,
  tone = "default",
  hint,
}: {
  label: string;
  value: React.ReactNode;
  tone?: "default" | "good" | "bad" | "warn" | "accent";
  hint?: React.ReactNode;
}) => {
  const color =
    tone === "good"
      ? "text-emerald-300"
      : tone === "bad"
        ? "text-pink-neon"
        : tone === "warn"
          ? "text-amber-300"
          : tone === "accent"
            ? "text-cyan-neon"
            : "text-white";
  return (
    <div className="min-w-0">
      <Eyebrow>{label}</Eyebrow>
      <span className={`block mt-1 text-[1.35rem] sm:text-2xl font-bold tabular-nums tracking-tight truncate ${color}`}>
        {value}
      </span>
      {hint && <span className="block text-white/45 text-[12px] mt-0.5">{hint}</span>}
    </div>
  );
};

/** Icono dentro de un circulo tintado con el color del usuario */
export const IconTile = ({
  color,
  children,
  size = 44,
}: {
  color: string;
  children: React.ReactNode;
  size?: number;
}) => (
  <div
    className="rounded-2xl flex items-center justify-center shrink-0"
    style={{
      width: size,
      height: size,
      background: withAlpha(color, 0.16),
      color,
    }}
  >
    {children}
  </div>
);

export const ProgressBar = ({
  value,
  color = "rgb(var(--cyan))",
  height = 6,
  track = "rgb(var(--ink) / 0.07)",
}: {
  value: number; // 0..100
  color?: string;
  height?: number;
  track?: string;
}) => (
  <div
    className="w-full rounded-full overflow-hidden"
    style={{ height, background: track }}
    role="progressbar"
    aria-valuenow={Math.round(Math.min(100, Math.max(0, value)))}
    aria-valuemin={0}
    aria-valuemax={100}
  >
    <div
      className="h-full rounded-full transition-[width] duration-700 ease-out"
      style={{
        width: `${Math.min(100, Math.max(0, value))}%`,
        background: color,
      }}
    />
  </div>
);

export const Pill = ({
  children,
  tone = "neutral",
}: {
  children: React.ReactNode;
  tone?: "neutral" | "good" | "bad" | "warn" | "accent";
}) => {
  const map: Record<string, string> = {
    neutral: "text-white/55",
    good: "text-emerald-300",
    bad: "text-pink-neon",
    warn: "text-amber-300",
    accent: "text-cyan-neon",
  };
  return (
    <span className={`inline-flex items-center gap-1.5 text-[12.5px] font-medium whitespace-nowrap ${map[tone]}`}>
      {tone !== "neutral" && <span className="w-1.5 h-1.5 rounded-full bg-current shrink-0" />}
      {children}
    </span>
  );
};

/** Control segmentado (filtros de periodo, orden, etc.) */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { id: T; label: string; count?: number }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <div
      className="inline-flex p-1 rounded-xl bg-white/[0.04] border border-line max-w-full overflow-x-auto scrollbar-hide"
      role="tablist"
    >
      {options.map((o) => (
        <button
          key={o.id}
          role="tab"
          aria-selected={value === o.id}
          onClick={() => onChange(o.id)}
          className={`px-3.5 min-h-[34px] rounded-lg text-[13px] font-semibold whitespace-nowrap transition-all ${
            value === o.id ? "seg-on border border-transparent text-white" : "border border-transparent text-white/55 hover:text-white/80 hover:bg-white/[0.06]"
          }`}
        >
          {o.label}
          {o.count !== undefined && (
            <span
              className={`ml-2 inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full text-[11px] font-bold tabular-nums ${
                value === o.id ? "bg-white/20 text-white" : "bg-white/[0.08] text-white/55"
              }`}
            >
              {o.count}
            </span>
          )}
        </button>
      ))}
    </div>
  );
}

export const EmptyState = ({
  icon,
  title,
  text,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  text?: string;
  action?: React.ReactNode;
}) => (
  <Surface className="px-6 py-12 text-center flex flex-col items-center">
    <div className="w-14 h-14 rounded-2xl bg-white/[0.05] border border-line flex items-center justify-center text-white/45 mb-4">
      {icon}
    </div>
    <p className="text-white/85 font-semibold">{title}</p>
    {text && <p className="text-white/50 text-sm mt-1 max-w-xs">{text}</p>}
    {action && <div className="mt-5">{action}</div>}
  </Surface>
);

/**
 * Campo de formulario con etiqueta visible (no solo placeholder).
 * `group` para controles con varios botones (chips): un <label> reenviaria el clic al primero.
 */
export const Field = ({
  label,
  hint,
  children,
  group,
  className = "",
}: {
  label: string;
  hint?: React.ReactNode;
  children: React.ReactNode;
  group?: boolean;
  className?: string;
}) => {
  const Tag = group ? "div" : "label";
  return (
    <Tag className={`block min-w-0 ${className}`}>
      <span className="block text-white/60 text-[13px] font-medium mb-1.5">{label}</span>
      {children}
      {hint && <span className="block text-white/45 text-[12px] leading-snug mt-1.5">{hint}</span>}
    </Tag>
  );
};

/** caja comun de los campos (16px: en iOS los campos mas pequeños provocan zoom al enfocarlos) */
const boxCls =
  "w-full bg-white/[0.05] border border-line rounded-[14px] px-4 min-h-[50px] text-white text-[16px] transition-colors";
export const inputCls = `${boxCls} placeholder-white/30 outline-none focus:border-cyan-neon/55 focus:bg-white/[0.07] tabular-nums`;

/** Lista nativa (en el celular abre el selector del sistema) con flecha propia */
export const Select = ({
  className = "",
  children,
  ...rest
}: React.SelectHTMLAttributes<HTMLSelectElement>) => (
  <div className="relative min-w-0">
    <select {...rest} className={`${inputCls} appearance-none pr-10 cursor-pointer truncate ${className}`}>
      {children}
    </select>
    <ChevronDown className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-white/45" />
  </div>
);

/**
 * Fecha: se muestra en texto ("Hoy", "1 nov 2026") y el selector nativo va invisible encima,
 * asi se ve igual en iPhone, Android y escritorio (el input date nativo de iOS no respeta altura ni ancho).
 */
export const DateInput = ({
  value,
  onChange,
  placeholder = "Elegir fecha",
  clearable,
  label = "Fecha",
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  clearable?: boolean;
  label?: string;
}) => {
  const ref = React.useRef<HTMLInputElement>(null);
  const text = !value ? placeholder : value === todayISO() ? "Hoy" : fmtDay(value, { day: "numeric", month: "short", year: "numeric" });
  return (
    <div
      className={`${boxCls} relative flex items-center gap-2.5 cursor-pointer focus-within:border-cyan-neon/55`}
      onClick={() => {
        try {
          ref.current?.showPicker?.();
        } catch {
          /* algunos navegadores solo lo abren con el toque directo */
        }
      }}
    >
      <CalendarDays className="w-[18px] h-[18px] text-white/45 shrink-0" />
      <span className={`flex-1 min-w-0 truncate ${value ? "text-white" : "text-white/35"}`}>{text}</span>
      <input
        ref={ref}
        type="date"
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer [color-scheme:light_dark]"
      />
      {clearable && value && (
        <button
          type="button"
          aria-label="Quitar fecha"
          onClick={(e) => {
            e.stopPropagation();
            onChange("");
          }}
          className="relative z-10 -mr-2 w-8 h-8 rounded-full flex items-center justify-center text-white/45 hover:text-white hover:bg-white/10"
        >
          <X className="w-4 h-4" />
        </button>
      )}
    </div>
  );
};

/** "48000" -> "48,000" (mismo formato que fmtMoney) */
const groupDigits = (raw: string) => (raw ? Number(raw).toLocaleString("es-US", { maximumFractionDigits: 0 }) : "");

/** Monto en pesos: teclado numerico, separador de miles mientras se escribe, guarda solo digitos */
export const MoneyInput = ({
  value,
  onChange,
  autoFocus,
  onEnter,
  placeholder = "0",
  big,
  label = "Monto",
}: {
  value: string;
  onChange: (raw: string) => void;
  autoFocus?: boolean;
  onEnter?: () => void;
  placeholder?: string;
  big?: boolean;
  label?: string;
}) => (
  <div className={`${boxCls} flex items-center gap-1.5 focus-within:border-cyan-neon/55 focus-within:bg-white/[0.07] ${big ? "min-h-[64px]" : ""}`}>
    <span className={`text-white/40 font-semibold ${big ? "text-[26px]" : ""}`}>$</span>
    <input
      type="text"
      inputMode="numeric"
      autoComplete="off"
      aria-label={label}
      value={groupDigits(value)}
      onChange={(e) => onChange(e.target.value.replace(/\D/g, "").replace(/^0+(?=\d)/, "").slice(0, 13))}
      onKeyDown={(e) => e.key === "Enter" && onEnter?.()}
      autoFocus={autoFocus}
      placeholder={placeholder}
      className={`flex-1 min-w-0 bg-transparent outline-none text-white placeholder-white/30 tabular-nums ${
        big ? "font-display font-bold text-[30px] tracking-tight" : "text-[16px]"
      }`}
    />
  </div>
);

/** Selector en chips (categorias, cuentas): se ve todo de un vistazo y se toca con el pulgar */
export const ChipPicker = ({
  items,
  value,
  onChange,
  noneLabel,
}: {
  items: { id: string; label: string; color?: string; icon?: React.ElementType }[];
  value: string | null;
  onChange: (id: string | null) => void;
  noneLabel?: string;
}) => {
  const chip = (id: string | null, label: string, color?: string, Icon?: React.ElementType) => {
    const on = value === id;
    return (
      <button
        key={id ?? "__none"}
        type="button"
        aria-pressed={on}
        onClick={() => onChange(id)}
        className={`inline-flex items-center gap-2 pl-3 pr-3.5 min-h-[44px] rounded-full text-[14px] font-medium border transition-all active:scale-95 max-w-full ${
          on ? "text-white font-semibold" : "text-white/70 border-line bg-white/[0.04] hover:bg-white/[0.08]"
        }`}
        style={on ? { background: withAlpha(color || "#8b7bb8", 0.2), borderColor: withAlpha(color || "#8b7bb8", 0.6) } : undefined}
      >
        {on ? (
          <Check className="w-3.5 h-3.5 shrink-0" style={{ color: color || undefined }} strokeWidth={3} />
        ) : Icon ? (
          <Icon className="w-4 h-4 shrink-0" style={{ color: color || undefined }} />
        ) : (
          <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: color || "rgb(var(--ink) / 0.25)" }} />
        )}
        <span className="truncate">{label}</span>
      </button>
    );
  };
  return (
    <div className="flex flex-wrap gap-2">
      {noneLabel !== undefined && chip(null, noneLabel)}
      {items.map((it) => chip(it.id, it.label, it.color, it.icon))}
    </div>
  );
};

/** Interruptor con texto (reemplaza las casillas de verificacion) */
export const Switch = ({
  checked,
  onChange,
  title,
  text,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  title: string;
  text?: string;
}) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    onClick={() => onChange(!checked)}
    className="w-full flex items-center gap-4 p-3.5 rounded-2xl bg-white/[0.04] border border-line text-left"
  >
    <span className="flex-1 min-w-0">
      <span className="block text-white/90 text-[15px] font-medium">{title}</span>
      {text && <span className="block text-white/50 text-[12.5px] leading-snug mt-0.5">{text}</span>}
    </span>
    <span className={`relative shrink-0 w-[46px] h-[28px] rounded-full transition-colors ${checked ? "bg-[rgb(var(--glow2))]" : "bg-white/[0.14]"}`}>
      <span
        className={`absolute top-[3px] left-[3px] w-[22px] h-[22px] rounded-full bg-snow shadow-md transition-transform duration-200 ${
          checked ? "translate-x-[18px]" : ""
        }`}
      />
    </span>
  </button>
);

/** Aviso de confirmacion en linea para acciones destructivas */
export const ConfirmBox = ({
  text,
  confirmLabel = "Eliminar",
  busy,
  onConfirm,
  onCancel,
}: {
  text: React.ReactNode;
  confirmLabel?: string;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) => (
  <div className="p-3.5 rounded-2xl bg-pink-neon/[0.08] border border-pink-neon/25" role="alertdialog">
    <p className="text-white/85 text-[14px] leading-snug">{text}</p>
    <div className="flex gap-2 mt-3">
      <button
        type="button"
        onClick={onCancel}
        disabled={busy}
        className="flex-1 min-h-[42px] rounded-xl bg-white/[0.08] text-white/80 text-[14px] font-semibold active:scale-95 transition-transform"
      >
        Cancelar
      </button>
      <button
        type="button"
        onClick={onConfirm}
        disabled={busy}
        className="flex-1 min-h-[42px] rounded-xl bg-pink-neon text-snow text-[14px] font-semibold disabled:opacity-60 flex items-center justify-center gap-1.5 active:scale-95 transition-transform"
      >
        {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : confirmLabel}
      </button>
    </div>
  </div>
);

export const COLOR_PRESETS = [
  "#FF2A85", "#FF6B6B", "#F59E0B", "#F97316",
  "#22C55E", "#10B981", "#00E5FF", "#3B82F6",
  "#6366F1", "#7B2FBE", "#A855F7", "#EC4899",
];

export const ColorPicker = ({ value, onChange }: { value: string; onChange: (c: string) => void }) => (
  <div className="flex flex-wrap gap-2.5">
    {(COLOR_PRESETS.includes(value) || !/^#[0-9a-fA-F]{6}$/.test(value) ? COLOR_PRESETS : [value, ...COLOR_PRESETS]).map((c) => (
      <button
        key={c}
        type="button"
        aria-label={`Color ${c}`}
        aria-pressed={value === c}
        onClick={() => onChange(c)}
        className={`w-9 h-9 rounded-full transition-all ${
          value === c ? "ring-2 ring-white/70 ring-offset-2 ring-offset-bg0 scale-110" : "hover:scale-110"
        }`}
        style={{ backgroundColor: c }}
      />
    ))}
  </div>
);

/** Rango de fechas comun a las pestañas */
export type Period = "month" | "30d" | "all";
export const PERIOD_OPTIONS: { id: Period; label: string }[] = [
  { id: "month", label: "Este mes" },
  { id: "30d", label: "30 días" },
  { id: "all", label: "Todo" },
];
export const inPeriod = (iso: string, p: Period) => {
  if (p === "all") return true;
  const d = new Date(iso);
  const now = new Date();
  if (p === "month") return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
  return now.getTime() - d.getTime() <= 30 * 864e5 && d.getTime() <= now.getTime() + 864e5;
};
