import React, { useState, useMemo, useRef, useEffect, useLayoutEffect } from "react";
import {
  Tag,
  Trash2,
  Plus,
  Pencil,
  Loader2,
  TrendingDown,
  TrendingUp,
  ChevronDown,
} from "lucide-react";
import gsap from "gsap";
import { useAppContext, Category, Transaction } from "../../context/AppContext";
import { CategoryChart } from "./CategoryChart";
import {
  PAGE_WRAP,
  PageHeader,
  PrimaryButton,
  GhostButton,
  Surface,
  IconTile,
  ProgressBar,
  Segmented,
  EmptyState,
  Field,
  inputCls,
  ColorPicker,
  COLOR_PRESETS,
  PERIOD_OPTIONS,
  Period,
  inPeriod,
  fmtMoney,
  ConfirmBox,
} from "../ui/kit";
import { Sheet, SheetActions, useSheet } from "../ui/Sheet";

type Stats = { count: number; totalSpent: number; totalIncome: number };
const EMPTY: Stats = { count: 0, totalSpent: 0, totalIncome: 0 };
const isUncategorized = (c: string) => !c || c === "Sin categoría" || c === "Sin categoria";

// ─── detalle expandido (alto animado, sin deformar el contenido) ───
function Detail({
  show, stats, txs, onEdit, onAskDelete,
}: { show: boolean; cat: Category; stats: Stats; txs: Transaction[]; onEdit: () => void; onAskDelete: () => void }) {
  const { openModal } = useAppContext();
  const ref = useRef<HTMLDivElement>(null);
  const [render, setRender] = useState(show);

  useEffect(() => {
    if (show) setRender(true);
  }, [show]);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (show) {
      gsap.fromTo(el, { height: 0, opacity: 0 }, { height: "auto", opacity: 1, duration: 0.35, ease: "power3.out" });
    } else if (render) {
      gsap.to(el, { height: 0, opacity: 0, duration: 0.22, ease: "power2.in", onComplete: () => setRender(false) });
    }
  }, [show, render]);

  if (!render) return null;
  const net = stats.totalIncome - stats.totalSpent;

  return (
    <div ref={ref} className="overflow-hidden">
      <div className="mt-2 rounded-2xl border border-line bg-white/[0.025] overflow-hidden">
        <div className="px-4 py-3.5 flex items-center justify-between gap-3 border-b border-line">
          <div className="flex gap-6">
            <div>
              <span className="block text-white/55 text-[12px]">Gastado</span>
              <span className="text-pink-neon font-semibold tabular-nums">{fmtMoney(stats.totalSpent)}</span>
            </div>
            {stats.totalIncome > 0 && (
              <div>
                <span className="block text-white/55 text-[12px]">Ingresos</span>
                <span className="text-emerald-300 font-semibold tabular-nums">{fmtMoney(stats.totalIncome)}</span>
              </div>
            )}
          </div>
          {net !== 0 && stats.totalIncome > 0 && (
            <span
              className={`text-xs font-semibold tabular-nums px-2.5 py-1 rounded-full ${
                net > 0 ? "bg-emerald-400/12 text-emerald-300" : "bg-pink-neon/12 text-pink-neon"
              }`}
            >
              Neto {fmtMoney(net, { sign: true })}
            </span>
          )}
        </div>

        {txs.length === 0 ? (
          <p className="px-4 py-6 text-center text-white/50 text-sm">Sin movimientos en este periodo</p>
        ) : (
          <ul className="divide-y divide-white/[0.05] max-h-[40vh] overflow-y-auto custom-scrollbar">
            {txs.map((tx) => {
              const inc = tx.type === "income";
              return (
                <li key={tx.id}>
                  <button onClick={() => openModal("transaction", tx.id)} className="w-full text-left px-4 py-3 flex items-center justify-between gap-3 hover:bg-white/[0.04] active:bg-white/[0.06] transition-colors">
                  <div className="flex items-center gap-3 min-w-0">
                    {inc ? (
                      <TrendingUp className="w-4 h-4 text-emerald-300 shrink-0" />
                    ) : (
                      <TrendingDown className="w-4 h-4 text-pink-neon shrink-0" />
                    )}
                    <div className="min-w-0">
                      <span className="block text-white/85 text-[14px] truncate">{tx.description}</span>
                      <span className="block text-white/45 text-[12px]">
                        {new Date(tx.date).toLocaleDateString("es-ES", { day: "numeric", month: "short" })}
                      </span>
                    </div>
                  </div>
                  <span className={`text-[14px] font-semibold tabular-nums shrink-0 ${inc ? "text-emerald-300" : "text-white/85"}`}>
                    {fmtMoney(inc ? tx.amount : -tx.amount, { sign: true })}
                  </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        <div className="grid grid-cols-2 gap-2 p-3 border-t border-line">
          <GhostButton className="!min-h-[44px]" onClick={onEdit}>
            <Pencil className="w-4 h-4" /> Editar
          </GhostButton>
          <GhostButton className="!min-h-[44px] !text-pink-neon/85 hover:!text-pink-neon" onClick={onAskDelete}>
            <Trash2 className="w-4 h-4" /> Eliminar
          </GhostButton>
        </div>
      </div>
    </div>
  );
}

// ─── fila de categoria ───
function CategoryRow({
  cat,
  stats,
  share,
  expanded,
  confirming,
  deleting,
  txs,
  onToggle,
  onAskDelete,
  onEdit,
  onConfirmDelete,
  onCancelDelete,
}: {
  cat: Category;
  stats: Stats;
  share: number;
  expanded: boolean;
  confirming: boolean;
  deleting: boolean;
  txs: Transaction[];
  onToggle: () => void;
  onAskDelete: () => void;
  onEdit: () => void;
  onConfirmDelete: () => void;
  onCancelDelete: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (ref.current) gsap.fromTo(ref.current, { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: 0.3, ease: "power2.out", clearProps: "transform,opacity" });
  }, []);

  const idle = stats.count === 0;

  return (
    <div ref={ref}>
      <Surface
        tint={expanded ? cat.color : undefined}
        className={`transition-colors ${confirming ? "!border-pink-neon/40" : ""}`}
      >
        <div className="flex items-center gap-3 p-3 sm:p-4">
          <button
            onClick={onToggle}
            aria-expanded={expanded}
            className="flex-1 min-w-0 flex items-center gap-3.5 text-left rounded-xl"
          >
            <IconTile color={cat.color}>
              <Tag className="w-[18px] h-[18px]" />
            </IconTile>
            <div className="flex-1 min-w-0">
              <div className="flex items-baseline justify-between gap-3">
                <span className={`font-semibold text-[15px] truncate ${idle ? "text-white/60" : "text-white"}`}>
                  {cat.name}
                </span>
                {stats.totalSpent === 0 && stats.totalIncome > 0 ? (
                  <span className="text-[15px] font-bold tabular-nums shrink-0 text-emerald-300">
                    {fmtMoney(stats.totalIncome, { sign: true })}
                  </span>
                ) : (
                  <span className={`text-[15px] font-bold tabular-nums shrink-0 ${stats.totalSpent > 0 ? "text-white" : "text-white/35"}`}>
                    {fmtMoney(stats.totalSpent)}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-3 mt-1.5">
                <div className="flex-1">
                  <ProgressBar value={share} color={cat.color} height={5} />
                </div>
                <span className="text-white/55 text-[12px] tabular-nums shrink-0 min-w-[84px] whitespace-nowrap text-right">
                  {idle ? "Sin uso" : stats.totalSpent > 0 ? `${stats.count} mov · ${Math.round(share)}%` : `${stats.count} mov`}
                </span>
              </div>
            </div>
          </button>

          <button
            onClick={onToggle}
            aria-label={expanded ? "Ocultar movimientos" : "Ver movimientos"}
            className="w-10 h-10 -mr-1.5 shrink-0 flex items-center justify-center text-white/40"
          >
            <ChevronDown className={`w-4 h-4 transition-transform ${expanded ? "rotate-180" : ""}`} />
          </button>
        </div>
        {confirming && (
          <div className="px-3 sm:px-4 pb-3">
            <ConfirmBox
              text={<>¿Eliminar <b>{cat.name}</b>? Sus movimientos se conservan como «Sin categoría».</>}
              busy={deleting}
              onConfirm={onConfirmDelete}
              onCancel={onCancelDelete}
            />
          </div>
        )}
        <div className="px-3 sm:px-4 pb-0">
          <Detail show={expanded} cat={cat} stats={stats} txs={txs} onEdit={onEdit} onAskDelete={onAskDelete} />
          {expanded && <div className="h-3" />}
        </div>
      </Surface>
    </div>
  );
}

// ─── formulario (crear / editar) ───
function CategoryForm({ editing, onClose }: { editing: Category | null; onClose: () => void }) {
  return (
    <Sheet
      onClose={onClose}
      size="sm"
      title={editing ? "Editar categoría" : "Nueva categoría"}
      subtitle={editing ? "Si cambias el nombre, tus movimientos y pagos recurrentes se actualizan solos." : "Agrupa tus gastos para ver en qué se va el dinero"}
    >
      <CategoryFormBody editing={editing} />
    </Sheet>
  );
}

function CategoryFormBody({ editing }: { editing: Category | null }) {
  const { close } = useSheet();
  const { addCategory, updateCategory, categories } = useAppContext();
  const [name, setName] = useState(editing?.name || "");
  const [color, setColor] = useState(editing?.color || COLOR_PRESETS[0]);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const clean = name.trim();
  const dup = categories.some((c) => c.id !== editing?.id && c.name.toLowerCase() === clean.toLowerCase());
  const save = async () => {
    if (!clean || dup || saving) return;
    setSaving(true);
    setErr(null);
    try {
      if (editing) await updateCategory(editing.id, { name: clean, color });
      else await addCategory({ name: clean, color, icon: "tag" });
      close();
    } catch {
      setErr("No se pudo guardar. Intenta de nuevo.");
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <Field label="Nombre" hint={dup ? <span className="text-amber-300">Ya tienes una categoría con ese nombre.</span> : undefined}>
        <input
          className={inputCls}
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && save()}
          placeholder="Ej. Comida, Transporte…"
          maxLength={40}
        />
      </Field>
      <Field label="Color" group>
        <ColorPicker value={color} onChange={setColor} />
      </Field>
      <div className="flex items-center gap-3 p-3.5 rounded-2xl bg-white/[0.03] border border-line">
        <IconTile color={color} size={40}>
          <Tag className="w-[18px] h-[18px]" />
        </IconTile>
        <span className="text-white/90 font-semibold truncate">{clean || "Vista previa"}</span>
      </div>
      {err && <p className="text-pink-neon text-[13px]" role="alert">{err}</p>}
      <SheetActions>
      <PrimaryButton onClick={save} disabled={!clean || dup || saving} className="w-full !min-h-[52px] !text-[15px]">
        {saving ? (<><Loader2 className="w-4 h-4 animate-spin" /> Guardando…</>) : editing ? "Guardar cambios" : "Crear categoría"}
      </PrimaryButton>
      </SheetActions>
    </div>
  );
}

export const CategoriesPage = () => {
  const { categories, transactions, deleteCategory } = useAppContext();
  const [form, setForm] = useState<{ editing: Category | null } | null>(null);
  const [period, setPeriod] = useState<Period>("month");
  const [expanded, setExpanded] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const periodTx = useMemo(() => transactions.filter((t) => inPeriod(t.date, period)), [transactions, period]);

  const { stats, totalSpent, categorizedSpent, uncategorized } = useMemo(() => {
    const stats: Record<string, Stats> = {};
    const unc: Stats = { count: 0, totalSpent: 0, totalIncome: 0 };
    let totalSpent = 0;
    let categorizedSpent = 0;
    for (const tx of periodTx) {
      const bucket = isUncategorized(tx.category) ? unc : (stats[tx.category] ||= { count: 0, totalSpent: 0, totalIncome: 0 });
      bucket.count++;
      if (tx.type === "expense") {
        bucket.totalSpent += tx.amount;
        totalSpent += tx.amount;
        if (bucket !== unc) categorizedSpent += tx.amount;
      } else bucket.totalIncome += tx.amount;
    }
    return { stats, totalSpent, categorizedSpent, uncategorized: unc };
  }, [periodTx]);

  // las que mas gastan primero; las sin uso al final
  const sorted = useMemo(
    () =>
      [...categories].sort((a, b) => {
        const sa = stats[a.name] || EMPTY;
        const sb = stats[b.name] || EMPTY;
        return sb.totalSpent - sa.totalSpent || sb.count - sa.count || a.name.localeCompare(b.name);
      }),
    [categories, stats],
  );

  const txsFor = (name: string) =>
    periodTx.filter((t) => t.category === name).sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  const confirmDelete = async (id: string) => {
    if (deleting) return;
    setDeleting(true);
    try {
      await deleteCategory(id);
      setConfirmId(null);
    } finally {
      setDeleting(false);
    }
  };

  const periodLabel = PERIOD_OPTIONS.find((o) => o.id === period)!.label.toLowerCase();

  return (
    <div className={PAGE_WRAP}>
      <PageHeader
        title="Categorías"
        subtitle={
          categories.length === 0
            ? "Organiza tus gastos por tipo"
            : `${categories.length} ${categories.length === 1 ? "categoría" : "categorías"} · ${fmtMoney(totalSpent)} gastado (${periodLabel})`
        }
        action={
          <PrimaryButton onClick={() => setForm({ editing: null })}>
            <Plus className="w-4 h-4" /> Añadir
          </PrimaryButton>
        }
      />

      {form && <CategoryForm key={form.editing?.id || "new"} editing={form.editing} onClose={() => setForm(null)} />}

      {categories.length > 0 && (
        <div className="mb-5">
          <Segmented options={PERIOD_OPTIONS} value={period} onChange={setPeriod} />
        </div>
      )}

      <CategoryChart transactions={periodTx} />

      {categories.length === 0 ? (
        <EmptyState
          icon={<Tag className="w-6 h-6" />}
          title="Aún no tienes categorías"
          text="Crea la primera para ver en qué se va tu dinero."
          action={
            <PrimaryButton onClick={() => setForm({ editing: null })}>
              <Plus className="w-4 h-4" /> Crear categoría
            </PrimaryButton>
          }
        />
      ) : (
        <div className="space-y-2.5">
          {sorted.map((cat) => {
            const st = stats[cat.name] || EMPTY;
            return (
              <CategoryRow
                key={cat.id}
                cat={cat}
                stats={st}
                share={categorizedSpent > 0 ? (st.totalSpent / categorizedSpent) * 100 : 0}
                expanded={expanded === cat.id}
                confirming={confirmId === cat.id}
                deleting={deleting}
                txs={expanded === cat.id ? txsFor(cat.name) : []}
                onToggle={() => {
                  setConfirmId(null);
                  setExpanded(expanded === cat.id ? null : cat.id);
                }}
                onAskDelete={() => {
                  setExpanded(null);
                  setConfirmId(cat.id);
                }}
                onEdit={() => {
                  setConfirmId(null);
                  setForm({ editing: cat });
                }}
                onConfirmDelete={() => confirmDelete(cat.id)}
                onCancelDelete={() => setConfirmId(null)}
              />
            );
          })}

          {uncategorized.count > 0 && (
            <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-2xl border border-dashed border-line text-[13px]">
              <span className="text-white/60">
                Sin categoría · {uncategorized.count} {uncategorized.count === 1 ? "movimiento" : "movimientos"}
              </span>
              <span className="text-white/80 font-semibold tabular-nums">{fmtMoney(uncategorized.totalSpent)}</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
