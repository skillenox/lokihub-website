import React, { useState, useMemo, useRef, useEffect } from "react";
import {
  Repeat, Trash2, Plus, X, Loader2, Pause, Play, CalendarClock, Pencil, Wallet,
  Zap, Flame, Droplets, Wifi, Smartphone, Home, Tv, Music, Cloud, Dumbbell, Receipt,
} from "lucide-react";
import gsap from "gsap";
import { useAppContext, type Subscription } from "../../context/AppContext";
import {
  PAGE_WRAP, PageHeader, PrimaryButton, GhostButton, Surface, Pill, EmptyState, Field, inputCls,
  ColorPicker, Eyebrow, StatTile, Segmented, ProgressBar, IconTile, fmtMoney,
  Select, DateInput, MoneyInput, ChipPicker, Switch, ConfirmBox,
} from "../ui/kit";
import { Sheet, SheetActions, useSheet } from "../ui/Sheet";
import { fmtDay, todayISO, dayToISO } from "../../lib/dates";

// ─── ciclos ───
const CYCLE_LABELS: Record<string, string> = {
  weekly: "Semanal", biweekly: "Quincenal", monthly: "Mensual",
  quarterly: "Trimestral", biannual: "Semestral", annual: "Anual",
};
const CYCLE_TO_MONTHLY: Record<string, number> = {
  weekly: 52 / 12, biweekly: 26 / 12, monthly: 1, quarterly: 1 / 3, biannual: 1 / 6, annual: 1 / 12,
};
const CYCLE_MONTHS: Record<string, number> = { monthly: 1, quarterly: 3, biannual: 6, annual: 12 };

type Kind = "service" | "subscription" | "other";
const KIND_LABEL: Record<Kind, string> = { service: "Servicio", subscription: "Suscripción", other: "Otro" };

// iconos disponibles (clave guardada en la columna icon)
const ICONS: Record<string, React.ElementType> = {
  zap: Zap, flame: Flame, droplets: Droplets, wifi: Wifi, smartphone: Smartphone, home: Home,
  tv: Tv, music: Music, cloud: Cloud, dumbbell: Dumbbell, receipt: Receipt,
};

type Preset = { name: string; icon: string; color: string; variable?: boolean; cycle?: string; cat?: string };
const PRESETS: Record<Kind, Preset[]> = {
  service: [
    { name: "Luz", icon: "zap", color: "#F59E0B", variable: true, cat: "Servicios" },
    { name: "Gas", icon: "flame", color: "#F97316", variable: true, cat: "Servicios" },
    { name: "Agua", icon: "droplets", color: "#0EA5E9", variable: true, cat: "Servicios" },
    { name: "Internet", icon: "wifi", color: "#6366F1", cat: "Servicios" },
    { name: "Celular", icon: "smartphone", color: "#A855F7", cat: "Servicios" },
    { name: "Arriendo", icon: "home", color: "#EC4899", cat: "Vivienda" },
  ],
  subscription: [
    { name: "Netflix", icon: "tv", color: "#E50914", cat: "Ocio" },
    { name: "Spotify", icon: "music", color: "#1DB954", cat: "Ocio" },
    { name: "iCloud", icon: "cloud", color: "#3B82F6", cat: "Servicios" },
    { name: "Gimnasio", icon: "dumbbell", color: "#06B6D4", cat: "Salud" },
  ],
  other: [],
};

const isActive = (s: Subscription) => s.active === 1 || s.active === true;
const isVar = (s: Subscription) => s.variable === 1 || s.variable === true;
const kindOf = (s: Subscription): Kind => (s.kind === "service" || s.kind === "other" ? s.kind : "subscription");

