import React, { useRef, useEffect, useLayoutEffect, useState } from "react";
import { X } from "lucide-react";
import { useAppContext } from "../../context/AppContext";
import gsap from "gsap";
import { NoisyBlob } from "../effects/NoisyBlob";
import { accountBalance, cashFlow, unassignedTx } from "../../lib/finance";
import { getBalanceCardRect, peekBalanceCardRect } from "../dashboard/BalanceCard";

export const BalanceModal = () => {
  const {
    isTotalModalOpen,
    closeAllModals,
    totalBalance,
    accounts,
    transactions,
    selectedAccountId,
  } = useAppContext();

  const [render, setRender] = useState(false);
  const backdropRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const balanceSpanRef = useRef<HTMLSpanElement>(null);
  const accountsRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const originRef = useRef<DOMRect | null>(null);
  const closingRef = useRef(false);

  // El panel ya esta a tamaño completo y se "recorta" con clip-path hasta la forma de la tarjeta.
  // clip-path interpola el border-radius junto con el inset: las esquinas redondeadas se mantienen
  // todo el recorrido (a diferencia de escalar con transform, que las deforma).
  const radiusPx = () => (window.innerWidth >= 1024 ? 40 : 32);
  const clipFromRect = (r: DOMRect) => {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const t = Math.max(0, r.top);
    const rt = Math.max(0, vw - r.right);
    const bt = Math.max(0, vh - r.bottom);
    const l = Math.max(0, r.left);
    return `inset(${t}px ${rt}px ${bt}px ${l}px round ${radiusPx()}px)`;
  };
  const CLIP_FULL = "inset(0px 0px 0px 0px round 0px)";

  const formattedBalance = new Intl.NumberFormat("es-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(totalBalance);

  const formatCurrency = (val: number) =>
    new Intl.NumberFormat("es-US", {
      style: "currency",
      currency: "USD",
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(val);


  // al abrir: leer el rect de la tarjeta en ese momento y montar el panel
  useEffect(() => {
    if (!isTotalModalOpen) return;
    originRef.current = getBalanceCardRect();
    closingRef.current = false;
    setRender(true);
  }, [isTotalModalOpen]);

  // el panel ya esta en el DOM: dejar el estado inicial ANTES de pintar (sin parpadeo)
  useLayoutEffect(() => {
    if (!render || !panelRef.current) return;
    const origin = originRef.current;
    const tl = gsap.timeline();

    tl.fromTo(backdropRef.current, { opacity: 0 }, { opacity: 1, duration: 0.3, ease: "power2.out" }, 0);

    if (origin) {
      tl.fromTo(
        panelRef.current,
        { clipPath: clipFromRect(origin) },
        { clipPath: CLIP_FULL, duration: 0.6, ease: "expo.inOut", clearProps: "clipPath" },
        0,
      );
    } else {
      tl.fromTo(
        panelRef.current,
        { opacity: 0, scale: 0.96 },
        { opacity: 1, scale: 1, duration: 0.4, ease: "power3.out", clearProps: "transform,opacity" },
        0,
      );
    }

    tl.fromTo(contentRef.current, { opacity: 0 }, { opacity: 1, duration: 0.35, ease: "power2.out" }, 0.3);
    tl.from(balanceSpanRef.current, { scale: 1.1, y: 10, opacity: 0, duration: 0.6, ease: "power3.out" }, 0.34);
    if (accountsRef.current) {
      tl.from(
        Array.from(accountsRef.current.children),
        { opacity: 0, y: 14, duration: 0.4, ease: "power2.out", stagger: 0.04 },
        0.45,
      );
    }
    return () => {
      tl.kill();
    };
  }, [render]);

  // salida: vuelve a la tarjeta (usa el rect vivo por si la pagina hizo scroll)
  const handleClose = () => {
    if (closingRef.current || !panelRef.current) return;
    closingRef.current = true;
    gsap.killTweensOf([panelRef.current, contentRef.current, backdropRef.current]);

    const tl = gsap.timeline({
      onComplete: () => {
        setRender(false);
        closeAllModals();
      },
    });

    tl.to(contentRef.current, { opacity: 0, duration: 0.18, ease: "power2.in" }, 0);
    // rect vivo de la tarjeta (la pagina pudo hacer scroll mientras el modal estaba abierto)
    const live = peekBalanceCardRect() || originRef.current;
    if (live) {
      tl.to(panelRef.current, { clipPath: clipFromRect(live), duration: 0.5, ease: "expo.inOut" }, 0.04);
    } else {
      tl.to(panelRef.current, { opacity: 0, scale: 0.96, duration: 0.25, ease: "power3.in" }, 0.04);
    }
    tl.to(backdropRef.current, { opacity: 0, duration: 0.3, ease: "power2.in" }, 0.1);
  };

  // Esc para cerrar
  useEffect(() => {
    if (!render) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && handleClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (!render) return null;

  // cuentas con saldo para mostrar abajo
  const accountsWithBalance = accounts
    .map((acc) => ({ ...acc, balance: accountBalance(acc, transactions) }))
    .sort((a, b) => b.balance - a.balance);
  // lo registrado sin cuenta tambien cuenta, asi la suma de la lista da el total de arriba
  const looseFlow = selectedAccountId ? 0 : cashFlow(unassignedTx(transactions, accounts));

  return (
    <>
      {/* backdrop — sin blur para evitar artifacts en mobile */}
      <div
        ref={backdropRef}
        className="fixed inset-0 z-[90] bg-black/60"
        onClick={handleClose}
      />

      {/* panel fullscreen: recortado (sin scroll propio); el scroll vive en la capa de contenido */}
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label="Patrimonio neto"
        className="fixed inset-0 z-[100] overflow-hidden grain-soft"
        style={{ backgroundColor: "rgb(var(--bg))", willChange: "clip-path" }}
      >
        {/* blobs decorativos: capa recortada para que su movimiento nunca genere scroll */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <NoisyBlob
            color="var(--blob-a)"
            size={450}
            blur={50}
            className="blob-float opacity-[0.65] -top-[15%] -left-[10%]"
          />
          <NoisyBlob
            color="var(--blob-b)"
            size={380}
            blur={60}
            className="blob-float-alt opacity-[0.5] -bottom-[10%] -right-[5%]"
          />
        </div>

        {/* contenido: unico scroller, solo vertical */}
        <div
          ref={contentRef}
          className="absolute inset-0 z-10 overflow-y-auto overflow-x-hidden overscroll-contain scrollbar-hide"
        >
         <div className="relative flex flex-col items-center justify-center min-h-full px-6 py-16">
          {/* boton cerrar */}
          <button
            onClick={handleClose}
            aria-label="Cerrar"
            style={{ top: "max(1.5rem, calc(env(safe-area-inset-top) + 0.5rem))" }}
            className="absolute left-6 w-11 h-11 rounded-full bg-white/[0.08] flex items-center justify-center border border-white/[0.08] hover:bg-white/15 transition-colors"
          >
            <X className="w-4 h-4 text-white/70" />
          </button>

          {/* titulo */}
          <span className="text-white/40 text-sm lg:text-lg font-medium mb-4 lg:mb-8 uppercase tracking-[0.3em]">
            {selectedAccountId ? accounts.find((a) => a.id === selectedAccountId)?.name || "Patrimonio" : "Patrimonio neto"}
          </span>

          {/* balance gigante */}
          <span
            ref={balanceSpanRef}
            className="text-white text-[13vw] sm:text-[5.5rem] lg:text-[9rem] 2xl:text-[11rem] leading-[1] font-black tracking-tighter tabular-nums text-center break-words max-w-full px-4"
            style={{ textShadow: "0 8px 40px rgb(var(--shadow) / var(--text-shadow-a))" }}
          >
            {formattedBalance}
          </span>

          <span className="text-white/50 mt-6 font-medium text-[13px] bg-white/[0.06] border border-white/[0.06] px-4 py-2 rounded-full">
            {accounts.length} {accounts.length === 1 ? "cuenta" : "cuentas"}
          </span>

          {/* desglose por cuenta */}
          {accountsWithBalance.length > 0 && !selectedAccountId && (
            <div
              ref={accountsRef}
              className="mt-10 w-full max-w-md flex flex-col gap-2"
            >
              <span className="text-white/30 text-[11px] uppercase tracking-[0.2em] mb-1 px-2">
                Por cuenta
              </span>
              {accountsWithBalance.map((acc) => (
                <div
                  key={acc.id}
                  className="flex items-center justify-between px-4 py-3 rounded-xl bg-white/[0.03] border border-white/[0.05] hover:bg-white/[0.05] transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <div
                      className="w-3 h-3 rounded-full"
                      style={{ backgroundColor: acc.color }}
                    />
                    <span className="text-white/70 text-sm font-medium">
                      {acc.name}
                    </span>
                  </div>
                  <span className={`text-sm tabular-nums font-semibold ${acc.balance < 0 ? "text-pink-neon" : "text-white/75"}`}>
                    {formatCurrency(acc.balance)}
                  </span>
                </div>
              ))}
              {looseFlow !== 0 && (
                <div className="flex items-center justify-between px-4 py-3 rounded-xl border border-dashed border-white/[0.12]">
                  <span className="text-white/55 text-sm font-medium">Movimientos sin cuenta</span>
                  <span className={`text-sm tabular-nums font-semibold ${looseFlow < 0 ? "text-pink-neon" : "text-white/75"}`}>{formatCurrency(looseFlow)}</span>
                </div>
              )}
            </div>
          )}
         </div>
        </div>
      </div>
    </>
  );
};
