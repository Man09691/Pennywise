import { memo, useEffect, useRef, useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import {
  Sun,
  Moon,
  AlertCircle,
  ArrowRight,
  ArrowLeftRight,
  WalletCards,
  ShieldCheck,
} from "lucide-react";
import { GoogleLogin } from "@react-oauth/google";
import { googleLoginUser, loginUser } from "../../services/authService";
import { apiRequest } from "../../services/api";
import { useTheme } from "../../context/ThemeContext";

const AUTH_SCOPED_STYLES = `
  .pw-auth-page {
    min-height: 100vh;
    height: 100dvh;
    width: 100%;
    max-width: 100%;
    overflow: hidden;
    background-color: var(--color-bg);
    color: var(--color-text);
    display: flex;
    flex-direction: column;
    padding: 20px 24px;
  }

  .pw-auth-page *,
  .pw-auth-page *::before,
  .pw-auth-page *::after {
    box-sizing: border-box;
  }

  .pw-auth-topbar {
    width: 100%;
    max-width: 1000px;
    margin: 0 auto;
    height: 40px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-shrink: 0;
  }

  .pw-auth-brand {
    display: inline-flex;
    align-items: center;
    gap: 10px;
    font-family: var(--font-heading);
    font-size: 18px;
    font-weight: 600;
    color: var(--color-text);
  }

  .pw-auth-logo {
    width: 34px;
    height: 34px;
    border-radius: 10px;
    background-color: var(--color-primary);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }

  .pw-auth-theme-btn {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    height: 36px;
    padding: 0 12px;
    border: 1px solid var(--color-border);
    border-radius: 10px;
    background-color: var(--color-surface);
    color: var(--color-text);
    font-family: var(--font-sans);
    font-size: 13px;
    font-weight: 600;
    cursor: pointer;
  }

  .pw-auth-theme-btn:hover {
    background-color: var(--color-surface-hover);
    border-color: var(--color-border-strong);
  }

  .pw-auth-shell {
    flex: 1;
    min-height: 0;
    width: 100%;
    max-width: 1000px;
    margin: 0 auto;
    display: grid;
    grid-template-columns: minmax(0, 1fr) 420px;
    gap: 48px;
    align-items: stretch;
  }

  .pw-auth-left-slot {
    display: flex;
    align-items: center;
    min-height: 0;
    min-width: 0;
    height: 100%;
  }

  .pw-auth-right-slot {
    display: flex;
    align-items: center;
    justify-content: center;
    min-height: 0;
    min-width: 0;
    height: 100%;
    overflow: hidden;
  }

  .pw-auth-left {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 14px;
    min-width: 0;
    width: 100%;
  }

  .pw-auth-eyebrow {
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.12em;
    text-transform: uppercase;
    color: var(--color-primary);
  }

  .pw-auth-heading {
    margin: 0;
    font-family: var(--font-heading);
    font-size: clamp(24px, 2.7vw, 34px);
    font-weight: 600;
    line-height: 1.2;
    letter-spacing: -0.025em;
    color: var(--color-text);
    max-width: 460px;
  }

  .pw-auth-lead {
    margin: 0;
    font-size: 15px;
    line-height: 1.55;
    color: var(--color-text-muted);
    max-width: 440px;
  }

  .pw-auth-points {
    list-style: none;
    margin: 6px 0 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 10px;
    width: 100%;
    max-width: 440px;
  }

  .pw-auth-point {
    display: flex;
    align-items: center;
    gap: 12px;
    font-size: 14px;
    font-weight: 500;
    color: var(--color-text);
  }

  .pw-auth-point-icon {
    width: 30px;
    height: 30px;
    border-radius: 8px;
    background-color: var(--color-primary-soft);
    color: var(--color-primary);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }

  .pw-auth-card {
    width: 100%;
    max-height: 100%;
    overflow-y: auto;
    min-width: 0;
    background-color: var(--color-surface);
    border: 1px solid var(--color-border);
    border-radius: 16px;
    box-shadow: var(--shadow-card);
    padding: 20px;
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .pw-auth-tabs {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 4px;
    padding: 4px;
    border-radius: 10px;
    background-color: var(--color-surface-subtle);
    border: 1px solid var(--color-border);
    flex-shrink: 0;
  }

  .pw-auth-tab {
    height: 34px;
    padding: 0 12px;
    border: none;
    border-radius: 8px;
    background-color: transparent;
    color: var(--color-text-muted);
    font-family: var(--font-sans);
    font-size: 13px;
    font-weight: 600;
    cursor: pointer;
  }

  .pw-auth-tab.active {
    background-color: var(--color-surface);
    color: var(--color-text);
    box-shadow: var(--shadow-card);
  }

  .pw-auth-form-block {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .pw-auth-form-header h2 {
    margin: 0 0 2px;
    font-family: var(--font-heading);
    font-size: 19px;
    font-weight: 600;
    letter-spacing: -0.02em;
    color: var(--color-text);
  }

  .pw-auth-form-header p {
    margin: 0;
    font-size: 13px;
    color: var(--color-text-muted);
  }

  .pw-auth-alert {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 9px 12px;
    border-radius: 10px;
    font-size: 13px;
    font-weight: 500;
    line-height: 1.35;
  }

  .pw-auth-alert.error {
    border: 1px solid var(--color-danger);
    background-color: var(--color-danger-soft);
    color: var(--color-danger);
  }

  .pw-auth-alert.info {
    border: 1px solid var(--color-border);
    background-color: var(--color-surface-subtle);
    color: var(--color-text-muted);
  }

  .pw-auth-form {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .pw-auth-field {
    display: flex;
    flex-direction: column;
    align-items: stretch;
    gap: 4px;
    position: static;
  }

  .pw-auth-field label {
    display: block;
    position: static;
    margin: 0;
    padding: 0;
    border: none;
    background: transparent;
    font-size: 13px;
    font-weight: 600;
    line-height: 1.3;
    color: var(--color-text);
  }

  .pw-auth-field input {
    display: block;
    position: static;
    width: 100%;
    height: 40px;
    padding: 0 12px;
    border: 1px solid var(--color-border);
    border-radius: 10px;
    background-color: var(--color-surface);
    color: var(--color-text);
    font-family: var(--font-sans);
    font-size: 14px;
    line-height: 1.4;
    outline: none;
  }

  .pw-auth-field input::placeholder {
    color: var(--color-text-muted);
  }

  .pw-auth-field input:focus {
    border-color: var(--color-primary);
    box-shadow: 0 0 0 3px var(--color-primary-ring);
  }

  .pw-auth-submit {
    width: 100%;
    height: 42px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    padding: 0 16px;
    border: 1px solid var(--color-primary);
    border-radius: 10px;
    background-color: var(--color-primary);
    color: var(--color-primary-contrast);
    font-family: var(--font-sans);
    font-size: 14px;
    font-weight: 600;
    line-height: 1;
    cursor: pointer;
  }

  .pw-auth-submit:hover:not(:disabled) {
    background-color: var(--color-primary-hover);
    border-color: var(--color-primary-hover);
  }

  .pw-auth-submit:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }

  .pw-auth-divider {
    display: flex;
    align-items: center;
    gap: 12px;
    color: var(--color-text-muted);
    font-size: 12px;
    font-weight: 500;
  }

  .pw-auth-divider::before,
  .pw-auth-divider::after {
    content: "";
    flex: 1;
    height: 1px;
    background-color: var(--color-border);
  }

  .pw-auth-google-btn {
    width: 100%;
    height: 42px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 10px;
    padding: 0 16px;
    border: 1px solid var(--color-border);
    border-radius: 10px;
    background-color: var(--color-surface);
    color: var(--color-text);
    font-family: var(--font-sans);
    font-size: 14px;
    font-weight: 600;
    line-height: 1;
    cursor: pointer;
  }

  .pw-auth-google-btn:hover:not(:disabled) {
    background-color: var(--color-surface-hover);
    border-color: var(--color-border-strong);
  }

  .pw-auth-google-btn:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }

  .pw-auth-google-slot {
    width: 100%;
    display: flex;
    justify-content: center;
    align-items: center;
    min-height: 42px;
  }

  .pw-auth-google-slot.is-loading {
    opacity: 0.6;
    pointer-events: none;
  }

  .pw-auth-switch {
    margin: 0;
    text-align: center;
    font-size: 13px;
    color: var(--color-text-muted);
  }

  .pw-auth-switch-btn {
    border: none;
    background: transparent;
    color: var(--color-primary);
    font-family: var(--font-sans);
    font-size: 13px;
    font-weight: 600;
    cursor: pointer;
    padding: 0;
  }

  .pw-auth-switch-btn:hover {
    text-decoration: underline;
  }

  @media (max-width: 860px) {
    .pw-auth-page {
      height: auto;
      min-height: 100vh;
      min-height: 100dvh;
      overflow-y: auto;
      overflow-x: clip;
      padding: 0 16px 24px;
    }

    .pw-auth-topbar {
      position: sticky;
      top: 0;
      z-index: 10;
      height: auto;
      padding: 14px 0;
      background-color: var(--color-bg);
    }

    .pw-auth-shell {
      grid-template-columns: 1fr;
      max-width: 460px;
      gap: 20px;
      padding: 8px 0 0;
      align-items: start;
    }

    .pw-auth-left-slot,
    .pw-auth-right-slot {
      height: auto;
      overflow: visible;
    }

    .pw-auth-heading {
      font-size: 25px;
    }

    .pw-auth-card {
      max-height: none;
      overflow: visible;
      padding: 20px;
    }
  }
`;

const AuthStyles = memo(function AuthStyles() {
  return <style>{AUTH_SCOPED_STYLES}</style>;
});

const GoogleLogo = memo(function GoogleLogo() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
    >
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47a5.53 5.53 0 0 1-2.4 3.63v3.01h3.88c2.27-2.09 3.54-5.17 3.54-8.88Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.07 7.94-2.91l-3.88-3.01c-1.07.72-2.44 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.27v3.11A12 12 0 0 0 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.28A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.56.38-2.28V6.61H1.27A12 12 0 0 0 0 12c0 1.94.46 3.77 1.27 5.39l4.01-3.11Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.77c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.27 6.61l4.01 3.11C6.23 6.88 8.88 4.77 12 4.77Z"
      />
    </svg>
  );
});

