import { useId, useRef, useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { api, errorMessage, type User } from "./api";

type AuthFieldErrors = {
  email?: string;
  password?: string;
  confirm?: string;
};

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function utf8ByteLength(value: string) {
  return new TextEncoder().encode(value).length;
}

export function AuthScreen({ setup, onLogin }: { setup: boolean; onLogin: (user: User) => void }) {
  const navigate = useNavigate();
  const location = useLocation();
  const baseId = useId();
  const emailId = `${baseId}-email`;
  const emailErrorId = `${baseId}-email-error`;
  const passwordId = `${baseId}-password`;
  const passwordRuleId = `${baseId}-password-rule`;
  const passwordErrorId = `${baseId}-password-error`;
  const confirmId = `${baseId}-confirm`;
  const confirmErrorId = `${baseId}-confirm-error`;

  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const confirmRef = useRef<HTMLInputElement>(null);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<AuthFieldErrors>({});

  function clearFieldError(field: keyof AuthFieldErrors) {
    if (fieldErrors[field]) setFieldErrors(current => ({ ...current, [field]: undefined }));
    if (error) setError("");
  }

  function validate(): AuthFieldErrors {
    const next: AuthFieldErrors = {};
    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      next.email = setup ? "Enter your registered email." : "Enter your email.";
    } else if (!emailPattern.test(trimmedEmail)) {
      next.email = "Enter a valid email address.";
    }

    if (!password.length) {
      next.password = setup ? "Choose a password." : "Enter your password.";
    } else if (setup) {
      if (Array.from(password).length < 8) {
        next.password = "Use at least 8 characters.";
      } else if (utf8ByteLength(password) > 72) {
        next.password = "Use at most 72 UTF-8 bytes.";
      }
    }

    if (setup) {
      if (!confirm.length) {
        next.confirm = "Confirm your password.";
      } else if (password !== confirm) {
        next.confirm = "Passwords must match.";
      }
    }

    return next;
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setError("");

    const nextErrors = validate();
    if (nextErrors.email || nextErrors.password || nextErrors.confirm) {
      setFieldErrors(nextErrors);
      if (nextErrors.email) emailRef.current?.focus();
      else if (nextErrors.password) passwordRef.current?.focus();
      else if (nextErrors.confirm) confirmRef.current?.focus();
      return;
    }

    setFieldErrors({});
    setBusy(true);
    try {
      const options = { method: "POST" as const, body: { email, password } };
      if (setup) {
        await api("/auth/activate", options);
        setPassword("");
        setConfirm("");
        navigate("/login", { replace: true, state: { activated: true } });
      } else {
        const { user } = await api<{ user: User }>("/auth/login", options);
        onLogin(user);
      }
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  const passwordDescribedBy = [
    setup ? passwordRuleId : "",
    fieldErrors.password ? passwordErrorId : ""
  ].filter(Boolean).join(" ") || undefined;

  const activated = Boolean(!setup && (location.state as { activated?: boolean } | null)?.activated);

  return (
    <main id="main-content" tabIndex={-1} className="auth-layout">
      <div className="art-panel" aria-hidden="true">
        <div className="art-grid"><i /><i /><i /><i /><i /><i /></div>
      </div>
      <section className="auth-content">
        <h1>{setup ? "Set up your account" : "Sign in"}</h1>
        <p className="intro">
          {setup ? "Use the email your administrator registered for you." : "Enter your details to access your employee workspace."}
        </p>
        {activated && <p className="notice success" role="status">Account activated. Sign in with your new password.</p>}
        <form onSubmit={submit} noValidate aria-busy={busy}>
          <div className="field">
            <label htmlFor={emailId}>{setup ? "Registered email" : "Email"}</label>
            <input
              ref={emailRef}
              id={emailId}
              type="email"
              inputMode="email"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              required
              value={email}
              aria-invalid={Boolean(fieldErrors.email)}
              aria-describedby={fieldErrors.email ? emailErrorId : undefined}
              onChange={e => {
                setEmail(e.target.value);
                clearFieldError("email");
              }}
            />
            {fieldErrors.email && <p id={emailErrorId} className="field-error" role="alert">{fieldErrors.email}</p>}
          </div>

          <div className="field">
            <label htmlFor={passwordId}>{setup ? "Choose password" : "Password"}</label>
            <input
              ref={passwordRef}
              id={passwordId}
              type="password"
              autoComplete={setup ? "new-password" : "current-password"}
              required
              value={password}
              aria-invalid={Boolean(fieldErrors.password)}
              aria-describedby={passwordDescribedBy}
              onChange={e => {
                setPassword(e.target.value);
                clearFieldError("password");
              }}
            />
            {setup && <small id={passwordRuleId}>Use at least 8 characters and at most 72 UTF-8 bytes.</small>}
            {fieldErrors.password && <p id={passwordErrorId} className="field-error" role="alert">{fieldErrors.password}</p>}
          </div>

          {setup && (
            <div className="field">
              <label htmlFor={confirmId}>Confirm password</label>
              <input
                ref={confirmRef}
                id={confirmId}
                type="password"
                autoComplete="new-password"
                required
                value={confirm}
                aria-invalid={Boolean(fieldErrors.confirm)}
                aria-describedby={fieldErrors.confirm ? confirmErrorId : undefined}
                onChange={e => {
                  setConfirm(e.target.value);
                  clearFieldError("confirm");
                }}
              />
              {fieldErrors.confirm && <p id={confirmErrorId} className="field-error" role="alert">{fieldErrors.confirm}</p>}
            </div>
          )}

          {error && <p className="notice" role="alert">{error}</p>}
          <button type="submit" className="primary" disabled={busy} aria-busy={busy}>
            {busy ? (setup ? "Activating…" : "Signing in…") : setup ? "Activate account" : "Sign in"} <span aria-hidden="true">→</span>
          </button>
        </form>
        <Link to={setup ? "/login" : "/activate"}>{setup ? "Back to sign in" : "First time? Set up your account"}</Link>
      </section>
    </main>
  );
}
