import React, { useState, useEffect } from "react";
import { X, User, Mail, Lock, AlertTriangle, ShieldCheck, ArrowRight, ExternalLink, Copy } from "lucide-react";
import {
  signInWithPopup,
  signInWithRedirect,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  browserPopupRedirectResolver,
} from "firebase/auth";
import { auth, googleAuthProvider, FIREBASE_PROJECT_ID } from "../lib/firebase";

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (message: string) => void;
  onCopyUrl?: () => void;
}

function formatFirebaseAuthError(error: any): { message: string; isUnauthorizedDomain: boolean } {
  const code = error?.code || "";
  const rawMessage = error?.message || "";
  const isUnauthorizedDomain =
    code === "auth/unauthorized-domain" || rawMessage.toLowerCase().includes("unauthorized");

  if (isUnauthorizedDomain) {
    return {
      isUnauthorizedDomain: true,
      message: `This domain (${window.location.hostname}) is not authorized in Firebase Console for project "${FIREBASE_PROJECT_ID}". Add "${window.location.hostname}" under Authentication → Settings → Authorized domains, or sign in with Email & Password.`,
    };
  }
  if (code === "auth/popup-blocked") {
    return {
      isUnauthorizedDomain: false,
      message: "Popup was blocked by the browser. Use 'Redirect Sign-In' or Email & Password below.",
    };
  }
  if (code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request") {
    return {
      isUnauthorizedDomain: false,
      message: "Sign-in window was closed before completing authentication.",
    };
  }
  if (code === "auth/operation-not-allowed") {
    return {
      isUnauthorizedDomain: false,
      message: `This sign-in method is disabled in Firebase Console (${FIREBASE_PROJECT_ID} → Authentication → Sign-in method).`,
    };
  }
  if (code === "auth/invalid-credential" || code === "auth/wrong-password" || code === "auth/user-not-found") {
    return {
      isUnauthorizedDomain: false,
      message: "Invalid email or password. Please check your credentials and try again.",
    };
  }
  if (code === "auth/email-already-in-use") {
    return {
      isUnauthorizedDomain: false,
      message: "An account with this email already exists. Switch to 'Sign In' instead.",
    };
  }
  if (code === "auth/weak-password") {
    return {
      isUnauthorizedDomain: false,
      message: "Password should be at least 6 characters.",
    };
  }
  return {
    isUnauthorizedDomain: false,
    message: rawMessage || "Authentication failed. Please try again.",
  };
}

