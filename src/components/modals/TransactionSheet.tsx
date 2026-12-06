import React, { useMemo, useState } from "react";
import { TrendingDown, TrendingUp, Trash2, Loader2, CreditCard, Repeat } from "lucide-react";
import { useAppContext, type Transaction } from "../../context/AppContext";
import { Sheet, SheetActions, useSheet } from "../ui/Sheet";
import { Field, inputCls, MoneyInput, DateInput, ChipPicker, PrimaryButton, GhostButton, ConfirmBox, fmtMoney, withAlpha } from "../ui/kit";
import { todayISO, dayToISO, isoToDay } from "../../lib/dates";

/**
 * Crear y editar movimientos con la misma hoja y los mismos campos.
 * Un gasto puede salir de una cuenta o de una tarjeta de credito (compra a credito: sube la deuda de la tarjeta).
 */

const CARD = "card:";

function TypeToggle({ value, onChange }: { value: "expense" | "income"; onChange: (v: "expense" | "income") => void }) {
  const btn = (v: "expense" | "income", label: string, Icon: React.ElementType, color: string) => {
    const on = value === v;
    return (
      <button
        type="button"
        role="tab"
        aria-selected={on}
        onClick={() => onChange(v)}
        className={`flex-1 flex items-center justify-center gap-2 min-h-[44px] rounded-xl text-[14px] font-semibold transition-all ${on ? "text-white shadow-sm" : "text-white/50"}`}
        style={on ? { background: withAlpha(color, 0.18), boxShadow: `inset 0 0 0 1px ${withAlpha(color, 0.45)}` } : undefined}
      >
        <Icon className="w-4 h-4" style={{ color: on ? color : undefined }} /> {label}
      </button>
    );
  };
  return (
    <div className="flex gap-1 p-1 rounded-2xl bg-white/[0.05] border border-line" role="tablist">
      {btn("expense", "Gasto", TrendingDown, "#FF2A85")}
      {btn("income", "Ingreso", TrendingUp, "#10B981")}
    </div>
  );
}

