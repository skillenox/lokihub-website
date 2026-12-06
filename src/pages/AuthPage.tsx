import React, { useState, useEffect, useRef } from "react";
import gsap from "gsap";
import { NoisyBlob, GrainOverlay } from "../components/effects/NoisyBlob";
import { Sparkles, ArrowRight, Eye, EyeOff, ShieldCheck } from "lucide-react";

interface AuthPageProps {
  onSignIn: (email: string, password: string) => Promise<any>;
  onSignUp: (email: string, password: string) => Promise<any>;
}

const MockupView = () => {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const ctx = gsap.context(() => {
      gsap.from(ref.current, {
        opacity: 0,
        scale: 0.9,
        duration: 1,
        delay: 0.2,
        ease: "power3.out",
      });
    });
    return () => ctx.revert();
  }, []);

  return (
    <div
      ref={ref}
      className="relative w-full max-w-[850px] aspect-[4/3] perspective-1000 mt-4 lg:mt-8 mx-auto lg:mx-0"
    >
      {/* imagen principal */}
      <div className="absolute inset-0 w-full h-full flex items-center justify-center">
        <img
          src={`${import.meta.env.BASE_URL}mockup-main.png`}
          alt="PakoCoin Dashboard Mockup"
          className="max-w-full max-h-full object-contain drop-shadow-[0_20px_50px_rgba(0,0,0,0.5)] transition-transform duration-700 hover:scale-[1.02] hover:-translate-y-2 cursor-pointer"
        />
      </div>

      {/* mockup flotante secundario */}
      <div className="absolute -right-4 -bottom-4 lg:right-12 lg:-bottom-8 w-64 h-auto lg:w-96 hidden lg:flex items-center justify-center translate-z-12 rotate-y-[-5deg] rotate-x-[5deg] drop-shadow-[0_30px_60px_rgba(0,0,0,0.8)] transition-transform duration-700 hover:scale-[1.05] hover:-translate-y-4">
        <img
          src={`${import.meta.env.BASE_URL}minimockup-main.png`}
          alt="PakoCoin Mini Mockup"
          className="w-full h-full object-contain cursor-pointer"
          onError={(e) => {
            e.currentTarget.src = `${import.meta.env.BASE_URL}minimockup-main.jpg`;
          }}
        />
      </div>
    </div>
  );
};

