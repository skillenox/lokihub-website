import React, { createElement } from "react";
import { Home, Tag, Wallet, Repeat, Settings, CreditCard, Sparkles, Plus } from "lucide-react";
import { useAppContext } from "../../context/AppContext";
import { ThemeToggle } from "../ui/ThemeSwitch";

export const Brand = ({ compact = false }: { compact?: boolean }) => (
  <div className="flex items-center gap-2.5 select-none">
    {/* mini blob: los mismos colores del fondo vivo */}
    <span className="relative w-8 h-8 rounded-full overflow-hidden shrink-0" style={{ background: "var(--blob-a)" }}>
      <span className="absolute -bottom-2 -right-2 w-7 h-7 rounded-full blur-[6px]" style={{ background: "var(--blob-b)" }} />
      <span className="absolute -top-1.5 -left-1.5 w-5 h-5 rounded-full bg-snow/30 blur-md" />
    </span>
    {!compact && <span className="font-display text-[19px] font-bold tracking-tight text-white">PakoCoin</span>}
  </div>
);

const NAV = [
  { id: "inicio" as const, label: "Inicio", icon: Home },
  { id: "categorias" as const, label: "Categorías", icon: Tag },
  { id: "suscripciones" as const, label: "Recurrentes", icon: Repeat },
  { id: "tarjetas" as const, label: "Tarjetas", icon: CreditCard },
  { id: "cuentas" as const, label: "Cuentas", icon: Wallet },
];

const IconBtn = ({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) => (
  <button
    onClick={onClick}
    aria-label={label}
    title={label}
    className="w-11 h-11 rounded-xl flex items-center justify-center text-white/60 hover:text-white hover:bg-white/[0.06] transition-colors"
  >
    {children}
  </button>
);

/* selector de apps de pako.lol (pako.lol/pako-apps.js), con la forma de los demás botones de la barra */
const PakoApps = () =>
  createElement("pako-apps", { app: "pakocoin", style: { "--pako-borde": "transparent", "--pako-radio": "12px" } as React.CSSProperties });

/** Barra superior de escritorio: marca | navegacion centrada | acciones. Simetrica. */
export const AppHeader = () => {
  const { activePage, setActivePage, openModal } = useAppContext();

  return (
    <header className="hidden lg:block shrink-0 px-8 pt-5 relative z-20">
      <div className="glass-nav mx-auto max-w-[1180px] h-[68px] rounded-[1.75rem] px-5 grid grid-cols-[1fr_auto_1fr] items-center gap-5">
        <div className="min-w-0"><Brand /></div>

        <nav className="flex items-center gap-1" aria-label="Principal">
          {NAV.map((item) => {
            const on = activePage === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActivePage(item.id)}
                aria-current={on ? "page" : undefined}
                aria-label={item.label}
                title={item.label}
                className={`flex items-center gap-2 px-3.5 min-h-[40px] rounded-xl text-[13px] font-semibold transition-all ${
                  on
                    ? "seg-on border border-transparent text-white"
                    : "border border-transparent text-white/55 hover:text-white hover:bg-white/[0.06]"
                }`}
              >
                <item.icon className="w-4 h-4" strokeWidth={on ? 2.4 : 2} />
                <span className={on ? "inline" : "hidden xl:inline"}>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="flex items-center justify-end gap-2.5">
          <IconBtn label="Chat IA" onClick={() => openModal("chat")}>
            <Sparkles className="w-[18px] h-[18px]" />
          </IconBtn>
          <button
            onClick={() => openModal("create")}
            className="h-10 px-4 rounded-xl flex items-center gap-2 text-[13px] font-semibold btn-primary border hover:brightness-110"
          >
            <Plus className="w-4 h-4" strokeWidth={2.6} />
            Agregar
          </button>
          <span className="w-px h-6 bg-line mx-1" />
          <PakoApps />
          <ThemeToggle />
          <IconBtn label="Opciones" onClick={() => openModal("options")}>
            <Settings className="w-[18px] h-[18px]" />
          </IconBtn>
        </div>
      </div>
    </header>
  );
};

/** Barra superior movil: marca a la izquierda, tema y opciones a la derecha */
export const MobileBar = () => {
  const { openModal } = useAppContext();
  return (
    <div className="lg:hidden shrink-0 flex items-center justify-between px-5 pt-3 pb-1 relative z-20" style={{ paddingTop: "max(env(safe-area-inset-top, 0px), 12px)" }}>
      <Brand />
      <div className="flex items-center gap-1">
        <PakoApps />
        <ThemeToggle />
        <IconBtn label="Opciones" onClick={() => openModal("options")}>
          <Settings className="w-[18px] h-[18px]" />
        </IconBtn>
      </div>
    </div>
  );
};
