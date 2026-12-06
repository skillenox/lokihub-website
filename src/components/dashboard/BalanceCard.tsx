import React, { useState, useRef, useEffect, useMemo } from "react";
import { useAppContext } from "../../context/AppContext";
import gsap from "gsap";
import { NoisyBlob, GrainOverlay } from "../effects/NoisyBlob";
import { accountBalance } from "../../lib/finance";
import { Sparkles, Plus, ChevronDown, Check, Eye, EyeOff, TrendingUp, TrendingDown } from "lucide-react";

// modulo-level pa pasar el rect al BalanceModal (morph grow-from-origin)
let cardRect: DOMRect | null = null;
let cardEl: HTMLElement | null = null;
export const setBalanceCardRect = (rect: DOMRect, el?: HTMLElement | null) => { cardRect = rect; if (el) cardEl = el; };
/** rect actual de la tarjeta (sin consumirlo): el modal lo usa para cerrar sobre la posicion real */
export const peekBalanceCardRect = () => (cardEl && cardEl.isConnected ? cardEl.getBoundingClientRect() : null);
export const getBalanceCardRect = () => { const r = cardRect; cardRect = null; return r; };

// rects pa los botones de accion (create y chat)
let chatBarRect: DOMRect | null = null;
export const setChatBarRect = (rect: DOMRect) => { chatBarRect = rect; };
export const getChatBarRect = () => { const r = chatBarRect; chatBarRect = null; return r; };

let addBtnRect: DOMRect | null = null;
export const setAddBtnRect = (rect: DOMRect) => { addBtnRect = rect; };
export const getAddBtnRect = () => { const r = addBtnRect; addBtnRect = null; return r; };

/** Serie de patrimonio de los ultimos `days` dias, hacia atras desde el saldo actual */
const useNetWorthSeries = (days = 30) => {
  const { filteredTransactions, totalBalance } = useAppContext();
  return useMemo(() => {
    const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
    const flow: Record<string, number> = {};
    for (const t of filteredTransactions) {
      if (t.source === "credit") continue; // igual que totalBalance: la compra a credito no mueve las cuentas
      const k = dayKey(new Date(t.date));
      flow[k] = (flow[k] || 0) + (t.type === "income" ? t.amount : -t.amount);
    }
    const out: number[] = [];
    let bal = totalBalance;
    const d = new Date();
    for (let i = 0; i < days; i++) {
      out.unshift(bal);
      bal -= flow[dayKey(d)] || 0;
      d.setDate(d.getDate() - 1);
    }
    return out;
  }, [filteredTransactions, totalBalance, days]);
};