export const AuthPage: React.FC<AuthPageProps> = ({ onSignIn, onSignUp }) => {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // estado del captcha
  const [captchaA, setCaptchaA] = useState(0);
  const [captchaB, setCaptchaB] = useState(0);
  const [captchaAnswer, setCaptchaAnswer] = useState("");

  // refs para animaciones gsap
  const heroRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const captchaContainerRef = useRef<HTMLDivElement>(null);
  const errorRef = useRef<HTMLParagraphElement>(null);
  const successRef = useRef<HTMLParagraphElement>(null);

  const generateCaptcha = () => {
    setCaptchaA(Math.floor(Math.random() * 10) + 1);
    setCaptchaB(Math.floor(Math.random() * 10) + 1);
    setCaptchaAnswer("");
  };

  useEffect(() => {
    if (mode === "register") {
      generateCaptcha();
    }
  }, [mode]);

  // animacion de entrada del hero
  useEffect(() => {
    const ctx = gsap.context(() => {
      gsap.from(heroRef.current, {
        opacity: 0,
        y: 30,
        duration: 0.8,
        ease: "power3.out",
      });
    });
    return () => ctx.revert();
  }, []);

  // animacion de entrada de la card
  useEffect(() => {
    const ctx = gsap.context(() => {
      gsap.from(cardRef.current, {
        opacity: 0,
        x: 20,
        duration: 0.6,
        delay: 0.1,
        ease: "power3.out",
      });
    });
    return () => ctx.revert();
  }, []);

  // animacion de titulo al cambiar mode
  useEffect(() => {
    if (!titleRef.current) return;
    const ctx = gsap.context(() => {
      gsap.from(titleRef.current, {
        opacity: 0,
        y: -10,
        duration: 0.2,
        ease: "power2.out",
      });
    });
    return () => ctx.revert();
  }, [mode]);

  // animacion captcha expand
  useEffect(() => {
    if (mode === "register" && captchaContainerRef.current) {
      const ctx = gsap.context(() => {
        gsap.from(captchaContainerRef.current, {
          opacity: 0,
          height: 0,
          marginTop: 0,
          duration: 0.35,
          ease: "power2.out",
        });
      });
      return () => ctx.revert();
    }
  }, [mode]);

  // animacion error/success
  useEffect(() => {
    if (error && errorRef.current) {
      gsap.from(errorRef.current, { opacity: 0, y: -5, duration: 0.2, ease: "power2.out" });
    }
  }, [error]);

  useEffect(() => {
    if (success && successRef.current) {
      gsap.from(successRef.current, { opacity: 0, y: -5, duration: 0.2, ease: "power2.out" });
    }
  }, [success]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    // validar captcha al registrarse
    if (mode === "register") {
      if (parseInt(captchaAnswer) !== captchaA + captchaB) {
        setError("❌ Verificación incorrecta. Inténtalo de nuevo.");
        generateCaptcha();
        return;
      }
    }

    setLoading(true);

    try {
      if (mode === "login") {
        await onSignIn(email, password);
      } else {
        await onSignUp(email, password);
        setSuccess("¡Cuenta creada con éxito! Ahora puedes iniciar sesión.");
        setTimeout(() => setMode("login"), 2000);
      }
    } catch (err: any) {
      setError(err.message || "Error al autenticar");
      if (mode === "register") generateCaptcha();
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full text-white relative flex flex-col items-center justify-center overflow-y-auto z-0">
      {/* efectos de fondo */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none bg-bg1 -z-10">
        <NoisyBlob
          color="#7B2FBE"
          size={1200}
          blur={120}
          className="blob-float opacity-[0.4] absolute top-[-30%] left-[-20%]"
        />
        <NoisyBlob
          color="#00E5FF"
          size={900}
          blur={140}
          className="blob-float-alt opacity-[0.2] absolute bottom-[-20%] right-[-10%]"
        />
        <GrainOverlay />
      </div>

      <div className="relative z-10 w-full max-w-[1400px] mx-auto px-6 lg:px-16 flex flex-col lg:flex-row items-center justify-center gap-12 lg:gap-20 min-h-max py-16 lg:py-12">
        {/* lado izq - presentacion */}
        <div className="flex-1 w-full flex flex-col justify-center items-center lg:items-start text-center lg:text-left pt-10 lg:pt-0">
          <div ref={heroRef}>
            <h1 className="text-6xl lg:text-8xl font-semibold tracking-tight mb-6 leading-none">
              <span className="text-[#e6ecd5] [[data-theme=light]_&]:text-white">Pako</span>
              <span className="text-[#7B2FBE]">Coin</span>
            </h1>

            <p className="text-xl lg:text-2xl text-white/50 max-w-md mb-12 font-medium leading-relaxed tracking-tight">
              Tu dinero, simple, sin ruido, asistente IA privado, sin
              suscripciones.
            </p>
          </div>

          {/* Desktop Mockup */}
          <div className="hidden lg:block w-full">
            <MockupView />
          </div>
        </div>

        {/* lado der - login */}
        <div className="w-full max-w-md lg:shrink-0 perspective-1000 z-20 mt-4 lg:mt-0">
          <div
            ref={cardRef}
            className="bg-bg1/60 backdrop-blur-3xl border border-line rounded-[2rem] p-8 lg:p-10 shadow-2xl relative overflow-hidden"
          >
            {/* brillo interno */}
            <div className="absolute top-0 inset-x-0 h-px w-full bg-gradient-to-r from-transparent via-white/20 to-transparent" />

            <h2
              ref={titleRef}
              key={mode}
              className="text-3xl font-bold tracking-tight mb-2"
            >
              {mode === "login" ? "Iniciar sesión" : "Regístrate"}
            </h2>
            <p className="text-white/40 text-sm mb-8">
              {mode === "login"
                ? "Bienvenido de vuelta a tu bóveda."
                : "Únete y toma el control."}
            </p>

            <form onSubmit={handleSubmit} className="space-y-4 relative z-10">
              <div className="border border-line rounded-2xl p-4 focus-within:border-white/30 transition-colors bg-white/[0.02]">
                <span className="text-white/55 text-[12.5px] font-medium mb-1 block">
                  Email
                </span>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="ejemplo@correo.com"
                  required
                  className="bg-transparent outline-none w-full text-white text-[15px] placeholder-white/20"
                />
              </div>

              <div className="border border-line rounded-2xl p-4 focus-within:border-white/30 transition-colors bg-white/[0.02] relative">
                <span className="text-white/55 text-[12.5px] font-medium mb-1 block">
                  Contraseña
                </span>
                <div className="flex items-center">
                  <input
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    required
                    minLength={6}
                    className="bg-transparent outline-none w-full text-white text-[15px] placeholder-white/20"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="text-white/30 hover:text-white/60 transition-colors ml-2 px-2"
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              {/* seccion captcha */}
              {mode === "register" && (
                <div ref={captchaContainerRef} style={{ overflow: "hidden" }}>
                  <div className="border border-cyan-neon/30 bg-cyan-neon/[0.05] rounded-2xl p-4 flex flex-col gap-3 mt-4">
                    <div className="flex items-center justify-between text-cyan-neon/80">
                      <span className="text-[11px] uppercase font-bold tracking-widest flex items-center gap-1.5">
                        <ShieldCheck className="w-4 h-4" /> Verificación
                        Humana
                      </span>
                    </div>
                    <div className="flex items-center gap-4">
                      <div className="bg-panel/60 rounded-xl px-4 py-2 font-mono text-xl font-bold tracking-widest border border-line shrink-0 select-none">
                        {captchaA} + {captchaB}
                      </div>
                      <span className="text-white/50 text-xl font-bold">
                        =
                      </span>
                      <input
                        type="number"
                        value={captchaAnswer}
                        onChange={(e) => setCaptchaAnswer(e.target.value)}
                        placeholder="?"
                        required
                        className="bg-panel/50 border border-line rounded-xl outline-none w-full py-2 px-4 text-white text-xl font-mono focus:border-cyan-neon/50 transition-colors text-center"
                      />
                    </div>
                  </div>
                </div>
              )}

              {error && (
                <p
                  ref={errorRef}
                  className="text-pink-neon text-sm font-medium px-2 py-1"
                >
                  {error}
                </p>
              )}
              {success && (
                <p
                  ref={successRef}
                  className="text-emerald-400 text-sm font-medium px-2 py-1"
                >
                  {success}
                </p>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full py-4 rounded-2xl bg-white text-bg0 font-bold text-[15px] flex items-center justify-center gap-2 transition-all hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50 disabled:hover:scale-100 mt-8 shadow-[0_0_40px_-10px_rgb(var(--ink) / 0.3)]"
              >
                {loading ? (
                  <div className="w-5 h-5 border-2 border-black/20 border-t-black rounded-full animate-spin" />
                ) : (
                  <>
                    {mode === "login" ? "Entrar" : "Comenzar ahora"}
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>

            <div className="mt-8 pt-6 border-t border-line text-center">
              <p className="text-white/30 text-[13px] font-medium">
                {mode === "login"
                  ? "¿Nuevo en PakoCoin?"
                  : "¿Ya tienes una cuenta?"}
                <button
                  type="button"
                  onClick={() => {
                    setMode(mode === "login" ? "register" : "login");
                    setError(null);
                    setSuccess(null);
                  }}
                  className="text-white ml-2 hover:text-cyan-neon transition-colors"
                >
                  {mode === "login" ? "Crear cuenta" : "Entrar"}
                </button>
              </p>
            </div>
          </div>
        </div>

        {/* mockup movil */}
        <div className="block lg:hidden w-full mt-8">
          <MockupView />
        </div>
      </div>
    </div>
  );
};
