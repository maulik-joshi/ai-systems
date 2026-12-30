export type AuthUser = {
  id: string;
  email: string;
  displayName?: string;
};

export type AuthSession = {
  token: string;
  user: AuthUser;
};

const TOKEN_KEY = "accountable-auth-token";
const USER_KEY = "accountable-auth-user";
const AUTH_EVENT = "accountable-auth";

function testAuthEnabled() {
  return (
    import.meta.env.VITE_ACCOUNTABLE_TEST_AUTH === "true" ||
    (import.meta.env.MODE === "test" &&
      import.meta.env.VITE_ACCOUNTABLE_TEST_AUTH !== "false")
  );
}

function notify() {
  window.dispatchEvent(new Event(AUTH_EVENT));
}

export function authEventName() {
  return AUTH_EVENT;
}

export function currentSession(): AuthSession | null {
  const token = window.localStorage.getItem(TOKEN_KEY);
  const rawUser = window.localStorage.getItem(USER_KEY);
  if (!token || !rawUser) return null;
  try {
    return { token, user: JSON.parse(rawUser) as AuthUser };
  } catch {
    signOut();
    return null;
  }
}

function saveSession(session: AuthSession) {
  window.localStorage.setItem(TOKEN_KEY, session.token);
  window.localStorage.setItem(USER_KEY, JSON.stringify(session.user));
  notify();
  return session;
}

export async function signIn(email: string, password: string) {
  if (testAuthEnabled()) {
    return saveSession({
      token: "test-token",
      user: {
        id: "test-user",
        email: "test@example.com",
        displayName: "Test User",
      },
    });
  }
  const url = import.meta.env.VITE_SUPABASE_URL;
  const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw new Error("Sign-in is not configured");
  const response = await fetch(`${url}/auth/v1/token?grant_type=password`, {
    method: "POST",
    headers: { "Content-Type": "application/json", apikey: key },
    body: JSON.stringify({ email, password }),
  });
  if (!response.ok) {
    const body = (await response.json().catch(() => ({}))) as {
      error_description?: string;
      msg?: string;
    };
    throw new Error(body.error_description || body.msg || "Sign-in failed");
  }
  const body = (await response.json()) as {
    access_token: string;
    user: {
      id: string;
      email?: string;
      user_metadata?: Record<string, unknown>;
    };
  };
  const metadata = body.user.user_metadata || {};
  const displayName =
    typeof metadata.display_name === "string"
      ? metadata.display_name
      : typeof metadata.name === "string"
        ? metadata.name
        : undefined;
  return saveSession({
    token: body.access_token,
    user: {
      id: body.user.id,
      email: body.user.email || email,
      displayName,
    },
  });
}

export function signOut() {
  window.localStorage.removeItem(TOKEN_KEY);
  window.localStorage.removeItem(USER_KEY);
  notify();
}
