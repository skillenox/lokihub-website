import React from "react";
import { useAppContext } from "../../context/AppContext";
import {
  Home,
  Tag,
  Wallet,
  Repeat,
  Settings,
  LogOut,
  MessageSquare,
  CreditCard,
  Sparkles,
  Plus,
} from "lucide-react";

export const SideNav = () => {
  const { activePage, setActivePage, signOut, openModal } = useAppContext();

  const navItems = [
    { id: "inicio" as const, label: "Inicio", icon: Home },
    { id: "categorias" as const, label: "Categorías", icon: Tag },
    { id: "suscripciones" as const, label: "Suscripciones", icon: Repeat },
    { id: "tarjetas" as const, label: "Tarjetas", icon: CreditCard },
    { id: "cuentas" as const, label: "Cuentas", icon: Wallet },
  ];

  return (
    <div className="hidden lg:flex flex-col justify-between w-[140px] xl:w-[160px] h-[100dvh] py-8 px-4 bg-bg1 border-r border-white/[0.03] shrink-0">
      <nav className="flex flex-col gap-1">
        {navItems.map((item) => (
          <button
            key={item.id}
            onClick={() => setActivePage(item.id)}
            className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-[13px] font-medium transition-all text-left ${
              activePage === item.id
                ? "bg-white/[0.06] text-white/90 border border-line"
                : "text-white/35 hover:text-white/60 hover:bg-white/[0.02] border border-transparent"
            }`}
          >
            <item.icon
              className="w-4 h-4 shrink-0"
              strokeWidth={activePage === item.id ? 2.5 : 2}
            />
            {item.label}
          </button>
        ))}
      </nav>

      {/* accion rapida desktop — chat + agregar */}
      <div className="flex flex-col gap-2 mb-2">
        <button
          onClick={() => openModal("chat")}
          className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-[13px] font-medium text-white/30 hover:text-cyan-neon/80 hover:bg-cyan-neon/[0.05] transition-all text-left"
        >
          <Sparkles className="w-4 h-4 shrink-0" strokeWidth={2} />
          Chat IA
        </button>
        <button
          onClick={() => openModal("create")}
          className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-[13px] font-medium bg-gradient-to-r from-purple-glow/20 to-cyan-neon/10 border border-cyan-neon/15 text-cyan-neon/90 hover:brightness-125 transition-all text-left"
        >
          <Plus className="w-4 h-4 shrink-0" strokeWidth={2.5} />
          Agregar
        </button>
      </div>

      <div className="flex flex-col gap-1">
        <button
          onClick={() => openModal("options")}
          className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-[13px] font-medium text-white/30 hover:text-white/60 hover:bg-white/[0.02] transition-all"
        >
          <Settings className="w-4 h-4" strokeWidth={2} />
          Opciones
        </button>
        <button
          onClick={() => openModal("feedback")}
          className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-[13px] font-medium text-white/30 hover:text-cyan-neon/80 hover:bg-cyan-neon/[0.05] transition-all"
        >
          <MessageSquare className="w-4 h-4" strokeWidth={2} />
          Feedback
        </button>
        <button
          onClick={signOut}
          className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-[13px] font-medium text-white/30 hover:text-pink-neon/80 hover:bg-pink-neon/[0.05] transition-all"
        >
          <LogOut className="w-4 h-4" strokeWidth={2} />
          Salir
        </button>
      </div>
    </div>
  );
};
