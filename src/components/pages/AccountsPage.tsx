import React, { useState, useRef, useEffect, useMemo } from "react";
import { Wallet, CreditCard, Bitcoin, Banknote, Landmark, Trash2, Plus, Loader2, Pencil } from "lucide-react";
import gsap from "gsap";
import { useAppContext, Account } from "../../context/AppContext";
import {
  PAGE_WRAP,
  PageHeader,
  PrimaryButton,
  Surface,
  IconTile,
  ProgressBar,
  Pill,
  EmptyState,
  Field,
  inputCls,
  ColorPicker,
  Eyebrow,
  fmtMoney,
  withAlpha,
  MoneyInput,
  ConfirmBox,
} from "../ui/kit";
import { Sheet, SheetActions, useSheet } from "../ui/Sheet";
import { accountBalance, cashFlow, unassignedTx } from "../../lib/finance";

const ACCOUNT_TYPES = [
  { value: "bank", label: "Banco", icon: Landmark },
  { value: "crypto", label: "Cripto", icon: Bitcoin },
  { value: "cash", label: "Efectivo", icon: Banknote },
  { value: "card", label: "Tarjeta", icon: CreditCard },
];
const typeInfo = (t: string) => ACCOUNT_TYPES.find((x) => x.value === t) || ACCOUNT_TYPES[0];

