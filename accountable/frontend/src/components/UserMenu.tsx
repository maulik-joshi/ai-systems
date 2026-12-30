import { useEffect, useRef, useState } from "react";
import { signOut } from "../features/auth/auth";
import type { AuthUser } from "../features/auth/auth";

type ThemePreference = "light" | "dark" | "system";

type UserMenuProps = {
  user?: AuthUser;
  preference: ThemePreference;
  setPreference: (preference: ThemePreference) => void;
};

function initials(user?: AuthUser) {
  const label = user?.displayName || user?.email || "User";
  const words = label.split(/[\s@._-]+/).filter(Boolean);
  return words
    .slice(0, 2)
    .map((word) => word[0])
    .join("")
    .toUpperCase();
}

export function UserMenu({ user, preference, setPreference }: UserMenuProps) {
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const label = user?.displayName || user?.email || "User";
  useEffect(() => {
    if (!open) return;
    const closeOnOutside = (event: PointerEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", closeOnOutside);
    return () => document.removeEventListener("pointerdown", closeOnOutside);
  }, [open]);
  useEffect(() => {
    if (!open) return;
    menuRef.current
      ?.querySelector<HTMLElement>('[role="menuitem"], [role="menuitemradio"]')
      ?.focus();
  }, [open]);
  const moveFocus = (direction: 1 | -1) => {
    const items = menuRef.current?.querySelectorAll<HTMLElement>(
      '[role="menuitem"], [role="menuitemradio"]',
    );
    if (!items?.length) return;
    const current = Array.from(items).indexOf(
      document.activeElement as HTMLElement,
    );
    items[(current + direction + items.length) % items.length].focus();
  };
  return (
    <div className="user-menu" ref={menuRef}>
      <button
        className="user-menu-trigger"
        type="button"
        ref={triggerRef}
        aria-label="Open user menu"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown") {
            event.preventDefault();
            setOpen(true);
          }
        }}
      >
        <span className="user-initials" aria-hidden="true">
          {initials(user)}
        </span>
        <span>{label}</span>
      </button>
      {open && (
        <div
          className="user-menu-panel"
          role="menu"
          tabIndex={-1}
          aria-label="User menu"
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              event.preventDefault();
              setOpen(false);
              triggerRef.current?.focus();
            } else if (event.key === "ArrowDown") {
              event.preventDefault();
              moveFocus(1);
            } else if (event.key === "ArrowUp") {
              event.preventDefault();
              moveFocus(-1);
            }
          }}
        >
          <div className="user-menu-identity">
            <strong>{label}</strong>
            {user?.displayName && <span>{user.email}</span>}
          </div>
          <p className="user-menu-label">Theme</p>
          {(["light", "dark", "system"] as ThemePreference[]).map((option) => (
            <button
              key={option}
              className="user-menu-option"
              type="button"
              role="menuitemradio"
              aria-checked={preference === option}
              onClick={() => setPreference(option)}
            >
              <span>{option[0].toUpperCase() + option.slice(1)}</span>
              {preference === option && <span aria-hidden="true">✓</span>}
            </button>
          ))}
          <button
            className="user-menu-signout"
            type="button"
            role="menuitem"
            onClick={signOut}
          >
            Sign out
          </button>
        </div>
      )}
    </div>
  );
}