const parseDay = (s: string) => {
  const [y, m, d] = s.slice(0, 10).split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
};
const todayStart = () => {
  const t = new Date();
  return new Date(t.getFullYear(), t.getMonth(), t.getDate());
};
const daysUntil = (s: string | null) => (s ? Math.round((parseDay(s).getTime() - todayStart().getTime()) / 864e5) : null);
const toISODay = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const advance = (s: string, cycle: string) => {
  const d = parseDay(s);
  if (cycle === "weekly") d.setDate(d.getDate() + 7);
  else if (cycle === "biweekly") d.setDate(d.getDate() + 14);
  else d.setMonth(d.getMonth() + (CYCLE_MONTHS[cycle] || 1));
  return toISODay(d);
};
const dueInfo = (days: number | null): { text: string; tone: "neutral" | "bad" | "warn" } => {
  if (days === null) return { text: "Sin fecha", tone: "neutral" };
  if (days < 0) return { text: `Vencido hace ${-days} ${days === -1 ? "día" : "días"}`, tone: "bad" };
  if (days === 0) return { text: "Vence hoy", tone: "warn" };
  if (days === 1) return { text: "Mañana", tone: "warn" };
  if (days <= 7) return { text: `En ${days} días`, tone: "warn" };
  return { text: `En ${days} días`, tone: "neutral" };
};

// ─── formulario (crear / editar) ───
function RecurringForm({ editing, onClose }: { editing: Subscription | null; onClose: () => void }) {
  return (
    <Sheet
      onClose={onClose}
      title={editing ? "Editar pago recurrente" : "Nuevo pago recurrente"}
      subtitle={editing ? editing.name : "Servicios, suscripciones o cualquier pago que se repite"}
      size="lg"
    >
      <RecurringFormBody editing={editing} />
    </Sheet>
  );
}

