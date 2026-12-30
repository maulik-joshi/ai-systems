import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { act } from "react";
import { AuthGate } from "./AuthGate";
import { currentSession, signIn, signOut } from "./auth";

afterEach(async () => {
  await act(async () => {
    signOut();
  });
  vi.unstubAllGlobals();
});

describe("authentication", () => {
  it("uses a deterministic test identity without contacting Supabase", async () => {
    render(
      <AuthGate>
        <p>Signed in content</p>
      </AuthGate>,
    );
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Use test account" }));
    });
    await waitFor(() =>
      expect(screen.getByText("Signed in content")).toBeInTheDocument(),
    );
    expect(currentSession()?.user.displayName).toBe("Test User");
  });

  it("signs in with Supabase credentials when configured", async () => {
    vi.stubEnv("VITE_ACCOUNTABLE_TEST_AUTH", "false");
    vi.stubEnv("VITE_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("VITE_SUPABASE_PUBLISHABLE_KEY", "publishable-key");
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          access_token: "supabase-token",
          user: {
            id: "user-1",
            email: "person@example.com",
            user_metadata: { name: "Person" },
          },
        }),
      }),
    );
    const session = await signIn("person@example.com", "password");
    expect(session.user.displayName).toBe("Person");
    expect(session.token).toBe("supabase-token");
  });
});
