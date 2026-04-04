import { useState } from "react";
import {
  signInWithEmailAndPassword,
  signInWithPopup,
  sendPasswordResetEmail,
} from "firebase/auth";
import { auth, googleProvider, appleProvider } from "../lib/firebase";
import { useNavigate } from "react-router-dom";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [resetSent, setResetSent] = useState(false);
  const navigate = useNavigate();

  const handleEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await signInWithEmailAndPassword(auth, email, password);
      navigate("/");
    } catch (err: unknown) {
      const code = (err as { code?: string }).code;
      if (code === "auth/invalid-credential" || code === "auth/wrong-password") {
        setError("Invalid email or password.");
      } else if (code === "auth/user-not-found") {
        setError("No account found. Sign up in the UpSpiral app first.");
      } else if (code === "auth/too-many-requests") {
        setError("Too many attempts. Try again later.");
      } else {
        setError("Something went wrong. Please try again.");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleOAuthSignIn = async (provider: typeof googleProvider | typeof appleProvider, name: string) => {
    setError("");
    try {
      await signInWithPopup(auth, provider);
      navigate("/");
    } catch (err: unknown) {
      console.error(`${name} sign-in error:`, err);
      const firebaseErr = err as { code?: string; message?: string; customData?: Record<string, unknown> };
      const code = firebaseErr.code;
      const message = firebaseErr.message || String(err);
      if (code === "auth/unauthorized-domain") {
        setError(`This domain isn't authorized for ${name} sign-in yet. Try email/password, or use the app.`);
      } else if (code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request") {
        // User closed popup, no error needed
      } else {
        setError(`${name} sign-in failed: ${message}`);
      }
    }
  };

  const handleReset = async () => {
    if (!email) {
      setError("Enter your email first.");
      return;
    }
    try {
      await sendPasswordResetEmail(auth, email);
      setResetSent(true);
    } catch {
      setError("Could not send reset email. Check your email address.");
    }
  };

  return (
    <div className="min-h-[100dvh] flex flex-col items-center justify-center px-5 py-12 relative overflow-auto">
      {/* Decorative spiral background */}
      <div className="absolute inset-0 flex items-center justify-center opacity-[0.04] pointer-events-none">
        <img src="/assets/logo-icon.svg" alt="" className="w-[360px] h-[360px]" />
      </div>

      <div className="w-full max-w-[380px] relative z-10">
        {/* Logo + header */}
        <div className="text-center mb-5">
          <img src="/assets/logo-horizontal.svg" alt="UpSpiral" className="h-8 mx-auto mb-4" />
          <h1 className="text-xl font-semibold text-white">Welcome back</h1>
          <p className="text-text-secondary text-sm mt-0.5">Sign in to your UpSpiral account</p>
        </div>

        {/* Card */}
        <div className="bg-surface-strong backdrop-blur-sm rounded-2xl border border-white/15 p-5">
          {error && (
            <div className="bg-error/15 text-error text-sm rounded-lg p-2.5 mb-3 border border-error/20">
              {error}
            </div>
          )}
          {resetSent && (
            <div className="bg-success/15 text-success text-sm rounded-lg p-2.5 mb-3 border border-success/20">
              Password reset email sent! Check your inbox.
            </div>
          )}

          <form onSubmit={handleEmail} className="space-y-3">
            <div>
              <label className="block text-sm font-medium text-white mb-1">Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-white/15 bg-surface text-white placeholder:text-text-disabled focus:outline-none focus:ring-2 focus:ring-accent/40 focus:border-accent/40 transition"
                placeholder="you@example.com"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-white mb-1">Password</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-white/15 bg-surface text-white placeholder:text-text-disabled focus:outline-none focus:ring-2 focus:ring-accent/40 focus:border-accent/40 transition"
                placeholder="Your password"
                required
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 rounded-xl bg-accent text-primary-deep font-semibold hover:bg-accent-light transition disabled:opacity-50 cursor-pointer"
            >
              {loading ? "Signing in..." : "Sign in"}
            </button>
          </form>

          <div className="mt-2 text-center">
            <button
              onClick={handleReset}
              className="text-sm text-accent hover:text-accent-light transition cursor-pointer"
            >
              Forgot password?
            </button>
          </div>

          <div className="relative my-4">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-white/15" />
            </div>
            <div className="relative flex justify-center text-sm">
              <span className="px-3 bg-surface-strong text-text-muted">or</span>
            </div>
          </div>

          <div className="space-y-2.5">
            <button
              onClick={() => handleOAuthSignIn(googleProvider, "Google")}
              className="w-full py-2.5 rounded-xl border border-white/15 bg-surface hover:bg-surface-hover text-white font-medium relative flex items-center justify-center transition cursor-pointer"
            >
              <span className="absolute left-4 flex items-center">
                <svg width="18" height="18" viewBox="0 0 24 24">
                  <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" fill="#4285F4" />
                  <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
                  <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
                  <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
                </svg>
              </span>
              Continue with Google
            </button>

            <button
              onClick={() => handleOAuthSignIn(appleProvider, "Apple")}
              className="w-full py-2.5 rounded-xl border border-white/15 bg-surface hover:bg-surface-hover text-white font-medium relative flex items-center justify-center transition cursor-pointer"
            >
              <span className="absolute left-4 flex items-center">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="white">
                  <path d="M17.05 20.28c-.98.95-2.05.88-3.08.4-1.09-.5-2.08-.48-3.24 0-1.44.62-2.2.44-3.06-.4C2.79 15.25 3.51 7.59 9.05 7.31c1.35.07 2.29.74 3.08.8 1.18-.24 2.31-.93 3.57-.84 1.51.12 2.65.72 3.4 1.8-3.12 1.87-2.38 5.98.48 7.13-.57 1.5-1.31 2.99-2.54 4.09zM12.03 7.25c-.15-2.23 1.66-4.07 3.74-4.25.29 2.58-2.34 4.5-3.74 4.25z" />
                </svg>
              </span>
              Continue with Apple
            </button>
          </div>

          <p className="text-center text-sm text-text-muted mt-4">
            Don't have an account?{" "}
            <a
              href="https://upspiralwellness.com/download"
              className="text-accent font-medium hover:text-accent-light transition"
            >
              Download the app
            </a>
          </p>
        </div>
      </div>
    </div>
  );
}
