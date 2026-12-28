import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { Deals } from "../../App";
import { mockApi } from "../../test/mockApi";

afterEach(() => vi.unstubAllGlobals());

describe("deal forms", () => {
  it("sets the stage default when creating directly in a stage", async () => {
    const fetchMock = mockApi({
      "GET /api/deals": [],
      "GET /api/organizations": [{ id: 1, name: "Acme" }],
      "GET /api/contacts": [
        { id: 2, name: "Leah Lead", status: "lead", organization_id: 1 },
      ],
      "POST /api/deals": (init?: RequestInit) => JSON.parse(String(init?.body)),
    });
    render(
      <MemoryRouter initialEntries={["/deals?stage=Proposal"]}>
        <Deals />
      </MemoryRouter>,
    );
    expect(
      await screen.findByRole("heading", { name: "New deal" }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/^Stage/)).toHaveValue("Proposal");
    expect(screen.getByLabelText("Probability (%)")).toHaveValue(50);
    fireEvent.change(screen.getByLabelText("Name"), {
      target: { value: "Expansion" },
    });
    fireEvent.change(screen.getByLabelText("Value (USD)"), {
      target: { value: "123.45" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => {
      const post = fetchMock.mock.calls.find(
        (call) => call[1]?.method === "POST",
      );
      expect(JSON.parse(String(post?.[1]?.body))).toMatchObject({
        stage: "Proposal",
        probability: 50,
        value_cents: 12345,
      });
    });
  });
});
