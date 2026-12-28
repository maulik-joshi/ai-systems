import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { Contacts } from "../../App";
import { mockApi } from "../../test/mockApi";

afterEach(() => vi.unstubAllGlobals());

describe("contacts list", () => {
  it("filters contacts by status independently of their organization", async () => {
    mockApi({
      "GET /api/contacts": [
        {
          id: 1,
          name: "Leah Lead",
          status: "lead",
          organization_id: 1,
          organization: { name: "Acme" },
        },
        {
          id: 2,
          name: "Quinn Qualified",
          status: "qualified",
          organization_id: 1,
          organization: { name: "Acme" },
        },
        {
          id: 3,
          name: "Casey Customer",
          status: "customer",
          organization_id: 1,
          organization: { name: "Acme" },
        },
      ],
      "GET /api/organizations": [{ id: 1, name: "Acme" }],
    });
    render(
      <MemoryRouter>
        <Contacts />
      </MemoryRouter>,
    );
    expect(await screen.findByText("Leah Lead")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Status"), {
      target: { value: "qualified" },
    });
    expect(screen.getByText("Quinn Qualified")).toBeInTheDocument();
    expect(screen.queryByText("Leah Lead")).not.toBeInTheDocument();
    expect(screen.queryByText("Casey Customer")).not.toBeInTheDocument();
  });
});
