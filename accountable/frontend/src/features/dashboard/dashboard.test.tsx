import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import App, { Dashboard } from "../../App";
import { mockApi } from "../../test/mockApi";
import type { DealStage, StageSummary } from "../../api/types";

afterEach(() => vi.unstubAllGlobals());

function dashboardFixture() {
  const pipeline: Record<DealStage, StageSummary> = {} as Record<
    DealStage,
    StageSummary
  >;
  for (const stage of [
    "New",
    "Qualified",
    "Proposal",
    "Negotiation",
    "Won",
    "Lost",
  ] as DealStage[])
    pipeline[stage] = {
      deals: [],
      gross_cents: 0,
      expected_cents: 0,
      count: 0,
    };
  return {
    summary: {
      won_count: 1,
      won_revenue_cents: 25000000,
      open_gross_cents: 230000000,
      open_expected_cents: 78000000,
    },
    months: [{ month: "2026-01-01", revenue_cents: 25000000, deals: 1 }],
    pipeline,
    lost_gross_cents: 30000000,
    recent: [],
    followups: [
      {
        id: 9,
        type: "call",
        description: "Send quote",
        event_time: "2026-01-01T10:00:00Z",
        contact_id: 1,
        deal_id: 1,
        follow_up_date: "2026-01-02",
        follow_up_done_at: null,
        overdue: true,
      },
    ],
  };
}

describe("dashboard", () => {
  it("defaults to light mode, restores valid storage and exposes an accessible toggle", async () => {
    const fetchMock = mockApi({
      "GET /api/dashboard": dashboardFixture(),
    });
    window.localStorage.setItem("accountable-theme", "dark");
    render(
      <MemoryRouter>
        <App />
      </MemoryRouter>,
    );
    expect(await screen.findByText("$2,300,000")).toBeInTheDocument();
    const app = document.querySelector(".app");
    expect(app).toHaveAttribute("data-theme", "dark");
    const toggle = screen.getByRole("button", { name: "Switch to light mode" });
    expect(toggle).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(toggle);
    expect(app).toHaveAttribute("data-theme", "light");
    expect(window.localStorage.getItem("accountable-theme")).toBe("light");
    expect(fetchMock).toHaveBeenCalled();
  });

  it("falls back to light mode for unsupported storage", async () => {
    window.localStorage.setItem("accountable-theme", "sepia");
    mockApi({ "GET /api/dashboard": dashboardFixture() });
    render(
      <MemoryRouter>
        <App />
      </MemoryRouter>,
    );
    expect(await screen.findByText("$2,300,000")).toBeInTheDocument();
    expect(document.querySelector(".app")).toHaveAttribute(
      "data-theme",
      "light",
    );
    expect(
      screen.getByRole("button", { name: "Switch to dark mode" }),
    ).toHaveAttribute("aria-pressed", "false");
  });

  it("separates gross pipeline, expected revenue and Lost and completes a follow-up", async () => {
    const fetchMock = mockApi({
      "GET /api/dashboard": dashboardFixture(),
      "POST /api/activities/9/complete": {},
    });
    render(
      <MemoryRouter>
        <Dashboard />
      </MemoryRouter>,
    );
    expect(await screen.findByText("$2,300,000")).toBeInTheDocument();
    expect(screen.getByText("$780,000")).toBeInTheDocument();
    expect(screen.getByText("$300,000")).toBeInTheDocument();
    expect(screen.getByText("Overdue")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Mark done" }));
    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/activities/9/complete",
        expect.objectContaining({ method: "POST" }),
      ),
    );
  });
});
