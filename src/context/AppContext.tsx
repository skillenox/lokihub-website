import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  ReactNode,
  useCallback,
  useMemo,
} from "react";
import { api } from "../lib/api";
import type { ApiUser } from "../lib/api";
import { cashFlow } from "../lib/finance";

export type Transaction = {
  id: string;
  description: string;
  amount: number;
  category: string;
  type: "income" | "expense";
  date: string;
  account_id?: string | null;
  category_id?: string | null;
  credit_card_id?: string | null;
  source?: string | null;
};

export type Category = {
  id: string;
  name: string;
  color: string;
  icon: string;
};

export type Account = {
  id: string;
  name: string;
  type: string; // banco, crypto, efectivo, tarjeta
  initial_balance: number;
  icon: string;
  color: string;
};

export type Subscription = {
  id: string;
  name: string;
  amount: number;
  billing_cycle: 'weekly' | 'biweekly' | 'monthly' | 'quarterly' | 'biannual' | 'annual';
  next_billing: string | null;
  category: string;
  color: string;
  icon: string;
  active: number | boolean;
  notes: string;
  kind?: "service" | "subscription" | "other";
  account_id?: string | null;
  variable?: number | boolean; // el monto cambia cada mes (luz, gas, agua...): se guarda un estimado
  last_paid?: string | null;
};

export type CreditCard = {
  id: string;
  name: string;
  bank: string;
  total_debt: number;
  credit_limit: number;
  interest_rate: number;
  monthly_payment: number;
  cutoff_date: number;
  payment_due_date: number;
  current_quota: number;
  total_quotas: number;
  quota_amount: number;
  color: string;
  icon: string;
  active: number | boolean;
  notes: string;
};

export type CardPayment = {
  id: string;
  card_id: string;
  amount: number;
  payment_date: string;
  notes: string;
  created_at: string;
  account_id?: string | null;
  transaction_id?: string | null;
  /** solo al crear: fecha completa del movimiento (mediodia local del dia elegido) */
  date_iso?: string;
};

type ActivePage = "inicio" | "categorias" | "cuentas" | "suscripciones" | "tarjetas" | "settings";

interface AppContextType {
  // autenticacion
  user: ApiUser | null;
  signOut: () => Promise<void>;
  // transacciones
  transactions: Transaction[];
  filteredTransactions: Transaction[];
  loadingTransactions: boolean;
  addTransaction: (t: Omit<Transaction, "id">) => Promise<void>;
  deleteTransaction: (id: string) => Promise<void>;
  editTransaction: (
    id: string,
    updates: Partial<Omit<Transaction, "id">>,
  ) => Promise<void>;
  refreshTransactions: () => Promise<void>;
  // categorias
  categories: Category[];
  addCategory: (c: Omit<Category, "id">) => Promise<void>;
  updateCategory: (id: string, updates: Partial<Omit<Category, "id">>) => Promise<void>;
  deleteCategory: (id: string) => Promise<void>;
  refreshCategories: () => Promise<void>;
  // cuentas
  accounts: Account[];
  addAccount: (a: Omit<Account, "id">) => Promise<void>;
  updateAccount: (id: string, updates: Partial<Omit<Account, "id">>) => Promise<void>;
  deleteAccount: (id: string) => Promise<void>;
  refreshAccounts: () => Promise<void>;
  // filtro de cuenta
  selectedAccountId: string | null;
  setSelectedAccountId: (id: string | null) => void;
  // filtros de movimientos
  typeFilter: "all" | "income" | "expense";
  setTypeFilter: (f: "all" | "income" | "expense") => void;
  categoryFilter: string | null;
  setCategoryFilter: (c: string | null) => void;
  // modales
  isCreateModalOpen: boolean;
  setCreateModalOpen: (open: boolean) => void;
  isChatModalOpen: boolean;
  setChatModalOpen: (open: boolean) => void;
  isTotalModalOpen: boolean;
  setTotalModalOpen: (open: boolean) => void;
  isFeedbackModalOpen: boolean;
  setFeedbackModalOpen: (open: boolean) => void;
  isOptionsModalOpen: boolean;
  setOptionsModalOpen: (open: boolean) => void;
  activeTransactionId: string | null;
  setActiveTransactionId: (id: string | null) => void;
  totalBalance: number;
  closeAllModals: () => void;
  openModal: (
    modal: "create" | "chat" | "total" | "transaction" | "feedback" | "options",
    txId?: string,
  ) => void;

