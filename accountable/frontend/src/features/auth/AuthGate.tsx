import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { currentSession, authEventName, refreshSession } from "./auth";
import { SignIn } from "./SignIn";

export function AuthGate({ children }: { children: ReactNode }) {
  const [session, setSession] = useState(currentSession);
  useEffect(() => {
    const refresh = () => setSession(currentSession());
    window.addEventListener(authEventName(), refresh);
    return () => window.removeEventListener(authEventName(), refresh);
  }, []);
  useEffect(() => {
    if (!session?.refreshToken || !session.expiresAt) return;
    const delay = Math.max(session.expiresAt - Date.now() - 60_000, 1_000);
    const timer = window.setTimeout(() => {
      void refreshSession().catch(() => undefined);
    }, delay);
    return () => window.clearTimeout(timer);
  }, [session]);
  return session ? children : <SignIn />;
}
