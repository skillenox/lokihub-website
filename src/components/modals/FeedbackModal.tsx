import React, { useState } from "react";
import { useAppContext } from "../../context/AppContext";
import { Sheet, SheetActions, useSheet } from "../ui/Sheet";
import { MessageSquare, Bug, Lightbulb, Check, Loader2 } from "lucide-react";
import { Field, PrimaryButton, withAlpha } from "../ui/kit";

const TYPES = [
  { id: "sugerencia", icon: Lightbulb, label: "Idea", color: "#F59E0B" },
  { id: "bug", icon: Bug, label: "Algo falla", color: "#FF2A85" },
  { id: "otro", icon: MessageSquare, label: "Otro", color: "#00B8D9" },
];

function FeedbackBody() {
  const { close } = useSheet();
  const { sendFeedback } = useAppContext();
  const [type, setType] = useState("sugerencia");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    if (!message.trim() || loading) return;
    setLoading(true);
    setError(null);
    try {
      await sendFeedback(type, message.trim());
      setSent(true);
      setTimeout(close, 1600);
    } catch (err: any) {
      setError(err.message || "No se pudo enviar. Intenta de nuevo.");
    } finally {
      setLoading(false);
    }
  };

  if (sent) {
    return (
      <div className="py-10 flex flex-col items-center text-center">
        <div className="w-14 h-14 rounded-full bg-cyan-neon/15 flex items-center justify-center mb-4 text-cyan-neon">
          <Check className="w-7 h-7" strokeWidth={2.5} />
        </div>
        <h3 className="text-[18px] font-bold text-white mb-1">¡Gracias!</h3>
        <p className="text-white/55 text-[14px]">Lo leeremos pronto.</p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <Field label="¿Qué nos cuentas?" group>
        <div className="grid grid-cols-3 gap-2">
          {TYPES.map((t) => {
            const on = type === t.id;
            return (
              <button
                key={t.id}
                type="button"
                aria-pressed={on}
                onClick={() => setType(t.id)}
                className={`flex flex-col items-center gap-1.5 py-3 rounded-2xl border text-[13px] font-semibold transition-all active:scale-95 ${
                  on ? "text-white" : "border-line bg-white/[0.03] text-white/55"
                }`}
                style={on ? { background: withAlpha(t.color, 0.14), borderColor: withAlpha(t.color, 0.45) } : undefined}
              >
                <t.icon className="w-5 h-5" style={{ color: on ? t.color : undefined }} />
                {t.label}
              </button>
            );
          })}
        </div>
      </Field>

      <Field label="Mensaje">
        <textarea
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder={type === "bug" ? "¿Qué pasó y en qué pantalla?" : "Cuéntanos tu idea…"}
          rows={5}
          maxLength={2000}
          className="w-full bg-white/[0.05] border border-line rounded-[14px] px-4 py-3 text-[16px] text-white placeholder-white/30 outline-none focus:border-cyan-neon/55 resize-none"
        />
      </Field>

      {error && <p className="text-pink-neon text-[13px]">{error}</p>}

      <SheetActions>
      <PrimaryButton onClick={submit} disabled={loading || !message.trim()} className="w-full !min-h-[52px] !text-[15px]">
        {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : "Enviar"}
      </PrimaryButton>
      </SheetActions>
    </div>
  );
}

export const FeedbackModal = () => {
  const { isFeedbackModalOpen, setFeedbackModalOpen } = useAppContext();
  if (!isFeedbackModalOpen) return null;
  return (
    <Sheet onClose={() => setFeedbackModalOpen(false)} title="Comentarios" subtitle="Ayúdanos a mejorar PakoCoin" size="sm">
      <FeedbackBody />
    </Sheet>
  );
};
