import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import App, { Pipeline } from "../../App";
import { mockApi } from "../../test/mockApi";
import type {
  Deal,
  DealStage,
  Organization,
  StageSummary,
} from "../../api/types";

afterEach(() => vi.unstubAllGlobals());

function pipelineFixture() {
  const stages: Record<DealStage, StageSummary> = {} as Record<
    DealStage,
    StageSummary
  >;
  for (const name of [
    "New",
    "Qualified",
    "Proposal",
    "Negotiation",
    "Won",
    "Lost",
  ] as DealStage[]) {
    stages[name] = { deals: [], gross_cents: 0, expected_cents: 0, count: 0 };
  }
  stages.New = {
    deals: [
      {
        id: 7,
        name: "Renewal",
        stage: "New",
        value_cents: 10000,
        probability: 10,
        organization: { name: "Acme" } as Organization,
        expected_close_date: null,
      } as Deal,
    ],
    gross_cents: 10000,
    expected_cents: 1000,
    count: 1,
  };
  return {
    stages,
    open_gross_cents: 10000,
    open_expected_cents: 1000,
    lost_gross_cents: 0,
  };
}

describe("pipeline board", () => {
  it("keeps stage labels and controls readable in dark mode", async () => {
    window.localStorage.setItem("accountable-theme", "dark");
    mockApi({ "GET /api/pipeline": pipelineFixture() });
    render(
      <MemoryRouter initialEntries={["/pipeline"]}>
        <App />
      </MemoryRouter>,
    );
    expect(await screen.findByText("Renewal")).toBeInTheDocument();
    expect(document.querySelector(".app")).toHaveAttribute(
      "data-theme",
      "dark",
    );
    expect(
      document.querySelector(".qualified .column-title"),
    ).toHaveTextContent("Qualified");
    expect(
      screen.getByRole("combobox", { name: "Stage for Renewal" }),
    ).toBeVisible();
  });

  it("shows all stages and uses the dedicated placement request", async () => {
    const fetchMock = mockApi({
      "GET /api/pipeline": pipelineFixture(),
      "PUT /api/pipeline/deals/7/placement": {},
    });
    render(
      <MemoryRouter>
        <Pipeline />
      </MemoryRouter>,
    );
    expect(await screen.findByText("Renewal")).toBeInTheDocument();
    expect(screen.getAllByRole("heading", { name: "Pipeline" })).toHaveLength(
      1,
    );
    fireEvent.change(screen.getByLabelText("Stage for Renewal"), {
      target: { value: "Proposal" },
    });
    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/pipeline/deals/7/placement",
        expect.objectContaining({ method: "PUT" }),
      ),
    );
    expect(
      JSON.parse(
        String(
          fetchMock.mock.calls.find((call) => call[1]?.method === "PUT")?.[1]
            ?.body,
        ),
      ),
    ).toEqual({ stage: "Proposal", position: 0 });
  });
});