function TxForm({ tx }: { tx: Transaction | null }) {
  const { close } = useSheet();
  const { addTransaction, editTransaction, deleteTransaction, categories, accounts, creditCards } = useAppContext();
  const isCardPayment = tx?.source === "credit_payment";
  const isCardPurchase = tx?.source === "credit" && !!tx.credit_card_id;

  const [type, setType] = useState<"expense" | "income">(tx?.type || "expense");
  const [amount, setAmount] = useState(tx ? String(Math.round(tx.amount)) : "");
  const [description, setDescription] = useState(tx?.description || "");
  const [category, setCategory] = useState<string | null>(
    tx && tx.category && categories.some((c) => c.name === tx.category) ? tx.category : null,
  );
  const [source, setSource] = useState<string | null>(
    isCardPurchase ? CARD + tx!.credit_card_id : tx?.account_id || null,
  );
  const [date, setDate] = useState(tx ? isoToDay(tx.date) : todayISO());
  const [saving, setSaving] = useState(false);
  const [confirmDel, setConfirmDel] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const activeCards = creditCards.filter((c) => c.active === 1 || c.active === true);
  // las tarjetas solo para gastos nuevos: cambiar el origen de un movimiento ya hecho descuadraria la deuda
  const sourceItems = useMemo(() => {
    const accs = accounts.map((a) => ({ id: a.id, label: a.name, color: a.color }));
    if (tx || type !== "expense") return accs;
    return [...accs, ...activeCards.map((c) => ({ id: CARD + c.id, label: c.name, color: c.color, icon: CreditCard }))];
  }, [accounts, activeCards, tx, type]);
  const pickedCard = source?.startsWith(CARD) ? creditCards.find((c) => CARD + c.id === source) : null;

  const n = Number(amount);
  const fallbackName = category || (type === "income" ? "Ingreso" : "Gasto");

  const save = async () => {
    if (!(n > 0) || saving) return;
    setSaving(true);
    setErr(null);
    const cat = categories.find((c) => c.name === category);
    try {
      if (!tx) {
        await addTransaction({
          description: description.trim() || fallbackName,
          amount: n,
          type,
          category: category || (type === "income" ? "Ingresos" : "Sin categoría"),
          category_id: cat?.id || null,
          date: dayToISO(date),
          account_id: pickedCard ? null : source,
          credit_card_id: pickedCard ? pickedCard.id : null,
          source: pickedCard ? "credit" : "debit",
        });
      } else {
        const updates: Partial<Transaction> = {};
        if (n !== tx.amount) updates.amount = n;
        const desc = description.trim() || fallbackName;
        if (desc !== tx.description) updates.description = desc;
        if (!isCardPayment) {
          if (type !== tx.type) updates.type = type;
          const newCat = category || "Sin categoría";
          if (newCat !== tx.category && !(newCat === "Sin categoría" && !categories.some((c) => c.name === tx.category))) {
            updates.category = newCat;
            updates.category_id = cat?.id || null;
          }
          if (!isCardPurchase && (source || null) !== (tx.account_id || null)) updates.account_id = source;
        }
        if (date !== isoToDay(tx.date)) updates.date = dayToISO(date);
        if (Object.keys(updates).length) await editTransaction(tx.id, updates);
      }
      close();
    } catch (e) {
      setErr("No se pudo guardar. Intenta de nuevo.");
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!tx) return;
    setSaving(true);
    try {
      await deleteTransaction(tx.id);
      close();
    } catch {
      setErr("No se pudo eliminar. Intenta de nuevo.");
      setSaving(false);
    }
  };

  const card = tx?.credit_card_id ? creditCards.find((c) => c.id === tx.credit_card_id) : null;

  return (
    <div className="space-y-5">
      {isCardPayment ? (
        <div className="flex items-center gap-3 p-3.5 rounded-2xl bg-white/[0.04] border border-line text-[13.5px] text-white/70">
          <CreditCard className="w-4 h-4 shrink-0 text-cyan-neon" />
          <span>Pago a {card ? <b className="text-white/90">{card.name}</b> : "una tarjeta"}. Si cambias el monto, la deuda de la tarjeta se ajusta.</span>
        </div>
      ) : (
        <TypeToggle value={type} onChange={(v) => { setType(v); if (v === "income" && pickedCard) setSource(null); }} />
      )}

      <Field label="Monto" group>
        <MoneyInput value={amount} onChange={setAmount} onEnter={save} big autoFocus={!tx && window.matchMedia("(pointer: fine)").matches} />
      </Field>

      <Field label="Descripción">
        <input
          className={inputCls}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder={type === "income" ? "Ej. Salario, venta…" : "Ej. Mercado, Uber, almuerzo…"}
          maxLength={80}
          enterKeyHint="done"
        />
      </Field>

      {!isCardPayment && (
        <Field label="Categoría" group>
          {categories.length ? (
            <ChipPicker
              items={categories.map((c) => ({ id: c.name, label: c.name, color: c.color }))}
              value={category}
              onChange={setCategory}
              noneLabel="Sin categoría"
            />
          ) : (
            <p className="text-white/50 text-[13px]">Aún no tienes categorías. Créalas en la pestaña Categorías.</p>
          )}
        </Field>
      )}

      {!isCardPayment && (
        <Field
          label={type === "income" ? "Entra a" : "Pagado con"}
          hint={
            isCardPurchase
              ? `Compra con ${card?.name || "tarjeta"}: sumó a la deuda de la tarjeta.`
              : pickedCard
                ? "Compra a crédito: sube la deuda de la tarjeta y no descuenta de tus cuentas hasta que la pagues."
                : undefined
          }
          group
        >
          {isCardPurchase ? (
            <ChipPicker items={[{ id: "x", label: card?.name || "Tarjeta", color: card?.color, icon: CreditCard }]} value="x" onChange={() => {}} />
          ) : (
            <ChipPicker items={sourceItems} value={source} onChange={setSource} noneLabel="Sin cuenta" />
          )}
        </Field>
      )}

      <Field label="Fecha" group>
        <DateInput value={date} onChange={(v) => setDate(v || todayISO())} />
      </Field>

      {err && <p className="text-pink-neon text-[13px]" role="alert">{err}</p>}

      <SheetActions>
      {confirmDel ? (
        <ConfirmBox
          text={
            isCardPayment
              ? "¿Eliminar este pago? La deuda de la tarjeta vuelve a subir."
              : isCardPurchase
                ? "¿Eliminar esta compra? La deuda de la tarjeta baja en el mismo valor."
                : "¿Eliminar este movimiento? No se puede deshacer."
          }
          busy={saving}
          onConfirm={remove}
          onCancel={() => setConfirmDel(false)}
        />
      ) : (
        <div className="flex gap-2.5 pt-1">
          {tx && (
            <GhostButton aria-label="Eliminar movimiento" className="!min-h-[52px] !w-[52px] !px-0 !rounded-2xl !text-pink-neon" onClick={() => setConfirmDel(true)}>
              <Trash2 className="w-[18px] h-[18px]" />
            </GhostButton>
          )}
          <PrimaryButton onClick={save} disabled={!(n > 0) || saving} className="flex-1 !min-h-[52px] !text-[15px]">
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : tx ? "Guardar cambios" : `Guardar ${type === "income" ? "ingreso" : "gasto"}${n > 0 ? " · " + fmtMoney(n) : ""}`}
          </PrimaryButton>
        </div>
      )}
      </SheetActions>
    </div>
  );
}

export const CreateTransactionModal = () => {
  const { isCreateModalOpen, setCreateModalOpen } = useAppContext();
  if (!isCreateModalOpen) return null;
  return (
    <Sheet onClose={() => setCreateModalOpen(false)} title="Nuevo movimiento" subtitle="Registra un gasto o un ingreso">
      <TxForm tx={null} />
    </Sheet>
  );
};

export const TransactionDetailModal = () => {
  const { activeTransactionId, setActiveTransactionId, transactions } = useAppContext();
  // se congela el movimiento al abrir: si se borra, la hoja sigue teniendo datos mientras se cierra
  const [frozen, setFrozen] = useState<Transaction | null>(null);
  const live = activeTransactionId ? transactions.find((t) => t.id === activeTransactionId) || null : null;
  if (live && live !== frozen && live.id !== frozen?.id) setFrozen(live);
  const tx = live || (activeTransactionId ? frozen : null);
  if (!tx) return null;
  const sub =
    tx.source === "recurring" ? (
      <span className="inline-flex items-center gap-1.5"><Repeat className="w-3.5 h-3.5" /> Pago recurrente</span>
    ) : tx.source === "credit_payment" ? "Pago de tarjeta" : tx.source === "credit" ? "Compra con tarjeta" : tx.type === "income" ? "Ingreso" : "Gasto";
  return (
    <Sheet key={tx.id} onClose={() => { setActiveTransactionId(null); setFrozen(null); }} title={tx.description || "Movimiento"} subtitle={sub}>
      <TxForm tx={tx} />
    </Sheet>
  );
};