// ─── tarjeta de cuenta ───
function AccountCard({
  acc,
  balance,
  share,
  txCount,
  last,
  confirming,
  deleting,
  onAskDelete,
  onEdit,
  onConfirm,
  onCancel,
}: {
  acc: Account;
  balance: number;
  share: number;
  txCount: number;
  last: string | null;
  confirming: boolean;
  deleting: boolean;
  onAskDelete: () => void;
  onEdit: () => void;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const info = typeInfo(acc.type);
  const Icon = info.icon;
  useEffect(() => {
    if (ref.current) gsap.fromTo(ref.current, { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.35, ease: "power2.out", clearProps: "transform,opacity" });
  }, []);

  return (
    <div ref={ref}>
      <Surface tint={acc.color} className={`p-4 sm:p-5 h-full ${confirming ? "!border-pink-neon/40" : ""}`}>
        <div className="flex items-start gap-3">
          <IconTile color={acc.color}>
            <Icon className="w-[19px] h-[19px]" />
          </IconTile>
          <div className="flex-1 min-w-0">
            <p className="text-white font-semibold text-[15px] truncate">{acc.name}</p>
            <div className="mt-1 flex items-center gap-2">
              <Pill>{info.label}</Pill>
              <span className="text-white/50 text-[12px]">
                {txCount} {txCount === 1 ? "movimiento" : "movimientos"}
              </span>
            </div>
          </div>
          {!confirming && (
            <div className="flex items-center -mr-1.5 -mt-1.5 shrink-0">
              <button
                onClick={onEdit}
                aria-label={`Editar ${acc.name}`}
                className="w-10 h-10 rounded-full flex items-center justify-center text-white/45 hover:text-white hover:bg-white/10 transition-colors"
              >
                <Pencil className="w-4 h-4" />
              </button>
              <button
                onClick={onAskDelete}
                aria-label={`Eliminar ${acc.name}`}
                className="w-10 h-10 rounded-full flex items-center justify-center text-white/40 hover:text-pink-neon hover:bg-pink-neon/10 transition-colors"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>

        <div className="mt-4 flex items-end justify-between gap-3">
          <div className="min-w-0">
            <Eyebrow>Saldo</Eyebrow>
            <p className={`text-[1.6rem] leading-tight font-extrabold tabular-nums tracking-tight truncate ${balance < 0 ? "text-pink-neon" : "text-white"}`}>
              {fmtMoney(balance)}
            </p>
          </div>
          {last && <span className="text-white/45 text-[12px] shrink-0 pb-1">Último mov. {last}</span>}
        </div>

        <div className="mt-3">
          <ProgressBar value={share} color={acc.color} height={5} />
        </div>

        {confirming && (
          <div className="mt-4">
            <ConfirmBox
              text={<>¿Eliminar <b>{acc.name}</b>?{txCount > 0 ? ` Sus ${txCount} movimientos se conservan, sin cuenta asignada.` : ""}</>}
              busy={deleting}
              onConfirm={onConfirm}
              onCancel={onCancel}
            />
          </div>
        )}
      </Surface>
    </div>
  );
}

// ─── formulario (crear / editar) ───
function AccountForm({ editing, onClose }: { editing: Account | null; onClose: () => void }) {
  return (
    <Sheet onClose={onClose} title={editing ? "Editar cuenta" : "Nueva cuenta"} subtitle={editing ? editing.name : "Un banco, una billetera o tu efectivo"}>
      <AccountFormBody editing={editing} />
    </Sheet>
  );
}

function AccountFormBody({ editing }: { editing: Account | null }) {
  const { close } = useSheet();
  const { addAccount, updateAccount } = useAppContext();
  const [name, setName] = useState(editing?.name || "");
  const [type, setType] = useState(editing?.type || "bank");
  const [balance, setBalance] = useState(editing ? String(Math.round(editing.initial_balance || 0)) : "");
  const [negative, setNegative] = useState(!!editing && editing.initial_balance < 0);
  const [color, setColor] = useState(editing?.color || "#00E5FF");
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const info = typeInfo(type);
  const Icon = info.icon;
  const value = (Number(balance.replace("-", "")) || 0) * (negative ? -1 : 1);
  const save = async () => {
    if (!name.trim() || saving) return;
    setSaving(true);
    setErr(null);
    const data = { name: name.trim(), type, initial_balance: value, icon: "wallet", color };
    try {
      if (editing) await updateAccount(editing.id, data);
      else await addAccount(data);
      close();
    } catch {
      setErr("No se pudo guardar. Intenta de nuevo.");
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <Field label="Nombre">
        <input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} placeholder="Ej. Bancolombia, Nequi, Efectivo" maxLength={40} />
      </Field>
      <Field label="Tipo" group>
        <div className="grid grid-cols-4 gap-2">
          {ACCOUNT_TYPES.map((t) => (
            <button
              key={t.value}
              type="button"
              aria-pressed={type === t.value}
              onClick={() => setType(t.value)}
              className={`flex flex-col items-center gap-1.5 py-3 rounded-2xl text-[12.5px] font-semibold transition-all border active:scale-95 ${
                type === t.value ? "bg-white/[0.1] border-cyan-neon/45 text-white" : "border-line bg-white/[0.03] text-white/60 hover:bg-white/[0.06]"
              }`}
            >
              <t.icon className="w-[19px] h-[19px]" />
              {t.label}
            </button>
          ))}
        </div>
      </Field>
      <Field
        label={editing ? "Saldo inicial" : "Saldo de hoy"}
        hint={editing ? "El saldo con el que empezó la cuenta; los movimientos se suman encima." : "Lo que tienes hoy en esta cuenta. Puedes dejarlo en 0."}
        group
      >
        <MoneyInput value={balance} onChange={setBalance} />
        <label className="mt-2.5 flex items-center gap-2 text-white/65 text-[13px] cursor-pointer select-none w-fit">
          <input type="checkbox" checked={negative} onChange={(e) => setNegative(e.target.checked)} className="w-4 h-4 accent-[rgb(var(--pink))]" />
          Es un saldo en contra (sobregiro, deuda)
        </label>
      </Field>
      <Field label="Color" group>
        <ColorPicker value={color} onChange={setColor} />
      </Field>
      <div className="flex items-center gap-3 p-3.5 rounded-2xl bg-white/[0.03] border border-line">
        <IconTile color={color} size={40}>
          <Icon className="w-[18px] h-[18px]" />
        </IconTile>
        <div className="min-w-0 flex-1">
          <p className="text-white/90 font-semibold truncate">{name.trim() || "Vista previa"}</p>
          <p className="text-white/50 text-[12.5px]">{info.label}</p>
        </div>
        <span className={`font-semibold tabular-nums ${value < 0 ? "text-pink-neon" : "text-white/85"}`}>{fmtMoney(value)}</span>
      </div>
      {err && <p className="text-pink-neon text-[13px]" role="alert">{err}</p>}
      <SheetActions>
      <PrimaryButton onClick={save} disabled={!name.trim() || saving} className="w-full !min-h-[52px] !text-[15px]">
        {saving ? (<><Loader2 className="w-4 h-4 animate-spin" /> Guardando…</>) : editing ? "Guardar cambios" : "Crear cuenta"}
      </PrimaryButton>
      </SheetActions>
    </div>
  );
}

export const AccountsPage = () => {
  const { accounts, transactions, deleteAccount } = useAppContext();
  const [form, setForm] = useState<{ editing: Account | null } | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const rows = useMemo(
    () =>
      accounts.map((a) => {
        const txs = transactions.filter((t) => t.account_id === a.id);
        const lastTs = txs.reduce((m, t) => Math.max(m, new Date(t.date).getTime()), 0);
        return {
          acc: a,
          balance: accountBalance(a, transactions),
          txCount: txs.length,
          last: lastTs ? new Date(lastTs).toLocaleDateString("es-ES", { day: "numeric", month: "short" }) : null,
        };
      }),
    [accounts, transactions],
  );

  const assets = rows.filter((r) => r.balance > 0).reduce((s, r) => s + r.balance, 0);
  const debts = rows.filter((r) => r.balance < 0).reduce((s, r) => s + r.balance, 0);
  // lo registrado sin cuenta tambien es tu dinero: asi el total cuadra con el patrimonio de Inicio
  const loose = useMemo(() => unassignedTx(transactions, accounts), [transactions, accounts]);
  const looseFlow = cashFlow(loose);
  const total = assets + debts + looseFlow;
  const sorted = [...rows].sort((a, b) => b.balance - a.balance);

  const confirm = async (id: string) => {
    if (deleting) return;
    setDeleting(true);
    try {
      await deleteAccount(id);
      setConfirmId(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className={PAGE_WRAP}>
      <PageHeader
        title="Cuentas"
        subtitle={accounts.length ? `${accounts.length} ${accounts.length === 1 ? "cuenta" : "cuentas"} · dónde está tu dinero` : "Bancos, billeteras y efectivo"}
        action={
          <PrimaryButton onClick={() => setForm({ editing: null })}>
            <Plus className="w-4 h-4" /> Añadir
          </PrimaryButton>
        }
      />

      {form && <AccountForm key={form.editing?.id || "new"} editing={form.editing} onClose={() => setForm(null)} />}

      {accounts.length === 0 ? (
        <EmptyState
          icon={<Wallet className="w-6 h-6" />}
          title="Aún no tienes cuentas"
          text="Añade tus bancos, billeteras o efectivo para ver tu saldo real."
          action={
            <PrimaryButton onClick={() => setForm({ editing: null })}>
              <Plus className="w-4 h-4" /> Crear cuenta
            </PrimaryButton>
          }
        />
      ) : (
        <>
          {/* resumen */}
          <Surface className="p-5 sm:p-6 mb-5">
            <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
              <div>
                <Eyebrow>Total en cuentas</Eyebrow>
                <p className={`mt-1 text-[2.1rem] sm:text-4xl leading-none font-extrabold tabular-nums tracking-tight ${total < 0 ? "text-pink-neon" : "text-white"}`}>
                  {fmtMoney(total)}
                </p>
              </div>
              <div className="flex flex-wrap gap-x-6 gap-y-2">
                <div>
                  <Eyebrow>A favor</Eyebrow>
                  <p className="text-emerald-300 font-semibold tabular-nums">{fmtMoney(assets)}</p>
                </div>
                {debts < 0 && (
                  <div>
                    <Eyebrow>En contra</Eyebrow>
                    <p className="text-pink-neon font-semibold tabular-nums">{fmtMoney(debts)}</p>
                  </div>
                )}
                {looseFlow !== 0 && (
                  <div>
                    <Eyebrow>Sin cuenta</Eyebrow>
                    <p className={`font-semibold tabular-nums ${looseFlow < 0 ? "text-pink-neon" : "text-emerald-300"}`}>{fmtMoney(looseFlow, { sign: true })}</p>
                  </div>
                )}
              </div>
            </div>
            {assets > 0 && (
              <>
                <div className="mt-5 flex h-2.5 rounded-full overflow-hidden gap-[3px] bg-white/[0.05]">
                  {sorted
                    .filter((r) => r.balance > 0)
                    .map((r) => (
                      <div
                        key={r.acc.id}
                        title={`${r.acc.name} · ${fmtMoney(r.balance)}`}
                        style={{ width: `${(r.balance / assets) * 100}%`, background: r.acc.color }}
                        className="h-full first:rounded-l-full last:rounded-r-full"
                      />
                    ))}
                </div>
                <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5">
                  {sorted
                    .filter((r) => r.balance > 0)
                    .map((r) => (
                      <span key={r.acc.id} className="flex items-center gap-1.5 text-[12px] text-white/65">
                        <span className="w-2.5 h-2.5 rounded-full" style={{ background: r.acc.color, boxShadow: `0 0 8px ${withAlpha(r.acc.color, 0.6)}` }} />
                        {r.acc.name}
                        <span className="text-white/45 tabular-nums">{Math.round((r.balance / assets) * 100)}%</span>
                      </span>
                    ))}
                </div>
              </>
            )}
          </Surface>

          <div className="grid gap-3 sm:grid-cols-2">
            {sorted.map((r) => (
              <AccountCard
                key={r.acc.id}
                acc={r.acc}
                balance={r.balance}
                share={assets > 0 && r.balance > 0 ? (r.balance / assets) * 100 : 0}
                txCount={r.txCount}
                last={r.last}
                confirming={confirmId === r.acc.id}
                deleting={deleting}
                onAskDelete={() => setConfirmId(r.acc.id)}
                onEdit={() => { setConfirmId(null); setForm({ editing: r.acc }); }}
                onConfirm={() => confirm(r.acc.id)}
                onCancel={() => setConfirmId(null)}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
};