const Sparkline = ({ data, className = "" }: { data: number[]; className?: string }) => {
  const W = 300, H = 90, PAD = 8;
  const min = Math.min(...data), max = Math.max(...data);
  const span = max - min || 1;
  const pts = data.map((v, i) => [(i / (data.length - 1)) * W, PAD + (1 - (v - min) / span) * (H - PAD * 2)] as const);
  // curva suave (Catmull-Rom -> Bezier)
  let d = `M ${pts[0][0]} ${pts[0][1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
    d += ` C ${p1[0] + (p2[0] - p0[0]) / 6} ${p1[1] + (p2[1] - p0[1]) / 6}, ${p2[0] - (p3[0] - p1[0]) / 6} ${p2[1] - (p3[1] - p1[1]) / 6}, ${p2[0]} ${p2[1]}`;
  }
  const last = pts[pts.length - 1];
  const flat = max === min;
  return (
    <div className={`relative ${className}`} aria-hidden>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="w-full h-full overflow-visible">
        <defs>
          <linearGradient id="spark-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="rgb(var(--cyan))" stopOpacity="0.32" />
            <stop offset="1" stopColor="rgb(var(--cyan))" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="spark-line" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="rgb(var(--ink))" stopOpacity="0.35" />
            <stop offset="1" stopColor="rgb(var(--cyan))" />
          </linearGradient>
        </defs>
        <path d={`${d} L ${W} ${H} L 0 ${H} Z`} fill="url(#spark-fill)" opacity={flat ? 0.4 : 1} />
        <path d={d} fill="none" stroke="url(#spark-line)" strokeWidth="2.2" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      </svg>
      <span
        className="absolute w-2.5 h-2.5 rounded-full bg-cyan-neon -translate-x-1/2 -translate-y-1/2 shadow-[0_0_14px_rgb(var(--cyan)/0.9)]"
        style={{ left: "100%", top: `${(last[1] / H) * 100}%` }}
      />
    </div>
  );
};

export const BalanceCard = () => {
  const { totalBalance, openModal, accounts, selectedAccountId, setSelectedAccountId, transactions } = useAppContext();
  const [showAccountPicker, setShowAccountPicker] = useState(false);
  const [hideBalance, setHideBalance] = useState(false);
  const pickerRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const balanceRef = useRef<HTMLSpanElement>(null);
  const chatBtnRef = useRef<HTMLButtonElement>(null);
  const addBtnRef = useRef<HTMLButtonElement>(null);

  const series = useNetWorthSeries(30);
  const change = series[series.length - 1] - series[0];
  const changePct = series[0] !== 0 ? (change / Math.abs(series[0])) * 100 : null;

  const formatCurrency = (val: number) =>
    new Intl.NumberFormat("es-US", { style: "currency", currency: "USD", minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(val);
  const formattedBalance = formatCurrency(totalBalance);

  const getBalanceFontSize = (balance: string) => {
    const length = balance.length;
    if (length > 15) return "text-[2.1rem] sm:text-[3rem] lg:text-[3.6rem]";
    if (length > 12) return "text-[2.6rem] sm:text-[3.6rem] lg:text-[4.4rem]";
    if (length > 10) return "text-[2.9rem] sm:text-[4rem] lg:text-[4.9rem]";
    return "text-[3.3rem] sm:text-[4.4rem] lg:text-[5.4rem]";
  };

  const getAccountBalance = (accId: string) => {
    const acc = accounts.find((a) => a.id === accId);
    return formatCurrency(acc ? accountBalance(acc, transactions) : 0);
  };

  const selectedAccount = accounts.find((a) => a.id === selectedAccountId);
  const accountLabel = selectedAccount ? selectedAccount.name : "Todas las cuentas";

  useEffect(() => {
    const ctx = gsap.context(() => {
      gsap.fromTo(cardRef.current, { opacity: 0, y: 15 }, { opacity: 1, y: 0, duration: 0.55, ease: "power3.out", clearProps: "transform,opacity" });
    });
    return () => ctx.revert();
  }, []);

  useEffect(() => {
    if (showAccountPicker && dropdownRef.current) {
      gsap.from(dropdownRef.current, { opacity: 0, y: -4, duration: 0.2, ease: "power2.out" });
    }
  }, [showAccountPicker]);

  useEffect(() => {
    if (balanceRef.current) gsap.from(balanceRef.current, { scale: 1.04, duration: 0.3, ease: "power2.out" });
  }, [formattedBalance]);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (pickerRef.current && !pickerRef.current.contains(e.target as Node)) setShowAccountPicker(false);
    };
    if (showAccountPicker) document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [showAccountPicker]);

  return (
    <div className="flex flex-col gap-4 pt-0">
      {/* tarjeta de patrimonio: la pieza central */}
      <div
        ref={cardRef}
        onClick={() => {
          if (cardRef.current) setBalanceCardRect(cardRef.current.getBoundingClientRect(), cardRef.current);
          openModal("total");
        }}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if ((e.key === "Enter" || e.key === " ") && e.target === e.currentTarget) {
            e.preventDefault();
            if (cardRef.current) setBalanceCardRect(cardRef.current.getBoundingClientRect(), cardRef.current);
            openModal("total");
          }
        }}
        aria-label="Ver patrimonio total en detalle"
        className="ticks rounded-[2rem] lg:rounded-[2.5rem] p-5 pt-5 pb-6 lg:p-9 relative overflow-hidden flex flex-col justify-between w-full cursor-pointer group min-h-[290px] lg:min-h-[340px] [isolation:isolate] [-webkit-mask-image:linear-gradient(black,black)] [mask-image:linear-gradient(black,black)]"
        style={{
          background: "rgb(var(--panel))",
          boxShadow: "var(--glass-shadow), inset 0 0 0 1px var(--glass-edge), inset 0 1px 0 rgb(255 255 255 / 0.07)",
        }}
      >
        <NoisyBlob color="var(--blob-a)" size={380} blur={50} className="blob-float opacity-[0.7] -top-[18%] -left-[10%]" />
        <NoisyBlob color="var(--blob-b)" size={340} blur={55} className="blob-float-alt opacity-[0.55] -bottom-[14%] -right-[6%]" />
        <GrainOverlay />

        {/* fila superior: selector de cuenta | variacion */}
        <div className="relative z-20 flex items-start justify-between gap-3">
          <div ref={pickerRef} className="relative" onClick={(e) => e.stopPropagation()}>
            <button
              onClick={() => setShowAccountPicker(!showAccountPicker)}
              aria-haspopup="listbox"
              aria-expanded={showAccountPicker}
              className="flex items-center gap-2 pl-3.5 pr-3 py-2 min-h-[44px] rounded-full bg-panel/55 backdrop-blur-md border border-white/[0.1] hover:bg-panel/80 transition-colors"
            >
              <span className="eyebrow !text-white/70">{accountLabel}</span>
              <ChevronDown className={`w-3.5 h-3.5 text-white/50 transition-transform ${showAccountPicker ? "rotate-180" : ""}`} />
            </button>

            {showAccountPicker && (
              <div
                ref={dropdownRef}
                role="listbox"
                className="absolute top-full left-0 mt-2 min-w-[300px] w-max max-w-[86vw] max-h-[210px] overflow-y-auto custom-scrollbar rounded-2xl glass-nav"
              >
                <button
                  onClick={() => { setSelectedAccountId(null); setShowAccountPicker(false); }}
                  className={`w-full flex items-center justify-between px-4 py-3 text-sm hover:bg-white/[0.06] transition-colors ${!selectedAccountId ? "text-cyan-neon" : "text-white/70"}`}
                >
                  Todas las cuentas
                  {!selectedAccountId && <Check className="w-4 h-4" />}
                </button>
                {accounts.map((acc) => (
                  <button
                    key={acc.id}
                    onClick={() => { setSelectedAccountId(acc.id); setShowAccountPicker(false); }}
                    className={`w-full flex items-center justify-between px-4 py-3 text-sm hover:bg-white/[0.06] transition-colors border-t border-white/[0.06] ${selectedAccountId === acc.id ? "text-cyan-neon" : "text-white/70"}`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: acc.color }} />
                      <span className="truncate">{acc.name}</span>
                    </span>
                    <span className="flex items-center gap-3 shrink-0 ml-4 text-white/55 text-[13px] tabular-nums">
                      {hideBalance ? "•••••" : getAccountBalance(acc.id)}
                      {selectedAccountId === acc.id && <Check className="w-4 h-4 text-cyan-neon" />}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {changePct !== null && !hideBalance && (
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-full bg-panel/55 backdrop-blur-md border border-white/[0.1] text-[12px] font-semibold tabular-nums ${
                change >= 0 ? "text-[rgb(var(--ok))]" : "text-pink-neon"
              }`}
              title="Variación de tu patrimonio en 30 días"
            >
              {change >= 0 ? <TrendingUp className="w-3.5 h-3.5" /> : <TrendingDown className="w-3.5 h-3.5" />}
              {change >= 0 ? "+" : ""}
              {changePct.toFixed(1)}%<span className="text-white/45 font-medium hidden sm:inline">· 30 días</span>
            </span>
          )}
        </div>

        {/* base: cifra | curva (simetria izquierda / derecha) */}
        <div className="relative z-10 mt-8 lg:mt-12 grid grid-cols-1 lg:grid-cols-2 gap-5 lg:gap-10 items-end">
          <div className="min-w-0">
            <div className="flex items-center gap-2 mb-2">
              <span className="eyebrow">Patrimonio total</span>
              <button
                onClick={(e) => { e.stopPropagation(); setHideBalance(!hideBalance); }}
                aria-label={hideBalance ? "Mostrar saldo" : "Ocultar saldo"}
                className="text-white/40 hover:text-white/80 transition-colors p-3.5 -m-2.5"
              >
                {hideBalance ? <EyeOff className="w-[16px] h-[16px]" /> : <Eye className="w-[16px] h-[16px]" />}
              </button>
            </div>
            <span
              ref={balanceRef}
              className={`block font-display font-bold text-white leading-[1.02] tracking-tight tabular-nums drop-shadow-xl ${getBalanceFontSize(formattedBalance)}`}
            >
              {hideBalance ? "••••••••" : formattedBalance}
            </span>
          </div>
          <Sparkline data={series} className={`h-[64px] lg:h-[96px] transition-all duration-500 ${hideBalance ? "opacity-0" : "opacity-100"}`} />
        </div>
      </div>

      {/* chat + boton agregar */}
      <div className="flex items-center gap-3">
        <button
          ref={chatBtnRef}
          onClick={() => {
            if (chatBtnRef.current) setChatBarRect(chatBtnRef.current.getBoundingClientRect());
            openModal("chat");
          }}
          className="glass-chat flex-1 rounded-2xl px-5 flex items-center justify-between text-white/55 hover:text-white/80 active:scale-[0.98] transition-all h-[3.75rem]"
        >
          <span className="font-medium text-[14px]">Chatea conmigo</span>
          <Sparkles className="w-4 h-4 text-cyan-neon" />
        </button>

        <button
          ref={addBtnRef}
          onClick={() => {
            if (addBtnRef.current) setAddBtnRect(addBtnRef.current.getBoundingClientRect());
            openModal("create");
          }}
          aria-label="Agregar movimiento"
          className="w-[3.75rem] h-[3.75rem] rounded-2xl flex items-center justify-center shrink-0 active:scale-95 relative overflow-hidden btn-primary hover:brightness-110"
        >
          <Plus className="w-6 h-6 text-snow stroke-[2.5] relative z-10" />
        </button>
      </div>
    </div>
  );
};
