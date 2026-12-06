import type { Account, Transaction } from "../context/AppContext";

/**
 * Reglas de saldo compartidas: el patrimonio, las cuentas y la grafica salen de aqui
 * para que todas las pantallas den las mismas cifras.
 */

/** una compra con tarjeta de credito no saca dinero de ninguna cuenta (sale al pagar la tarjeta) */
export const movesCash = (t: Transaction) => t.source !== "credit";

/** efecto neto de unos movimientos sobre el dinero disponible */
export const cashFlow = (txs: Transaction[]) =>
  txs.reduce((s, t) => (!movesCash(t) ? s : t.type === "income" ? s + t.amount : s - t.amount), 0);

export const accountBalance = (acc: Account, txs: Transaction[]) =>
  (acc.initial_balance || 0) + cashFlow(txs.filter((t) => t.account_id === acc.id));

/** movimientos sin cuenta (o de una cuenta que ya no existe): suman al patrimonio igual */
export const unassignedTx = (txs: Transaction[], accounts: Account[]) => {
  const ids = new Set(accounts.map((a) => a.id));
  return txs.filter((t) => !t.account_id || !ids.has(t.account_id));
};
