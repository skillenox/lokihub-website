import React, { useMemo, useRef, useEffect } from "react";
import gsap from "gsap";
import { useAppContext, Transaction } from "../../context/AppContext";
import { Surface, Eyebrow } from "../ui/kit";
import { DonutBreakdown } from "../ui/Donut";

export const CategoryChart = ({ transactions: txs }: { transactions?: Transaction[] }) => {
  const ctx0 = useAppContext();
  const categories = ctx0.categories;
  const transactions = txs ?? ctx0.transactions;
  const ref = useRef<HTMLDivElement>(null);

  const data = useMemo(() => {
    const by: Record<string, number> = {};
    for (const tx of transactions) {
      if (tx.type !== "expense") continue;
      if (tx.category === "Sin categoría" || tx.category === "Sin categoria") continue;
      by[tx.category] = (by[tx.category] || 0) + tx.amount;
    }
    return Object.entries(by)
      .sort((a, b) => b[1] - a[1])
      .map(([name, amount]) => ({ name, amount, color: categories.find((c) => c.name === name)?.color || "#8b7bb8" }));
  }, [transactions, categories]);

  useEffect(() => {
    if (!ref.current) return;
    const c = gsap.context(() => gsap.fromTo(ref.current, { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.4, ease: "power2.out", clearProps: "transform,opacity" }));
    return () => c.revert();
  }, []);

  if (data.length === 0) return null;

  return (
    <div ref={ref} className="mb-5">
      <Surface className="p-5 sm:p-7 rounded-3xl">
        <Eyebrow className="mb-5">Gastos por categoría</Eyebrow>
        <DonutBreakdown data={data} size={230} maxRows={6} />
      </Surface>
    </div>
  );
};
