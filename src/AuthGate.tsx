import { useEffect, useState, type ReactNode } from "react";
import {
  FacebookAuthProvider,
  GithubAuthProvider,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User
} from "firebase/auth";
import { auth } from "./firebase";
import { ArrowRight, Facebook, Github, Instagram, LogOut, ShieldCheck, Sparkles } from "lucide-react";
import "./auth.css";

type Props = { children: ReactNode };

export default function AuthGate({ children }: Props) {
  const [user, setUser] = useState<User | null>(null);
  const [checking, setChecking] = useState(true);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  useEffect(() => onAuthStateChanged(auth, next => {
    setUser(next);
    setChecking(false);
  }), []);

  async function login(providerName: "google" | "facebook" | "github") {
    setBusy(providerName);
    setError("");
    try {
      const provider = providerName === "google"
        ? new GoogleAuthProvider()
        : providerName === "facebook"
          ? new FacebookAuthProvider()
          : new GithubAuthProvider();
      if (providerName === "google") provider.setCustomParameters({ prompt: "select_account" });
      if (providerName === "facebook") provider.addScope("email");
      if (providerName === "github") provider.addScope("user:email");
      await signInWithPopup(auth, provider);
    } catch (cause) {
      const code = (cause as { code?: string })?.code || "";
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
          <button className="mx-login-btn mx-google" onClick={() => void login("google")} disabled={!!busy}>
            <span className="mx-google-g">G</span>{busy === "google" ? "Connecting…" : "Continue with Google"}<ArrowRight size={17} />
          </button>
          <button className="mx-login-btn" onClick={() => void login("facebook")} disabled={!!busy}>
            <Facebook size={18} />{busy === "facebook" ? "Connecting…" : "Continue with Facebook"}<ArrowRight size={17} />
          </button>
          <button className="mx-login-btn" onClick={() => void login("github")} disabled={!!busy}>
            <Github size={18} />{busy === "github" ? "Connecting…" : "Continue with GitHub"}<ArrowRight size={17} />
          </button>
          <button className="mx-login-btn mx-disabled" disabled title="Instagram sign-in is not supported by Firebase Authentication as a built-in provider">
            <Instagram size={18} />Instagram login <span className="mx-coming">Not available</span>
          </button>
        </div>
        {error && <p className="mx-auth-error" role="alert">{error}</p>}
        <div className="mx-auth-foot"><ShieldCheck size={14} /> Secure sign-in handled by Firebase Authentication</div>
        <p className="mx-auth-note">Google, Facebook and GitHub must be enabled in Firebase Console first. Instagram needs a separate Meta OAuth integration and is not included in this Firebase login setup.</p>
      </section>
    </main>
  );
}
