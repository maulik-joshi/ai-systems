import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { currentSession, authEventName } from "./auth";
import { SignIn } from "./SignIn";

export function AuthGate({ children }: { children: ReactNode }) {
  const [session, setSession] = useState(currentSession);
  useEffect(() => {
    const refresh = () => setSession(currentSession());
    window.addEventListener(authEventName(), refresh);
    return () => window.removeEventListener(authEventName(), refresh);
  }, []);
  return session ? children : <SignIn />;
}
