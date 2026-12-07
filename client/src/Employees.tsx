import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { api, ApiError, errorMessage, type Employee } from "./api";

type EmployeeForm = {
  name: string;
  email: string;
  department: string;
  designation: string;
};

type EmployeeFieldErrors = {
  name?: string;
  email?: string;
};

const emptyForm: EmployeeForm = { name: "", email: "", department: "", designation: "" };
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function Status({ value }: { value: Employee["status"] }) {
  return <span className={"status " + value}>{value === "pending" ? "Pending setup" : "Active"}</span>;
}

export function Employees({ onUnauthorized }: { onUnauthorized: () => void }) {
  const baseId = useId();
  const addPanelId = `${baseId}-add-panel`;
  const nameId = `${baseId}-name`;
  const nameErrorId = `${baseId}-name-error`;
  const emailId = `${baseId}-email`;
  const emailErrorId = `${baseId}-email-error`;
  const departmentId = `${baseId}-department`;
  const designationId = `${baseId}-designation`;

  const addButtonRef = useRef<HTMLButtonElement>(null);
  const nameInputRef = useRef<HTMLInputElement>(null);
  const emailInputRef = useRef<HTMLInputElement>(null);
  const wasAddingRef = useRef(false);

  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [listError, setListError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState<EmployeeForm>(emptyForm);
  const [fieldErrors, setFieldErrors] = useState<EmployeeFieldErrors>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setListError("");
    api<{ employees: Employee[] }>("/employees", { signal: controller.signal, onUnauthorized })
      .then(data => { if (!controller.signal.aborted) setEmployees(data.employees); })
      .catch(err => { if (!controller.signal.aborted) setListError(errorMessage(err)); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [attempt, onUnauthorized]);

  useEffect(() => {
    if (adding) {
      nameInputRef.current?.focus();
    } else if (wasAddingRef.current) {
      addButtonRef.current?.focus();
    }
    wasAddingRef.current = adding;
  }, [adding]);

  useEffect(() => {
    if (!adding) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !busy) {
        event.preventDefault();
        closeAddForm();
      }
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [adding, busy]);

  function openAddForm() {
    setAdding(true);
    setError("");
    setFieldErrors({});
    setMessage("");
  }

  function closeAddForm() {
    setAdding(false);
    setForm(emptyForm);
    setError("");
    setFieldErrors({});
  }

  function updateField(field: keyof EmployeeForm, value: string) {
    setForm(current => ({ ...current, [field]: value }));
    if ((field === "name" || field === "email") && fieldErrors[field]) {
      setFieldErrors(current => ({ ...current, [field]: undefined }));
    }
    if (error) setError("");
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setError("");

    const nextErrors: EmployeeFieldErrors = {};
    if (!form.name.trim()) nextErrors.name = "Name is required.";
    if (!form.email.trim()) nextErrors.email = "Email is required.";
    else if (!emailPattern.test(form.email.trim())) nextErrors.email = "Enter a valid email address.";

    if (nextErrors.name || nextErrors.email) {
      setFieldErrors(nextErrors);
      if (nextErrors.name) nameInputRef.current?.focus();
      else if (nextErrors.email) emailInputRef.current?.focus();
      return;
    }

    setFieldErrors({});
    setBusy(true);
    try {
      const { employee } = await api<{ employee: Employee }>("/employees", { method: "POST", body: form, onUnauthorized });
      setEmployees(current => [employee, ...current]);
      setForm(emptyForm);
      setAdding(false);
      setMessage(employee.name + " was added.");
    } catch (err) {
      const msg = errorMessage(err);
      if (err instanceof ApiError && err.status === 409) {
        setFieldErrors({ email: msg });
        emailInputRef.current?.focus();
      } else {
        setError(msg);
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <main id="main-content" tabIndex={-1} className="workspace employees-workspace">
      <header className="page-heading">
        <div>
          <h1>Employees</h1>
          <p className="intro">Manage your employee directory and account setup.</p>
        </div>
        {!adding && (
          <button
            ref={addButtonRef}
            type="button"
            className="primary"
            disabled={loading || !!listError}
            aria-expanded={adding}
            aria-controls={addPanelId}
            onClick={openAddForm}
          >
            <span aria-hidden="true">+</span> Add employee
          </button>
        )}
      </header>
      {message && <p className="notice success" role="status">{message}</p>}
      {adding && (
        <section id={addPanelId} className="card add-panel">
          <h2>Add employee</h2>
          <form onSubmit={submit} noValidate aria-busy={busy}>
            <div className="fields">
              <div className="field">
                <label htmlFor={nameId}>Name</label>
                <input
                  ref={nameInputRef}
                  id={nameId}
                  type="text"
                  autoComplete="name"
                  required
                  value={form.name}
                  aria-invalid={Boolean(fieldErrors.name)}
                  aria-describedby={fieldErrors.name ? nameErrorId : undefined}
                  onChange={e => updateField("name", e.target.value)}
                />
                {fieldErrors.name && <p id={nameErrorId} className="field-error" role="alert">{fieldErrors.name}</p>}
              </div>

              <div className="field">
                <label htmlFor={emailId}>Email</label>
                <input
                  ref={emailInputRef}
                  id={emailId}
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  autoCapitalize="none"
                  spellCheck={false}
                  required
                  value={form.email}
                  aria-invalid={Boolean(fieldErrors.email)}
                  aria-describedby={fieldErrors.email ? emailErrorId : undefined}
                  onChange={e => updateField("email", e.target.value)}
                />
                {fieldErrors.email && <p id={emailErrorId} className="field-error" role="alert">{fieldErrors.email}</p>}
              </div>

              <div className="field">
                <label htmlFor={departmentId}>
                  <span>Department <small>(optional)</small></span>
                </label>
                <input
                  id={departmentId}
                  type="text"
                  value={form.department}
                  onChange={e => updateField("department", e.target.value)}
                />
              </div>

              <div className="field">
                <label htmlFor={designationId}>
                  <span>Designation <small>(optional)</small></span>
                </label>
                <input
                  id={designationId}
                  type="text"
                  value={form.designation}
                  onChange={e => updateField("designation", e.target.value)}
                />
              </div>
            </div>
            {error && <p className="notice" role="alert">{error}</p>}
            <div className="actions">
              <button type="submit" className="primary" disabled={busy} aria-busy={busy}>
                {busy ? "Saving…" : "Save employee"}
              </button>
              <button type="button" disabled={busy} onClick={closeAddForm}>Cancel</button>
            </div>
          </form>
        </section>
      )}
      <section className="card directory">
        <div className="card-title">
          <h2>Employee directory</h2>
          {!loading && !listError && <span className="count">{employees.length}</span>}
        </div>
        {loading ? (
          <p className="directory-message" role="status">Loading employees…</p>
        ) : listError ? (
          <div className="directory-message">
            <p role="alert">{listError}</p>
            <button type="button" onClick={() => setAttempt(attempt + 1)}>Retry</button>
          </div>
        ) : employees.length === 0 ? (
          <div className="directory-message">
            <strong>No employees yet</strong>
            <p>Add an employee to register their email for account setup.</p>
          </div>
        ) : (
          <div className="directory-scroll">
            <table role="table" aria-label="Employee directory">
              <thead role="rowgroup">
                <tr role="row">
                  <th role="columnheader" scope="col">Employee</th>
                  <th role="columnheader" scope="col">Department</th>
                  <th role="columnheader" scope="col">Designation</th>
                  <th role="columnheader" scope="col">Status</th>
                </tr>
              </thead>
              <tbody role="rowgroup">
                {employees.map(employee => (
                  <tr key={employee.id} role="row">
                    <td role="cell">
                      <div className="person">
                        <span className="avatar" aria-hidden="true">{employee.name.slice(0, 1).toUpperCase()}</span>
                        <div>
                          <strong>{employee.name}</strong>
                          <span className="email">{employee.email}</span>
                        </div>
                      </div>
                    </td>
                    <td role="cell" data-label="Department">
                      {employee.department || <><span aria-hidden="true">—</span><span className="sr-only">Not provided</span></>}
                    </td>
                    <td role="cell" data-label="Designation">
                      {employee.designation || <><span aria-hidden="true">—</span><span className="sr-only">Not provided</span></>}
                    </td>
                    <td role="cell" data-label="Status"><Status value={employee.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}
