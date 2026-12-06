import React, { useMemo, useState, useRef, useEffect } from "react";
import { useAppContext, Transaction } from "../../context/AppContext";
import { SlidersHorizontal, ArrowDownLeft, ArrowUpRight, X, CreditCard, Receipt } from "lucide-react";
import gsap from "gsap";
import { Surface, fmtMoney, withAlpha } from "../ui/kit";

const TransactionItem = ({ tx }: { tx: Transaction }) => {
  const { openModal, categories, creditCards } = useAppContext();
  const isIncome = tx.type === "income";

  const isCreditPurchase = tx.source === "credit" && !!tx.credit_card_id;
  const isCreditPayment = tx.source === "credit_payment";
  const isCredit = isCreditPurchase || isCreditPayment;
  const matchedCard = isCredit ? creditCards.find((c) => c.id === tx.credit_card_id) : null;
  const cardColor = matchedCard?.color || "#A855F7";

  const displayCategory = isCreditPayment
    ? "Tarjeta de crédito"
    : categories.some((c) => c.name === tx.category)
      ? tx.category
      : "Sin categoría";

  const matchedCategory = categories.find((c) => c.name === displayCategory);
  const color = isCredit ? cardColor : matchedCategory?.color || (isIncome ? "#34d399" : "#a78bfa");
  const Icon = isCredit ? CreditCard : isIncome ? ArrowDownLeft : ArrowUpRight;
  const title = tx.description?.trim() || displayCategory;

  return (
    <button
      onClick={() => openModal("transaction", tx.id)}
      className="w-full text-left flex items-center gap-3.5 px-3 py-3 -mx-3 rounded-2xl hover:bg-white/[0.05] active:bg-white/[0.08] transition-colors animate-item-enter"
      style={{ width: "calc(100% + 1.5rem)" }}
    >
      <span
        className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0"
        style={{ background: `linear-gradient(135deg, ${withAlpha(color, 0.28)}, ${withAlpha(color, 0.08)})`, border: `1px solid ${withAlpha(color, 0.32)}`, color }}
      >
        <Icon className="w-[18px] h-[18px]" strokeWidth={2.2} />
      </span>
      <span className="flex-1 min-w-0">
        <span className="block text-white font-medium text-[14.5px] truncate">{title}</span>
        <span className="flex items-center gap-1.5 text-white/50 text-[12px] min-w-0">
          <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: color }} />
          <span className="truncate">
            {displayCategory}
            {isCreditPurchase && matchedCard ? ` · ${matchedCard.name}` : ""}
            {tx.source === "recurring" ? " · Recurrente" : ""}
          </span>
        </span>
      </span>
      <span className={`font-display font-semibold text-[15px] tabular-nums shrink-0 ${isIncome ? "text-[rgb(var(--ok))]" : "text-white"}`}>
        {fmtMoney(isIncome ? tx.amount : -tx.amount, { sign: true })}
      </span>
    </button>
  );
};

function groupByDate(transactions: Transaction[]) {
  const groups: Record<string, Transaction[]> = {};
  const today = new Date();
  const yest = new Date();
  yest.setDate(today.getDate() - 1);
  const same = (a: Date, b: Date) => a.toDateString() === b.toDateString();
  for (const tx of transactions) {
    const d = new Date(tx.date);
    const label = same(d, today)
      ? "Hoy"
      : same(d, yest)
        ? "Ayer"
        : d.toLocaleDateString("es-ES", { weekday: "short", day: "numeric", month: "short" });
    (groups[label] ||= []).push(tx);
  }
  return groups;
}

