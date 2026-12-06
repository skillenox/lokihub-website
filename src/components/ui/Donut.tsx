import React, { useEffect, useMemo, useState } from "react";
import { fmtMoney } from "./kit";

export type Slice = { name: string; amount: number; color: string };

/**
 * Dona propia en SVG (sin tooltip flotante): al pasar el mouse o enfocar una fila/segmento,
 * el segmento crece, los demas se atenuan y el centro muestra el detalle. Lista y dona estan sincronizadas.
 */
export const DonutBreakdown = ({
  data,
  size = 220,
  maxRows = 6,
  centerLabel = "total gastado",
  className = "",
}: {
  data: Slice[];
  size?: number;
  maxRows?: number;
  centerLabel?: string;
  className?: string;
}) => {
  const [active, setActive] = useState<number | null>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const t = requestAnimationFrame(() => setReady(true));
    return () => cancelAnimationFrame(t);
  }, []);

  const total = useMemo(() => data.reduce((s, d) => s + d.amount, 0), [data]);
  const stroke = size * 0.115;
  const r = (size - stroke * 1.6) / 2;
  const C = 2 * Math.PI * r;
  const gap = data.length > 1 ? Math.min(7, C * 0.012) : 0;

  let acc = 0;
  const segs = data.map((d, i) => {
    const frac = total > 0 ? d.amount / total : 0;
    const len = Math.max(0, frac * C - gap);
    const start = acc;
    acc += frac * C;
    return { ...d, i, len, start, pct: frac * 100 };
  });

  const cur = active !== null ? segs[active] : null;
  // el texto del centro se ajusta al hueco de la dona (cifras largas en donas chicas)
  const holeW = (r - stroke / 2) * 2 * 0.84;
  const fit = (text: string, base: number) => Math.min(base, holeW / (text.length * 0.6));
  const rows = segs.slice(0, maxRows);
  const rest = segs.length - rows.length;
  const restAmount = segs.slice(maxRows).reduce((s, x) => s + x.amount, 0);

  return (
    <div className={`flex flex-col sm:flex-row items-center gap-6 sm:gap-8 ${className}`}>
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="overflow-visible" role="img" aria-label="Distribución de gastos por categoría">
          {/* pista */}
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgb(var(--ink) / 0.06)" strokeWidth={stroke} />
          <g transform={`rotate(-90 ${size / 2} ${size / 2})`}>
            {segs.map((s) => {
              const on = active === s.i;
              const dim = active !== null && !on;
              return (
                <circle
                  key={s.name}
                  cx={size / 2}
                  cy={size / 2}
                  r={r}
                  fill="none"
                  stroke={s.color}
                  strokeWidth={on ? stroke * 1.28 : stroke}
                  strokeDasharray={`${ready ? s.len : 0} ${C}`}
                  strokeDashoffset={-(s.start + gap / 2)}
                  strokeLinecap="butt"
                  opacity={dim ? 0.28 : 1}
                  tabIndex={0}
                  role="img"
                  aria-label={`${s.name}: ${fmtMoney(s.amount)}, ${Math.round(s.pct)}%`}
                  onMouseEnter={() => setActive(s.i)}
                  onMouseLeave={() => setActive(null)}
                  onFocus={() => setActive(s.i)}
                  onBlur={() => setActive(null)}
                  style={{
                    transition: "stroke-dasharray 0.9s cubic-bezier(.22,1,.36,1), stroke-width .25s ease, opacity .25s ease",
                    cursor: "pointer",
                    outline: "none",
                    filter: on ? `drop-shadow(0 0 10px ${s.color}99)` : undefined,
                  }}
                />
              );
            })}
          </g>
        </svg>

        {/* centro: detalle del segmento activo o total */}
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none px-3">
          {cur ? (
            <>
              <span className="text-[12px] font-semibold truncate max-w-full" style={{ color: cur.color }}>
                {cur.name}
              </span>
              <span className="font-display font-bold text-white tabular-nums leading-tight" style={{ fontSize: fit(fmtMoney(cur.amount), size * 0.115) }}>
                {fmtMoney(cur.amount)}
              </span>
              <span className="text-white/55 text-[12px] tabular-nums">{cur.pct.toFixed(cur.pct < 10 ? 1 : 0)}% del total</span>
            </>
          ) : (
            <>
              <span className="font-display font-bold text-white tabular-nums leading-tight" style={{ fontSize: fit(fmtMoney(total), size * 0.12) }}>
                {fmtMoney(total)}
              </span>
              <span className="text-white/50 text-[11px]">{centerLabel}</span>
            </>
          )}
        </div>
      </div>

      {/* lista ordenada, sincronizada con la dona */}
      <ul className="flex-1 min-w-0 w-full space-y-1" onMouseLeave={() => setActive(null)}>
        {rows.map((s) => {
          const on = active === s.i;
          return (
            <li key={s.name}>
              <button
                onMouseEnter={() => setActive(s.i)}
                onFocus={() => setActive(s.i)}
                onBlur={() => setActive(null)}
                className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl text-left transition-colors ${on ? "bg-white/[0.08]" : "hover:bg-white/[0.04]"}`}
              >
                <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: s.color, boxShadow: on ? `0 0 10px ${s.color}` : undefined }} />
                <span className={`flex-1 min-w-0 truncate text-[14px] ${on ? "text-white font-semibold" : "text-white/80"}`}>{s.name}</span>
                <span className="text-white/55 text-[12px] tabular-nums w-10 text-right shrink-0">{Math.round(s.pct)}%</span>
                <span className="text-white font-semibold text-[14px] tabular-nums w-[92px] text-right shrink-0">{fmtMoney(s.amount)}</span>
              </button>
            </li>
          );
        })}
        {rest > 0 && (
          <li className="flex items-center justify-between px-3 py-1.5 text-[12px] text-white/45">
            <span>+{rest} más</span>
            <span className="tabular-nums">{fmtMoney(restAmount)}</span>
          </li>
        )}
      </ul>
    </div>
  );
};
