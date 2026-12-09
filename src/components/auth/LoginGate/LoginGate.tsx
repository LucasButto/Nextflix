"use client";
import { ReactNode, useState } from "react";
import { useAuth, getAuthErrorCode } from "@/contexts/AuthContext";
import { useRouter } from "@/navigation";
import { useTranslations } from "next-intl";
import "./LoginGate.scss";

export default function LoginGate({ children }: { children: ReactNode }) {
  const { isAuthenticated, loading } = useAuth();
  const t = useTranslations("login");

  if (loading) {
    return (
      <div className="login-gate__loader">
        <div className="login-gate__spinner" />
        <p>{t("loading")}</p>
      </div>
    );
  }

  if (!isAuthenticated) return <LoginScreen />;
  return <>{children}</>;
}

// Códigos que no son errores reales: el usuario cerró o repitió la ventana.
const SILENT_CODES = new Set([
  "auth/popup-closed-by-user",
  "auth/cancelled-popup-request",
  "auth/user-cancelled",
]);

function LoginScreen() {
  const { loginWithGoogle, loginAsGuest, redirectError } = useAuth();
  const router = useRouter();
  const t = useTranslations("login");
  const [errorCode, setErrorCode] = useState<string | null>(null);

  const visibleCode = errorCode ?? redirectError;

  const errorMessage = (code: string): string => {
    switch (code) {
      case "auth/popup-blocked":
        return t("errorPopupBlocked");
      case "auth/unauthorized-domain":
        return t("errorUnauthorizedDomain");
      case "auth/operation-not-allowed":
      case "auth/configuration-not-found":
        return t("errorProviderDisabled");
      case "auth/invalid-api-key":
      case "auth/api-key-not-valid":
        return t("errorInvalidApiKey");
      case "auth/network-request-failed":
        return t("errorNetwork");
      default:
        return t("errorUnknown", { code });
    }
  };

  // Sin `await` antes de loginWithGoogle: el popup tiene que abrirse dentro del clic.
  const handleGoogle = async () => {
    setErrorCode(null);
    try {
      const user = await loginWithGoogle();
      if (user) router.push("/");
    } catch (err) {
      const code = getAuthErrorCode(err);
      console.error("[login]", code, err);
      if (!SILENT_CODES.has(code)) setErrorCode(code);
    }
  };

  const handleGuest = () => {
    loginAsGuest();
    router.push("/");
  };

  return (
    <div className="login-screen">
      <div className="login-screen__bg-overlay" />
      <div className="login-screen__card">
        <img src="/Logo.png" alt="Logo" width={300} height={90} />
        <h2 className="login-screen__heading">{t("welcome")}</h2>
        <p className="login-screen__sub">{t("subtitle")}</p>
        <div className="login-screen__buttons">
          <button onClick={handleGoogle} className="login-screen__google-btn">
            <img src="/google-icon.svg" alt="Google" width={20} height={20} />
            {t("google")}
          </button>
          <button onClick={handleGuest} className="login-screen__guest-btn">
            {t("guest")}
          </button>
        </div>
        {visibleCode && !SILENT_CODES.has(visibleCode) && (
          <p className="login-screen__error" role="alert">
            {errorMessage(visibleCode)}
          </p>
        )}
      </div>
    </div>
  );
}
