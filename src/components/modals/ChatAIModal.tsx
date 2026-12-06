import React, { useState, useRef, useEffect } from "react";
import { X, Mic, ArrowUp, MessageSquarePlus, Loader2, Square } from "lucide-react";
import { useAppContext } from "../../context/AppContext";
import gsap from "gsap";
import { NoisyBlob, GrainOverlay } from "../effects/NoisyBlob";
import { useKeyboardViewport } from "../ui/Sheet";
import { todayISO, dayToISO } from "../../lib/dates";
import { getChatBarRect } from "../dashboard/BalanceCard";
import {
  processAIMessage,
  type AIAction,
  calculateSummary,
} from "../../lib/ai";

interface ChatMessage {
  role: "user" | "assistant";
  text: string;
  hadActions?: boolean;
  summaryData?: {
    balance: number;
    totalIncome: number;
    totalExpense: number;
    net: number;
    countIncome: number;
    countExpense: number;
    topExpenseCategories: [string, number][];
  };
}

export const ChatAIModal = () => {

// ─── extractor de transacciones del texto del usuario (fallback cuando el AI no llama la tool) ───
function extractTransactionFromMessage(text: string): { description: string; amount: number; type: "expense" | "income"; category: string } | null {
  const normalized = text.toLowerCase().trim();
  
  // Patrones para gasto: "gaste 50000 en pizza", "gasto 20000 mercado", "50000 pizza", "compre 30000 algo"
  const expensePatterns = [
    /^gast[éei]\s+(\d[\d.,]*)\s+(?:en\s+)?(.+)$/i,
    /^gasto\s+(\d[\d.,]*)\s+(?:en\s+)?(.+)$/i,
    /^compr[éei]\s+(\d[\d.,]*)\s+(?:en\s+)?(.+)$/i,
    /^(\d[\d.,]*)\s+(?:en\s+)?(.+)$/i,
  ];
  
  // Patrones para ingreso: "recibi 200000 sueldo", "ingreso 500000", "me pagaron 300000"
  const incomePatterns = [
    /^recib[íi]\s+(\d[\d.,]*)\s+(?:por\s+)?(.+)$/i,
    /^ingres[oó]\s+(\d[\d.,]*)\s+(?:por\s+)?(.+)$/i,
    /^me\s+pagaron\s+(\d[\d.,]*)\s+(?:por\s+)?(.+)$/i,
    /^ingreso\s+(\d[\d.,]*)\s+(?:de\s+)?(.+)$/i,
  ];

  // Intentar ingreso primero
  for (const pattern of incomePatterns) {
    const match = text.match(pattern);
    if (match) {
      const amount = parseFloat(match[1].replace(/[.,]/g, ""));
      const description = match[2].trim();
      if (!isNaN(amount) && amount > 0 && description.length > 0) {
        return { description, amount, type: "income", category: "Sin categoría" };
      }
    }
  }

  // Intentar gasto
  for (const pattern of expensePatterns) {
    const match = text.match(pattern);
    if (match) {
      const amount = parseFloat(match[1].replace(/[.,]/g, ""));
      const description = match[2].trim();
      if (!isNaN(amount) && amount > 0 && description.length > 0) {
        return { description, amount, type: "expense", category: "Sin categoría" };
      }
    }
  }

  return null;
}
  const {
    isChatModalOpen,
    closeAllModals,
    transactions,
    totalBalance,
    addTransaction,
    deleteTransaction,
    editTransaction,
    refreshTransactions,
    categories,
    accounts,
    addCategory,
    addAccount,
    creditCards,
    addCardPayment,
    refreshCreditCards,
  } = useAppContext();
  const [message, setMessage] = useState("");
  const kb = useKeyboardViewport();
  const [chatHistory, setChatHistory] = useState<ChatMessage[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const chatContainerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const recognitionRef = useRef<any>(null);

  const [micAvailable, setMicAvailable] = useState(false);
  const [isListening, setIsListening] = useState(false);

  // refs para animacion gsap
  const backdropRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const welcomeRef = useRef<HTMLDivElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // capturar rect de la barra de chat en mount
  const [startRect] = useState<DOMRect | null>(() => getChatBarRect());

  // animacion entrada modal — grow from chat bar
  useEffect(() => {
    if (!isChatModalOpen) return;
    requestAnimationFrame(() => {
      if (backdropRef.current) {
        gsap.fromTo(backdropRef.current, { opacity: 0 }, { opacity: 1, duration: 0.2, ease: "power2.out" });
      }
      if (panelRef.current) {
        if (startRect) {
          const vw = window.innerWidth;
          const vh = window.innerHeight;
          const cx = startRect.left + startRect.width / 2;
          const cy = startRect.top + startRect.height / 2;
          const isMobile = vw < 1024;

          gsap.fromTo(panelRef.current,
            {
              x: isMobile ? 0 : cx - vw / 2,
              y: isMobile ? vh - cy : cy - vh / 2,
              width: isMobile ? vw : startRect.width,
              height: isMobile ? 0 : startRect.height,
              borderRadius: "1rem",
              opacity: 0.6,
            },
            {
              x: 0, y: 0,
              width: isMobile ? "100%" : 520,
              height: isMobile ? "100%" : "auto",
              borderRadius: isMobile ? "0px" : "1.5rem",
              opacity: 1,
              duration: 0.4,
              ease: "power3.inOut",
              // en el celular el alto lo manda el teclado (style de React), no gsap
              clearProps: isMobile ? "width,height,transform" : undefined,
            },
          );
        } else {
          gsap.fromTo(panelRef.current,
            { opacity: 0, y: 20 },
            { opacity: 1, y: 0, duration: 0.3, ease: "power3.out" },
          );
        }
      }
      if (welcomeRef.current) {
        gsap.from(welcomeRef.current, {
          opacity: 0,
          y: 10,
          duration: 0.3,
          delay: 0.25,
          ease: "power2.out",
        });
      }
    });
  }, [isChatModalOpen, startRect]);

  const handleClose = () => {
    // soltar el teclado antes de desmontar: si el input se va con foco, iOS deja la pagina desplazada y sin scroll
    (document.activeElement as HTMLElement | null)?.blur?.();
    const tl = gsap.timeline({
      onComplete: () => {
        closeAllModals();
        // Safari se queda con el mapa de zonas de scroll de cuando estaba el modal (con su desenfoque):
        // al terminar de bajar el teclado se devuelve la pagina arriba y se rearma el contenedor de scroll
        setTimeout(() => {
          window.scrollTo(0, 0);
          const el = document.querySelector<HTMLElement>("[data-app-scroll]");
          if (!el) return;
          const top = el.scrollTop;
          el.style.overflowY = "hidden";
          void el.offsetHeight;
          el.style.overflowY = "";
          el.scrollTop = top;
        }, 350);
      },
    });
    if (panelRef.current) {
      tl.to(panelRef.current, { opacity: 0, scale: 0.95, y: 20, duration: 0.2, ease: "power3.in" }, 0);
    }
    if (backdropRef.current) {
      tl.to(backdropRef.current, { opacity: 0, duration: 0.2 }, 0);
    }
  };

  // animacion mensajes nuevos
  useEffect(() => {
    if (messagesEndRef.current) {
      gsap.from(messagesEndRef.current, {
        opacity: 0,
        y: 8,
        duration: 0.3,
        ease: "power2.out",
      });
    }
  }, [chatHistory.length]);

  // reconocimiento de voz, init lazy
  const initSpeechRecognition = () => {
    if (recognitionRef.current) return true;
    const SpeechRecognition =
      (window as any).SpeechRecognition ||
      (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) return false;
    try {
      const rec = new SpeechRecognition();
      rec.continuous = false;
      rec.interimResults = true;
      rec.lang = "es-CO";

      rec.onresult = (event: any) => {
        let currentTranscript = "";
        for (let i = event.resultIndex; i < event.results.length; i++) {
          currentTranscript += event.results[i][0].transcript;
        }
        setMessage(currentTranscript);
      };

      rec.onerror = (event: any) => {
        console.error("Speech recognition error", event.error);
        setIsListening(false);
        if (event.error === "not-allowed") {
          setChatHistory((prev) => [...prev, { role: "assistant", text: "🎙️ No tengo permiso para usar el micrófono. Actívalo en los ajustes del navegador y vuelve a intentarlo." }]);
        }
      };

      rec.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = rec;
      setMicAvailable(true);
      return true;
    } catch (e) {
      console.error("Failed to init speech recognition:", e);
      return false;
    }
  };

  const toggleListen = () => {
    const available = initSpeechRecognition();
    if (!available) {
      setChatHistory((prev) => [...prev, { role: "assistant", text: "🎙️ Este navegador no permite dictar por voz. Escríbeme el mensaje o prueba con Chrome o Safari." }]);
      return;
    }
    if (isListening) {
      try {
        recognitionRef.current?.stop();
      } catch (e) {}
      setIsListening(false);
    } else {
      setMessage("");
      try {
        recognitionRef.current?.start();
      } catch (e) {
        console.error("Failed to start listening:", e);
        recognitionRef.current = null;
        if (initSpeechRecognition()) {
          try {
            recognitionRef.current?.start();
          } catch (e2) {}
        }
      }
      setIsListening(true);
    }
  };

  // Improved auto-scroll
  useEffect(() => {
    if (chatContainerRef.current) {
      const container = chatContainerRef.current;
      container.scrollTo({
        top: container.scrollHeight,
        behavior: "smooth",
      });
    }
  }, [chatHistory, isProcessing]);

  useEffect(() => {
    if (!isProcessing && window.innerWidth > 1024) {
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [isProcessing]);

  const executeActions = async (actions: AIAction[]) => {
    for (const action of actions) {
      switch (action.type) {
        case "add_transaction":
          await addTransaction({
            description: action.params.description,
            amount: action.params.amount,
            type: action.params.type,
            category: action.params.category || "Sin categoría",
            date: new Date().toISOString(),
            account_id: action.params.account_id || null,
            source: action.params.source || "debit",
          });
          break;
        case "delete_transaction":
          if (action.params.transaction_id)
            await deleteTransaction(action.params.transaction_id);
          break;
        case "edit_transaction":
          if (action.params.transaction_id && action.params.updates)
            await editTransaction(
              action.params.transaction_id,
              action.params.updates,
            );
          break;
        case "add_category":
          await addCategory({
            name: action.params.name,
            color: action.params.color || "#7B2FBE",
            icon: "tag",
          });
          break;
        case "add_account":
          await addAccount({
            name: action.params.name,
            type: action.params.type || "bank",
            initial_balance: action.params.initial_balance || 0,
            icon: "wallet",
            color: "#00E5FF",
          });
          break;
        case "get_balance":
        case "list_transactions":
          await refreshTransactions();
          break;
        case "add_card_purchase":
          // registrar compra con tarjeta de credito
          await addTransaction({
            description: action.params.description,
            amount: action.params.amount,
            type: "expense",
            category: action.params.category || "Sin categoría",
            date: new Date().toISOString(),
            credit_card_id: action.params.card_id,
            source: "credit",
          });
          await refreshCreditCards();
          break;
        case "add_card_payment":
          // registrar pago a tarjeta de credito
          await addCardPayment({
            card_id: action.params.card_id,
            amount: action.params.amount,
            payment_date: action.params.date || todayISO(),
            date_iso: dayToISO(action.params.date || todayISO()),
            notes: "",
          });
          await refreshCreditCards();
          break;
        case "list_credit_cards":
          await refreshCreditCards();
          break;
      }
    }
  };

  const handleSend = async () => {
    if (!message.trim() || isProcessing) return;
    if (isListening) toggleListen();

    const userMsg = message.trim();
    setMessage("");
    // en el celular se suelta el teclado para leer la respuesta; el panel crece mientras baja
    if (window.innerWidth < 1024) inputRef.current?.blur();

    const summaryKeywords =
      /resumen|reporte|análisis|analisis|mis gastos|mis ingresos|cuánto gasté|cuanto gaste|cuánto he gastado|finanzas|movimientos|totales|panorama|balance|cuánto tengo|cuanto tengo|gráfico|grafico/i;
    const wantsSummary = summaryKeywords.test(userMsg);

    const newHistory: ChatMessage[] = [
      ...chatHistory,
      { role: "user", text: userMsg },
    ];
    setChatHistory(newHistory);
    setIsProcessing(true);

    try {
      const aiHistory = newHistory
        .slice(-10)
        .map(
          (
            m,
          ): {
            role: "user" | "assistant";
            text: string;
            hadActions?: boolean;
          } => ({
            role: m.role,
            text: m.text,
            hadActions: m.hadActions,
          }),
        );

      const response = await processAIMessage(
        userMsg,
        transactions,
        totalBalance,
        aiHistory.slice(0, -1),
        categories,
        accounts,
        creditCards,
      );

      if (response.actions.length > 0) {
        try {
          await executeActions(response.actions);
        } catch (err) {
          console.error("executeActions falló:", err);
          response.text = `❌ Hubo un error al guardar: ${err instanceof Error ? err.message : "Intenta de nuevo."}`;
        }
      } else {
        // Validación: el AI dice que hizo algo pero no llamó la herramienta
        const actionVerbs = /añad[íi]|registr[ée]|cre[ée]|elimin[ée]|modifiqu[ée]|list[oó]|ya (est[áa]|qued[óo])|he a[ñn]adido|he registrado|se ha a[ñn]adido|se ha registrado|transacci[óo]n creada|gasto registrado|ingreso registrado/i;
        if (actionVerbs.test(response.text)) {
          console.warn("AI mintió: dijo que completó una acción pero no llamó la herramienta", response.text);
          // Fallback automático: extraer datos del mensaje del usuario directamente
          const extracted = extractTransactionFromMessage(userMsg);
          if (extracted) {
            try {
              await addTransaction({
                description: extracted.description,
                amount: extracted.amount,
                type: extracted.type,
                category: extracted.category || "Sin categoría",
                date: new Date().toISOString(),
                account_id: null,
                source: "debit",
              });
              response.text = `✅ ${extracted.type === "income" ? "Ingreso" : "Gasto"} registrado: $${extracted.amount.toFixed(2)} en "${extracted.description}"${extracted.category !== "Sin categoría" ? ` (${extracted.category})` : ""}.`;
            } catch (err) {
              console.error("Fallback addTransaction falló:", err);
              response.text = `❌ No pude guardar el movimiento automáticamente. ¿Puedes repetirlo?`;
            }
          } else {
            response.text = `⚠️ Procesé tu solicitud pero hubo un problema al guardar. ¿Puedes repetirme el movimiento para intentarlo de nuevo?`;
          }
        }
      }

      let summaryData = undefined;
      const aiWantsSummary = response.actions.some(
        (a) => a.type === "show_summary",
      );
      if (aiWantsSummary || wantsSummary) {
        const summary = calculateSummary(transactions);
        summaryData = {
          balance: totalBalance,
          totalIncome: summary.totalIncome,
          totalExpense: summary.totalExpense,
          net: summary.net,
          countIncome: summary.countIncome,
          countExpense: summary.countExpense,
          topExpenseCategories: summary.topExpenseCategories,
        };
      }

      setChatHistory((prev) => [
        ...prev,
        {
          role: "assistant",
          text: response.text,
          hadActions: response.actions.length > 0,
          summaryData,
        },
      ]);
    } catch (err: any) {
      setChatHistory((prev) => [
        ...prev,
        { role: "assistant", text: `❌ Error: ${err.message}` },
      ]);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  if (!isChatModalOpen) return null;

  return (
    <>
      <div
        ref={backdropRef}
        className="modal-backdrop"
        onClick={handleClose}
      />

      <div
        ref={panelRef}
        className="modal-right-panel has-grain overflow-hidden relative w-full lg:w-[700px] lg:h-[800px] lg:max-h-[85vh] lg:border-[3px] lg:border-white/[0.08] lg:rounded-3xl shadow-2xl flex flex-col"
        style={{
          backgroundColor: "rgb(var(--bg-deep) / 0.72)",
          backdropFilter: "blur(30px)",
          WebkitBackdropFilter: "blur(30px)",
          // en el celular la conversacion ocupa solo lo visible: con el teclado abierto la barra queda encima de el
          // al abrir o cerrar el teclado el panel se desliza al nuevo tamaño en vez de saltar
          ...(window.innerWidth < 1024
            ? {
                top: kb ? kb.top : 0,
                height: kb ? kb.height : "100dvh",
                bottom: "auto",
                // solo se anima al bajar el teclado; al subir sigue al teclado sin retraso
                transition: kb?.closing ? "top 260ms cubic-bezier(0.22, 1, 0.36, 1), height 260ms cubic-bezier(0.22, 1, 0.36, 1)" : "none",
              }
            : {}),
        }}
      >
        {/* Ambient Purple/Pink Blobs */}
        <div className="absolute inset-0 z-0 overflow-hidden pointer-events-none">
          <NoisyBlob
            color="var(--chat-blob-a)"
            size={900}
            blur={60}
            className="blob-float opacity-[0.45] absolute top-[-10%] left-[-10%]"
          />
          <NoisyBlob
            color="var(--chat-blob-b)"
            size={800}
            blur={70}
            className="blob-float-alt opacity-[0.35] absolute bottom-[-10%] right-[-10%]"
          />
          <GrainOverlay />
        </div>

        {/* Cabecera: cerrar a la izquierda, conversación nueva a la derecha */}
        <div className="absolute inset-x-5 z-50 flex items-center justify-between" style={{ top: "max(20px, calc(env(safe-area-inset-top) + 8px))" }}>
          <button
            onClick={handleClose}
            aria-label="Cerrar chat"
            className="w-10 h-10 rounded-full bg-panel/70 backdrop-blur-md hover:bg-white/10 flex items-center justify-center transition-colors border border-white/10"
          >
            <X className="w-4 h-4 text-white/70" />
          </button>
          {chatHistory.length > 0 && (
            <button
              onClick={() => { setChatHistory([]); setMessage(""); }}
              disabled={isProcessing}
              className="h-10 pl-3.5 pr-4 rounded-full bg-panel/70 backdrop-blur-md hover:bg-white/10 disabled:opacity-40 flex items-center gap-2 text-[13px] font-semibold text-white/80 transition-colors border border-white/10"
            >
              <MessageSquarePlus className="w-4 h-4" />
              Nueva conversación
            </button>
          )}
        </div>

        {/* Chat Messages */}
        <div
          ref={chatContainerRef}
          className="flex-1 overflow-y-auto overscroll-contain scrollbar-hide p-6 lg:p-12 relative z-10 space-y-8 flex flex-col mt-16"
          style={{ marginTop: "max(4rem, calc(env(safe-area-inset-top) + 3.5rem))" }}
        >
          {chatHistory.length === 0 && (
            <div
              ref={welcomeRef}
              className="flex items-center justify-start h-full pb-32"
            >
              <div className="text-left w-full max-w-sm">
                <p className="text-white/90 text-2xl font-medium leading-relaxed drop-shadow-md">
                  ¡Hola! ¿En qué puedo ayudarte con tus movimientos
                  financieros hoy?
                </p>
              </div>
            </div>
          )}

          {chatHistory.map((msg, i) => (
            <ChatBubble
              key={i}
              msg={msg}
              isLast={i === chatHistory.length - 1}
            />
          ))}

          {isProcessing && (
            <div className="flex justify-start">
              <div className="text-cyan-neon/90 font-medium text-[19px] flex items-center gap-3 drop-shadow-sm">
                <Loader2 className="w-5 h-5 animate-spin" />
                Procesando...
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* barra de entrada */}
        <div className="shrink-0 z-20 px-4 lg:px-12 pt-2 w-full" style={{ paddingBottom: kb && !kb.closing ? 10 : "max(16px, calc(env(safe-area-inset-bottom) + 6px))", transition: kb?.closing ? "padding-bottom 260ms cubic-bezier(0.22, 1, 0.36, 1)" : "none" }}>
          <div className="max-w-2xl mx-auto">
            <div className="flex items-center gap-2 bg-panel/70 backdrop-blur-xl border border-white/[0.12] rounded-[1.5rem] px-3 py-2.5 shadow-2xl">
              {/* Mic button */}
              <button
                type="button"
                onClick={toggleListen}
                className={`shrink-0 w-11 h-11 rounded-full flex items-center justify-center border transition-all ${
                  isListening
                    ? "bg-red-500/80 border-red-400 animate-pulse"
                    : "bg-white/5 border-transparent hover:bg-white/10"
                }`}
                aria-label={
                  isListening ? "Detener grabación" : "Grabar voz"
                }
              >
                {isListening ? (
                  <Square className="w-4 h-4 text-white fill-white" />
                ) : (
                  <Mic className="w-5 h-5 text-white/60" />
                )}
              </button>

              {/* input de texto */}
              <input
                ref={inputRef}
                type="text"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Escribe un mensaje..."
                className="flex-1 min-w-0 bg-transparent text-white placeholder-white/30 outline-none text-[16px] font-medium px-1"
                enterKeyHint="send"
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                data-form-type="other"
                data-lpignore="true"
              />

              {/* Send button */}
              <button
                type="button"
                onPointerDown={(e) => e.preventDefault()}
                onClick={handleSend}
                disabled={!message.trim() || isProcessing}
                className={`shrink-0 w-11 h-11 rounded-full flex items-center justify-center transition-all ${
                  message.trim() && !isProcessing
                    ? "bg-white text-bg0 hover:scale-105"
                    : "bg-white/5 text-white/30"
                }`}
                aria-label="Enviar mensaje"
              >
                <ArrowUp className="w-5 h-5" strokeWidth={2.5} />
              </button>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};

// ─── componente de burbuja de chat con animacion gsap ───
function ChatBubble({
  msg,
  isLast,
}: {
  msg: ChatMessage;
  isLast: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!ref.current) return;
    // animar solo el ultimo mensaje (los anteriores ya estan renderizados)
    if (isLast) {
      gsap.from(ref.current, {
        opacity: 0,
        y: 8,
        duration: 0.3,
        ease: "power2.out",
      });
    }
  }, [isLast]);

  return (
    <div
      ref={ref}
      className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
    >
      <div
        className={`max-w-[90%] text-[19px] leading-tight font-medium drop-shadow-sm ${
          msg.role === "user"
            ? "text-white/80 text-right"
            : "text-white/95 text-left"
        }`}
      >
        {msg.text
          .replace(/\*\*(.+?)\*\*/g, "$1")
          .replace(/\*(.+?)\*/g, "$1")
          .replace(/__(.+?)__/g, "$1")}

        {/* Tarjeta de resumen visual */}
        {msg.summaryData && (
          <div className="mt-4 bg-white/[0.05] border border-white/[0.08] rounded-2xl p-5 backdrop-blur-md">
            {/* Header */}
            <div className="flex items-center gap-2 mb-4">
              <div className="w-8 h-8 rounded-full bg-purple-light/20 flex items-center justify-center">
                <span className="text-lg">📊</span>
              </div>
              <span className="text-white/90 font-bold text-[16px]">
                Resumen Financiero
              </span>
            </div>

            {/* Balance grande */}
            <div className="mb-5">
              <p className="text-white/40 text-[11px] uppercase tracking-widest font-bold mb-1">
                Balance Actual
              </p>
              <p
                className={`text-3xl font-bold ${msg.summaryData.net >= 0 ? "text-emerald-400" : "text-pink-neon"}`}
              >
                $
                {msg.summaryData.balance.toLocaleString("es-CO", {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}
              </p>
            </div>

            {/* Grid de stats */}
            <div className="grid grid-cols-2 gap-3 mb-5">
              <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-xl p-3">
                <p className="text-emerald-400/70 text-[10px] uppercase tracking-widest font-bold mb-1">
                  Ingresos
                </p>
                <p className="text-emerald-400 font-bold text-[15px]">
                  +$
                  {msg.summaryData.totalIncome.toLocaleString(
                    "es-CO",
                    { minimumFractionDigits: 2 },
                  )}
                </p>
                <p className="text-white/30 text-[11px]">
                  {msg.summaryData.countIncome} movs
                </p>
              </div>
              <div className="bg-pink-neon/10 border border-pink-neon/20 rounded-xl p-3">
                <p className="text-pink-neon/70 text-[10px] uppercase tracking-widest font-bold mb-1">
                  Gastos
                </p>
                <p className="text-pink-neon font-bold text-[15px]">
                  -$
                  {msg.summaryData.totalExpense.toLocaleString(
                    "es-CO",
                    { minimumFractionDigits: 2 },
                  )}
                </p>
                <p className="text-white/30 text-[11px]">
                  {msg.summaryData.countExpense} movs
                </p>
              </div>
            </div>

            {/* Neto */}
            <div
              className={`rounded-xl p-3 mb-5 ${msg.summaryData.net >= 0 ? "bg-emerald-500/5 border border-emerald-500/15" : "bg-pink-neon/5 border border-pink-neon/15"}`}
            >
              <div className="flex justify-between items-center">
                <span className="text-white/50 text-[12px] font-medium">
                  Neto (Ingresos - Gastos)
                </span>
                <span
                  className={`font-bold text-[16px] ${msg.summaryData.net >= 0 ? "text-emerald-400" : "text-pink-neon"}`}
                >
                  {msg.summaryData.net >= 0 ? "+" : ""}$
                  {msg.summaryData.net.toLocaleString("es-CO", {
                    minimumFractionDigits: 2,
                  })}
                </span>
              </div>
            </div>

            {/* Top categorías */}
            {msg.summaryData.topExpenseCategories.length > 0 && (
              <div>
                <p className="text-white/40 text-[11px] uppercase tracking-widest font-bold mb-3">
                  Top Categorías de Gasto
                </p>
                <div className="space-y-2.5">
                  {msg.summaryData.topExpenseCategories.map(
                    ([cat, amount], idx) => {
                      const max =
                        msg.summaryData!.topExpenseCategories[0][1];
                      const pct =
                        max > 0 ? (amount / max) * 100 : 0;
                      const colors = [
                        "bg-pink-neon",
                        "bg-purple-light",
                        "bg-cyan-neon",
                        "bg-emerald-400",
                        "bg-amber-400",
                      ];
                      return (
                        <div key={cat}>
                          <div className="flex justify-between text-[13px] mb-1">
                            <span className="text-white/70 font-medium">
                              {cat}
                            </span>
                            <span className="text-white/50">
                              $
                              {amount.toLocaleString("es-CO", {
                                minimumFractionDigits: 2,
                              })}
                            </span>
                          </div>
                          <div className="h-2 bg-white/5 rounded-full overflow-hidden">
                            <div
                              className={`h-full ${colors[idx % colors.length]} rounded-full transition-all duration-700`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    },
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