  // suscripciones
  subscriptions: Subscription[];
  addSubscription: (s: Omit<Subscription, "id">) => Promise<void>;
  deleteSubscription: (id: string) => Promise<void>;
  updateSubscription: (id: string, updates: Partial<Omit<Subscription, "id">>) => Promise<void>;
  refreshSubscriptions: () => Promise<void>;

  // tarjetas de credito
  creditCards: CreditCard[];
  addCreditCard: (c: Omit<CreditCard, "id">) => Promise<void>;
  updateCreditCard: (id: string, updates: Partial<Omit<CreditCard, "id">>) => Promise<void>;
  deleteCreditCard: (id: string) => Promise<void>;
  refreshCreditCards: () => Promise<void>;
  // pagos de tarjetas
  cardPayments: CardPayment[];
  addCardPayment: (p: Omit<CardPayment, "id" | "created_at">) => Promise<void>;
  deleteCardPayment: (id: string) => Promise<void>;
  refreshCardPayments: () => Promise<void>;

  // feedback
  sendFeedback: (type: string, message: string) => Promise<void>;

  // navegacion
  activePage: ActivePage;
  setActivePage: (page: ActivePage) => void;
  settingsTab: string | null;
  setSettingsTab: (tab: string | null) => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export const AppProvider: React.FC<{ children: ReactNode; user: ApiUser }> = ({
  children,
  user,
}) => {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loadingTransactions, setLoadingTransactions] = useState(true);
  const [categories, setCategories] = useState<Category[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [selectedAccountId, setSelectedAccountId] = useState<string | null>(
    null,
  );
  const [typeFilter, setTypeFilter] = useState<"all" | "income" | "expense">(
    "all",
  );
  const [categoryFilter, setCategoryFilter] = useState<string | null>(null);
  const [isCreateModalOpen, setCreateModalOpen] = useState(false);
  const [isChatModalOpen, setChatModalOpen] = useState(false);
  const [isTotalModalOpen, setTotalModalOpen] = useState(false);
  const [isFeedbackModalOpen, setFeedbackModalOpen] = useState(false);
  const [isOptionsModalOpen, setOptionsModalOpen] = useState(false);
  const [activeTransactionId, setActiveTransactionId] = useState<string | null>(
    null,
  );
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [activePage, setActivePage] = useState<ActivePage>("inicio");
  const [settingsTab, setSettingsTab] = useState<string | null>(null);
  const [creditCards, setCreditCards] = useState<CreditCard[]>([]);
  const [cardPayments, setCardPayments] = useState<CardPayment[]>([]);

  // traer transacciones
  const refreshTransactions = useCallback(async () => {
    setLoadingTransactions(true);
    const { data, error } = await api
      .from("transactions")
      .select("*")
      .order("date", { ascending: false })
      .order("created_at", { ascending: false });

    if (!error && data) {
      setTransactions(
        data.map((row: any) => ({
          id: row.id,
          description: row.description,
          amount: Number(row.amount),
          category: row.category || "Sin categoría",
          type: row.type as "income" | "expense",
          date: row.date || row.created_at,
          account_id: row.account_id || null,
          category_id: row.category_id || null,
          credit_card_id: row.credit_card_id || null,
          source: row.source || "debit",
        })),
      );
    }
    setLoadingTransactions(false);
  }, [user.id]);

  // traer categorias
  const refreshCategories = useCallback(async () => {
    const { data, error } = await api
      .from("categories")
      .select("*")
      .order("created_at", { ascending: true });

    if (!error && data) {
      setCategories(
        data.map((row: any) => ({
          id: row.id,
          name: row.name,
          color: row.color || "#7B2FBE",
          icon: row.icon || "tag",
        })),
      );
    }
  }, [user.id]);

  // traer cuentas
  const refreshAccounts = useCallback(async () => {
    const { data, error } = await api
      .from("accounts")
      .select("*")
      .order("created_at", { ascending: true });

    if (!error && data) {
      setAccounts(
        data.map((row: any) => ({
          id: row.id,
          name: row.name,
          type: row.type || "bank",
          initial_balance: Number(row.initial_balance) || 0,
          icon: row.icon || "wallet",
          color: row.color || "#00E5FF",
        })),
      );
    }
  }, [user.id]);

  // traer suscripciones
  const refreshSubscriptions = useCallback(async () => {
    const { data, error } = await api
      .from("subscriptions")
      .select("*")
      .order("created_at", { ascending: true });

    if (!error && data) {
      setSubscriptions(
        data.map((row: any) => ({
          id: row.id,
          name: row.name,
          amount: Number(row.amount),
          billing_cycle: row.billing_cycle,
          next_billing: row.next_billing || null,
          category: row.category || "Sin categoría",
          color: row.color || "#00E5FF",
          icon: row.icon || "repeat",
          active: row.active,
          notes: row.notes || "",
          kind: row.kind || "subscription",
          account_id: row.account_id || null,
          variable: row.variable === 1 || row.variable === true,
          last_paid: row.last_paid || null,
        })),
      );
    }
  }, [user.id]);

  // traer tarjetas de credito
  const refreshCreditCards = useCallback(async () => {
    const { data, error } = await api
      .from("credit-cards")
      .select("*")
      .order("created_at", { ascending: true });

    if (!error && data) {
      setCreditCards(
        data.map((row: any) => ({
          id: row.id,
          name: row.name,
          bank: row.bank || "",
          total_debt: Number(row.total_debt) || 0,
          credit_limit: Number(row.credit_limit) || 0,
          interest_rate: Number(row.interest_rate) || 0,
          monthly_payment: Number(row.monthly_payment) || 0,
          cutoff_date: row.cutoff_date || 1,
          payment_due_date: row.payment_due_date || 15,
          current_quota: row.current_quota || 0,
          total_quotas: row.total_quotas || 0,
          quota_amount: Number(row.quota_amount) || 0,
          color: row.color || "#FF6B5E",
          icon: row.icon || "credit-card",
          active: row.active,
          notes: row.notes || "",
        })),
      );
    }
  }, [user.id]);

  // traer todos los pagos de tarjetas
  const refreshCardPayments = useCallback(async () => {
    const { data, error } = await api
      .from("card-payments")
      .select("*")
      .order("payment_date", { ascending: false });

    if (!error && data) {
      setCardPayments(
        data.map((row: any) => ({
          id: row.id,
          card_id: row.card_id,
          amount: Number(row.amount),
          payment_date: row.payment_date,
          notes: row.notes || "",
          created_at: row.created_at || "",
          account_id: row.account_id || null,
          transaction_id: row.transaction_id || null,
        })),
      );
    }
  }, [user.id]);

  useEffect(() => {
    refreshTransactions();
    refreshCategories();
    refreshAccounts();
    refreshSubscriptions();
    refreshCreditCards();
    refreshCardPayments();
  }, [refreshTransactions, refreshCategories, refreshAccounts, refreshSubscriptions, refreshCreditCards, refreshCardPayments]);

  const signOut = useCallback(async () => {
    await api.auth.signOut();
  }, []);

  const closeAllModals = useCallback(() => {
    setCreateModalOpen(false);
    setChatModalOpen(false);
    setTotalModalOpen(false);
    setFeedbackModalOpen(false);
    setOptionsModalOpen(false);
    setActiveTransactionId(null);
  }, []);

  const openModal = useCallback(
    (
      modal:
        | "create"
        | "chat"
        | "total"
        | "transaction"
        | "feedback"
        | "options",
      txId?: string,
    ) => {
      setCreateModalOpen(false);
      setChatModalOpen(false);
      setTotalModalOpen(false);
      setFeedbackModalOpen(false);
      setOptionsModalOpen(false);
      setActiveTransactionId(null);
      requestAnimationFrame(() => {
        switch (modal) {
          case "create":
            setCreateModalOpen(true);
            break;
          case "chat":
            setChatModalOpen(true);
            break;
          case "total":
            setTotalModalOpen(true);
            break;
          case "transaction":
            setActiveTransactionId(txId ?? null);
            break;
          case "feedback":
            setFeedbackModalOpen(true);
            break;
          case "options":
            setOptionsModalOpen(true);
            break;
        }
      });
    },
    [],
  );

  // crud transacciones
  const addTransaction = useCallback(
    async (t: Omit<Transaction, "id">) => {
      const { error } = await api.from("transactions").insert({
        description: t.description,
        amount: t.amount,
        category: t.category,
        type: t.type,
        date: t.date,
        account_id: t.account_id || null,
        category_id: t.category_id || null,
        credit_card_id: t.credit_card_id || null,
        source: t.source || "debit",
      });
      if (error) throw error;
      await refreshTransactions();
      // si es transaccion de tarjeta de credito, refrescar tarjetas tambien
      if (t.credit_card_id) await refreshCreditCards();
    },
    [refreshTransactions, refreshCreditCards],
  );

  // borrar/editar un movimiento de tarjeta mueve la deuda y el historial de pagos en el servidor
  const deleteTransaction = useCallback(
    async (id: string) => {
      const tx = transactions.find((t) => t.id === id);
      const { error } = await api.from("transactions").delete().eq("id", id);
      if (error) throw error;
      await refreshTransactions();
      if (tx?.credit_card_id) await Promise.all([refreshCreditCards(), refreshCardPayments()]);
    },
    [transactions, refreshTransactions, refreshCreditCards, refreshCardPayments],
  );

  const editTransaction = useCallback(
    async (id: string, updates: Partial<Omit<Transaction, "id">>) => {
      const tx = transactions.find((t) => t.id === id);
      const { error } = await api
        .from("transactions")
        .update(updates)
        .eq("id", id);
      if (error) throw error;
      await refreshTransactions();
      if (tx?.credit_card_id) await Promise.all([refreshCreditCards(), refreshCardPayments()]);
    },
    [transactions, refreshTransactions, refreshCreditCards, refreshCardPayments],
  );

  // crud categorias
  const addCategory = useCallback(
    async (c: Omit<Category, "id">) => {
      const { error } = await api.from("categories").insert({
        name: c.name,
        color: c.color,
        icon: c.icon,
      });
      if (error) throw error;
      await refreshCategories();
    },
    [refreshCategories],
  );

  const updateCategory = useCallback(
    async (id: string, updates: Partial<Omit<Category, "id">>) => {
      const { error } = await api.from("categories").update(updates).eq("id", id);
      if (error) throw error;
      // el nombre se propaga a movimientos y pagos recurrentes
      await Promise.all([refreshCategories(), refreshTransactions(), refreshSubscriptions()]);
    },
    [refreshCategories, refreshTransactions, refreshSubscriptions],
  );

  const deleteCategory = useCallback(
    async (id: string) => {
      const { error } = await api.from("categories").delete().eq("id", id);
      if (error) throw error;
      await refreshCategories();
      // recargar: algunos movimientos y recurrentes pasaron a "Sin categoria"
      await Promise.all([refreshTransactions(), refreshSubscriptions()]);
    },
    [refreshCategories, refreshTransactions, refreshSubscriptions],
  );

  // crud cuentas
  const addAccount = useCallback(
    async (a: Omit<Account, "id">) => {
      const { error } = await api.from("accounts").insert({
        name: a.name,
        type: a.type,
        initial_balance: a.initial_balance,
        icon: a.icon,
        color: a.color,
      });
      if (error) throw error;
      await refreshAccounts();
    },
    [refreshAccounts],
  );

  const updateAccount = useCallback(
    async (id: string, updates: Partial<Omit<Account, "id">>) => {
      const { error } = await api.from("accounts").update(updates).eq("id", id);
      if (error) throw error;
      await refreshAccounts();
    },
    [refreshAccounts],
  );

  const deleteAccount = useCallback(
    async (id: string) => {
      const { error } = await api.from("accounts").delete().eq("id", id);
      if (error) throw error;
      if (selectedAccountId === id) setSelectedAccountId(null);
      await Promise.all([refreshAccounts(), refreshTransactions(), refreshSubscriptions()]);
    },
    [refreshAccounts, refreshTransactions, refreshSubscriptions, selectedAccountId],
  );

  // suscripciones CRUD
  const addSubscription = useCallback(
    async (s: Omit<Subscription, "id">) => {
      const { error } = await api.from("subscriptions").insert({
        name: s.name,
        amount: s.amount,
        billing_cycle: s.billing_cycle,
        next_billing: s.next_billing || null,
        category: s.category || "Sin categoría",
        color: s.color || "#00E5FF",
        icon: s.icon || "repeat",
        active: s.active !== false ? 1 : 0,
        notes: s.notes || "",
        kind: s.kind || "subscription",
        account_id: s.account_id || null,
        variable: s.variable ? 1 : 0,
        last_paid: s.last_paid || null,
      });
      if (error) throw error;
      await refreshSubscriptions();
    },
    [refreshSubscriptions],
  );

  const deleteSubscription = useCallback(
    async (id: string) => {
      const { error } = await api.from("subscriptions").delete().eq("id", id);
      if (error) throw error;
      await refreshSubscriptions();
    },
    [refreshSubscriptions],
  );

  const updateSubscription = useCallback(
    async (id: string, updates: Partial<Omit<Subscription, "id">>) => {
      const { error } = await api
        .from("subscriptions")
        .update(updates)
        .eq("id", id);
      if (error) throw error;
      await refreshSubscriptions();
    },
    [refreshSubscriptions],
  );

  // crud tarjetas de credito
  const addCreditCard = useCallback(
    async (c: Omit<CreditCard, "id">) => {
      const { error } = await api.from("credit-cards").insert({
        name: c.name,
        bank: c.bank || "",
        total_debt: c.total_debt,
        credit_limit: c.credit_limit,
        interest_rate: c.interest_rate,
        monthly_payment: c.monthly_payment,
        cutoff_date: c.cutoff_date,
        payment_due_date: c.payment_due_date,
        current_quota: c.current_quota || 0,
        total_quotas: c.total_quotas || 0,
        quota_amount: c.quota_amount || 0,
        color: c.color || "#FF6B5E",
        icon: c.icon || "credit-card",
        active: c.active !== false ? 1 : 0,
        notes: c.notes || "",
      });
      if (error) throw error;
      await refreshCreditCards();
    },
    [refreshCreditCards],
  );

  const updateCreditCard = useCallback(
    async (id: string, updates: Partial<Omit<CreditCard, "id">>) => {
      const { error } = await api
        .from("credit-cards")
        .update(updates)
        .eq("id", id);
      if (error) throw error;
      await refreshCreditCards();
    },
    [refreshCreditCards],
  );

  const deleteCreditCard = useCallback(
    async (id: string) => {
      const { error } = await api.from("credit-cards").delete().eq("id", id);
      if (error) throw error;
      await refreshCreditCards();
    },
    [refreshCreditCards],
  );

  // crud pagos de tarjetas
  const addCardPayment = useCallback(
    async (p: Omit<CardPayment, "id" | "created_at">) => {
      const { error } = await api.from("card-payments").insert({
        card_id: p.card_id,
        amount: p.amount,
        payment_date: p.payment_date,
        notes: p.notes || "",
        account_id: p.account_id || null,
        date_iso: p.date_iso,
      });
      if (error) throw error;
      await Promise.all([refreshCardPayments(), refreshTransactions(), refreshCreditCards()]);
    },
    [refreshCardPayments, refreshTransactions, refreshCreditCards],
  );

  const deleteCardPayment = useCallback(
    async (id: string) => {
      const { error } = await api.from("card-payments").delete().eq("id", id);
      if (error) throw error;
      // el servidor devuelve la deuda y quita el movimiento del pago
      await Promise.all([refreshCardPayments(), refreshTransactions(), refreshCreditCards()]);
    },
    [refreshCardPayments, refreshTransactions, refreshCreditCards],
  );

  // feedback
  const sendFeedback = useCallback(async (type: string, message: string) => {
    const { error } = await api.from("feedback").insert({
      type,
      message,
    });
    if (error) throw error;
  }, []);

  // filtrar transacciones por cuenta, tipo y categoria
  const filteredTransactions = useMemo(() => {
    let result = transactions;
    if (selectedAccountId) {
      result = result.filter((t) => t.account_id === selectedAccountId);
    }
    if (typeFilter !== "all") {
      result = result.filter((t) => t.type === typeFilter);
    }
    if (categoryFilter) {
      result = result.filter((t) => t.category === categoryFilter);
    }
    return result;
  }, [transactions, selectedAccountId, typeFilter, categoryFilter]);

  const totalBalance = useMemo(() => {
    const baseBalance = selectedAccountId
      ? accounts.find((a) => a.id === selectedAccountId)?.initial_balance || 0
      : accounts.reduce((sum, acc) => sum + (acc.initial_balance || 0), 0);

    // las compras con tarjeta de credito no sacan plata de las cuentas (eso pasa al pagar la tarjeta)
    return baseBalance + cashFlow(filteredTransactions);
  }, [filteredTransactions, accounts, selectedAccountId]);

  return (
    <AppContext.Provider
      value={{
        user,
        signOut,
        transactions,
        filteredTransactions,
        loadingTransactions,
        addTransaction,
        deleteTransaction,
        editTransaction,
        refreshTransactions,
        categories,
        addCategory,
        updateCategory,
        deleteCategory,
        refreshCategories,
        accounts,
        addAccount,
        updateAccount,
        deleteAccount,
        refreshAccounts,
        selectedAccountId,
        setSelectedAccountId,
        typeFilter,
        setTypeFilter,
        categoryFilter,
        setCategoryFilter,
        isCreateModalOpen,
        setCreateModalOpen,
        isChatModalOpen,
        setChatModalOpen,
        isTotalModalOpen,
        setTotalModalOpen,
        isFeedbackModalOpen,
        setFeedbackModalOpen,
        isOptionsModalOpen,
        setOptionsModalOpen,
        activeTransactionId,
        setActiveTransactionId,
        totalBalance,
        closeAllModals,
        openModal,
        sendFeedback,
        subscriptions,
        addSubscription,
        deleteSubscription,
        updateSubscription,
        refreshSubscriptions,
        creditCards,
        addCreditCard,
        updateCreditCard,
        deleteCreditCard,
        refreshCreditCards,
        cardPayments,
        addCardPayment,
        deleteCardPayment,
        refreshCardPayments,
        activePage,
        setActivePage,
        settingsTab,
        setSettingsTab,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useAppContext = () => {
  const context = useContext(AppContext);
  if (!context)
    throw new Error("useAppContext must be used within AppProvider");
  return context;
};
