import React from "react";
import { Home, Triangle, LibraryBig, Repeat } from "lucide-react";
import { useAppContext } from "../../context/AppContext";

const NavButton = ({
  active,
  onClick,
  icon: Icon,
  activeClass,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ElementType;
  activeClass?: string;
}) => (
  <button
    onClick={onClick}
    className="flex items-center justify-center w-[3rem] h-[3rem] rounded-full relative transition-all active:scale-95 group"
  >
    {active && (
      <div
        className="absolute inset-0 rounded-full"
        style={{
          background: "rgba(120,70,240,0.2)",
          backdropFilter: "blur(8px)",
          WebkitBackdropFilter: "blur(8px)",
          boxShadow: "0 0 20px rgba(120,70,240,0.25), inset 0 0.5px 0 rgb(var(--ink) / 0.12)",
          border: "0.5px solid rgb(var(--ink) / 0.08)",
        }}
      />
    )}
    <Icon
      className={`w-[20px] h-[20px] relative z-10 transition-all duration-200 ${
        active
          ? activeClass || "text-white fill-white drop-shadow-[0_0_5px_rgb(var(--ink) / 0.25)]"
          : "text-white/20 group-hover:text-white/30"
      }`}
      strokeWidth={2.5}
    />
  </button>
);

export const BottomNav = () => {
  const { activePage, setActivePage } = useAppContext();

  return (
    <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-30 pointer-events-none lg:hidden">
      <div
        className="flex items-center gap-1.5 px-2.5 py-2.5 rounded-full pointer-events-auto relative overflow-hidden"
        style={{
          background: "rgba(20,15,40,0.22)",
          backdropFilter: "blur(40px) saturate(220%)",
          WebkitBackdropFilter: "blur(40px) saturate(220%)",
          boxShadow: [
            "0 12px 40px -8px rgba(0,0,0,0.35)",
            "inset 0 0.5px 0 rgb(var(--ink) / 0.2)",
            "inset 0 -0.5px 0 rgba(0,0,0,0.1)",
          ].join(", "),
          border: "0.5px solid rgb(var(--ink) / 0.1)",
        }}
      >
        {/* reflejos glass */}
        <div
          className="absolute top-0 left-3 right-3 h-px rounded-full"
          style={{
            background: "linear-gradient(90deg, transparent 0%, rgb(var(--ink) / 0.3) 25%, rgb(var(--ink) / 0.15) 50%, rgb(var(--ink) / 0.3) 75%, transparent 100%)",
          }}
        />
        <div
          className="absolute top-[1.5px] left-6 right-6 h-[3px] rounded-full opacity-40"
          style={{
            background: "linear-gradient(90deg, transparent 0%, rgb(var(--ink) / 0.1) 40%, rgb(var(--ink) / 0.06) 50%, rgb(var(--ink) / 0.1) 60%, transparent 100%)",
            filter: "blur(2px)",
          }}
        />

        <NavButton active={activePage === "inicio"} onClick={() => setActivePage("inicio")} icon={Home} />
        <NavButton active={activePage === "categorias"} onClick={() => setActivePage("categorias")} icon={Triangle} activeClass="text-purple-200 drop-shadow-[0_0_6px_rgba(200,170,255,0.4)]" />
        <NavButton active={activePage === "suscripciones"} onClick={() => setActivePage("suscripciones")} icon={Repeat} activeClass="text-cyan-neon drop-shadow-[0_0_6px_rgba(0,229,255,0.4)]" />
        <NavButton active={activePage === "cuentas"} onClick={() => setActivePage("cuentas")} icon={LibraryBig} activeClass="text-purple-200 drop-shadow-[0_0_6px_rgba(200,170,255,0.4)]" />
      </div>
    </div>
  );
};
