import React from "react";
import { LayoutGrid } from "lucide-react";
import { useAppContext } from "../../context/AppContext";

// modulo-level pa pasar el rect del FAB al modal
let fabRect: DOMRect | null = null;
export const setFabRect = (rect: DOMRect) => { fabRect = rect; };
export const getFabRect = () => { const r = fabRect; fabRect = null; return r; };

export const FAB = () => {
  const { openModal } = useAppContext();

  const handleClick = (e: React.MouseEvent) => {
    const rect = e.currentTarget.getBoundingClientRect();
    setFabRect(rect);
    openModal("options");
  };

  return (
    <div className="fixed bottom-5 right-5 z-30 pointer-events-auto lg:hidden">
      <button
        onClick={handleClick}
        className="w-[3.25rem] h-[3.25rem] rounded-2xl flex items-center justify-center text-white active:scale-95 transition-transform outline-none relative overflow-hidden group"
        style={{
          background: "rgba(120,70,240,0.15)",
          backdropFilter: "blur(30px) saturate(200%)",
          WebkitBackdropFilter: "blur(30px) saturate(200%)",
          boxShadow: [
            "0 8px 32px -4px rgba(120,70,240,0.3)",
            "inset 0 0.5px 0 rgb(var(--ink) / 0.25)",
          ].join(", "),
          border: "0.5px solid rgb(var(--ink) / 0.12)",
        }}
      >
        {/* gradiente base sutil */}
        <div
          className="absolute inset-0 rounded-2xl"
          style={{
            background: "linear-gradient(135deg, rgba(120,70,240,0.25) 0%, rgba(0,229,255,0.1) 100%)",
          }}
        />
        {/* reflejo specular */}
        <div
          className="absolute rounded-2xl"
          style={{
            top: "3px", left: "5px", width: "40%", height: "30%",
            background: "radial-gradient(ellipse at 35% 35%, rgb(var(--ink) / 0.4) 0%, transparent 70%)",
          }}
        />
        <LayoutGrid
          className="w-[19px] h-[19px] text-white relative z-10"
          strokeWidth={2.5}
          style={{ filter: "drop-shadow(0 1px 3px rgba(0,0,0,0.4))" }}
        />
      </button>
    </div>
  );
};