function RecurringFormBody({ editing }: { editing: Subscription | null }) {
  const { close } = useSheet();
  const { addSubscription, updateSubscription, categories, accounts } = useAppContext();
  const [kind, setKind] = useState<Kind>(editing ? kindOf(editing) : "service");
  const [name, setName] = useState(editing?.name || "");
  const [amount, setAmount] = useState(editing ? String(Math.round(editing.amount)) : "");
  const [variable, setVariable] = useState(editing ? isVar(editing) : false);
  const [cycle, setCycle] = useState<string>(editing?.billing_cycle || "monthly");
  const [next, setNext] = useState(editing?.next_billing?.slice(0, 10) || "");
  const [category, setCategory] = useState(editing?.category && editing.category !== "Sin categoría" ? editing.category : "");
  const [accountId, setAccountId] = useState(editing?.account_id || "");
  const [color, setColor] = useState(editing?.color || "#00E5FF");
  const [icon, setIcon] = useState(editing?.icon || "repeat");
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const applyPreset = (p: Preset) => {
    setName(p.name);
    setIcon(p.icon);
    setColor(p.color);
    setVariable(!!p.variable);
    if (p.cycle) setCycle(p.cycle);
    if (p.cat && categories.some((c) => c.name === p.cat)) setCategory(p.cat);
  };

  const valid = !!name.trim() && Number(amount) > 0;
  const save = async () => {
    if (!valid || saving) return;
    setSaving(true);
    setErr(null);
    const data = {
      name: name.trim(), amount: Number(amount), billing_cycle: cycle as Subscription["billing_cycle"],
      next_billing: next || null, category: category || "Sin categoría", color, icon, kind,
      account_id: accountId || null, variable: variable ? 1 : 0,
    };
    try {
      if (editing) await updateSubscription(editing.id, data as any);
      else await addSubscription({ ...data, active: 1, notes: "" } as any);
      close();
    } catch (e) {
      setErr("No se pudo guardar. Intenta de nuevo.");
      setSaving(false);
    }
  };

  const Icon = ICONS[icon];

  return (
    <div className="space-y-5">
      <Field label="¿Qué es?" group>
        <Segmented
          options={[
            { id: "service" as Kind, label: "Servicio" },
            { id: "subscription" as Kind, label: "Suscripción" },
            { id: "other" as Kind, label: "Otro" },
          ]}
          value={kind}
          onChange={(k) => setKind(k)}
        />
        {PRESETS[kind].length > 0 && !editing && (
          <div className="flex flex-wrap gap-2 mt-3">
            {PRESETS[kind].map((p) => {
              const PI = ICONS[p.icon];
              return (
                <button
                  key={p.name}
                  type="button"
                  onClick={() => applyPreset(p)}
                  className={`flex items-center gap-2 px-3.5 min-h-[40px] rounded-full text-[14px] font-semibold border transition-colors active:scale-95 ${
                    name === p.name ? "bg-white/[0.14] border-white/[0.2] text-white" : "bg-white/[0.04] border-line text-white/70 hover:bg-white/[0.08]"
                  }`}
                >
                  {PI && <PI className="w-4 h-4" style={{ color: p.color }} />}
                  {p.name}
                </button>
              );
            })}
          </div>
        )}
      </Field>

      <Field label="Nombre">
        <input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} placeholder="Ej. Luz, Internet, Netflix" maxLength={40} />
      </Field>

      <div className="grid grid-cols-2 gap-3">
        <Field label={variable ? "Monto estimado" : "Monto"} group>
          <MoneyInput value={amount} onChange={setAmount} />
        </Field>
        <Field label="Se paga">
          <Select value={cycle} onChange={(e) => setCycle(e.target.value)}>
            {Object.entries(CYCLE_LABELS).map(([k, l]) => (
              <option key={k} value={k}>{l}</option>
            ))}
          </Select>
        </Field>
      </div>

      <Switch
        checked={variable}
        onChange={setVariable}
        title="El monto cambia cada mes"
        text="Como la luz o el gas: pones un estimado y al pagar escribes el valor real."
      />

      <Field label="Próximo pago" hint="Te avisamos en Inicio cuando se acerque. Opcional." group>
        <DateInput value={next} onChange={setNext} placeholder="Sin fecha" clearable label="Próximo pago" />
      </Field>

      <Field label="Categoría del gasto" hint="Así aparece en tus gráficas al pagar." group>
        <ChipPicker
          items={categories.map((c) => ({ id: c.name, label: c.name, color: c.color }))}
          value={category || null}
          onChange={(v) => setCategory(v || "")}
          noneLabel="Sin categoría"
        />
      </Field>

      <Field label="Se paga desde" hint="La cuenta de la que sale el dinero." group>
        <ChipPicker
          items={accounts.map((a) => ({ id: a.id, label: a.name, color: a.color }))}
          value={accountId || null}
          onChange={(v) => setAccountId(v || "")}
          noneLabel="Sin cuenta"
        />
      </Field>

      <Field label="Color" group>
        <ColorPicker value={color} onChange={setColor} />
      </Field>

      <div className="flex items-center gap-3 p-3.5 rounded-2xl bg-white/[0.03] border border-line">
        {Icon ? (
          <IconTile color={color} size={40}><Icon className="w-[18px] h-[18px]" /></IconTile>
        ) : (
          <IconTile color={color} size={40}><span className="font-extrabold">{(name.trim()[0] || "?").toUpperCase()}</span></IconTile>
        )}
        <div className="min-w-0 flex-1">
          <p className="text-white/90 font-semibold truncate">{name.trim() || "Vista previa"}</p>
          <p className="text-white/50 text-[12.5px]">{KIND_LABEL[kind]} · {CYCLE_LABELS[cycle]}</p>
        </div>
        <span className="text-white/85 font-semibold tabular-nums">{variable ? "≈ " : ""}{fmtMoney(Number(amount) || 0)}</span>
      </div>

      {err && <p className="text-pink-neon text-[13px]" role="alert">{err}</p>}

      <SheetActions>
      <PrimaryButton onClick={save} disabled={!valid || saving} className="w-full !min-h-[52px] !text-[15px]">
        {saving ? (<><Loader2 className="w-4 h-4 animate-spin" /> Guardando…</>) : editing ? "Guardar cambios" : "Añadir pago recurrente"}
      </PrimaryButton>
      </SheetActions>
    </div>
  );
}

