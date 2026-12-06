import React, { useState, useEffect, useRef } from "react";
import { useAppContext } from "../../context/AppContext";
import { api } from "../../lib/api";
import { Loader2, Check, X, ArrowLeft, Trash2, AlertTriangle, Shield } from "lucide-react";
import gsap from "gsap";
import { AppearancePanel } from "./AppearancePanel";
import { PAGE_WRAP, Surface, Field, inputCls, PrimaryButton, Segmented, ConfirmBox } from "../ui/kit";

type SettingsTab = "profile" | "appearance" | "security";
const TABS: { id: SettingsTab; label: string }[] = [
  { id: "profile", label: "Perfil" },
  { id: "appearance", label: "Apariencia" },
  { id: "security", label: "Seguridad" },
];

interface UserProfile {
  id: string;
  email: string;
  display_name: string;
  created_at: string;
}

export const SettingsPage = () => {
  const { setActivePage, signOut, settingsTab, setSettingsTab } = useAppContext();

  const [activeTab, setActiveTab] = useState<SettingsTab>("profile");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [displayName, setDisplayName] = useState("");

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deletePassword, setDeletePassword] = useState("");

  const tabContentRef = useRef<HTMLDivElement>(null);
  const toastRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    loadData();
  }, []);

  // la hoja de Opciones pide abrir una pestaña concreta
  useEffect(() => {
    if (settingsTab && TABS.some((t) => t.id === settingsTab)) {
      setActiveTab(settingsTab as SettingsTab);
      setSettingsTab(null);
    }
  }, [settingsTab, setSettingsTab]);

  useEffect(() => {
    if (tabContentRef.current) gsap.fromTo(tabContentRef.current, { opacity: 0, y: 6 }, { opacity: 1, y: 0, duration: 0.25, ease: "power2.out", clearProps: "transform,opacity" });
  }, [activeTab]);

  useEffect(() => {
    if (message && toastRef.current) gsap.from(toastRef.current, { opacity: 0, y: -8, duration: 0.2, ease: "power2.out" });
  }, [message]);

  const loadData = async () => {
    setLoading(true);
    try {
      const profileRes = await api.user.getProfile();
      if (profileRes.data) {
        setProfile(profileRes.data);
        setDisplayName(profileRes.data.display_name || "");
      }
    } catch {
      /* sin perfil: se muestra vacio */
    }
    setLoading(false);
  };

  const showMsg = (type: "success" | "error", text: string) => {
    setMessage({ type, text });
    setTimeout(() => setMessage(null), 4000);
  };

  const handleSaveProfile = async () => {
    setSaving(true);
    try {
      await api.user.updateProfile({ display_name: displayName.trim() });
      showMsg("success", "Perfil actualizado");
      loadData();
    } catch (e: any) {
      showMsg("error", e.message || "Error al guardar");
    }
    setSaving(false);
  };

  const handleChangePassword = async () => {
    if (newPassword !== confirmPassword) return showMsg("error", "Las contraseñas nuevas no coinciden");
    if (newPassword.length < 6) return showMsg("error", "La contraseña nueva necesita mínimo 6 caracteres");
    setSaving(true);
    try {
      await api.user.changePassword(currentPassword, newPassword);
      showMsg("success", "Contraseña cambiada");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (e: any) {
      showMsg("error", e.message || "Error al cambiar la contraseña");
    }
    setSaving(false);
  };

  const handleDeleteAccount = async () => {
    if (!deletePassword) return;
    setSaving(true);
    try {
      await api.user.deleteAccount(deletePassword);
      await signOut();
    } catch (e: any) {
      showMsg("error", e.message || "Error al eliminar la cuenta");
      setSaving(false);
    }
  };

  return (
    <div className={PAGE_WRAP}>
      <div className="flex items-center gap-3 mb-6">
        <button
          onClick={() => setActivePage("inicio")}
          aria-label="Volver al inicio"
          className="w-10 h-10 rounded-full bg-white/[0.05] border border-line flex items-center justify-center hover:bg-white/10 transition-colors"
        >
          <ArrowLeft className="w-4 h-4 text-white/70" />
        </button>
        <h2 className="font-display text-[1.6rem] sm:text-[1.85rem] leading-tight font-bold tracking-tight text-white">Configuración</h2>
      </div>

      <div className="mb-5">
        <Segmented options={TABS} value={activeTab} onChange={setActiveTab} />
      </div>

      {message && (
        <div
          ref={toastRef}
          role="status"
          className={`mb-4 px-4 py-3 rounded-2xl text-[14px] font-medium flex items-center gap-2 ${
            message.type === "success" ? "bg-emerald-500/10 border border-emerald-500/25 text-emerald-300" : "bg-pink-neon/10 border border-pink-neon/25 text-pink-neon"
          }`}
        >
          {message.type === "success" ? <Check className="w-4 h-4" /> : <X className="w-4 h-4" />}
          {message.text}
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center h-48">
          <Loader2 className="w-6 h-6 animate-spin text-white/30" />
        </div>
      ) : (
        <div ref={tabContentRef} key={activeTab}>
          {activeTab === "appearance" && <AppearancePanel />}

          {activeTab === "profile" && (
            <Surface className="p-5 sm:p-6 rounded-3xl space-y-5">
              <div className="flex items-center gap-3.5">
                <div className="w-14 h-14 rounded-full bg-[rgb(var(--glow2)/0.35)] flex items-center justify-center text-[22px] font-bold text-white">
                  {(displayName || profile?.email || "?")[0].toUpperCase()}
                </div>
                <div className="min-w-0">
                  <p className="text-white font-semibold text-[16px] truncate">{displayName || "Sin nombre"}</p>
                  <p className="text-white/50 text-[13px] truncate">{profile?.email}</p>
                </div>
              </div>
              <Field label="Nombre visible">
                <input className={inputCls} value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder="Tu nombre o apodo" maxLength={40} />
              </Field>
              <Field label="Correo" hint="El correo todavía no se puede cambiar.">
                <input className={`${inputCls} opacity-60`} type="email" value={profile?.email || ""} disabled />
              </Field>
              <PrimaryButton onClick={handleSaveProfile} disabled={saving} className="w-full !min-h-[50px]">
                {saving ? <><Loader2 className="w-4 h-4 animate-spin" /> Guardando…</> : "Guardar cambios"}
              </PrimaryButton>
              {profile?.created_at && (
                <p className="text-white/40 text-[12px] text-center">
                  Miembro desde {new Date(profile.created_at.replace(" ", "T") + "Z").toLocaleDateString("es-ES", { month: "long", year: "numeric" })}
                </p>
              )}
            </Surface>
          )}

          {activeTab === "security" && (
            <div className="space-y-5">
              <Surface className="p-5 sm:p-6 rounded-3xl space-y-4">
                <h3 className="text-white font-semibold text-[16px] flex items-center gap-2">
                  <Shield className="w-4 h-4 text-cyan-neon" /> Cambiar contraseña
                </h3>
                <Field label="Contraseña actual">
                  <input className={inputCls} type="password" autoComplete="current-password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} />
                </Field>
                <Field label="Contraseña nueva" hint="Mínimo 6 caracteres.">
                  <input className={inputCls} type="password" autoComplete="new-password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
                </Field>
                <Field label="Repite la nueva">
                  <input className={inputCls} type="password" autoComplete="new-password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} />
                </Field>
                <PrimaryButton onClick={handleChangePassword} disabled={saving || !currentPassword || !newPassword || !confirmPassword} className="w-full !min-h-[50px]">
                  {saving ? <><Loader2 className="w-4 h-4 animate-spin" /> Cambiando…</> : "Actualizar contraseña"}
                </PrimaryButton>
              </Surface>

              <Surface className="p-5 sm:p-6 rounded-3xl space-y-3 !border-pink-neon/20">
                <h3 className="text-pink-neon font-semibold text-[16px] flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4" /> Eliminar mi cuenta
                </h3>
                <p className="text-white/55 text-[13.5px]">Se borran para siempre tus movimientos, cuentas, tarjetas y ajustes.</p>
                {!showDeleteConfirm ? (
                  <button
                    onClick={() => setShowDeleteConfirm(true)}
                    className="w-full min-h-[48px] rounded-2xl border border-pink-neon/30 text-pink-neon text-[14px] font-semibold hover:bg-pink-neon/10 transition-colors flex items-center justify-center gap-2"
                  >
                    <Trash2 className="w-4 h-4" /> Eliminar mi cuenta
                  </button>
                ) : (
                  <div className="space-y-3">
                    <Field label="Confirma con tu contraseña">
                      <input className={inputCls} type="password" autoComplete="current-password" value={deletePassword} onChange={(e) => setDeletePassword(e.target.value)} />
                    </Field>
                    <ConfirmBox
                      text="Esta acción no se puede deshacer."
                      confirmLabel="Sí, eliminar todo"
                      busy={saving}
                      onConfirm={handleDeleteAccount}
                      onCancel={() => {
                        setShowDeleteConfirm(false);
                        setDeletePassword("");
                      }}
                    />
                  </div>
                )}
              </Surface>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
