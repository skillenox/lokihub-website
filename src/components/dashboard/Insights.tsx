import React, { useMemo, useRef, useEffect } from "react";
import { ArrowDownLeft, ArrowUpRight, Scale, CalendarClock, ChevronRight } from "lucide-react";
import { DonutBreakdown } from "../ui/Donut";
import gsap from "gsap";
import { useAppContext } from "../../context/AppContext";
import { Surface, fmtMoney, Pill } from "../ui/kit";

const compact = (n: number) => {
  const abs = Math.abs(n);
  const body = "$" + new Intl.NumberFormat("es-US", { notation: "compact", maximumFractionDigits: 1 }).format(abs).replace(/\s/g, "");
  return n < 0 ? "-" + body : body;
};

const isSameMonth = (d: Date, ref: Date) => d.getMonth() === ref.getMonth() && d.getFullYear() === ref.getFullYear();

/** Transacciones del alcance actual (todas las cuentas o la cuenta elegida), sin filtros de la lista */
export const useScopedTx = () => {
  const { transactions, selectedAccountId } = useAppContext();
  return useMemo(
    () => (selectedAccountId ? transactions.filter((t) => t.account_id === selectedAccountId) : transactions),
    [transactions, selectedAccountId],
  );
};

const delta = (cur: number, prev: number) => (prev > 0 ? Math.round(((cur - prev) / prev) * 100) : null);

// ─── KPIs del mes: tres tarjetas simetricas ───
export const MonthlyKpis = () => {
  const tx = useScopedTx();
  const ref = useRef<HTMLDivElement>(null);

  const k = useMemo(() => {
    const now = new Date();
    const prev = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    let inc = 0, exp = 0, pInc = 0, pExp = 0;
    for (const t of tx) {
      const d = new Date(t.date);
      const cur = isSameMonth(d, now);
      const pre = isSameMonth(d, prev);
      if (t.type === "income") {
        if (cur) inc += t.amount;
        if (pre) pInc += t.amount;
      } else {
        if (cur) exp += t.amount;
        if (pre) pExp += t.amount;
      }
    }
    return { inc, exp, net: inc - exp, dInc: delta(inc, pInc), dExp: delta(exp, pExp) };
  }, [tx]);

  useEffect(() => {
    if (!ref.current) return;
    const c = gsap.context(() => gsap.from(ref.current!.children, { opacity: 0, y: 14, duration: 0.5, stagger: 0.07, ease: "power3.out", delay: 0.15 }));
    return () => c.revert();
  }, []);

  const month = new Date().toLocaleDateString("es-ES", { month: "long" });
  const items = [
    { label: "Ingresos", value: k.inc, icon: ArrowDownLeft, tone: "text-[rgb(var(--ok))]", chip: k.dInc, good: true },
    { label: "Gastos", value: k.exp, icon: ArrowUpRight, tone: "text-pink-neon", chip: k.dExp, good: false },
    { label: "Balance", value: k.net, icon: Scale, tone: k.net >= 0 ? "text-cyan-neon" : "text-pink-neon", chip: null, good: true },
  ];

  return (
    <div ref={ref} className="glass-card grid grid-cols-3 divide-x divide-line rounded-[1.4rem] sm:rounded-3xl">
      {items.map((it) => (
        <div key={it.label} className="min-w-0 px-3.5 py-4 sm:px-6 sm:py-5">
          <div className="flex items-center gap-1.5 mb-2 sm:mb-3">
            <it.icon className={`w-3.5 h-3.5 shrink-0 ${it.tone}`} strokeWidth={2.4} />
            <span className="text-white/55 text-[12px] sm:text-[13px] font-medium">{it.label}</span>
          </div>
          <p className={`font-display font-bold tabular-nums leading-none text-[1.05rem] sm:text-[1.7rem] text-white`}>
            <span className="sm:hidden">{compact(it.value)}</span>
            <span className="hidden sm:inline">{fmtMoney(it.value)}</span>
          </p>
          <p className="mt-2 sm:mt-3 text-[11px] sm:text-[12px] text-white/50 flex items-center gap-1.5 flex-wrap">
            <span className="capitalize">{month}</span>
            {it.chip !== null && (
              <span className={`font-semibold tabular-nums ${(it.chip <= 0) === it.good ? "text-white/50" : ""} ${it.chip > 0 ? (it.good ? "text-[rgb(var(--ok))]" : "text-pink-neon") : "text-white/50"}`}>
                {it.chip > 0 ? "▲" : it.chip < 0 ? "▼" : "•"} {Math.abs(it.chip)}%
              </span>
            )}
          </p>
        </div>
      ))}
    </div>
  );
};

