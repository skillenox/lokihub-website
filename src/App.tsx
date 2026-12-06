import React, { useState, useEffect } from "react";
import { AppProvider, useAppContext } from "./context/AppContext";
import { BalanceCard } from "./components/dashboard/BalanceCard";
import { TransactionList } from "./components/dashboard/TransactionList";
import { CategoriesPage } from "./components/pages/CategoriesPage";
import { RecurringPage } from "./components/pages/RecurringPage";
import { CreditCardsPage } from "./components/pages/CreditCardsPage";
import { AccountsPage } from "./components/pages/AccountsPage";
import { SettingsPage } from "./components/pages/SettingsPage";
import { FloatingMenu } from "./components/layout/FloatingMenu";
import { AppHeader, MobileBar } from "./components/layout/AppHeader";
import { MonthlyKpis, SpendingMini, UpcomingPayments } from "./components/dashboard/Insights";
import { CreateTransactionModal, TransactionDetailModal } from "./components/modals/TransactionSheet";
import { ChatAIModal } from "./components/modals/ChatAIModal";
import { BalanceModal } from "./components/modals/BalanceModal";
import { FeedbackModal } from "./components/modals/FeedbackModal";
import { OptionsModal } from "./components/modals/OptionsModal";
import { NoisyBlob, GrainOverlay } from "./components/effects/NoisyBlob";
import { EntryReveal } from "./components/effects/EntryReveal";
import { AuthPage } from "./pages/AuthPage";
import { api, ApiUser } from "./lib/api";
import { syncAppearanceFromServer } from "./lib/appearance";
// usamos nuestro propio tipo en vez de libs externas
type User = ApiUser;

const Home = () => (
  <div className="space-y-5 lg:space-y-6">
    <BalanceCard />
    <MonthlyKpis />
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 lg:gap-6 items-start">
      <TransactionList />
      <div className="space-y-5 lg:space-y-6 lg:sticky lg:top-2 order-first lg:order-none">
        <SpendingMini />
        <UpcomingPayments />
      </div>
    </div>
  </div>
);

const DashboardContent = () => {
  const { activePage } = useAppContext();
  const content = (() => {
    switch (activePage) {
      case "categorias":
        return <CategoriesPage />;
      case "suscripciones":
        return <RecurringPage />;
      case "tarjetas":
        return <CreditCardsPage />;
      case "cuentas":
        return <AccountsPage />;
      case "settings":
        return <SettingsPage />;
      default:
        return <Home />;
    }
  })();

  return (
    <EntryReveal key={activePage} delay={0.03} duration={0.45}>
      {/* las pestañas de lista se centran en una columna mas estrecha: lectura comoda y simetria */}
      {activePage === "inicio" ? content : <div className="mx-auto w-full max-w-[860px]">{content}</div>}
    </EntryReveal>
  );
};

const DashboardLayout = () => {
  const { activePage } = useAppContext();
  const scrollRef = React.useRef<HTMLDivElement>(null);
  // la apariencia guardada en la cuenta manda sobre la del dispositivo
  useEffect(() => {
    syncAppearanceFromServer();
  }, []);
  // cada pestaña empieza arriba (antes heredaba el scroll de la anterior)
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 });
  }, [activePage]);

  return (
    <div className="h-[100dvh] bg-bg0 text-white relative flex flex-col overflow-hidden">
      {/* fondo vivo: blobs simetricos + grano global */}
      <div className="fixed inset-0 z-0 pointer-events-none overflow-hidden">
        <NoisyBlob color="var(--blob-a)" size={620} blur={80} className="blob-float opacity-[0.22] -top-[12%] -left-[8%]" />
        <NoisyBlob color="var(--blob-b)" size={560} blur={80} className="blob-float-alt opacity-[0.2] -bottom-[14%] -right-[8%]" />
      </div>
      <div className="app-grain" />

      <AppHeader />
      <MobileBar />

      {/* contenido con scroll propio (FloatingMenu escucha este contenedor) */}
      <div ref={scrollRef} data-app-scroll className="flex-1 relative z-10 overflow-y-auto overflow-x-hidden overscroll-contain scrollbar-hide flex justify-center pb-32 lg:pb-10">
        <div className="w-full max-w-[1180px] px-5 lg:px-8 mt-4 lg:mt-6">
          <main className="pt-0 mb-8 lg:mb-12 relative z-10 w-full">
            <DashboardContent />
          </main>
        </div>
      </div>

      <FloatingMenu />

      <BalanceModal />
      <CreateTransactionModal />
      <TransactionDetailModal />
      <ChatAIModal />
      <FeedbackModal />
      <OptionsModal />
    </div>
  );
};

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;

    const init = async () => {
      try {
        const { data, error: sessionError } = await api.auth.getSession();
        if (sessionError) console.error("Session error:", sessionError);
        if (mounted) {
          setUser(data.session?.user ?? null);
          setLoading(false);
        }
      } catch (err: any) {
        console.error("Auth init crash:", err);
        if (mounted) {
          setError(err.message || "Failed to initialize auth");
          setLoading(false);
        }
      }
    };

    init();

    // fallback por si tarda mucho
    const timeout = setTimeout(() => {
      if (mounted && loading) {
        console.warn("Auth timeout");
        setLoading(false);
      }
    }, 4000);

    // escucha cambios de autenticacion
    const {
      data: { subscription },
    } = api.auth.onAuthStateChange((_event, session) => {
      if (mounted) {
        setUser(session?.user ?? null);
        setLoading(false);
      }
    });

    return () => {
      mounted = false;
      clearTimeout(timeout);
      subscription.unsubscribe();
    };
  }, []);

  const handleSignIn = async (email: string, password: string) => {
    const { error } = await api.auth.signInWithPassword({ email, password });
    if (error) throw error;
  };

  const handleSignUp = async (email: string, password: string) => {
    const { error } = await api.auth.signUp({ email, password });
    if (error) throw error;
  };

  // pantalla de error
  if (error) {
    return (
      <div className="min-h-[100dvh] bg-bg1 flex items-center justify-center text-white p-8">
        <div className="text-center">
          <h1 className="text-2xl font-bold mb-4 text-pink-neon">
            Error de conexión
          </h1>
          <p className="text-white/60 mb-4">{error}</p>
          <button
            onClick={() => window.location.reload()}
            className="px-6 py-2 bg-white/10 rounded-lg hover:bg-white/20"
          >
            Reintentar
          </button>
        </div>
      </div>
    );
  }

  // carga
  if (loading) {
    return (
      <div className="min-h-[100dvh] bg-bg1 flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-white/20 border-t-cyan-neon rounded-full animate-spin" />
      </div>
    );
  }

  // no auntenticado
  if (!user) {
    return <AuthPage onSignIn={handleSignIn} onSignUp={handleSignUp} />;
  }

  // auntenticado
  return (
    <AppProvider user={user}>
      <DashboardLayout />
    </AppProvider>
  );
}
