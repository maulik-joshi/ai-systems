import { useState } from "react";
import type { FormEvent } from "react";
import { signIn } from "./auth";

export function SignIn() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const testMode =
    import.meta.env.VITE_ACCOUNTABLE_TEST_AUTH === "true" ||
    (import.meta.env.MODE === "test" &&
      import.meta.env.VITE_ACCOUNTABLE_TEST_AUTH !== "false");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await signIn(email, password);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Sign-in failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-screen">
      <section className="auth-panel" aria-labelledby="sign-in-heading">
        <div className="brand auth-brand">
          <span className="brand-mark">a</span>Accountable
        </div>
        <p className="eyebrow">Shared workspace</p>
        <h1 id="sign-in-heading">Sign in</h1>
        <p className="auth-copy">Use your Accountable email and password.</p>
        <form onSubmit={submit}>
          <label>
            Email
            <input
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              autoComplete="email"
              required
            />
          </label>
          <label>
            Password
            <input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="current-password"
              required={!testMode}
            />
          </label>
          {error && <p className="form-error">{error}</p>}
          <button className="primary auth-submit" type="submit" disabled={busy}>
            {busy ? "Signing in..." : "Sign in"}
          </button>
          {testMode && (
            <button
              className="secondary auth-test"
              type="button"
              onClick={() => void signIn("test@example.com", "test")}
            >
              Use test account
            </button>
          )}
        </form>
      </section>
    </main>
  );
}
