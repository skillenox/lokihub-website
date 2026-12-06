import React, { useState, useRef, useEffect } from "react";
import { Plus, Tag, Repeat, Settings, X } from "lucide-react";
import { useAppContext } from "../../context/AppContext";
import gsap from "gsap";

const actions = [
  {
    icon: Plus,
    label: "Movimiento",
    color: "#00E5FF",
    action: "create",
  },
  {
    icon: Tag,
    label: "Categoría",
    color: "#7B2FBE",
    action: "categorias",
  },
  {
    icon: Repeat,
    label: "Suscripción",
    color: "#F59E0B",
    action: "suscripciones",
  },
  {
    icon: Settings,
    label: "Opciones",
    color: "#6366F1",
    action: "options",
  },
];

export const QuickActions = () => {
  const [open, setOpen] = useState(false);
  const { openModal, setActivePage } = useAppContext();
  const containerRef = useRef<HTMLDivElement>(null);
  const itemsRef = useRef<(HTMLButtonElement | null)[]>([]);

  // animacion expandir/colapsar
  useEffect(() => {
    if (!containerRef.current) return;
    const ctx = gsap.context(() => {
      if (open) {
        // expandir items hacia arriba
        itemsRef.current.forEach((el, i) => {
          if (!el) return;
          gsap.fromTo(
            el,
            { opacity: 0, y: 20, scale: 0.5 },
            {
              opacity: 1,
              y: -(i + 1) * 58,
              scale: 1,
              duration: 0.35,
              delay: i * 0.05,
              ease: "power3.out",
            },
          );
        });
      } else {
        // colapsar
        itemsRef.current.forEach((el, i) => {
          if (!el) return;
          gsap.to(el, {
            opacity: 0,
            y: 20,
            scale: 0.5,
            duration: 0.2,
            delay: (actions.length - 1 - i) * 0.03,
            ease: "power2.in",
          });
        });
      }
    });
    return () => ctx.revert();
  }, [open]);

  const handleAction = (action: string) => {
    setOpen(false);
    setTimeout(() => {
      switch (action) {
        case "create":
          openModal("create");
          break;
        case "options":
          openModal("options");
          break;
        case "categorias":
          setActivePage("categorias");
          break;
        case "suscripciones":
          setActivePage("suscripciones");
          break;
      }
    }, 200);
  };

  return (
    <div ref={containerRef} className="fixed bottom-5 left-5 z-40 lg:hidden">
      {/* boton principal toggle */}
      <button
        onClick={() => setOpen(!open)}
        className="w-[3.25rem] h-[3.25rem] rounded-2xl flex items-center justify-center text-white active:scale-95 transition-transform outline-none relative overflow-hidden"
        style={{
          background: open
            ? "rgba(255,42,133,0.25)"
            : "rgba(120,70,240,0.15)",
          backdropFilter: "blur(30px) saturate(200%)",
          WebkitBackdropFilter: "blur(30px) saturate(200%)",
          boxShadow: [
            "0 8px 32px -4px rgba(120,70,240,0.35)",
            "inset 0 0.5px 0 rgb(var(--ink) / 0.25)",
          ].join(", "),
          border: "0.5px solid rgb(var(--ink) / 0.15)",
          transform: open ? "rotate(45deg)" : "rotate(0deg)",
          transition: "transform 0.25s ease",
        }}
      >
        {/* gradiente base */}
        <div
          className="absolute inset-0 rounded-2xl"
          style={{
            background: open
              ? "linear-gradient(135deg, rgba(255,42,133,0.3) 0%, rgba(120,70,240,0.15) 100%)"
              : "linear-gradient(135deg, rgba(120,70,240,0.25) 0%, rgba(0,229,255,0.1) 100%)",
          }}
        />
        {/* reflejo */}
        <div
          className="absolute rounded-2xl"
          style={{
            top: "3px", left: "5px", width: "40%", height: "30%",
            background: "radial-gradient(ellipse at 35% 35%, rgb(var(--ink) / 0.4) 0%, transparent 70%)",
          }}
        />
        <Plus
          className="w-[20px] h-[20px] text-white relative z-10"
          strokeWidth={2.5}
          style={{ filter: "drop-shadow(0 1px 3px rgba(0,0,0,0.4))" }}
        />
      </button>

      {/* items flotantes */}
      {actions.map((item, i) => (
        <button
          key={item.action}
          ref={(el) => { itemsRef.current[i] = el; }}
          onClick={() => handleAction(item.action)}
          className="absolute left-0 w-[3rem] h-[3rem] rounded-xl flex flex-col items-center justify-center text-white active:scale-95 transition-transform outline-none"
          style={{
            background: `rgba(${parseInt(item.color.slice(1,3),16)},${parseInt(item.color.slice(3,5),16)},${parseInt(item.color.slice(5,7),16)},0.15)`,
            backdropFilter: "blur(25px) saturate(200%)",
            WebkitBackdropFilter: "blur(25px) saturate(200%)",
            boxShadow: `0 6px 24px -4px ${item.color}30, inset 0 0.5px 0 rgb(var(--ink) / 0.2)`,
            border: "0.5px solid rgb(var(--ink) / 0.12)",
            opacity: 0,
            transform: "translateY(20px) scale(0.5)",
          }}
        >
          <item.icon className="w-[16px] h-[16px] relative z-10" style={{ color: item.color }} strokeWidth={2.5} />
        </button>
      ))}

      {/* label flotante del item activo (opcional) */}
      {open && (
        <div
          className="absolute left-14 -translate-y-1/2 pointer-events-none"
          style={{
            bottom: "auto",
            top: "50%",
          }}
        />
      )}
    </div>
  );
};