export const TransactionList = () => {
  const { filteredTransactions, typeFilter, setTypeFilter, categoryFilter, setCategoryFilter, categories } = useAppContext();
  const [showFilters, setShowFilters] = useState(false);
  const filterPanelRef = useRef<HTMLDivElement>(null);

  const grouped = useMemo(() => groupByDate(filteredTransactions), [filteredTransactions]);
  const dateKeys = Object.keys(grouped);
  const hasActiveFilters = typeFilter !== "all" || categoryFilter !== null;

  useEffect(() => {
    if (showFilters && filterPanelRef.current) {
      gsap.fromTo(filterPanelRef.current, { opacity: 0, height: 0 }, { opacity: 1, height: "auto", duration: 0.3, ease: "power2.out" });
    }
  }, [showFilters]);

  const toggleFilters = () => {
    if (showFilters && filterPanelRef.current) {
      gsap.to(filterPanelRef.current, { opacity: 0, height: 0, duration: 0.2, ease: "power2.in", onComplete: () => setShowFilters(false) });
    } else setShowFilters(true);
  };

  const chip = (on: boolean) =>
    `px-3.5 min-h-[36px] rounded-xl text-[12.5px] font-semibold transition-all border ${
      on ? "bg-white/[0.14] text-white border-white/[0.14]" : "text-white/55 hover:text-white hover:bg-white/[0.05] border-transparent"
    }`;

  return (
    <Surface className="p-5 sm:p-6 rounded-3xl">
      <div className="flex items-center justify-between mb-2">
        <div>
          <h3 className="font-display font-bold text-[18px] text-white leading-tight">Movimientos</h3>
          <p className="text-white/50 text-[12px]">{filteredTransactions.length} en total</p>
        </div>
        <button
          onClick={toggleFilters}
          aria-expanded={showFilters}
          className={`flex items-center gap-2 px-4 min-h-[44px] rounded-full text-[12px] font-semibold transition-colors border ${
            hasActiveFilters ? "bg-cyan-neon/12 border-cyan-neon/40 text-cyan-neon" : "bg-white/[0.05] border-line text-white/65 hover:bg-white/[0.09]"
          }`}
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
          Filtros
          {hasActiveFilters && <span className="w-1.5 h-1.5 rounded-full bg-cyan-neon" />}
        </button>
      </div>

      {showFilters && (
        <div ref={filterPanelRef} className="overflow-hidden">
          <div className="bg-white/[0.04] border border-line rounded-2xl p-4 space-y-4 my-3">
            <div>
              <p className="text-white/55 text-[13px] font-medium mb-2">Tipo</p>
              <div className="flex gap-1.5 flex-wrap">
                {[
                  { key: "all", label: "Todos" },
                  { key: "income", label: "Ingresos" },
                  { key: "expense", label: "Gastos" },
                ].map((o) => (
                  <button key={o.key} onClick={() => setTypeFilter(o.key as "all" | "income" | "expense")} className={chip(typeFilter === o.key)}>
                    {o.label}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <p className="text-white/55 text-[13px] font-medium mb-2">Categoría</p>
              <div className="flex flex-wrap gap-1.5">
                <button onClick={() => setCategoryFilter(null)} className={chip(!categoryFilter)}>
                  Todas
                </button>
                {categories.map((cat) => (
                  <button key={cat.id} onClick={() => setCategoryFilter(cat.name)} className={chip(categoryFilter === cat.name)}>
                    <span className="inline-block w-2 h-2 rounded-full mr-1.5" style={{ backgroundColor: cat.color }} />
                    {cat.name}
                  </button>
                ))}
              </div>
            </div>
            {hasActiveFilters && (
              <button onClick={() => { setTypeFilter("all"); setCategoryFilter(null); }} className="flex items-center gap-1.5 text-[12px] text-pink-neon font-semibold">
                <X className="w-3.5 h-3.5" /> Limpiar filtros
              </button>
            )}
          </div>
        </div>
      )}

      {dateKeys.length === 0 && (
        <div className="flex flex-col items-center text-center py-12">
          <div className="w-14 h-14 rounded-2xl bg-white/[0.05] border border-line flex items-center justify-center text-white/45 mb-3">
            <Receipt className="w-6 h-6" />
          </div>
          <p className="text-white/85 font-semibold">{hasActiveFilters ? "Nada con esos filtros" : "Aún no hay movimientos"}</p>
          {!hasActiveFilters && <p className="text-white/50 text-sm mt-1">Toca “Agregar” y registra el primero.</p>}
        </div>
      )}

      <div className="mt-2">
        {dateKeys.map((label) => (
          <div key={label}>
            <div className="flex items-center gap-3 mt-5 mb-1.5">
              <span className="eyebrow capitalize">{label}</span>
              <span className="flex-1 h-px bg-white/[0.07]" />
            </div>
            <div className="flex flex-col">
              {grouped[label].map((tx) => (
                <TransactionItem key={tx.id} tx={tx} />
              ))}
            </div>
          </div>
        ))}
      </div>
    </Surface>
  );
};
