import React from "react";
import { ThemeSegmented } from "../ui/ThemeSwitch";
import { useAppContext } from "../../context/AppContext";
import { Sheet, useSheet } from "../ui/Sheet";
import { User, Shield, Palette, MessageSquare, LogOut, ChevronRight } from "lucide-react";

function OptionsBody() {
  const { close } = useSheet();
  const { openModal, signOut, setActivePage, setSettingsTab, user } = useAppContext();

  // se cierra la hoja y despues se navega (sin dos animaciones encima)
  const after = (fn: () => void) => {
    close();
    setTimeout(fn, 260);
  };
  const goToSettings = (tab: string) =>
    after(() => {
      setSettingsTab(tab);
      setActivePage("settings");
    });

  const sections = [
    { icon: User, title: "Perfil", desc: "Tu nombre y correo", onClick: () => goToSettings("profile") },
    { icon: Palette, title: "Apariencia", desc: "Paleta, blobs y ruido de tu entorno", onClick: () => goToSettings("appearance") },
    { icon: Shield, title: "Seguridad", desc: "Contraseña y eliminar la cuenta", onClick: () => goToSettings("security") },
    { icon: MessageSquare, title: "Comentarios", desc: "Ideas o algo que no funciona", onClick: () => after(() => openModal("feedback")) },
  ];

  return (
    <div className="space-y-5">
      <div>
        <span className="block text-white/55 text-[13px] font-medium mb-2">Tema</span>
        <ThemeSegmented />
      </div>

      <div className="rounded-2xl border border-line bg-white/[0.025] overflow-hidden divide-y divide-white/[0.06]">
        {sections.map((sec) => (
          <button
            key={sec.title}
            onClick={sec.onClick}
            className="w-full flex items-center gap-3.5 px-4 min-h-[64px] text-left hover:bg-white/[0.04] active:bg-white/[0.06] transition-colors"
          >
            <span
              className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
              style={{ background: "rgb(var(--ink) / 0.06)" }}
            >
              <sec.icon className="w-[18px] h-[18px] text-white/70" />
            </span>
            <span className="flex-1 min-w-0">
              <span className="block font-semibold text-[15px] text-white/90">{sec.title}</span>
              <span className="block text-white/50 text-[13px] truncate">{sec.desc}</span>
            </span>
            <ChevronRight className="w-4 h-4 text-white/30 shrink-0" />
          </button>
        ))}
      </div>

      <button
        onClick={() => after(() => signOut())}
        className="w-full flex items-center justify-center gap-2 min-h-[50px] rounded-2xl text-[15px] font-semibold text-pink-neon bg-pink-neon/[0.08] border border-pink-neon/20 hover:bg-pink-neon/[0.12] active:scale-[0.98] transition-all"
      >
        <LogOut className="w-[18px] h-[18px]" /> Cerrar sesión
      </button>

      <p className="text-center text-[12px] text-white/35">
        {user?.email} · PakoCoin 1.2
      </p>
    </div>
  );
}

export const OptionsModal = () => {
  const { isOptionsModalOpen, setOptionsModalOpen } = useAppContext();
  if (!isOptionsModalOpen) return null;
  return (
    <Sheet onClose={() => setOptionsModalOpen(false)} title="Opciones" size="sm">
      <OptionsBody />
    </Sheet>
  );
};