export default function AuthModal({ isOpen, onClose, onSuccess, onCopyUrl }: AuthModalProps) {
  const [authTab, setAuthTab] = useState<"google" | "email">("google");
  const [emailMode, setEmailMode] = useState<"signin" | "register">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showDomainHelp, setShowDomainHelp] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handlePopupGoogle = async () => {
    setLoading(true);
    setErrorMsg(null);
    setShowDomainHelp(false);
    try {
      await signInWithPopup(auth, googleAuthProvider, browserPopupRedirectResolver);
      onSuccess("Signed in with Google!");
      onClose();
    } catch (error: any) {
      const code = error?.code || "";
      if (code === "auth/popup-blocked" || code === "auth/operation-not-supported-in-this-environment") {
        // Automatically fall back to redirect flow when browser blocks popups
        try {
          sessionStorage.setItem("bu_auth_redirect_pending", "1");
          await signInWithRedirect(auth, googleAuthProvider, browserPopupRedirectResolver);
          return;
        } catch (redirectErr: any) {
          sessionStorage.removeItem("bu_auth_redirect_pending");
          const formatted = formatFirebaseAuthError(redirectErr);
          setErrorMsg(formatted.message);
          setShowDomainHelp(formatted.isUnauthorizedDomain);
        }
      } else {
        const formatted = formatFirebaseAuthError(error);
        setErrorMsg(formatted.message);
        setShowDomainHelp(formatted.isUnauthorizedDomain);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleRedirectGoogle = async () => {
    setLoading(true);
    setErrorMsg(null);
    setShowDomainHelp(false);
    try {
      sessionStorage.setItem("bu_auth_redirect_pending", "1");
      await signInWithRedirect(auth, googleAuthProvider, browserPopupRedirectResolver);
    } catch (error: any) {
      sessionStorage.removeItem("bu_auth_redirect_pending");
      const formatted = formatFirebaseAuthError(error);
      setErrorMsg(formatted.message);
      setShowDomainHelp(formatted.isUnauthorizedDomain);
      setLoading(false);
    }
  };

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg(null);
    setShowDomainHelp(false);
    try {
      if (emailMode === "signin") {
        await signInWithEmailAndPassword(auth, email.trim(), password);
        onSuccess("Signed in successfully!");
      } else {
        await createUserWithEmailAndPassword(auth, email.trim(), password);
        onSuccess("Account created and signed in!");
      }
      onClose();
    } catch (error: any) {
      const formatted = formatFirebaseAuthError(error);
      setErrorMsg(formatted.message);
      setShowDomainHelp(formatted.isUnauthorizedDomain);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4"
    >
      <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full shadow-2xl overflow-hidden animate-fade-in">
        <div className="h-1.5 bg-gradient-to-r from-indigo-500 via-amber-500 to-emerald-500" />

        <div className="p-6 space-y-5">
          {/* Header */}
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-indigo-600 bg-indigo-50 border border-indigo-200 px-2 py-0.5 rounded">
                Cloud SQL Authentication
              </span>
              <h3 className="text-lg font-black text-slate-900 tracking-tight mt-1.5">
                Sign In to Sync Workspace
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Sync Bottom Cup operations &amp; Store Room ledgers across devices and team members.
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
              title="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Auth Method Switcher */}
          <div className="grid grid-cols-2 bg-slate-100 p-1 rounded-xl gap-1 text-xs font-bold">
            <button
              type="button"
              onClick={() => {
                setAuthTab("google");
                setErrorMsg(null);
              }}
              className={`py-2 rounded-lg transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                authTab === "google"
                  ? "bg-white text-slate-900 shadow-2xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <User className="w-3.5 h-3.5 text-indigo-600" />
              <span>Google Sign-In</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthTab("email");
                setErrorMsg(null);
              }}
              className={`py-2 rounded-lg transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                authTab === "email"
                  ? "bg-white text-slate-900 shadow-2xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Mail className="w-3.5 h-3.5 text-emerald-600" />
              <span>Email &amp; Password</span>
            </button>
          </div>

          {/* Error Alert */}
          {errorMsg && (
            <div className="bg-rose-50 border border-rose-200 rounded-xl p-3 text-xs text-rose-900 space-y-2">
              <div className="flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <span className="leading-relaxed">{errorMsg}</span>
              </div>
              {showDomainHelp && (
                <div className="pt-2 border-t border-rose-200/80 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <a
                    href={`https://console.firebase.google.com/project/${FIREBASE_PROJECT_ID}/authentication/settings`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-bold text-indigo-700 hover:underline"
                  >
                    <span>Open Firebase Authorized Domains</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                  {onCopyUrl && (
                    <button
                      type="button"
                      onClick={onCopyUrl}
                      className="inline-flex items-center gap-1 font-mono font-bold text-slate-700 hover:text-slate-950 cursor-pointer"
                    >
                      <Copy className="w-3 h-3" />
                      <span>Copy App URL</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          {authTab === "google" ? (
            <div className="space-y-3">
              <button
                type="button"
                disabled={loading}
                onClick={handlePopupGoogle}
                className="w-full flex items-center justify-center gap-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white font-bold py-3 px-4 rounded-xl shadow-sm transition-all text-xs cursor-pointer"
              >
                <User className="w-4 h-4" />
                <span>{loading ? "Connecting..." : "Continue with Google"}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                disabled={loading}
                onClick={handleRedirectGoogle}
                className="w-full flex items-center justify-center gap-2 bg-slate-50 hover:bg-slate-100 border border-slate-300 disabled:opacity-60 text-slate-800 font-bold py-2.5 px-4 rounded-xl transition-all text-xs cursor-pointer"
              >
                <ExternalLink className="w-3.5 h-3.5 text-slate-500" />
                <span>Sign In via Page Redirect (For Strict Browsers)</span>
              </button>

              <p className="text-[11px] text-slate-500 leading-relaxed text-center pt-1">
                If your browser blocks popups, we automatically switch to Redirect Sign-In. If Google OAuth is blocked in an embedded preview pane, use <strong>Email &amp; Password</strong> or open <code className="font-mono text-slate-700">{window.location.origin}</code> in Chrome/Edge.
              </p>
            </div>
          ) : (
            <form onSubmit={handleEmailAuth} className="space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-700">
                  {emailMode === "signin" ? "Sign in with account" : "Create workspace account"}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setEmailMode(emailMode === "signin" ? "register" : "signin");
                    setErrorMsg(null);
                  }}
                  className="text-indigo-600 hover:underline font-bold cursor-pointer"
                >
                  {emailMode === "signin" ? "Need an account?" : "Already have an account?"}
                </button>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-3" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="manager@bhagwatiudyog.com"
                    className="w-full text-xs pl-9 pr-3 py-2.5 border border-slate-300 rounded-xl bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-900"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-3" />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    className="w-full text-xs pl-9 pr-3 py-2.5 border border-slate-300 rounded-xl bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-900"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white font-bold text-xs rounded-xl transition-all shadow-sm cursor-pointer uppercase tracking-wider"
              >
                {loading
                  ? "Authenticating..."
                  : emailMode === "signin"
                  ? "Sign In with Email"
                  : "Create Account & Sign In"}
              </button>
            </form>
          )}

          {/* Local Mode Footer */}
          <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
              Floor Supervisor local mode remains available
            </span>
            <button
              type="button"
              onClick={onClose}
              className="font-bold text-slate-700 hover:text-slate-950 cursor-pointer"
            >
              Stay Local
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