// ─── diálogo de pago: crea el gasto real y avanza la fecha ───
function PayDialog({ sub, onClose }: { sub: Subscription; onClose: () => void }) {
  const nextDate = sub.next_billing ? advance(sub.next_billing, sub.billing_cycle) : null;
  return (
    <Sheet
      onClose={onClose}
      size="sm"
      title={`Pagar ${sub.name}`}
      subtitle={nextDate ? `Se registra el gasto y el próximo pago pasa al ${fmtDay(nextDate, { day: "numeric", month: "long" })}.` : "Se registra como gasto en tus movimientos."}
      icon={(() => {
        const I = ICONS[sub.icon];
        return <IconTile color={sub.color} size={42}>{I ? <I className="w-[18px] h-[18px]" /> : <span className="font-extrabold">{(sub.name.trim()[0] || "?").toUpperCase()}</span>}</IconTile>;
      })()}
    >
      <PayBody sub={sub} nextDate={nextDate} />
    </Sheet>
  );
}

function PayBody({ sub, nextDate }: { sub: Subscription; nextDate: string | null }) {
  const { close } = useSheet();
  const { addTransaction, updateSubscription, accounts, categories } = useAppContext();
  const [amount, setAmount] = useState(String(Math.round(sub.amount)));
  const [date, setDate] = useState(todayISO());
  const [accountId, setAccountId] = useState(sub.account_id || "");
  const [category, setCategory] = useState(sub.category && sub.category !== "Sin categoría" ? sub.category : "");
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const n = Number(amount);
  const submit = async () => {
    if (!(n > 0) || saving) return;
    setSaving(true);
    setErr(null);
    try {
      await addTransaction({
        description: sub.name,
        amount: n,
        category: category || "Sin categoría",
        category_id: categories.find((c) => c.name === category)?.id || null,
        type: "expense",
        date: dayToISO(date),
        account_id: accountId || null,
        source: "recurring",
      } as any);
      await updateSubscription(sub.id, {
        last_paid: date,
        ...(nextDate ? { next_billing: nextDate } : {}),
        ...(isVar(sub) ? { amount: n } : {}), // el estimado se actualiza con el valor real
        // la cuenta y la categoria elegidas quedan como predeterminadas para la proxima vez
        ...(accountId !== (sub.account_id || "") ? { account_id: accountId || null } : {}),
        ...(category !== (sub.category === "Sin categoría" ? "" : sub.category) ? { category: category || "Sin categoría" } : {}),
      } as any);
      close();
    } catch (e) {
      setErr("No se pudo registrar el pago. Intenta de nuevo.");
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <Field label={isVar(sub) ? "¿Cuánto llegó este mes?" : "Monto pagado"} group>
        <MoneyInput value={amount} onChange={setAmount} onEnter={submit} big />
      </Field>
      <Field label="Fecha del pago" group>
        <DateInput value={date} onChange={(v) => setDate(v || todayISO())} />
      </Field>
      <Field label="Sale de" group>
        <ChipPicker
          items={accounts.map((a) => ({ id: a.id, label: a.name, color: a.color }))}
          value={accountId || null}
          onChange={(v) => setAccountId(v || "")}
          noneLabel="Sin cuenta"
        />
      </Field>
      <Field label="Categoría" group>
        <ChipPicker
          items={categories.map((c) => ({ id: c.name, label: c.name, color: c.color }))}
          value={category || null}
          onChange={(v) => setCategory(v || "")}
          noneLabel="Sin categoría"
        />
      </Field>
      {err && <p className="text-pink-neon text-[13px]" role="alert">{err}</p>}
      <SheetActions>
      <div className="flex gap-2.5 pt-1">
        <GhostButton className="flex-1 !min-h-[52px] !text-[15px] !rounded-2xl" onClick={close}>Cancelar</GhostButton>
        <PrimaryButton className="flex-[1.4] !min-h-[52px] !text-[15px]" onClick={submit} disabled={!(n > 0) || saving}>
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <>Registrar {n > 0 ? fmtMoney(n) : "pago"}</>}
        </PrimaryButton>
      </div>
      </SheetActions>
    </div>
  );
}

