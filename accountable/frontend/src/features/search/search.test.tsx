import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { SearchBox } from "./SearchBox";
import { mockApi } from "../../test/mockApi";

afterEach(() => vi.unstubAllGlobals());

describe("SearchBox", () => {
  it("renders grouped live results and opens the selected record", async () => {
    mockApi({
      "GET /api/search?q=acme": {
        organizations: [{ id: 1, name: "Acme North" }],
        contacts: [{ id: 2, name: "Mina Acme", organization_id: 1 }],
        deals: [{ id: 3, name: "Acme renewal", organization_id: 1 }],
      },
    });
    render(
      <MemoryRouter>
        <SearchBox />
      </MemoryRouter>,
    );
    fireEvent.change(screen.getByRole("textbox"), {
      target: { value: "acme" },
    });
    expect(await screen.findByText("Acme North")).toBeInTheDocument();
    expect(screen.getByText("Organizations")).toBeInTheDocument();
    expect(screen.getByText("Contacts")).toBeInTheDocument();
    expect(screen.getByText("Deals")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("option", { name: "Mina Acme" }));
    await waitFor(() => expect(screen.getByRole("textbox")).toHaveValue(""));
  });
});