const AuthEditorial = memo(function AuthEditorial() {
  return (
    <section className="pw-auth-left" aria-label="About Pennywise">
      <span className="pw-auth-eyebrow">PERSONAL LEDGER</span>
      <h1 className="pw-auth-heading">
        Calm clarity for your everyday&nbsp;finances.
      </h1>
      <p className="pw-auth-lead">
        Track daily spending, plan monthly budgets, and review bank statements
        in one quiet workspace.
      </p>

      <ul className="pw-auth-points">
        <li className="pw-auth-point">
          <span className="pw-auth-point-icon" aria-hidden="true">
            <ArrowLeftRight size={16} />
          </span>
          <span>Track income and expenses</span>
        </li>
        <li className="pw-auth-point">
          <span className="pw-auth-point-icon" aria-hidden="true">
            <WalletCards size={16} />
          </span>
          <span>Monthly budgets</span>
        </li>
        <li className="pw-auth-point">
          <span className="pw-auth-point-icon" aria-hidden="true">
            <ShieldCheck size={16} />
          </span>
          <span>Private and secure</span>
        </li>
      </ul>
    </section>
  );
});

function Auth() {
  const navigate = useNavigate();
  const location = useLocation();
  const { resolvedTheme, toggleTheme } = useTheme();

  const [isSignUp, setIsSignUp] = useState(location.pathname === "/signup");

  const [loginData, setLoginData] = useState({
    email: "",
    password: "",
  });

  const [signupData, setSignupData] = useState({
    name: "",
    email: "",
    password: "",
    confirmPassword: "",
  });

  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const googleClientId = String(
    import.meta.env.VITE_GOOGLE_CLIENT_ID || "",
  ).trim();
  const isGoogleConfigured =
    Boolean(googleClientId) && !googleClientId.includes("PASTE_");

  const cardRef = useRef(null);
  const loginEmailRef = useRef(null);
  const signupNameRef = useRef(null);

  const isDark = resolvedTheme === "dark";

  useEffect(() => {
    if (cardRef.current) {
      cardRef.current.scrollTop = 0;
    }
    if (isSignUp) {
      signupNameRef.current?.focus({ preventScroll: true });
    } else {
      loginEmailRef.current?.focus({ preventScroll: true });
    }
  }, [isSignUp]);

  async function handleLogin(event) {
    event.preventDefault();

    if (loading) {
      return;
    }

    setError("");
    setLoading(true);

    try {
      const data = await loginUser(loginData.email, loginData.password);

      localStorage.setItem("token", data.token);
      if (data.user) {
        localStorage.setItem("user", JSON.stringify(data.user));
      }

      navigate("/dashboard", { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleSignup(event) {
    event.preventDefault();

    if (loading) {
      return;
    }

    setError("");

    if (
      !signupData.name.trim() ||
      !signupData.email.trim() ||
      !signupData.password
    ) {
      setError("All fields are required.");
      return;
    }

    if (signupData.password !== signupData.confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    if (signupData.password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }

    setLoading(true);

    try {
      const data = await apiRequest("/auth/signup", {
        method: "POST",
        body: JSON.stringify({
          name: signupData.name.trim(),
          email: signupData.email.trim(),
          password: signupData.password,
        }),
      });

      localStorage.setItem("token", data.token);
      if (data.user) {
        localStorage.setItem("user", JSON.stringify(data.user));
      }

      navigate("/dashboard", { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  function handleLoginChange(event) {
    const { name, value } = event.target;
    setLoginData((prev) => ({
      ...prev,
      [name]: value,
    }));
  }

  function handleSignupChange(event) {
    const { name, value } = event.target;
    setSignupData((prev) => ({
      ...prev,
      [name]: value,
    }));
  }

  function switchMode(mode) {
    const nextIsSignUp = mode === "signup";
    if (nextIsSignUp === isSignUp) {
      return;
    }

    setError("");

    if (nextIsSignUp) {
      setLoginData({ email: "", password: "" });
    } else {
      setSignupData({
        name: "",
        email: "",
        password: "",
        confirmPassword: "",
      });
    }

    if (cardRef.current) {
      cardRef.current.scrollTop = 0;
    }

    setIsSignUp(nextIsSignUp);
  }

  async function handleGoogleSuccess(credentialResponse) {
    if (loading) {
      return;
    }

    const credential = credentialResponse?.credential;
    if (!credential) {
      setError("Google login failed. Please try again.");
      return;
    }

    setError("");
    setLoading(true);

    try {
      await googleLoginUser(credential);
      navigate("/dashboard", { replace: true });
    } catch (err) {
      setError(err?.message || "Google login failed. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  function handleGoogleError() {
    setError("Google login failed. Please try again.");
  }

  function handleGoogleUnconfigured() {
    setError("Google login is not configured.");
  }

  function renderGoogleAuthButton() {
    if (!isGoogleConfigured) {
      return (
        <button
          type="button"
          className="pw-auth-google-btn"
          onClick={handleGoogleUnconfigured}
          disabled={loading}
        >
          <GoogleLogo />
          <span>Continue with Google</span>
        </button>
      );
    }

    return (
      <div className={`pw-auth-google-slot${loading ? " is-loading" : ""}`}>
        <GoogleLogin
          onSuccess={handleGoogleSuccess}
          onError={handleGoogleError}
          theme={isDark ? "filled_black" : "outline"}
          text="continue_with"
          size="large"
          shape="pill"
        />
      </div>
    );
  }

  return (
    <div className="pw-auth-page">
      <AuthStyles />

      <header className="pw-auth-topbar">
        <div className="pw-auth-brand">
          <div className="pw-auth-logo" aria-hidden="true">
            <img src="/favicon.svg" alt="" width="20" height="20" />
          </div>
          <span>Pennywise</span>
        </div>

        <button
          type="button"
          className="pw-auth-theme-btn"
          onClick={toggleTheme}
          aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
          title={isDark ? "Switch to light mode" : "Switch to dark mode"}
        >
          {isDark ? <Sun size={16} /> : <Moon size={16} />}
          <span>{isDark ? "Light" : "Dark"}</span>
        </button>
      </header>

      <main className="pw-auth-shell">
        <div className="pw-auth-left-slot">
          <AuthEditorial />
        </div>

        <div className="pw-auth-right-slot">
          <section
            ref={cardRef}
            className="pw-auth-card"
            aria-label="Authentication"
          >
            <div className="pw-auth-tabs" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={!isSignUp}
                className={`pw-auth-tab${!isSignUp ? " active" : ""}`}
                onClick={() => switchMode("login")}
              >
                Sign In
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={isSignUp}
                className={`pw-auth-tab${isSignUp ? " active" : ""}`}
                onClick={() => switchMode("signup")}
              >
                Create Account
              </button>
            </div>

            {!isSignUp ? (
              <div key="signin" className="pw-auth-form-block">
                <div className="pw-auth-form-header">
                  <h2>Welcome back</h2>
                  <p>Sign in to continue to your Pennywise dashboard.</p>
                </div>

                {error && (
                  <div className="pw-auth-alert error" role="alert">
                    <AlertCircle size={16} />
                    <span>{error}</span>
                  </div>
                )}

                <form onSubmit={handleLogin} className="pw-auth-form">
                  <div className="pw-auth-field">
                    <label htmlFor="login-email">Email address</label>
                    <input
                      ref={loginEmailRef}
                      id="login-email"
                      type="email"
                      name="email"
                      value={loginData.email}
                      onChange={handleLoginChange}
                      placeholder="you@example.com"
                      autoComplete="email"
                      required
                    />
                  </div>

                  <div className="pw-auth-field">
                    <label htmlFor="login-password">Password</label>
                    <input
                      id="login-password"
                      type="password"
                      name="password"
                      value={loginData.password}
                      onChange={handleLoginChange}
                      placeholder="Enter your password"
                      autoComplete="current-password"
                      required
                    />
                  </div>

                  <button
                    type="submit"
                    className="pw-auth-submit"
                    disabled={loading}
                  >
                    <span>{loading ? "Signing In..." : "Sign In"}</span>
                    {!loading && <ArrowRight size={16} />}
                  </button>
                </form>

                <div className="pw-auth-divider">
                  <span>or continue with</span>
                </div>

                {renderGoogleAuthButton()}

                <p className="pw-auth-switch">
                  New to Pennywise?{" "}
                  <button
                    type="button"
                    className="pw-auth-switch-btn"
                    onClick={() => switchMode("signup")}
                  >
                    Create an account
                  </button>
                </p>
              </div>
            ) : (
              <div key="signup" className="pw-auth-form-block">
                <div className="pw-auth-form-header">
                  <h2>Create your account</h2>
                  <p>Start tracking your spending and monthly budgets.</p>
                </div>

                {error && (
                  <div className="pw-auth-alert error" role="alert">
                    <AlertCircle size={16} />
                    <span>{error}</span>
                  </div>
                )}

                <form onSubmit={handleSignup} className="pw-auth-form">
                  <div className="pw-auth-field">
                    <label htmlFor="signup-name">Full name</label>
                    <input
                      ref={signupNameRef}
                      id="signup-name"
                      type="text"
                      name="name"
                      value={signupData.name}
                      onChange={handleSignupChange}
                      placeholder="Alex Morgan"
                      autoComplete="name"
                      required
                    />
                  </div>

                  <div className="pw-auth-field">
                    <label htmlFor="signup-email">Email address</label>
                    <input
                      id="signup-email"
                      type="email"
                      name="email"
                      value={signupData.email}
                      onChange={handleSignupChange}
                      placeholder="you@example.com"
                      autoComplete="email"
                      required
                    />
                  </div>

                  <div className="pw-auth-field">
                    <label htmlFor="signup-password">Password</label>
                    <input
                      id="signup-password"
                      type="password"
                      name="password"
                      value={signupData.password}
                      onChange={handleSignupChange}
                      placeholder="At least 6 characters"
                      autoComplete="new-password"
                      required
                    />
                  </div>

                  <div className="pw-auth-field">
                    <label htmlFor="signup-confirm">Confirm password</label>
                    <input
                      id="signup-confirm"
                      type="password"
                      name="confirmPassword"
                      value={signupData.confirmPassword}
                      onChange={handleSignupChange}
                      placeholder="Repeat your password"
                      autoComplete="new-password"
                      required
                    />
                  </div>

                  <button
                    type="submit"
                    className="pw-auth-submit"
                    disabled={loading}
                  >
                    <span>
                      {loading ? "Creating account..." : "Create Account"}
                    </span>
                    {!loading && <ArrowRight size={16} />}
                  </button>
                </form>

                <div className="pw-auth-divider">
                  <span>or continue with</span>
                </div>

                {renderGoogleAuthButton()}

                <p className="pw-auth-switch">
                  Already have an account?{" "}
                  <button
                    type="button"
                    className="pw-auth-switch-btn"
                    onClick={() => switchMode("login")}
                  >
                    Sign in
                  </button>
                </p>
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}

export default Auth;
