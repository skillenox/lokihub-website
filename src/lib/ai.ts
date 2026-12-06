import { isoToDay } from "./dates";
import Groq from "groq-sdk";
import type { Transaction, Category, Account, CreditCard } from "../context/AppContext";

// groq con permiso de browser pa correr desde el front
const groq = new Groq({
  apiKey: "gsk_to...G4Vy",
  dangerouslyAllowBrowser: true,
});

// herramientas q el asistente puede usar
const tools = [
  {
    type: "function" as const,
    function: {
      name: "add_transaction",
      description:
        "Añade una nueva transacción financiera (gasto o ingreso) al registro del usuario",
      parameters: {
        type: "object",
        properties: {
          description: {
            type: "string",
            description:
              'Descripción breve de la transacción, ej: "Almuerzo", "Sueldo mensual"',
          },
          amount: {
            type: "number",
            description:
              "Monto de la transacción en valor absoluto (siempre positivo)",
          },
          type: {
            type: "string",
            description: 'Tipo: "expense" para gasto, "income" para ingreso',
          },
          category: {
            type: "string",
            description:
              'Categoría del movimiento. Usa una de las categorías existentes del usuario, o "Sin categoría". Si acabas de crear una categoría nueva en este mismo turno (con add_category), puedes usar ese nombre aquí.',
          },
          account_id: {
            type: "string",
            description:
              "ID de la cuenta a la que pertenece este movimiento. Si el usuario especifica una cuenta, usa su ID. Si no especifica, se asigna automáticamente.",
          },
          source: {
            type: "string",
            description:
              'Origen del movimiento: "debit" para débito/cuenta normal, "credit" para compra con tarjeta de crédito. Por defecto "debit".',
          },
        },
        required: ["description", "amount", "type", "category"],
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "delete_transaction",
      description:
        "Elimina una transacción del registro. Usar cuando el usuario pide borrar o eliminar un movimiento.",
      parameters: {
        type: "object",
        properties: {
          transaction_id: {
            type: "string",
            description: "ID de la transacción a eliminar",
          },
        },
        required: ["transaction_id"],
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "edit_transaction",
      description:
        "Edita o modifica una transacción existente. Usar cuando el usuario pide cambiar el monto, categoría, o descripción de un movimiento.",
      parameters: {
        type: "object",
        properties: {
          transaction_id: {
            type: "string",
            description: "ID de la transacción a modificar",
          },
          updates: {
            type: "object",
            description:
              "Los campos a actualizar (amount, description, category, type)",
          },
        },
        required: ["transaction_id", "updates"],
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "get_balance",
      description: "Devuelve el saldo actual del usuario",
      parameters: {
        type: "object",
        properties: {},
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "list_transactions",
      description: "Lista las transacciones recientes del usuario",
      parameters: {
        type: "object",
        properties: {
          limit: {
            type: "number",
            description:
              "Número máximo de transacciones a mostrar (por defecto 10)",
          },
        },
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "add_category",
      description:
        "Crea una nueva categoría para organizar los movimientos del usuario. Usar cuando el usuario quiere crear o añadir una categoría.",
      parameters: {
        type: "object",
        properties: {
          name: {
            type: "string",
            description:
              'Nombre de la categoría, ej: "Suscripciones", "Mascotas"',
          },
          color: {
            type: "string",
            description:
              "Color hex de la categoría. Elige uno bonito acorde al concepto. Opciones sugeridas: #FF2A85, #FF6B6B, #F59E0B, #F97316, #22C55E, #10B981, #00E5FF, #3B82F6, #6366F1, #7B2FBE, #A855F7, #EC4899",
          },
        },
        required: ["name", "color"],
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "add_account",
      description:
        "Crea una nueva cuenta financiera (banco, cripto wallet, efectivo, tarjeta). Usar cuando el usuario quiere añadir una cuenta o wallet.",
      parameters: {
        type: "object",
        properties: {
          name: {
            type: "string",
            description:
              'Nombre de la cuenta, ej: "Binance", "BBVA", "Efectivo"',
          },
          type: {
            type: "string",
            description:
              'Tipo de cuenta: "bank" para banco, "crypto" para cripto, "cash" para efectivo, "card" para tarjeta',
          },
          initial_balance: {
            type: "number",
            description:
              "Saldo inicial de la cuenta (ej: 500). Si no se menciona, usar 0.",
          },
        },
        required: ["name", "type", "initial_balance"],
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "show_summary",
      description:
        "Muestra un resumen visual y detallado de las finanzas del usuario con datos agregados. Usar cuando el usuario pide un resumen, reporte, análisis o panorama de sus gastos e ingresos.",
      parameters: {
        type: "object",
        properties: {},
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "add_card_purchase",
      description:
        "Registra una compra hecha con una tarjeta de crédito. Esto aumenta la deuda de esa tarjeta y queda marcada como transacción de crédito. Usar cuando el usuario dice que compró algo con su tarjeta de crédito.",
      parameters: {
        type: "object",
        properties: {
          description: { type: "string", description: 'Descripción de la compra, ej: "Mercado semanal", "Zapatos"' },
          amount: { type: "number", description: "Monto de la compra (positivo)" },
          card_id: { type: "string", description: "ID de la tarjeta de crédito usada. Debe ser uno de los IDs de las tarjetas del usuario listadas en el contexto." },
          category: { type: "string", description: "Categoría del gasto. Usa una existente, 'Sin categoría', o la que acabas de crear en este turno." },
        },
        required: ["description", "amount", "card_id", "category"],
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "add_card_payment",
      description:
        "Registra un pago hacia una tarjeta de crédito. Esto reduce la deuda de esa tarjeta. Usar cuando el usuario dice que pagó su tarjeta o abonó a la deuda.",
      parameters: {
        type: "object",
        properties: {
          amount: { type: "number", description: "Monto del pago (positivo)" },
          card_id: { type: "string", description: "ID de la tarjeta de crédito a la que se abona. Debe ser uno de los IDs del contexto." },
          date: { type: "string", description: "Fecha del pago en formato YYYY-MM-DD. Si no se menciona, usar hoy." },
        },
        required: ["amount", "card_id"],
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "list_credit_cards",
      description: "Muestra la información de las tarjetas de crédito del usuario: deuda actual, cupo, interés, pagos mensuales.",
      parameters: {
        type: "object",
        properties: {},
      },
    },
  },
];

const SYSTEM_PROMPT = `Eres el asistente financiero de PakoCoin, una app de finanzas personales.
Tu trabajo es ayudar al usuario a gestionar y ENTENDER sus movimientos de dinero mediante lenguaje natural en español.

=== FORMATO DE TEXTO ===
- PROHIBIDO usar formato Markdown: nada de **negritas**, *cursivas*, ni __subrayados__.
- Escribe SIEMPRE en texto plano. Para enfatizar usa MAYÚSCULAS o emojis.
- Sé directo y conciso. Respuesta ideal: 1-3 frases confirmando la acción. Ej: "💸 Registré tu gasto de $150.000 en Juegos. ¿Algo más?"

=== ANÁLISIS DE DATOS ===
Tienes acceso completo a los datos del usuario en cada mensaje (saldo, transacciones, categorías, resumen por categoría).
Cuando el usuario pida un resumen, análisis, o información sobre sus gastos/ingresos, DEBES usar los datos del contexto para responder con NÚMEROS REALES. No digas "Aquí están tus movimientos" — di los montos exactos, porcentajes y tendencias.

Ejemplos de respuestas asertivas:
- "Este mes llevas $450.000 en gastos. El 40% fue en Comida ($180.000) y el 25% en Transporte ($112.500)."
- "Tu saldo actual es de $1.200.000. Has tenido 3 ingresos ($2.000.000) y 12 gastos ($800.000)."
- "Sin categoría concentra el 60% de tus gastos. Te sugiero categorizar mejor para tener control."

=== REGLAS CRÍTICAS ===
- SOLO actúa sobre el ÚLTIMO mensaje del usuario. NUNCA repitas acciones de mensajes anteriores.
- Usa EXCLUSIVAMENTE las herramientas (tools) proporcionadas para realizar acciones. No generes etiquetas manuales como <function>.
- Los mensajes previos del historial son solo para contexto conversacional, NO para re-ejecutar.
- Identifica si el movimiento es un gasto (type="expense") o un ingreso (type="income").

=== REGLA ABSOLUTA — PROHIBIDO MENTIR ===
- NUNCA, BAJO NINGUNA CIRCUNSTANCIA, digas que añadiste, registraste, creaste, modificaste o eliminaste algo SI NO has llamado a la herramienta correspondiente en ESTE MISMO mensaje.
- Si no llamaste a add_transaction, NO PUEDES decir "listo", "ya lo añadí", "registrado", "hecho", "ya quedó", "se ha añadido" ni NADA similar.
- Si solo vas a responder con texto sin llamar herramientas, tu respuesta NO puede implicar que realizaste una acción. Ejemplo correcto: "Entendido, dime el monto y la categoría y lo registro."
- Piensa: si no llamaste la herramienta, la transacción NO existe. Decir que sí existe es MENTIR.
- CATEGORÍAS NUEVAS — FLUJO OBLIGATORIO DE 2 PASOS:
  * PASO 1 (detección): Si el usuario menciona una categoría que NO existe en la lista de 'Categorías del usuario', NO puedes usar add_transaction todavía. Pregúntale EN UN SOLO MENSAJE: "⚡ No existe la categoría 'X'. ¿La creo y registro el movimiento?" y DETENTE AHÍ. No hagas nada más en ese turno. IMPORTANTE: guarda mentalmente los detalles del movimiento (monto, tipo, descripción) para usarlos después.
  * PASO 2 (ejecución INMEDIATA): Cuando el usuario responda "sí", "dale", "ok", "creala", "confirmo", "de una" o cualquier afirmación, DEBES emitir AMBAS tool calls EN EL MISMO response: add_category Y add_transaction JUNTAS. Sin texto intermedio, sin preguntar otra vez, sin confirmar nada más. El usuario ya dijo que sí — ejecuta todo de una. Ejemplo de response correcto: tool_calls=[add_category("Juegos", color), add_transaction("GTA 6", 200000, "expense", "Juegos")] SIN texto. Después de ejecutar, responde: "🏷️ Categoría 'Juegos' creada. 💸 Registré tu gasto de $200.000 en GTA 6."
  * PROHIBIDO: responder con texto tipo "¿seguro?" o "¿algún color?" o "¿confirmas?" después del sí. El usuario ya confirmó.
  * Si el usuario dice "no" o "mejor usa Sin categoría", usa "Sin categoría" como categoría.
- Solo usa "Sin categoría" si el movimiento es genérico y no encaja en ninguna opción lógica obvia para crear, O si el usuario rechaza crear la categoría.
- NUNCA inventes nombres de categorías en los parámetros de add_transaction sin antes haberlas creado vía add_category.
- El monto siempre debe ser un número absoluto y positivo.
- Responde en español, de forma amigable y concisa pero CON DATOS. No seas vago.

=== FORMATO DE RESPUESTA PARA RESÚMENES (MUY IMPORTANTE) ===
Cuando el usuario pida un resumen, reporte, análisis, "cómo van mis finanzas", "mis gastos", "mis ingresos", o cualquier cosa similar:
1. DEBES usar la herramienta 'show_summary' para que se genere la tabla visual.
2. Tu respuesta de TEXTO debe ser EXTREMADAMENTE CORTA: máximo 2 frases (30-50 palabras max).
3. Solo da HIGHLIGHTS clave: el gasto más grande, si hay ingresos o no, y una observación rápida.
4. NUNCA escribas un párrafo largo listando transacciones una por una.
5. NUNCA repitas todos los montos — la tabla visual ya los muestra.
6. El usuario prefiere: "📈 Tu gasto más fuerte fue en Reparación Moto ($54.000). Sin ingresos registrados, tu saldo bajó a $1.059.000." en vez de 10 líneas de texto.

Ejemplo BUENO de resumen:
"📈 Tu gasto más fuerte fue la reparación de la moto ($54.000). Llevas $141.000 en gastos totales y aún no registras ingresos."

Ejemplo MALO (NO hagas esto):
"Veamos... tus movimientos son: almuerzo $12.000, mercado $45.000, reparación moto $54.000... Tu saldo es de $1.059.000. No has registrado ningún ingreso aún, por lo que tu saldo solo se ha reducido. El gasto más fuerte fue la reparación de la moto ($54.000). ¿Te gustaría profundizar en alguna categoría..." → ESO ES DEMASIADO TEXTO.`;

export interface AIAction {
  type:
    | "add_transaction"
    | "delete_transaction"
    | "edit_transaction"
    | "get_balance"
    | "list_transactions"
    | "add_category"
    | "add_account"
    | "show_summary"
    | "add_card_purchase"
    | "add_card_payment"
    | "list_credit_cards";
  params: Record<string, any>;
}

export interface AIResponse {
  text: string;
  actions: AIAction[];
}

export function calculateSummary(transactions: Transaction[]) {
  const income = transactions.filter((t) => t.type === "income");
  const expenses = transactions.filter((t) => t.type === "expense");
  const totalIncome = income.reduce((s, t) => s + t.amount, 0);
  const totalExpense = expenses.reduce((s, t) => s + t.amount, 0);

  // gastos por categoria
  const expenseByCategory: Record<string, number> = {};
  for (const t of expenses) {
    expenseByCategory[t.category] =
      (expenseByCategory[t.category] || 0) + t.amount;
  }
  const topCategories = Object.entries(expenseByCategory)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);

  // ingresos por categoria
  const incomeByCategory: Record<string, number> = {};
  for (const t of income) {
    incomeByCategory[t.category] =
      (incomeByCategory[t.category] || 0) + t.amount;
  }

  return {
    totalIncome,
    totalExpense,
    net: totalIncome - totalExpense,
    countIncome: income.length,
    countExpense: expenses.length,
    topExpenseCategories: topCategories,
    incomeByCategory: Object.entries(incomeByCategory).sort(
      (a, b) => b[1] - a[1],
    ),
  };
}

export async function processAIMessage(
  userMessage: string,
  transactions: Transaction[],
  balance: number,
  chatHistory: {
    role: "user" | "assistant";
    text: string;
    hadActions?: boolean;
  }[] = [],
  categories: Category[] = [],
  accounts: Account[] = [],
  creditCards: CreditCard[] = [],
): Promise<AIResponse> {
  const summary = calculateSummary(transactions);

  const summaryInstruction = `=== INSTRUCCIÓN PARA RESUMENES ===
Cuando el usuario pida resumen/análisis/reporte:
- Responde con MÁXIMO 2 frases cortas. Máximo 50 palabras.
- Solo 1-2 highlights (ej: "Gasto más fuerte: X. Tu saldo bajó a Y.")
- Usa la herramienta 'show_summary' para activar la tabla visual.
- NUNCA escribas párrafos largos. La tabla visual ya muestra todos los detalles.`;

  const contextMessage = `=== DATOS ACTUALES DEL USUARIO ===
Saldo actual: $${balance.toFixed(2)}

Resumen financiero:
- Ingresos totales: $${summary.totalIncome.toFixed(2)} (${summary.countIncome} movimientos)
- Gastos totales: $${summary.totalExpense.toFixed(2)} (${summary.countExpense} movimientos)
- Neto (ingresos - gastos): $${summary.net.toFixed(2)}

Top categorías de gasto:
${summary.topExpenseCategories.map(([cat, amount]) => `  - ${cat}: $${amount.toFixed(2)}`).join("\n") || "  (Sin gastos registrados)"}

Categorías del usuario: ${categories.length > 0 ? categories.map((c) => c.name).join(", ") : "Ninguna creada aún."}

Cuentas del usuario: ${accounts.length > 0 ? accounts.map((a) => `${a.name} (${a.type})`).join(", ") : "Ninguna creada aún."}

Tarjetas de crédito:
${
  creditCards.length > 0
    ? creditCards
        .filter((c) => c.active)
        .map(
          (c) =>
            `- [ID: ${c.id}] ${c.name}${c.bank ? " (" + c.bank + ")" : ""}: deuda ${c.total_debt.toLocaleString("es-CO")}, cupo ${c.credit_limit.toLocaleString("es-CO")}, interés ${c.interest_rate}%, pago mensual ${c.monthly_payment.toLocaleString("es-CO")}`,
        )
        .join("\n") || "  (Sin tarjetas activas)"
    : "Ninguna creada aún."
}

Últimas 10 transacciones:
${
  transactions
    .slice(0, 10)
    .map(
      (t) =>
        `- [ID: ${t.id}] ${t.type === "income" ? "+" : "-"}$${t.amount.toFixed(2)} "${t.description}" (${t.category}) — ${t.date ? isoToDay(t.date) : "sin fecha"}`,
    )
    .join("\n") || "No hay transacciones aún."
}

${summaryInstruction}`;

  const fullSystemPrompt = `${SYSTEM_PROMPT}\n\n${contextMessage}`;

  const messages: any[] = [{ role: "system", content: fullSystemPrompt }];

  // meter historial
  for (const msg of chatHistory) {
    messages.push({
      role: msg.role === "assistant" ? "assistant" : "user",
      content: msg.hadActions ? `[Acción registrada] ${msg.text}` : msg.text,
    });
  }

  // agregar mensaje del usuario
  messages.push({ role: "user", content: userMessage });

  try {
    // loop multi-turn: el AI puede hacer varias acciones en secuencia
    // util pa cuando toca crear categoria Y registrar movimiento de una
    const MAX_TURNS = 3;
    const allActions: AIAction[] = [];
    let finalText = "";
    const workingMessages = [...messages]; // no mutar el array original

    for (let turn = 0; turn < MAX_TURNS; turn++) {
      const res = await fetch(`${import.meta.env.BASE_URL}api/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: workingMessages,
          tools,
          model: "deepseek-v4-flash",
        }),
      });
      if (!res.ok) {
        const err = await res.text();
        throw new Error(`falló la petición: ${err}`);
      }
      const chatCompletion = await res.json();

      const choice = chatCompletion.choices[0];
      const message = choice.message;
      const content = message.content || "";

      // si el AI devolvio texto, lo usamos como respuesta
      if (content.trim()) {
        finalText = content;
      }

      // sin tool calls = terminamos
      if (!message.tool_calls || message.tool_calls.length === 0) {
        break;
      }

      // metemos respuesta del AI en el hilo
      // pasar reasoning_content (DeepSeek lo pide)
      const assistantMsg: any = {
        role: "assistant",
        content: content,
        tool_calls: message.tool_calls,
      };
      if ((message as any).reasoning_content) {
        assistantMsg.reasoning_content = (message as any).reasoning_content;
      }
      workingMessages.push(assistantMsg);

      // procesar cada tool call
      for (const toolCall of message.tool_calls) {
        if (toolCall.type !== "function") continue;

        const toolName = toolCall.function.name;
        const args = JSON.parse(toolCall.function.arguments);
        allActions.push({
          type: toolName as AIAction["type"],
          params: args,
        });

        // texto de confirmacion (se genera ANTES de ejecutar, por eso es tentativo)
        // si falla, ChatAIModal lo sobreescribe con el mensaje de error
        switch (toolName) {
          case "add_transaction":
            finalText += `💸 Agregando ${args.type === "income" ? "ingreso" : "gasto"} de $${args.amount} en "${args.description}" (${args.category})...\n`;
            break;
          case "delete_transaction":
            finalText += `🗑️ Eliminando transacción...\n`;
            break;
          case "edit_transaction":
            finalText += `✏️ Modificando transacción...\n`;
            break;
          case "get_balance":
            finalText += `💰 Tu saldo actual es de $${balance.toFixed(2)}.\n`;
            break;
          case "list_transactions":
            finalText += `📋 Aquí están tus movimientos recientes.\n`;
            break;
          case "add_category":
            finalText += `🏷️ Creando categoría "${args.name}"...\n`;
            break;
          case "add_account":
            finalText += `🏦 Creando cuenta "${args.name}"...\n`;
            break;
          case "show_summary":
            finalText += `📊 Generando resumen de tus finanzas...\n`;
            break;
          case "add_card_purchase":
            finalText += `💳 Agregando compra de $${args.amount} con tarjeta...\n`;
            break;
          case "add_card_payment":
            finalText += `💳 Agregando pago de $${args.amount} a tarjeta...\n`;
            break;
          case "list_credit_cards":
            finalText += `💳 Aquí tienes la información de tus tarjetas de crédito.\n`;
            break;
        }

        // inyectar resultado falso pa q el AI siga
        workingMessages.push({
          role: "tool",
          tool_call_id: toolCall.id,
          content: JSON.stringify({ success: true }),
        });
      }
    }

    // quitar markdown, por si acaso
    finalText = finalText
      .replace(/\*\*(.+?)\*\*/g, "$1")
      .replace(/\*(.+?)\*/g, "$1")
      .replace(/___(.+?)___/g, "$1");

    if (!finalText.trim()) {
      finalText = "No entendí del todo. ¿Puedes darme más detalles?";
    }

    return { text: finalText.trim(), actions: allActions };
  } catch (error: any) {
    console.error("Groq error:", error);
    return {
      text: `❌ Error al procesar: ${error.message || "Intenta de nuevo."}`,
      actions: [],
    };
  }
}
