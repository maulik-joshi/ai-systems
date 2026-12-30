import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { UserMenu } from "./UserMenu";

afterEach(() => vi.unstubAllGlobals());

describe("UserMenu", () => {
  it("shows identity, theme choices and sign out", () => {
    render(
      <UserMenu
        user={{
          id: "user-1",
          email: "person@example.com",
          displayName: "Person",
        }}
        preference="light"
        setPreference={vi.fn()}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Open user menu" }));
    expect(screen.getAllByText("Person")).toHaveLength(2);
    expect(screen.getByText("person@example.com")).toBeInTheDocument();
    expect(screen.getByRole("menuitemradio", { name: "System" })).toBeVisible();
    expect(screen.getByRole("menuitem", { name: "Sign out" })).toBeVisible();
  });
});
