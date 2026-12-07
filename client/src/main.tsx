import { useCallback, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Navigate, Route, Routes, useNavigate } from "react-router-dom";
import { api, ApiError, errorMessage, home, type User } from "./api";
import { AuthScreen } from "./AuthScreen";
import { Employees, Status } from "./Employees";
import "./styles.css";

type Session = { state: "checking" | "guest" } | { state: "ready"; user: User } | { state: "failed"; message: string };

function Profile({ user }: { user: User }) {
  return (
    <main id="main-content" tabIndex={-1} className="workspace profile">
      <header className="page-heading"><h1>My profile</h1></header>
      <section className="card">
        <div className="profile-head">
          <span className="avatar" aria-hidden="true">{user.name.slice(0, 1).toUpperCase()}</span>
          <div>
            <h2>{user.name}</h2>
            <span className="muted">Employee profile</span>
          </div>
        </div>
        <dl>
          <div><dt>Name</dt><dd>{user.name}</dd></div>
          <div><dt>Email</dt><dd>{user.email}</dd></div>
          <div><dt>Role</dt><dd>{user.role === "employee" ? "Employee" : "Superadmin"}</dd></div>
          <div><dt>Status</dt><dd><Status value={user.status} /></dd></div>
        </dl>
      </section>
    </main>
  );
}

function App() {
  const navigate = useNavigate();
  const [session, setSession] = useState<Session>({ state: "checking" });
  const [attempt, setAttempt] = useState(0);
  const [logoutPending, setLogoutPending] = useState(false);
  const [logoutError, setLogoutError] = useState("");

  const clearSession = useCallback(() => {
    setSession({ state: "guest" });
    setLogoutError("");
    navigate("/login", { replace: true });
  }, [navigate]);

  useEffect(() => {
    const controller = new AbortController();
    api<{ user: User }>("/auth/me", { signal: controller.signal })
      .then(({ user }) => { if (!controller.signal.aborted) setSession({ state: "ready", user }); })
      .catch(err => {
        if (!controller.signal.aborted) {
          setSession(err instanceof ApiError && err.status === 401
            ? { state: "guest" } : { state: "failed", message: errorMessage(err) });
        }
      });
    return () => controller.abort();
  }, [attempt]);

  function checkSession() {
    setSession({ state: "checking" });
    setAttempt(current => current + 1);
  }

  function signedIn(user: User) {
    checkSession();
    navigate(home(user.role), { replace: true });
  }

  async function logout() {
    if (logoutPending) return;
    setLogoutPending(true);
    setLogoutError("");
    try {
      await api("/auth/logout", { method: "POST", onUnauthorized: clearSession });
      clearSession();
    } catch (err) {
      if (!(err instanceof ApiError && err.status === 401)) setLogoutError(errorMessage(err));
    } finally {
      setLogoutPending(false);
    }
  }

  const user = session.state === "ready" ? session.user : null;
  const destination = user ? home(user.role) : "/login";
  const redirect = <Navigate to={destination} replace />;

  return (
    <>
      <a className="skip-link" href="#main-content">Skip to main content</a>
      <header className="topbar">
        <div className="brand"><b className="brand-mark" aria-hidden="true">S</b>StaffDesk</div>
        <span className="workspace-label">Employee workspace</span>
        {user && (
          <nav className="account" aria-label="Account">
            <span className="account-name" title={user.name}>{user.name}</span>
            <button type="button" onClick={logout} disabled={logoutPending} aria-busy={logoutPending}>
              {logoutPending ? "Signing out…" : "Log out"}
            </button>
          </nav>
        )}
      </header>
      {logoutError && <p role="alert" className="notice global-error">{logoutError}</p>}
      {session.state === "checking" ? (
        <main id="main-content" tabIndex={-1} className="workspace" role="status">Checking your session…</main>
      ) : session.state === "failed" ? (
        <main id="main-content" tabIndex={-1} className="workspace">
          <p role="alert">{session.message}</p>
          <button type="button" onClick={checkSession}>Retry session check</button>
        </main>
      ) : (
        <Routes>
          <Route path="/login" element={user ? redirect : <AuthScreen key="login" setup={false} onLogin={signedIn} />} />
          <Route path="/activate" element={user ? redirect : <AuthScreen key="activate" setup onLogin={signedIn} />} />
          <Route path="/admin/employees" element={user?.role === "superadmin" ? <Employees onUnauthorized={clearSession} /> : redirect} />
          <Route path="/profile" element={user?.role === "employee" ? <Profile user={user} /> : redirect} />
          <Route path="*" element={redirect} />
        </Routes>
      )}
    </>
  );
}

createRoot(document.getElementById("root")!).render(<BrowserRouter><App /></BrowserRouter>);