// ─── gastos del mes por categoria (mini) ───
export const SpendingMini = () => {
  const tx = useScopedTx();
  const { categories, setActivePage } = useAppContext();

  const { rows, total } = useMemo(() => {
    const now = new Date();
    const m: Record<string, number> = {};
    let total = 0;
    for (const t of tx) {
      if (t.type !== "expense" || !isSameMonth(new Date(t.date), now)) continue;
      const key = categories.some((c) => c.name === t.category) ? t.category : "Otros";
      m[key] = (m[key] || 0) + t.amount;
      total += t.amount;
    }
    const rows = Object.entries(m)
      .sort((a, b) => b[1] - a[1])
      .map(([name, amount]) => ({ name, amount, color: categories.find((c) => c.name === name)?.color || "#8b7bb8" }));
    return { rows, total };
  }, [tx, categories]);

  return (
    <Surface className="p-5 sm:p-6 rounded-3xl">
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-display font-bold text-[17px] text-white">Gastos por categoría</h3>
        <button onClick={() => setActivePage("categorias")} className="text-[12px] font-semibold text-cyan-neon flex items-center gap-0.5 hover:gap-1.5 transition-all min-h-[44px] -my-3">
          Ver todo <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
      {rows.length === 0 ? (
        <p className="text-white/50 text-sm py-6 text-center">Aún no hay gastos este mes.</p>
      ) : (
        <DonutBreakdown data={rows} size={168} maxRows={4} centerLabel="este mes" />
      )}
    </Surface>
  );
};

// ─── proximos pagos (suscripciones + tarjetas) ───
const parseDay = (s: string) => {
  const [y, m, d] = s.slice(0, 10).split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
};
const todayStart = () => {
  const t = new Date();
  return new Date(t.getFullYear(), t.getMonth(), t.getDate());
};
const daysToDay = (day: number) => {
  const now = new Date();
  const today = todayStart();
  const clamp = (y: number, mo: number) => Math.min(day, new Date(y, mo + 1, 0).getDate());
  let target = new Date(now.getFullYear(), now.getMonth(), clamp(now.getFullYear(), now.getMonth()));
  if (target < today) {
    const mo = now.getMonth() + 1;
    target = new Date(now.getFullYear(), mo, clamp(now.getFullYear(), mo));
  }
  return Math.round((target.getTime() - today.getTime()) / 864e5);
};

export const UpcomingPayments = () => {
  const { subscriptions, creditCards, setActivePage } = useAppContext();

  const items = useMemo(() => {
    const out: { key: string; name: string; days: number; amount: number; color: string; kind: "sub" | "card"; label: string }[] = [];
    for (const s of subscriptions) {
      if (!(s.active === 1 || s.active === true) || !s.next_billing) continue;
      const days = Math.round((parseDay(s.next_billing).getTime() - todayStart().getTime()) / 864e5);
      if (days <= 14) out.push({ key: "s" + s.id, name: s.name, days, amount: s.amount, color: s.color, kind: "sub", label: s.kind === "service" ? "Servicio" : s.kind === "other" ? "Pago recurrente" : "Suscripción" });
    }
    for (const c of creditCards) {
      if (!(c.active === 1 || c.active === true) || c.total_debt <= 0) continue;
      const days = daysToDay(c.payment_due_date);
      if (days <= 14) out.push({ key: "c" + c.id, name: c.name, days, amount: c.monthly_payment || c.total_debt, color: c.color, kind: "card", label: "Tarjeta" });
    }
    return out.sort((a, b) => a.days - b.days).slice(0, 4);
  }, [subscriptions, creditCards]);

  const when = (d: number) => (d < 0 ? `Hace ${-d} d` : d === 0 ? "Hoy" : d === 1 ? "Mañana" : `En ${d} días`);

  return (
    <Surface className="p-5 sm:p-6 rounded-3xl">
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-display font-bold text-[17px] text-white">Próximos pagos</h3>
        <CalendarClock className="w-4 h-4 text-white/45" />
      </div>
      {items.length === 0 ? (
        <p className="text-white/50 text-sm py-5 text-center">Nada por pagar en los próximos 14 días.</p>
      ) : (
        <ul className="space-y-2">
          {items.map((it) => (
            <li key={it.key}>
              <button
                onClick={() => setActivePage(it.kind === "sub" ? "suscripciones" : "tarjetas")}
                className="w-full flex items-center gap-3 p-2.5 -mx-1 rounded-2xl hover:bg-white/[0.05] transition-colors text-left"
              >
                <span
                  className="w-10 h-10 rounded-xl flex items-center justify-center font-display font-bold shrink-0"
                  style={{ color: it.color, background: `${it.color}24` }}
                >
                  {it.name.trim()[0]?.toUpperCase()}
                </span>
                <span className="flex-1 min-w-0">
                  <span className="block text-white font-medium text-[14px] truncate">{it.name}</span>
                  <span className="block text-white/50 text-[12px]">{it.kind === "card" ? "Tarjeta" : it.label}</span>
                </span>
                <span className="flex flex-col items-end gap-1 shrink-0">
                  <span className="text-white font-semibold text-[14px] tabular-nums">{fmtMoney(it.amount)}</span>
                  <Pill tone={it.days <= 2 ? "bad" : it.days <= 7 ? "warn" : "neutral"}>{when(it.days)}</Pill>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </Surface>
  );
};
