import React, { useState, useMemo, useRef, useLayoutEffect, useEffect } from "react";
import {
  CreditCard as CardIcon,
  Plus,
  Trash2,
  Calendar,
  ChevronDown,
  Landmark,
  AlertTriangle,
  Pencil,
  Pause,
  Play,
  X,
  Wallet,
  Loader2,
} from "lucide-react";
import gsap from "gsap";
import { useAppContext, CreditCard, CardPayment } from "../../context/AppContext";
import {
  PAGE_WRAP,
  PageHeader,
  PrimaryButton,
  GhostButton,
  Surface,
  IconTile,
  ProgressBar,
  Pill,
  EmptyState,
  Field,
  inputCls,
  ColorPicker,
  Eyebrow,
  StatTile,
  fmtMoney,
  MoneyInput,
  DateInput,
  ChipPicker,
  Switch,
  ConfirmBox,
} from "../ui/kit";
import { Sheet, SheetActions, useSheet } from "../ui/Sheet";
import { todayISO, dayToISO, fmtDay } from "../../lib/dates";

const isOn = (c: CreditCard) => c.active === 1 || c.active === true;
const monthsLeft = (debt: number, pay: number) => (pay <= 0 || debt <= 0 ? 0 : Math.ceil(debt / pay));

/** dias hasta el proximo "dia X" del mes (hoy cuenta como 0) */
const daysToDay = (day: number) => {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const clamp = (y: number, m: number) => Math.min(day, new Date(y, m + 1, 0).getDate());
  let target = new Date(now.getFullYear(), now.getMonth(), clamp(now.getFullYear(), now.getMonth()));
  if (target < today) {
    const m = now.getMonth() + 1;
    target = new Date(now.getFullYear(), m, clamp(now.getFullYear(), m));
  }
  return Math.round((target.getTime() - today.getTime()) / 864e5);
};
const dueText = (d: number) => (d === 0 ? "Vence hoy" : d === 1 ? "Vence mañana" : `Vence en ${d} días`);
const dueTone = (d: number): "bad" | "warn" | "neutral" => (d <= 2 ? "bad" : d <= 7 ? "warn" : "neutral");
const rateTone = (r: number): "bad" | "neutral" => (r > 30 ? "bad" : "neutral");

type FormState = {
  name: string; bank: string; color: string; debt: string; limit: string; monthly: string;
  cutoff: string; due: string; interest: string; quota: string; totalQuotas: string; quotaAmt: string; notes: string;
};
const EMPTY_FORM: FormState = {
  name: "", bank: "", color: "#A855F7", debt: "", limit: "", monthly: "",
  cutoff: "", due: "", interest: "", quota: "", totalQuotas: "", quotaAmt: "", notes: "",
};

// ─── formulario ───
function CardForm({ editing, onClose }: { editing: CreditCard | null; onClose: () => void }) {
  return (
    <Sheet
      onClose={onClose}
      size="lg"
      title={editing ? "Editar tarjeta" : "Nueva tarjeta"}
      subtitle={editing ? editing.name : "Sigue tu deuda, tus pagos y los intereses"}
    >
      <CardFormBody editing={editing} />
    </Sheet>
  );
}

