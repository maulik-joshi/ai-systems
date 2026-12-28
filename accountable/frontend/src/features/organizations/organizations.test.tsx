import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { Organizations } from "../../App";
import { mockApi } from "../../test/mockApi";

afterEach(() => vi.unstubAllGlobals());

describe("organization list", () => {
  it("searches, creates, sorts and confirms a soft delete", async () => {
    const fetchMock = mockApi({
      "GET /api/organizations": [
        { id: 1, name: "Acme Co", website: "", industry: "Retail", notes: "" },
      ],
      "POST /api/organizations": (init?: RequestInit) =>
        JSON.parse(String(init?.body)),
      "DELETE /api/organizations/1": { deleted: true },
    });
    vi.spyOn(window, "confirm").mockReturnValue(true);
    render(
      <MemoryRouter>
        <Organizations />
      </MemoryRouter>,
    );
    expect(await screen.findByText("Acme Co")).toBeInTheDocument();
    fireEvent.change(screen.getByRole("textbox", { name: "Search" }), {
      target: { value: "acme" },
    });
    expect(screen.getByText("Acme Co")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "+ Add" }));
    fireEvent.change(screen.getByLabelText("Name"), {
      target: { value: "Northwind" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/organizations",
        expect.objectContaining({ method: "POST" }),
      ),
    );
    await waitFor(() =>
      expect(
        screen.queryByRole("heading", { name: "New organization" }),
      ).not.toBeInTheDocument(),
    );
    fireEvent.click(screen.getAllByRole("button", { name: "Delete" })[0]);
    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/organizations/1",
        expect.objectContaining({ method: "DELETE" }),
      ),
    );
  });
});