// ─── fila ───
function Row({
  sub, busy, confirming, onPay, onToggle, onEdit, onAskDelete, onConfirm, onCancel,
}: {
  sub: Subscription; busy: boolean; confirming: boolean;
  onPay: () => void; onToggle: () => void; onEdit: () => void; onAskDelete: () => void; onConfirm: () => void; onCancel: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (ref.current) gsap.fromTo(ref.current, { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: 0.3, ease: "power2.out", clearProps: "transform,opacity" });
  }, []);

  const active = isActive(sub);
  const kind = kindOf(sub);
  const days = daysUntil(sub.next_billing);
  const due = dueInfo(days);
  const monthly = sub.amount * (CYCLE_TO_MONTHLY[sub.billing_cycle] || 1);
  const Icon = ICONS[sub.icon];
  const acct = useAppContext().accounts.find((a) => a.id === sub.account_id);

  return (
    <div ref={ref}>
      <Surface tint={active ? sub.color : undefined} className={`p-4 transition-opacity ${active ? "" : "opacity-60"} ${confirming ? "!border-pink-neon/40" : ""}`}>
        <div className="flex items-center gap-3.5">
          {Icon ? (
            <IconTile color={sub.color}><Icon className="w-[19px] h-[19px]" /></IconTile>
          ) : (
            <IconTile color={sub.color}><span className="text-[17px] font-extrabold">{(sub.name.trim()[0] || "?").toUpperCase()}</span></IconTile>
          )}
          <div className="flex-1 min-w-0">
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-white font-semibold text-[15px] truncate">{sub.name}</span>
              <span className="text-white font-bold tabular-nums shrink-0">{isVar(sub) ? "≈ " : ""}{fmtMoney(sub.amount)}</span>
            </div>
            <div className="flex items-center justify-between gap-3 mt-1.5">
              <div className="flex items-center gap-x-3 gap-y-1 flex-wrap min-w-0">
                <Pill>{KIND_LABEL[kind]}</Pill>
                <Pill>{CYCLE_LABELS[sub.billing_cycle] || sub.billing_cycle}</Pill>
                {active ? <Pill tone={due.tone}>{due.text}</Pill> : <Pill>Pausado</Pill>}
              </div>
              {sub.billing_cycle !== "monthly" && (
                <span className="text-white/50 text-[12px] tabular-nums shrink-0">≈ {fmtMoney(monthly)}/mes</span>
              )}
            </div>
          </div>
        </div>

        {confirming ? (
          <div className="mt-3">
            <ConfirmBox text={<>¿Eliminar <b>{sub.name}</b>? Los pagos ya registrados se conservan.</>} busy={busy} onConfirm={onConfirm} onCancel={onCancel} />
          </div>
        ) : (
          <div className="mt-3 pt-3 border-t border-line flex items-center justify-between gap-2">
            <span className="text-white/45 text-[12px] flex items-center gap-1.5 min-w-0 truncate">
              <CalendarClock className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">
                {sub.next_billing ? parseDay(sub.next_billing).toLocaleDateString("es-ES", { day: "numeric", month: "short" }) : "Sin fecha"}
                {acct ? ` · ${acct.name}` : ""}
              </span>
            </span>
            <div className="flex items-center gap-1 shrink-0">
              {active && (
                <button
                  onClick={onPay}
                  className="px-4 min-h-[40px] mr-1 rounded-xl btn-primary text-snow text-[13px] font-semibold flex items-center gap-1.5 hover:brightness-110 active:scale-95 transition-all"
                >
                  <Wallet className="w-3.5 h-3.5" /> Pagar
                </button>
              )}
              <button onClick={onEdit} aria-label="Editar" title="Editar" className="w-10 h-10 rounded-full flex items-center justify-center text-white/50 hover:text-white hover:bg-white/10 active:bg-white/10 transition-colors">
                <Pencil className="w-4 h-4" />
              </button>
              <button onClick={onToggle} aria-label={active ? "Pausar" : "Reanudar"} title={active ? "Pausar" : "Reanudar"} className="w-10 h-10 rounded-full flex items-center justify-center text-white/50 hover:text-white hover:bg-white/10 active:bg-white/10 transition-colors">
                {active ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              </button>
              <button onClick={onAskDelete} aria-label={`Eliminar ${sub.name}`} className="w-10 h-10 rounded-full flex items-center justify-center text-white/40 hover:text-pink-neon hover:bg-pink-neon/10 active:bg-pink-neon/10 transition-colors">
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </Surface>
    </div>
  );
}

const Section = ({ title, count, children }: { title: string; count: number; children: React.ReactNode }) => (
  <section className="mb-6">
    <div className="flex items-center gap-2 mb-3 px-1">
      <Eyebrow>{title}</Eyebrow>
      <span className="text-white/40 text-[11px] tabular-nums">{count}</span>
    </div>
    <div className="space-y-2.5">{children}</div>
  </section>
);

export const RecurringPage = () => {
  const { subscriptions, transactions, deleteSubscription, updateSubscription } = useAppContext();
  const [form, setForm] = useState<{ editing: Subscription | null } | null>(null);
  const [filter, setFilter] = useState<"all" | Kind>("all");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [paying, setPaying] = useState<Subscription | null>(null);

  const visible = useMemo(() => subscriptions.filter((s) => filter === "all" || kindOf(s) === filter), [subscriptions, filter]);
  const counts = useMemo(() => {
    const c = { all: subscriptions.length, service: 0, subscription: 0, other: 0 };
    for (const s of subscriptions) c[kindOf(s)]++;
    return c;
  }, [subscriptions]);

  const { active, paused, monthly, paidMonth, pendingMonth, next } = useMemo(() => {
    const act = visible.filter(isActive);
    const paused = visible.filter((s) => !isActive(s));
    const monthly = act.reduce((sum, s) => sum + s.amount * (CYCLE_TO_MONTHLY[s.billing_cycle] || 1), 0);

    const now = new Date();
    const paidMonth = transactions
      .filter((t) => t.source === "recurring" && t.type === "expense" && new Date(t.date).getMonth() === now.getMonth() && new Date(t.date).getFullYear() === now.getFullYear())
      .reduce((s, t) => s + t.amount, 0);
    // pendiente: lo que vence este mes (o ya venció) y sigue sin pagarse
    const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    const pendingMonth = act
      .filter((s) => s.next_billing && parseDay(s.next_billing) <= endOfMonth)
      .reduce((sum, s) => sum + s.amount, 0);

    const withDays = act.map((s) => ({ s, d: daysUntil(s.next_billing) })).filter((x) => x.d !== null) as { s: Subscription; d: number }[];
    withDays.sort((a, b) => a.d - b.d);
    const sorted = [...act].sort((a, b) => (daysUntil(a.next_billing) ?? 9999) - (daysUntil(b.next_billing) ?? 9999));
    return { active: sorted, paused, monthly, paidMonth, pendingMonth, next: withDays[0] || null };
  }, [visible, transactions]);

  const run = async (id: string, fn: () => Promise<void>) => {
    setBusyId(id);
    try {
      await fn();
    } finally {
      setBusyId(null);
    }
  };

  const row = (s: Subscription) => (
    <Row
      key={s.id}
      sub={s}
      busy={busyId === s.id}
      confirming={confirmId === s.id}
      onPay={() => setPaying(s)}
      onEdit={() => { setConfirmId(null); setForm({ editing: s }); }}
      onToggle={() => run(s.id, () => updateSubscription(s.id, { active: isActive(s) ? 0 : 1 } as any))}
      onAskDelete={() => setConfirmId(s.id)}
      onConfirm={() => run(s.id, async () => { await deleteSubscription(s.id); setConfirmId(null); })}
      onCancel={() => setConfirmId(null)}
    />
  );

  const soon = active.filter((s) => {
    const d = daysUntil(s.next_billing);
    return d !== null && d <= 7;
  });
  const rest = active.filter((s) => !soon.includes(s));
  const nextInfo = next ? dueInfo(next.d) : null;
  const total = paidMonth + pendingMonth;

  return (
    <div className={PAGE_WRAP}>
      <PageHeader
        title="Pagos recurrentes"
        subtitle={subscriptions.length ? "Servicios, suscripciones y pagos fijos" : "Luz, gas, internet, suscripciones… todo en un solo lugar"}
        action={
          <PrimaryButton onClick={() => setForm({ editing: null })}>
            <Plus className="w-4 h-4" /> Añadir
          </PrimaryButton>
        }
      />

      {form && <RecurringForm key={form.editing?.id || "new"} editing={form.editing} onClose={() => setForm(null)} />}

      {subscriptions.length === 0 ? (
        <EmptyState
          icon={<Repeat className="w-6 h-6" />}
          title="Aún no tienes pagos recurrentes"
          text="Añade la luz, el gas, el internet o tus suscripciones. Al pagarlos se registran como gasto en la cuenta y categoría que elijas."
          action={<PrimaryButton onClick={() => setForm({ editing: null })}><Plus className="w-4 h-4" /> Añadir el primero</PrimaryButton>}
        />
      ) : (
        <>
          <div className="mb-5">
            <Segmented
              options={[
                { id: "all", label: "Todo", count: counts.all },
                { id: "service", label: "Servicios", count: counts.service },
                { id: "subscription", label: "Suscripciones", count: counts.subscription },
                ...(counts.other ? [{ id: "other" as const, label: "Otros", count: counts.other }] : []),
              ]}
              value={filter}
              onChange={(v) => setFilter(v as any)}
            />
          </div>

          {active.length > 0 && (
            <Surface className="p-5 sm:p-6 mb-6 rounded-3xl">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-6 gap-y-5">
                <StatTile label="Cada mes" value={fmtMoney(monthly)} hint={`${fmtMoney(monthly * 12)} al año`} />
                <StatTile label="Pagado este mes" value={fmtMoney(paidMonth)} tone={paidMonth > 0 ? "good" : "default"} />
                <StatTile label="Falta este mes" value={fmtMoney(pendingMonth)} />
                <StatTile
                  label="Próximo pago"
                  value={next ? next.s.name : "—"}
                  tone={nextInfo?.tone === "bad" ? "bad" : "default"}
                  hint={next ? `${nextInfo!.text} · ${fmtMoney(next.s.amount)}` : "Agrega fechas"}
                />
              </div>
              {total > 0 && (
                <div className="mt-5">
                  <ProgressBar value={(paidMonth / total) * 100} height={8} />
                  <p className="text-white/45 text-[12px] mt-2">
                    {Math.round((paidMonth / total) * 100)}% de lo de este mes ya está pagado
                  </p>
                </div>
              )}
            </Surface>
          )}

          {soon.length > 0 && <Section title="Por pagar esta semana" count={soon.length}>{soon.map(row)}</Section>}
          {rest.length > 0 && <Section title={soon.length ? "Más adelante" : "Activos"} count={rest.length}>{rest.map(row)}</Section>}
          {paused.length > 0 && <Section title="En pausa" count={paused.length}>{paused.map(row)}</Section>}
          {visible.length === 0 && <p className="text-white/50 text-center py-10">Nada en esta categoría todavía.</p>}
        </>
      )}

      {paying && <PayDialog sub={paying} onClose={() => setPaying(null)} />}
    </div>
  );
};
