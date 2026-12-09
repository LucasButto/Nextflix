"use client";
import {
  createContext,
  useContext,
  useState,
  useEffect,
  ReactNode,
} from "react";
import {
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  signOut,
  onAuthStateChanged,
  User,
} from "firebase/auth";
import { auth } from "@/firebase/config";

// ─── Cookie helpers ───────────────────────────────────────────────────────────
// El middleware de Next.js no puede acceder al SDK de Firebase (Edge Runtime),
// así que usamos una cookie liviana como señal de autenticación.
// La seguridad real de los datos sigue siendo responsabilidad de Firestore Rules.

const AUTH_COOKIE = "nextflix_auth";
const COOKIE_MAX_AGE = 60 * 60 * 24 * 7; // 7 días

function setAuthCookie() {
  document.cookie = `${AUTH_COOKIE}=1; path=/; max-age=${COOKIE_MAX_AGE}; SameSite=Lax`;
}

function clearAuthCookie() {
  document.cookie = `${AUTH_COOKIE}=; path=/; max-age=0; SameSite=Lax`;
}

// ─── Types ────────────────────────────────────────────────────────────────────

interface UserData {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
}

interface AuthContextType {
  user: UserData | null;
  loading: boolean;
  isGuest: boolean;
  isLoggedIn: boolean;
  isAuthenticated: boolean;
  /** Resuelve con el usuario, o con null si se pasó al respaldo con redirect. */
  loginWithGoogle: () => Promise<User | null>;
  /** Código de error de Firebase al volver de un signInWithRedirect fallido. */
  redirectError: string | null;
  loginAsGuest: () => void;
  logout: () => Promise<void>;
}

// ─── Context ──────────────────────────────────────────────────────────────────

const AuthContext = createContext<AuthContextType | null>(null);

function getInitialGuest(): boolean {
  if (typeof window === "undefined") return false;
  return localStorage.getItem("fw_guest") === "true";
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserData | null>(null);
  const [loading, setLoading] = useState(true);
  const [isGuest, setIsGuest] = useState<boolean>(getInitialGuest);
  const [redirectError, setRedirectError] = useState<string | null>(null);

  // Si se usó el respaldo con redirect, al volver a la app Firebase completa
  // el login acá; onAuthStateChanged recibe la sesión. Solo capturamos errores.
  useEffect(() => {
    getRedirectResult(auth).catch((err: unknown) => {
      const code = getAuthErrorCode(err);
      console.error("[login] redirect", code, err);
      setRedirectError(code);
    });
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      if (firebaseUser) {
        setUser({
          uid: firebaseUser.uid,
          email: firebaseUser.email,
          displayName: firebaseUser.displayName,
          photoURL: firebaseUser.photoURL,
        });
        setIsGuest(false);
        localStorage.removeItem("fw_guest");
        setAuthCookie();
      } else {
        setUser(null);
        // Solo limpiar la cookie si tampoco es guest
        if (!localStorage.getItem("fw_guest")) {
          clearAuthCookie();
        }
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  // IMPORTANTE: signInWithPopup tiene que llamarse sin ningún `await` antes,
  // dentro del mismo clic del usuario; si no, el navegador bloquea la ventana.
  // Por eso `firebase/auth` y `auth` se importan estáticamente (ya están listos).
  const loginWithGoogle = async (): Promise<User | null> => {
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: "select_account" });
    try {
      const result = await signInWithPopup(auth, provider);
      // onAuthStateChanged se encarga de setear la cookie
      return result.user;
    } catch (err) {
      if (getAuthErrorCode(err) === "auth/popup-blocked") {
        // Respaldo: login en la misma pestaña. Al volver, getRedirectResult
        // y onAuthStateChanged detectan la sesión.
        await signInWithRedirect(auth, provider);
        return null;
      }
      throw err;
    }
  };

  const loginAsGuest = () => {
    setIsGuest(true);
    setUser(null);
    localStorage.setItem("fw_guest", "true");
    // No se setea la cookie → el middleware bloquea /tu-lista para invitados
  };

  const logout = async () => {
    try {
      await signOut(auth);
    } catch {}
    setUser(null);
    setIsGuest(false);
    localStorage.removeItem("fw_guest");
    localStorage.removeItem("fw_watchlist");
    clearAuthCookie();
  };

  const isLoggedIn = !!user;
  const isAuthenticated = isLoggedIn || isGuest;

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isGuest,
        isLoggedIn,
        isAuthenticated,
        loginWithGoogle,
        redirectError,
        loginAsGuest,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function getAuthErrorCode(err: unknown): string {
  if (err && typeof err === "object" && "code" in err) {
    return String((err as { code: unknown }).code);
  }
  return "unknown";
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}

export default AuthContext;
