import { useEffect, useState, type ReactNode } from "react";
import {
  GoogleAuthProvider,
  getRedirectResult,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User
} from "firebase/auth";
import { auth } from "./firebase";
import { ArrowRight, LogOut, ShieldCheck, Sparkles } from "lucide-react";
import "./auth.css";

type Props = { children: ReactNode };

export default function AuthGate({ children }: Props) {
  const [user, setUser] = useState<User | null>(null);
  const [checking, setChecking] = useState(true);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    void getRedirectResult(auth).catch(cause => {
      if (!active) return;
      const code = (cause as { code?: string })?.code || "";
      const messages: Record<string, string> = {
        "auth/unauthorized-domain": "GitHub Pages domain Firebase Authentication ke Authorized domains mein add karna hoga.",
        "auth/operation-not-allowed": "Ye login provider Firebase Console mein abhi enable nahi hai.",
        "auth/network-request-failed": "Internet connection check karke Google login dobara try karo."
      };
      setError(messages[code] || (cause instanceof Error ? cause.message : "Google redirect login complete nahi ho saka."));
    });
    const unsubscribe = onAuthStateChanged(auth, next => {
    // Keep the local MIRROR X profile name aligned with the signed-in Google account.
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
    setChecking(false);
    });
    return () => { active = false; unsubscribe(); };
  }, []);

  async function login() {
    setBusy("google");
    setError("");
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: "select_account" });
    try {
      await signInWithPopup(auth, provider);
    } catch (cause) {
      const code = (cause as { code?: string })?.code || "";

      // Mobile browsers and embedded webviews can block sign-in popups.
      // Fall back to Google's full-page redirect instead of making login fail.
      if (code === "auth/popup-blocked" || code === "auth/operation-not-supported-in-this-environment") {
        try {
          await signInWithRedirect(auth, provider);
          return;
        } catch (redirectCause) {
          const redirectCode = (redirectCause as { code?: string })?.code || "";
          const redirectMessages: Record<string, string> = {
            "auth/unauthorized-domain": "GitHub Pages domain Firebase Authentication ke Authorized domains mein add karna hoga.",
            "auth/operation-not-allowed": "Ye login provider Firebase Console mein abhi enable nahi hai."
          };
          setError(redirectMessages[redirectCode] || (redirectCause instanceof Error ? redirectCause.message : "Google redirect login nahi ho saka."));
          return;
        }
      }

      const messages: Record<string, string> = {
        "auth/operation-not-allowed": "Ye login provider Firebase Console mein abhi enable nahi hai.",
        "auth/unauthorized-domain": "GitHub Pages domain Firebase Authentication ke Authorized domains mein add karna hoga.",
        "auth/popup-blocked": "Browser ne popup block kar diya. Popup allow karke dobara try karo.",
        "auth/popup-closed-by-user": "Login popup band ho gaya. Dobara try kar sakte ho.",
        "auth/account-exists-with-different-credential": "Is email ka account kisi doosre login provider se pehle se bana hua hai."
      };
      setError(messages[code] || (cause instanceof Error ? cause.message : "Login nahi ho saka. Dobara try karo."));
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
        <button onClick={() => void signOut(auth)} aria-label="Sign out"><LogOut size={15} /> Sign out</button>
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
