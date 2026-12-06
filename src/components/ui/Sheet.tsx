import React, { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import gsap from "gsap";

/**
 * Hoja modal comun a toda la app.
 * - Movil: sube desde abajo, se cierra arrastrando hacia abajo, respeta el notch/home y el teclado.
 * - Escritorio: dialogo centrado.
 * Va en un portal sobre <body>: ningun transform/filter de la pagina puede atraparla
 * y siempre queda por encima del encabezado y del boton flotante.
 *
 * Se monta abierta; para cerrarla con animacion, los hijos llaman a useSheet().close()
 * y al terminar se ejecuta onClose (el padre la desmonta).
 */

const SheetCtx = createContext<{ close: () => void }>({ close: () => {} });
export const useSheet = () => useContext(SheetCtx);

const isMobile = () => window.matchMedia("(max-width: 639px)").matches;

/** zona visible cuando el teclado de iOS/Android esta abierto (null = sin teclado).
 *  Al cerrarse el teclado devuelve de inmediato la pantalla completa, sin esperar a que el navegador lo confirme */
export const useKeyboardViewport = () => {
  // closing = el teclado esta bajando: es el unico momento en que el panel debe animarse
  const [vp, setVp] = useState<{ top: number; height: number; closing?: boolean } | null>(null);
  useEffect(() => {
    const v = window.visualViewport;
    if (!v) return;
    // alto de la pantalla sin teclado: en Android (resizes-content) innerHeight tambien se encoge,
    // asi que se recuerda el mayor visto para este ancho
    let full = window.innerHeight;
    let width = window.innerWidth;
    let closing = false;
    let wasOpen = false;
    let closingTimer = 0;
    const isField = (el: EventTarget | null) =>
      el instanceof HTMLElement && el.matches("input:not([type=button]):not([type=checkbox]):not([type=radio]), textarea, select, [contenteditable]");
    const update = () => {
      if (window.innerWidth !== width) {
        width = window.innerWidth;
        full = window.innerHeight;
      }
      full = Math.max(full, window.innerHeight);
      const open = full - v.height > 80;
      // el teclado se fue sin perder el foco (p. ej. el boton de ocultar): tambien se anima
      if (!open && wasOpen) closing = true;
      if (closing) {
        // mientras baja el teclado el panel ya ocupa hasta abajo; solo se sigue el desplazamiento de iOS
        setVp({ top: v.offsetTop, height: full - v.offsetTop, closing: true });
        if (!open) {
          // cuando termina la transicion se vuelve al tamaño normal (mismo alto, sin salto)
          clearTimeout(closingTimer);
          closingTimer = window.setTimeout(() => {
            closing = false;
            wasOpen = false;
            setVp(null);
          }, 320);
        }
      } else {
        wasOpen = open;
        setVp(open ? { top: v.offsetTop, height: v.height } : null);
      }
    };
    // el navegador avisa del cierre del teclado cuando ya termino de bajar; al perder el foco se anticipa
    // para que el panel crezca mientras el teclado baja y no despues
    const onFocusOut = (e: FocusEvent) => {
      if (isField(e.relatedTarget) || full - v.height <= 80) return;
      closing = true;
      update();
      clearTimeout(closingTimer);
      // si el teclado no se cerro (p. ej. otro campo tomo el foco tarde) se vuelve al estado real
      closingTimer = window.setTimeout(() => {
        closing = false;
        update();
      }, 900);
    };
    const onFocusIn = (e: FocusEvent) => {
      if (!isField(e.target)) return;
      closing = false;
      clearTimeout(closingTimer);
      update();
    };
    v.addEventListener("resize", update);
    v.addEventListener("scroll", update);
    document.addEventListener("focusout", onFocusOut);
    document.addEventListener("focusin", onFocusIn);
    update();
    return () => {
      clearTimeout(closingTimer);
      v.removeEventListener("resize", update);
      v.removeEventListener("scroll", update);
      document.removeEventListener("focusout", onFocusOut);
      document.removeEventListener("focusin", onFocusIn);
    };
  }, []);
  return vp;
};

export function Sheet({
  onClose,
  title,
  subtitle,
  icon,
  children,
  footer,
  size = "md",
}: {
  onClose: () => void;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  icon?: React.ReactNode;
  children: React.ReactNode;
  /** acciones fijas abajo (siempre visibles aunque el contenido haga scroll) */
  footer?: React.ReactNode;
  size?: "sm" | "md" | "lg";
}) {
  const backRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const closing = useRef(false);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const kb = useKeyboardViewport();
  const titleId = useRef(`sheet-${Math.random().toString(36).slice(2, 8)}`).current;

  useLayoutEffect(() => {
    const tl = gsap.timeline();
    tl.fromTo(backRef.current, { opacity: 0 }, { opacity: 1, duration: 0.22, ease: "power2.out" }, 0);
    if (isMobile()) tl.fromTo(panelRef.current, { yPercent: 100 }, { yPercent: 0, duration: 0.42, ease: "expo.out", clearProps: "transform" }, 0);
    else tl.fromTo(panelRef.current, { opacity: 0, y: 14, scale: 0.97 }, { opacity: 1, y: 0, scale: 1, duration: 0.3, ease: "power3.out", clearProps: "transform,opacity" }, 0);
    return () => {
      tl.kill();
    };
  }, []);

  const close = useCallback(() => {
    if (closing.current) return;
    closing.current = true;
    (document.activeElement as HTMLElement | null)?.blur?.();
    const tl = gsap.timeline({ onComplete: () => onCloseRef.current() });
    if (isMobile()) tl.to(panelRef.current, { yPercent: 100, y: 0, duration: 0.28, ease: "power3.in" }, 0);
    else tl.to(panelRef.current, { opacity: 0, y: 10, scale: 0.97, duration: 0.18, ease: "power2.in" }, 0);
    tl.to(backRef.current, { opacity: 0, duration: 0.22, ease: "power2.in" }, 0.04);
  }, []);

  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [close]);

  // arrastrar hacia abajo para cerrar (solo desde la cabecera, para no pelear con el scroll)
  const drag = useRef<{ y: number; t: number; dy: number } | null>(null);
  const onPointerDown = (e: React.PointerEvent) => {
    if (!isMobile() || (e.target as HTMLElement).closest("button")) return;
    drag.current = { y: e.clientY, t: performance.now(), dy: 0 };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (!drag.current || !panelRef.current) return;
    drag.current.dy = Math.max(0, e.clientY - drag.current.y);
    gsap.set(panelRef.current, { y: drag.current.dy });
  };
  const onPointerUp = () => {
    const d = drag.current;
    drag.current = null;
    if (!d || !panelRef.current) return;
    const v = d.dy / Math.max(1, performance.now() - d.t);
    if (d.dy > 110 || (d.dy > 30 && v > 0.6)) close();
    else gsap.to(panelRef.current, { y: 0, duration: 0.25, ease: "power3.out", clearProps: "transform" });
  };

  const maxW = size === "sm" ? "sm:max-w-[400px]" : size === "lg" ? "sm:max-w-[600px]" : "sm:max-w-[460px]";

  return createPortal(
    <SheetCtx.Provider value={{ close }}>
      <div
        className="fixed inset-x-0 z-[200] flex items-end sm:items-center justify-center sm:p-6"
        style={kb ? { top: kb.top, height: kb.height } : { top: 0, bottom: 0 }}
      >
        <div ref={backRef} className="sheet-backdrop absolute inset-0" onClick={close} />
        <div
          ref={panelRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          className={`sheet-panel grain-soft relative w-full ${maxW} flex flex-col rounded-t-[28px] sm:rounded-[28px] ${
            kb ? "max-h-full" : "max-h-[calc(100dvh-env(safe-area-inset-top)-24px)] sm:max-h-[86vh]"
          }`}
        >
          <div
            className="relative z-10 shrink-0 px-5 sm:px-6 pt-2.5 sm:pt-5 pb-3 touch-none sm:touch-auto"
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
          >
            <div className="sm:hidden mx-auto mb-3 h-[5px] w-10 rounded-full bg-white/20" aria-hidden />
            <div className="flex items-start gap-3">
              {icon && <div className="shrink-0 mt-0.5">{icon}</div>}
              <div className="flex-1 min-w-0">
                <h2 id={titleId} className="font-display text-[19px] leading-snug font-bold text-white">
                  {title}
                </h2>
                {subtitle && <p className="text-white/55 text-[13.5px] leading-snug mt-0.5">{subtitle}</p>}
              </div>
              <button
                type="button"
                onClick={close}
                aria-label="Cerrar"
                className="shrink-0 -mr-1.5 w-11 h-11 rounded-full flex items-center justify-center text-white/55 bg-white/[0.06] hover:bg-white/[0.1] hover:text-white active:scale-95 transition-all"
              >
                <X className="w-[18px] h-[18px]" />
              </button>
            </div>
          </div>

          <div className="relative z-10 flex-1 min-h-0 overflow-y-auto overscroll-contain px-5 sm:px-6 pb-5 pt-1">{children}</div>

          {footer && (
            <div className="relative z-10 shrink-0 px-5 sm:px-6 pt-3 pb-[max(16px,env(safe-area-inset-bottom))] sm:pb-5 border-t border-line">
              {footer}
            </div>
          )}
          {!footer && <div className="shrink-0 h-[env(safe-area-inset-bottom)] sm:hidden" />}
        </div>
      </div>
    </SheetCtx.Provider>,
    document.body,
  );
}

/** Acciones del formulario: quedan pegadas abajo de la hoja aunque el contenido haga scroll */
export const SheetActions = ({ children }: { children: React.ReactNode }) => (
  <div className="sheet-actions sticky -bottom-5 z-20 -mx-5 sm:-mx-6 px-5 sm:px-6 pt-4 -mb-5 pb-5">{children}</div>
);