const Group = ({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) => (
  <section>
    <div className="flex items-center gap-2 mb-3 pb-2 border-b border-line text-white/80 text-[13px] font-semibold">
      <span className="text-cyan-neon">{icon}</span>
      {title}
    </div>
    {children}
  </section>
);

function CardFormBody({ editing }: { editing: CreditCard | null }) {
  const { close } = useSheet();
  const { addCreditCard, updateCreditCard } = useAppContext();
  const [f, setF] = useState<FormState>(
    editing
      ? {
          name: editing.name, bank: editing.bank || "", color: editing.color || "#A855F7",
          debt: String(Math.round(editing.total_debt)), limit: String(Math.round(editing.credit_limit)), monthly: String(Math.round(editing.monthly_payment)),
          cutoff: String(editing.cutoff_date), due: String(editing.payment_due_date), interest: String(editing.interest_rate),
          quota: String(editing.current_quota), totalQuotas: String(editing.total_quotas), quotaAmt: String(Math.round(editing.quota_amount)),
          notes: editing.notes || "",
        }
      : EMPTY_FORM,
  );
  const [quotas, setQuotas] = useState(!!editing && editing.total_quotas > 0);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const set = (k: keyof FormState) => (e: React.ChangeEvent<HTMLInputElement>) => setF((p) => ({ ...p, [k]: e.target.value }));
  const setRaw = (k: keyof FormState) => (v: string) => setF((p) => ({ ...p, [k]: v }));

  const overLimit = Number(f.debt) > 0 && Number(f.limit) > 0 && Number(f.debt) > Number(f.limit);
  const dayBad = (v: string) => v !== "" && (Number(v) < 1 || Number(v) > 31);

  const save = async () => {
    if (!f.name.trim() || saving) return;
    if (dayBad(f.cutoff) || dayBad(f.due)) return setErr("Los días de corte y de pago van de 1 a 31.");
    setSaving(true);
    setErr(null);
    const data = {
      name: f.name.trim(), bank: f.bank.trim(), color: f.color,
      total_debt: Number(f.debt) || 0, credit_limit: Number(f.limit) || 0, monthly_payment: Number(f.monthly) || 0,
      cutoff_date: Number(f.cutoff) || 1, payment_due_date: Number(f.due) || 15, interest_rate: Number(f.interest) || 0,
      current_quota: quotas ? Number(f.quota) || 0 : 0, total_quotas: quotas ? Number(f.totalQuotas) || 0 : 0, quota_amount: quotas ? Number(f.quotaAmt) || 0 : 0,
      notes: f.notes.trim(), icon: "credit-card",
      ...(editing ? {} : { active: 1 }),
    };
    try {
      if (editing) await updateCreditCard(editing.id, data as any);
      else await addCreditCard(data as any);
      close();
    } catch (e) {
      setErr("No se pudo guardar: " + ((e as Error).message || "error desconocido"));
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <Group icon={<CardIcon className="w-4 h-4" />} title="Datos básicos">
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Field label="Nombre">
              <input className={inputCls} value={f.name} onChange={set("name")} placeholder="Ej. Visa Oro" maxLength={40} />
            </Field>
            <Field label="Banco">
              <input className={inputCls} value={f.bank} onChange={set("bank")} placeholder="Ej. Bancolombia" maxLength={40} />
            </Field>
          </div>
          <Field label="Color" group>
            <ColorPicker value={f.color} onChange={(c) => setF((p) => ({ ...p, color: c }))} />
          </Field>
        </div>
      </Group>

      <Group icon={<AlertTriangle className="w-4 h-4" />} title="Deuda y cupo">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Debes hoy" group>
            <MoneyInput value={f.debt} onChange={setRaw("debt")} />
          </Field>
          <Field label="Cupo total" group>
            <MoneyInput value={f.limit} onChange={setRaw("limit")} />
          </Field>
        </div>
        {overLimit && (
          <p className="text-[12.5px] text-amber-300 mt-2 flex items-center gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5" /> La deuda supera el cupo, revisa los valores.
          </p>
        )}
      </Group>

      <Group icon={<Calendar className="w-4 h-4" />} title="Pagos y fechas">
        <div className="space-y-4">
          <Field label="Pago mensual" hint="Lo que sueles pagar cada mes." group>
            <MoneyInput value={f.monthly} onChange={setRaw("monthly")} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Día de corte" hint="Cierra tu ciclo">
              <input className={inputCls} type="number" inputMode="numeric" min={1} max={31} value={f.cutoff} onChange={set("cutoff")} placeholder="1" />
            </Field>
            <Field label="Día de pago" hint="Límite sin intereses">
              <input className={inputCls} type="number" inputMode="numeric" min={1} max={31} value={f.due} onChange={set("due")} placeholder="15" />
            </Field>
          </div>
          <Field label="Interés anual (%)" hint="Lo que cobra el banco. Ordena la estrategia avalancha.">
            <input className={inputCls} type="number" inputMode="decimal" step="0.1" value={f.interest} onChange={set("interest")} placeholder="Ej. 28.5" />
          </Field>
          {Number(f.interest) > 0 && (
            <p className={`text-[12.5px] -mt-2 font-medium ${Number(f.interest) > 30 ? "text-pink-neon" : Number(f.interest) > 20 ? "text-amber-300" : "text-white/55"}`}>
              {Number(f.interest) > 30 ? "Interés muy alto" : Number(f.interest) > 20 ? "Interés alto" : "Interés normal"}
            </p>
          )}
        </div>
      </Group>

      <Switch checked={quotas} onChange={setQuotas} title="Tengo un plan de cuotas" text="Si compraste algo a cuotas, lleva la cuenta de cuántas van." />
      {quotas && (
        <div className="grid grid-cols-3 gap-3 -mt-2">
          <Field label="Cuota actual">
            <input className={inputCls} type="number" inputMode="numeric" value={f.quota} onChange={set("quota")} placeholder="3" />
          </Field>
          <Field label="De">
            <input className={inputCls} type="number" inputMode="numeric" value={f.totalQuotas} onChange={set("totalQuotas")} placeholder="12" />
          </Field>
          <Field label="Valor c/u" group>
            <MoneyInput value={f.quotaAmt} onChange={setRaw("quotaAmt")} />
          </Field>
        </div>
      )}

      <Field label="Notas (opcional)">
        <input className={inputCls} value={f.notes} onChange={set("notes")} placeholder="Algún detalle extra" maxLength={120} />
      </Field>

      {err && <p className="text-pink-neon text-[13px]" role="alert">{err}</p>}

      <SheetActions>
      <PrimaryButton onClick={save} disabled={!f.name.trim() || saving} className="w-full !min-h-[52px] !text-[15px]">
        {saving ? (<><Loader2 className="w-4 h-4 animate-spin" /> Guardando…</>) : editing ? "Guardar cambios" : "Agregar tarjeta"}
      </PrimaryButton>
      </SheetActions>
    </div>
  );
}

// ─── pago a la tarjeta ───
function PayDialog({ card, onClose }: { card: CreditCard; onClose: () => void }) {
  return (
    <Sheet
      onClose={onClose}
      size="sm"
      title={`Pagar ${card.name}`}
      subtitle={<>Debes <b className="text-white/85">{fmtMoney(card.total_debt)}</b>. El pago baja la deuda y aparece en tus movimientos.</>}
      icon={<IconTile color={card.color} size={42}><CardIcon className="w-[18px] h-[18px]" /></IconTile>}
    >
      <PayBody card={card} />
    </Sheet>
  );
}

function PayBody({ card }: { card: CreditCard }) {
  const { close } = useSheet();
  const { addCardPayment, accounts } = useAppContext();
  const [amount, setAmount] = useState(card.monthly_payment ? String(Math.round(Math.min(card.monthly_payment, card.total_debt || card.monthly_payment))) : "");
  const [date, setDate] = useState(todayISO());
  const [accountId, setAccountId] = useState<string | null>(accounts.length === 1 ? accounts[0].id : null);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const n = Number(amount);
  const submit = async () => {
    if (!(n > 0) || saving) return;
    setSaving(true);
    setErr(null);
    try {
      await addCardPayment({ card_id: card.id, amount: n, payment_date: date, notes: "", account_id: accountId, date_iso: dayToISO(date) });
      close();
    } catch (e) {
      setErr("No se pudo registrar el pago. Intenta de nuevo.");
      setSaving(false);
    }
  };

  const quick = [
    card.monthly_payment > 0 && { label: "Pago mensual", v: card.monthly_payment },
    card.total_debt > 0 && { label: "Toda la deuda", v: card.total_debt },
  ].filter(Boolean) as { label: string; v: number }[];

  return (
    <div className="space-y-4">
      <Field label="Monto pagado" group>
        <MoneyInput value={amount} onChange={setAmount} onEnter={submit} big />
        {quick.length > 0 && (
          <div className="flex gap-2 flex-wrap mt-2.5">
            {quick.map((q) => (
              <button
                key={q.label}
                type="button"
                onClick={() => setAmount(String(Math.round(q.v)))}
                className={`px-3.5 min-h-[36px] rounded-full text-[13px] font-semibold border transition-colors active:scale-95 ${
                  n === Math.round(q.v) ? "bg-cyan-neon/15 border-cyan-neon/45 text-white" : "bg-white/[0.04] border-line text-white/70"
                }`}
              >
                {q.label} · {fmtMoney(q.v)}
              </button>
            ))}
          </div>
        )}
      </Field>
      {n > card.total_debt && card.total_debt > 0 && (
        <p className="text-amber-300 text-[12.5px] -mt-1">Es más de lo que debes; la deuda quedará en $0.</p>
      )}
      <Field label="Fecha del pago" group>
        <DateInput value={date} onChange={(v) => setDate(v || todayISO())} />
      </Field>
      <Field label="Pagaste desde" hint="La cuenta de la que salió el dinero." group>
        <ChipPicker
          items={accounts.map((a) => ({ id: a.id, label: a.name, color: a.color }))}
          value={accountId}
          onChange={setAccountId}
          noneLabel="Sin cuenta"
        />
      </Field>
      {err && <p className="text-pink-neon text-[13px]" role="alert">{err}</p>}
      <SheetActions>
      <div className="flex gap-2.5 pt-1">
        <GhostButton className="flex-1 !min-h-[52px] !text-[15px] !rounded-2xl" onClick={close}>Cancelar</GhostButton>
        <PrimaryButton className="flex-[1.4] !min-h-[52px] !text-[15px]" onClick={submit} disabled={!(n > 0) || saving}>
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <>Pagar {n > 0 ? fmtMoney(n) : ""}</>}
        </PrimaryButton>
      </div>
      </SheetActions>
    </div>
  );
}

// ─── tarjeta ───
function CardRow({
  card,
  payments,
  expanded,
  onToggle,
  onPay,
  onEdit,
}: {
  card: CreditCard;
  payments: CardPayment[];
  expanded: boolean;
  onToggle: () => void;
  onPay: () => void;
  onEdit: () => void;
}) {
  const { updateCreditCard, deleteCreditCard, deleteCardPayment, accounts } = useAppContext();
  const [confirmPay, setConfirmPay] = useState<string | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const detail = useRef<HTMLDivElement>(null);
  const [confirmDel, setConfirmDel] = useState(false);
  const [busy, setBusy] = useState(false);
  const [render, setRender] = useState(expanded);

  useEffect(() => {
    if (ref.current) gsap.fromTo(ref.current, { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.35, ease: "power2.out", clearProps: "transform,opacity" });
  }, []);
  useEffect(() => {
    if (expanded) setRender(true);
  }, [expanded]);
  useLayoutEffect(() => {
    const el = detail.current;
    if (!el) return;
    if (expanded) gsap.fromTo(el, { height: 0, opacity: 0 }, { height: "auto", opacity: 1, duration: 0.35, ease: "power3.out" });
    else if (render) gsap.to(el, { height: 0, opacity: 0, duration: 0.22, ease: "power2.in", onComplete: () => setRender(false) });
  }, [expanded, render]);

  const meses = monthsLeft(card.total_debt, card.monthly_payment);
  const usage = card.credit_limit > 0 ? (card.total_debt / card.credit_limit) * 100 : 0;
  const dDue = daysToDay(card.payment_due_date);
  const hasDebt = card.total_debt > 0;
  const quotaPct = card.total_quotas > 0 ? (card.current_quota / card.total_quotas) * 100 : 0;

  return (
    <div ref={ref}>
      <Surface tint={card.color} className="overflow-hidden">
        <div className="p-4 sm:p-5">
          <div className="flex items-center gap-3.5">
            <IconTile color={card.color}>
              <CardIcon className="w-[19px] h-[19px]" />
            </IconTile>
            <div className="flex-1 min-w-0">
              <p className="text-white font-semibold text-[15px] truncate">{card.name}</p>
              {card.bank && <p className="text-white/55 text-[12px] truncate">{card.bank}</p>}
            </div>
            <div className="text-right shrink-0">
              <Eyebrow>Debes</Eyebrow>
              <p className={`text-[1.35rem] leading-tight font-extrabold tabular-nums tracking-tight ${hasDebt ? "text-white" : "text-cyan-neon"}`}>
                {fmtMoney(card.total_debt)}
              </p>
            </div>
          </div>

          {card.credit_limit > 0 && (
            <div className="mt-4">
              <div className="flex justify-between text-[12px] mb-1.5">
                <span className="text-white/55">Cupo usado</span>
                <span className="text-white/75 tabular-nums">
                  {Math.round(usage)}% · {fmtMoney(card.credit_limit)}
                </span>
              </div>
              <ProgressBar value={usage} color={usage > 70 ? "rgb(var(--pink))" : card.color} />
            </div>
          )}

          {card.total_quotas > 0 && (
            <div className="mt-3">
              <div className="flex justify-between text-[12px] mb-1.5">
                <span className="text-white/55">Cuota {card.current_quota} de {card.total_quotas}</span>
                <span className="text-white/75 tabular-nums">{fmtMoney(card.quota_amount)} c/u</span>
              </div>
              <ProgressBar value={quotaPct} height={5} />
            </div>
          )}

          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5">
            {hasDebt && <Pill tone={dueTone(dDue)}>{dueText(dDue)}</Pill>}
            {card.interest_rate > 0 && <Pill tone={rateTone(card.interest_rate)}>{card.interest_rate}% anual</Pill>}
            {card.monthly_payment > 0 && <Pill>{fmtMoney(card.monthly_payment)}/mes</Pill>}
            {meses > 0 && <Pill>Libre en ~{meses} {meses === 1 ? "mes" : "meses"}</Pill>}
          </div>

          <div className="mt-4 flex items-center gap-2">
            <PrimaryButton onClick={onPay} disabled={!hasDebt} className="flex-1 !min-h-[42px]">
              <Wallet className="w-4 h-4" /> Registrar pago
            </PrimaryButton>
            <button
              onClick={onToggle}
              aria-expanded={expanded}
              aria-label={expanded ? "Ocultar detalle" : "Ver detalle"}
              className="w-[42px] h-[42px] rounded-2xl bg-white/[0.06] border border-line flex items-center justify-center text-white/60 hover:text-white hover:bg-white/10 transition-colors"
            >
              <ChevronDown className={`w-4 h-4 transition-transform ${expanded ? "rotate-180" : ""}`} />
            </button>
          </div>
        </div>

        {render && (
          <div ref={detail} className="overflow-hidden">
            <div className="px-4 sm:px-5 pb-5 pt-1 space-y-4 border-t border-line">
              <div className="grid grid-cols-2 gap-3 pt-4">
                <div className="p-3 rounded-xl bg-white/[0.04]">
                  <Eyebrow>Día de corte</Eyebrow>
                  <p className="text-white font-semibold mt-0.5">Día {card.cutoff_date}</p>
                </div>
                <div className="p-3 rounded-xl bg-white/[0.04]">
                  <Eyebrow>Límite de pago</Eyebrow>
                  <p className="text-white font-semibold mt-0.5">Día {card.payment_due_date}</p>
                </div>
              </div>

              <div>
                <Eyebrow className="mb-2">Historial de pagos</Eyebrow>
                {payments.length === 0 ? (
                  <p className="text-white/50 text-[13px]">Aún no registras pagos.</p>
                ) : (
                  <ul className="space-y-1.5 max-h-56 overflow-y-auto custom-scrollbar">
                    {payments.map((p) => {
                      const acc = accounts.find((a) => a.id === p.account_id);
                      return confirmPay === p.id ? (
                        <li key={p.id}>
                          <ConfirmBox
                            text={<>¿Borrar el pago de <b>{fmtMoney(p.amount)}</b>? La deuda vuelve a subir y se quita de tus movimientos.</>}
                            confirmLabel="Borrar pago"
                            busy={busy}
                            onCancel={() => setConfirmPay(null)}
                            onConfirm={async () => {
                              setBusy(true);
                              try {
                                await deleteCardPayment(p.id);
                                setConfirmPay(null);
                              } finally {
                                setBusy(false);
                              }
                            }}
                          />
                        </li>
                      ) : (
                        <li key={p.id} className="flex items-center justify-between gap-3 text-[13.5px] py-2 pl-3.5 pr-1.5 rounded-xl bg-white/[0.04]">
                          <span className="min-w-0">
                            <span className="block text-white/80">{fmtDay(p.payment_date, { day: "numeric", month: "short", year: "numeric" })}</span>
                            {acc && <span className="block text-white/45 text-[12px] truncate">Desde {acc.name}</span>}
                          </span>
                          <span className="flex items-center gap-1 shrink-0">
                            <span className="text-cyan-neon font-semibold tabular-nums">{fmtMoney(p.amount)}</span>
                            <button
                              onClick={() => setConfirmPay(p.id)}
                              aria-label="Borrar este pago"
                              className="w-9 h-9 rounded-full flex items-center justify-center text-white/35 hover:text-pink-neon hover:bg-pink-neon/10 transition-colors"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>

              {confirmDel ? (
                <ConfirmBox
                  text={<>¿Eliminar <b>{card.name}</b>? Se borra su historial de pagos; los movimientos ya registrados se conservan.</>}
                  busy={busy}
                  onCancel={() => setConfirmDel(false)}
                  onConfirm={async () => {
                    setBusy(true);
                    try {
                      await deleteCreditCard(card.id);
                    } finally {
                      setBusy(false);
                    }
                  }}
                />
              ) : (
                <div className="grid grid-cols-3 gap-2">
                  <GhostButton className="flex-1 !min-h-[44px]" onClick={onEdit}>
                    <Pencil className="w-4 h-4" /> Editar
                  </GhostButton>
                  <GhostButton className="flex-1 !min-h-[44px]" onClick={() => updateCreditCard(card.id, { active: 0 } as any)}>
                    <Pause className="w-4 h-4" /> Pausar
                  </GhostButton>
                  <GhostButton className="flex-1 !min-h-[44px] !text-pink-neon/85 hover:!text-pink-neon" onClick={() => setConfirmDel(true)}>
                    <Trash2 className="w-4 h-4" /> Eliminar
                  </GhostButton>
                </div>
              )}
            </div>
          </div>
        )}
      </Surface>
    </div>
  );
}

export const CreditCardsPage = () => {
  const { creditCards, cardPayments, updateCreditCard } = useAppContext();
  const [form, setForm] = useState<{ editing: CreditCard | null } | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [paying, setPaying] = useState<CreditCard | null>(null);

  const active = useMemo(() => creditCards.filter(isOn), [creditCards]);
  const paused = useMemo(() => creditCards.filter((c) => !isOn(c)), [creditCards]);
  const totalDebt = active.reduce((s, c) => s + c.total_debt, 0);
  const totalMonthly = active.reduce((s, c) => s + c.monthly_payment, 0);
  const totalLimit = active.reduce((s, c) => s + c.credit_limit, 0);
  const usage = totalLimit > 0 ? (totalDebt / totalLimit) * 100 : 0;
  const avgInterest = totalDebt > 0 ? active.reduce((s, c) => s + c.interest_rate * c.total_debt, 0) / totalDebt : 0;
  const avalanche = useMemo(() => [...active].filter((c) => c.total_debt > 0).sort((a, b) => b.interest_rate - a.interest_rate), [active]);

  // la tarjeta que vence primero (solo con deuda)
  const nextDue = useMemo(() => {
    const withDebt = active.filter((c) => c.total_debt > 0);
    if (!withDebt.length) return null;
    return withDebt.map((c) => ({ c, d: daysToDay(c.payment_due_date) })).sort((a, b) => a.d - b.d)[0];
  }, [active]);

  return (
    <div className={PAGE_WRAP}>
      <PageHeader
        title="Tarjetas"
        subtitle={active.length ? `${active.length} ${active.length === 1 ? "activa" : "activas"} · tus deudas, pagos e intereses` : "Controla deudas, pagos e intereses"}
        action={
          <PrimaryButton onClick={() => setForm({ editing: null })}>
            <Plus className="w-4 h-4" /> Añadir
          </PrimaryButton>
        }
      />

      {form && <CardForm key={form.editing?.id || "new"} editing={form.editing} onClose={() => setForm(null)} />}

      {active.length === 0 && paused.length === 0 ? (
        <EmptyState
          icon={<CardIcon className="w-6 h-6" />}
          title="Aún no tienes tarjetas"
          text="Agrega una para seguir tu deuda, tus pagos y cuánto te falta para quedar libre."
          action={
            <PrimaryButton onClick={() => setForm({ editing: null })}>
              <Plus className="w-4 h-4" /> Agregar tarjeta
            </PrimaryButton>
          }
        />
      ) : (
        <>
          {active.length > 0 && (
            <Surface className="p-5 sm:p-6 mb-5">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-6 gap-y-5">
                <StatTile label="Deuda total" value={fmtMoney(totalDebt)} tone={totalDebt > 0 ? "bad" : "accent"} />
                <StatTile label="Pago mensual" value={fmtMoney(totalMonthly)} />
                <StatTile
                  label="Uso de cupo"
                  value={totalLimit > 0 ? `${Math.round(usage)}%` : "—"}
                  tone={usage > 70 ? "warn" : "default"}
                  hint={usage > 70 ? "Alto: trata de bajarlo" : undefined}
                />
                <StatTile label="Interés prom." value={`${avgInterest.toFixed(1)}%`} tone={avgInterest > 30 ? "bad" : "default"} />
              </div>
              {totalLimit > 0 && (
                <div className="mt-5">
                  <ProgressBar value={usage} color={usage > 70 ? "rgb(var(--pink))" : "rgb(var(--glow2))"} height={8} />
                  <div className="flex justify-between mt-2 text-[12px] text-white/50 tabular-nums">
                    <span>{fmtMoney(totalDebt)} usado</span>
                    <span>{fmtMoney(totalLimit)} de cupo</span>
                  </div>
                </div>
              )}
              {nextDue && (
                <div className="mt-5 pt-4 border-t border-line flex items-center justify-between gap-3 text-[13px]">
                  <span className="text-white/75 flex items-center gap-2 min-w-0">
                    <Calendar className="w-4 h-4 shrink-0 text-white/50" />
                    <span className="truncate">
                      Próximo: <b className="text-white">{nextDue.c.name}</b>
                    </span>
                  </span>
                  <Pill tone={dueTone(nextDue.d)}>{dueText(nextDue.d)}</Pill>
                </div>
              )}
            </Surface>
          )}

          <div className="space-y-3">
            {[...active]
              .sort((a, b) => b.total_debt - a.total_debt)
              .map((card) => (
                <CardRow
                  key={card.id}
                  card={card}
                  payments={cardPayments.filter((p) => p.card_id === card.id)}
                  expanded={expanded === card.id}
                  onToggle={() => setExpanded(expanded === card.id ? null : card.id)}
                  onPay={() => setPaying(card)}
                  onEdit={() => {
                    setExpanded(null);
                    setForm({ editing: card });
                  }}
                />
              ))}
          </div>

          {paused.length > 0 && (
            <section className="mt-7">
              <Eyebrow className="mb-3 px-1">En pausa</Eyebrow>
              <div className="space-y-2">
                {paused.map((card) => (
                  <Surface key={card.id} className="p-3.5 flex items-center gap-3 opacity-70">
                    <IconTile color={card.color} size={38}>
                      <CardIcon className="w-4 h-4" />
                    </IconTile>
                    <div className="flex-1 min-w-0">
                      <p className="text-white/85 font-medium truncate">{card.name}</p>
                      <p className="text-white/50 text-[12px] tabular-nums">{fmtMoney(card.total_debt)}</p>
                    </div>
                    <GhostButton onClick={() => updateCreditCard(card.id, { active: 1 } as any)}>
                      <Play className="w-4 h-4" /> Reanudar
                    </GhostButton>
                  </Surface>
                ))}
              </div>
            </section>
          )}

          {avalanche.length >= 2 && (
            <Surface className="p-5 mt-7">
              <div className="flex items-center gap-2 mb-1.5">
                <Landmark className="w-4 h-4 text-cyan-neon" />
                <h3 className="text-white font-semibold text-[15px]">Estrategia avalancha</h3>
              </div>
              <p className="text-white/55 text-[13px] leading-relaxed mb-4">
                Paga primero la tarjeta con <b className="text-pink-neon font-semibold">mayor interés</b> y cubre el mínimo de las demás. Así pagas menos intereses en total.
              </p>
              <ol className="space-y-2">
                {avalanche.map((c, i) => (
                  <li
                    key={c.id}
                    className={`flex items-center gap-3 p-3 rounded-xl border ${i === 0 ? "bg-pink-neon/[0.08] border-pink-neon/25" : "bg-white/[0.03] border-line"}`}
                  >
                    <span className={`w-7 h-7 rounded-full flex items-center justify-center text-[12px] font-bold shrink-0 ${i === 0 ? "bg-pink-neon text-snow" : "bg-white/10 text-white/60"}`}>
                      {i + 1}
                    </span>
                    <span className="flex-1 min-w-0 text-white/90 font-medium truncate">{c.name}</span>
                    <span className="flex flex-col items-end shrink-0">
                      <span className={`text-[13px] font-bold tabular-nums ${rateTone(c.interest_rate) === "bad" ? "text-pink-neon" : "text-white/80"}`}>{c.interest_rate}%</span>
                      <span className="text-white/50 text-[11px] tabular-nums">{fmtMoney(c.total_debt)}</span>
                    </span>
                  </li>
                ))}
              </ol>
              {totalMonthly > 0 && (
                <p className="text-white/55 text-[13px] mt-4 text-center">
                  Con <b className="text-white">{fmtMoney(totalMonthly)}/mes</b> quedarías libre en ~
                  <b className="text-white"> {monthsLeft(totalDebt, totalMonthly)} meses</b>{" "}
                  <span className="text-white/40">(sin contar intereses)</span>
                </p>
              )}
            </Surface>
          )}
        </>
      )}

      {paying && <PayDialog card={paying} onClose={() => setPaying(null)} />}
    </div>
  );
};
