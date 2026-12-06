import React from "react";
import { Home, Plus, Tag, Repeat, Wallet, CreditCard, Sparkles } from "lucide-react";
import { useAppContext } from "../../context/AppContext";

type PageId = "inicio" | "categorias" | "suscripciones" | "tarjetas" | "cuentas";

// orden pensado pa que el uso diario quede al centro
const pages: { id: PageId; label: string; icon: React.ElementType }[] = [
  { id: "inicio", label: "Inicio", icon: Home },
  { id: "cuentas", label: "Cuentas", icon: Wallet },
  { id: "tarjetas", label: "Tarjetas", icon: CreditCard },
  { id: "suscripciones", label: "Recurrentes", icon: Repeat },
  { id: "categorias", label: "Categorías", icon: Tag },
];

const ring = "0 0 0 1px var(--line), 0 10px 28px -10px rgb(var(--shadow) / 0.55)";
const focus = "outline-none focus-visible:ring-2 focus-visible:ring-[rgb(var(--cyan))]";

/**
 * Barra inferior movil: [Chat IA] [ 5 secciones ] [Agregar]
 * Tres piezas de la misma altura, centradas; la seccion activa la marca un
 * indicador que se desliza.
 */
export const FloatingMenu = () => {
  const { openModal, setActivePage, activePage } = useAppContext();
  const index = pages.findIndex((p) => p.id === activePage);

  return (
    <>
    {/* velo: el contenido se funde antes de llegar a la barra */}
    <div
      aria-hidden
      className="fixed inset-x-0 bottom-0 h-28 z-30 lg:hidden pointer-events-none"
      style={{ background: "linear-gradient(to top, rgb(var(--bg) / 0.92) 25%, rgb(var(--bg) / 0))" }}
    />
    <nav
      aria-label="Principal"
      className="fixed inset-x-0 z-40 lg:hidden flex justify-center pointer-events-none px-3"
      style={{ bottom: "max(14px, calc(env(safe-area-inset-bottom) + 4px))" }}
    >
      <div className="flex items-center gap-2 w-full max-w-[380px] pointer-events-auto">
        <button
          onClick={() => openModal("chat")}
          aria-label="Chat IA"
          className={`w-[52px] h-[52px] shrink-0 rounded-2xl flex items-center justify-center active:scale-95 transition-transform ${focus}`}
          style={{ background: "rgb(var(--panel))", boxShadow: ring }}
        >
          <Sparkles className="w-[20px] h-[20px] text-white/70" strokeWidth={2} />
        </button>

        <div
          className="relative flex-1 h-[52px] rounded-2xl grid grid-cols-5 p-1"
          style={{ background: "rgb(var(--panel))", boxShadow: ring }}
        >
          {index >= 0 && (
            <span
              aria-hidden
              className="absolute top-1 bottom-1 left-1 rounded-xl"
              style={{
                width: "calc((100% - 0.5rem) / 5)",
                transform: `translateX(${index * 100}%)`,
                transition: "transform 380ms cubic-bezier(0.25, 1, 0.5, 1)",
                background: "rgb(var(--glow2) / 0.24)",
                boxShadow: "inset 0 0 0 1px rgb(var(--cyan) / 0.4)",
              }}
            />
          )}
          {pages.map((p) => {
            const on = p.id === activePage;
            return (
              <button
                key={p.id}
                onClick={() => setActivePage(p.id as any)}
                aria-label={p.label}
                aria-current={on ? "page" : undefined}
                className={`relative z-10 flex items-center justify-center rounded-xl active:scale-90 transition-transform ${focus}`}
              >
                <p.icon
                  className="w-[20px] h-[20px] transition-colors duration-200"
                  strokeWidth={on ? 2.3 : 1.9}
                  style={{ color: on ? "rgb(var(--cyan))" : "rgb(var(--ink) / 0.55)" }}
                />
              </button>
            );
          })}
        </div>

        <button
          onClick={() => openModal("create")}
          aria-label="Agregar movimiento"
          className={`w-[52px] h-[52px] shrink-0 rounded-2xl flex items-center justify-center active:scale-95 transition-transform btn-primary ${focus}`}
        >
          <Plus className="w-[22px] h-[22px]" strokeWidth={2.5} />
        </button>
      </div>
    </nav>
    </>
  );
};
