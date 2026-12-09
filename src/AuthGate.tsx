import { useEffect, useState, type ReactNode } from "react";
import { Capacitor } from "@capacitor/core";
import {
  GoogleAuthProvider,
  getRedirectResult,
  onAuthStateChanged,
  signInWithCredential,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User
} from "firebase/auth";
import { FirebaseAuthentication } from "@capacitor-firebase/authentication";
import { auth } from "./firebase";
import { ArrowRight, LogOut, ShieldCheck, Sparkles } from "lucide-react";
import "./auth.css";

type Props = { children: ReactNode };

function errorMessage(cause: unknown) {
  const code = (cause as { code?: string })?.code || "";
  const messages: Record<string, string> = {
    "auth/unauthorized-domain": "GitHub Pages domain Firebase Authentication ke Authorized domains mein add karna hoga.",
    "auth/operation-not-allowed": "Firebase Console mein Google sign-in enable karo.",
    "auth/network-request-failed": "Internet connection check karke dobara try karo.",
    "CREDENTIAL_NOT_AVAILABLE": "Google account credential nahi mila. Phone par Google Play Services update karke dobara try karo.",
    "SIGN_IN_CANCELED": "Google login cancel ho gaya."
  };
  return messages[code] || (cause instanceof Error ? cause.message : "Google login nahi ho saka. Dobara try karo.");
}

export default function AuthGate({ children }: Props) {
  const [user, setUser] = useState<User | null>(null);
  const [checking, setChecking] = useState(true);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    const native = Capacitor.isNativePlatform();
    let nativeReady = !native;

    const unsubscribe = onAuthStateChanged(auth, next => {
      if (!active) return;
      if (next?.displayName) {
        try {
          const key = "mirror-x-v1";
          const saved = JSON.parse(localStorage.getItem(key) || "{}");
          saved.name = next.displayName;
          if (Array.isArray(saved.twins)) {
            const activeId = saved.twins.find((twin: { id?: string }) => twin.id === saved.activeTwin)?.id
              || saved.twins[0]?.id;
            saved.twins = saved.twins.map((twin: { id?: string; name?: string }) => ({
              ...twin,
              name: twin.id === activeId ? next.displayName : twin.name
            }));
          }
          localStorage.setItem(key, JSON.stringify(saved));
        } catch {
          // Sign-in still works if local profile storage is unavailable.
        }
      }
      setUser(next);
      if (nativeReady) setChecking(false);
    });

    if (native) {
      void (async () => {
        try {
          const current = await FirebaseAuthentication.getCurrentUser();
          if (current.user) {
            const tokenResult = await FirebaseAuthentication.getIdToken();
            await signInWithCredential(auth, GoogleAuthProvider.credential(tokenResult.token));
          }
        } catch (cause) {
          if (active) setError(errorMessage(cause));
        } finally {
          nativeReady = true;
          if (active) setChecking(false);
        }
      })();
    } else {
      void getRedirectResult(auth).catch(cause => {
        if (active) setError(errorMessage(cause));
      }).finally(() => {
        if (active) setChecking(false);
      });
    }

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  async function login() {
    setBusy("google");
    setError("");
    const native = Capacitor.isNativePlatform();
    try {
      if (native) {
        await FirebaseAuthentication.signInWithGoogle();
        const tokenResult = await FirebaseAuthentication.getIdToken();
        await signInWithCredential(auth, GoogleAuthProvider.credential(tokenResult.token));
      } else {
        const provider = new GoogleAuthProvider();
        provider.setCustomParameters({ prompt: "select_account" });
        try {
          await signInWithPopup(auth, provider);
        } catch (cause) {
          const code = (cause as { code?: string })?.code || "";
          if (code === "auth/popup-blocked" || code === "auth/operation-not-supported-in-this-environment") {
            await signInWithRedirect(auth, provider);
            return;
          }
          throw cause;
        }
      }
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setBusy("");
    }
  }

  async function logout() {
    setBusy("logout");
    setError("");
    try {
      if (Capacitor.isNativePlatform()) await FirebaseAuthentication.signOut();
      await signOut(auth);
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setBusy("");
    }
  }

  if (checking) {
    return <div className="mx-auth-loading"><div className="mx-auth-orb" /><span>MIRROR X is preparing your universe…</span></div>;
  }

  if (user) {
    return <>
      <div className="mx-account-bar">
        <span className="mx-account-label"><ShieldCheck size={15} /> Signed in · {user.displayName || user.email || "MIRROR X member"}</span>
        <button onClick={() => void logout()} aria-label="Sign out" disabled={!!busy}><LogOut size={15} /> Sign out</button>
      </div>
      {children}
    </>;
  }

  return (
    <main className="mx-auth-screen">
      <div className="mx-auth-glow mx-auth-glow-one" />
      <div className="mx-auth-glow mx-auth-glow-two" />
      <section className="mx-auth-card">
        <div className="mx-auth-mark"><Sparkles size={26} /></div>
        <div className="mx-auth-kicker">YOUR DIGITAL UNIVERSE</div>
        <h1>Meet the other<br /><em>version of you.</em></h1>
        <p className="mx-auth-copy">Sign in to enter MIRROR X. Your existing twin data remains stored on this device.</p>
        <div className="mx-auth-actions">
          <button className="mx-login-btn mx-google" onClick={() => void login()} disabled={!!busy}>
            <span className="mx-google-g">G</span>{busy === "google" ? "Connecting…" : "Continue with Google"}<ArrowRight size={17} />
          </button>
        </div>
        {error && <p className="mx-auth-error" role="alert">{error}</p>}
        <div className="mx-auth-foot"><ShieldCheck size={14} /> Secure sign-in handled by Firebase Authentication</div>
        <p className="mx-auth-note">Only Google sign-in is enabled for this MIRROR X setup.</p>
      </section>
    </main>
  );
}
