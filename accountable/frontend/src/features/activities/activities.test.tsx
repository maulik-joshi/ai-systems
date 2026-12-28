import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Timeline } from "../../App";
import { mockApi } from "../../test/mockApi";

afterEach(() => vi.unstubAllGlobals());

describe("activity timeline", () => {
  it("edits and completes linked follow-ups while retaining history", async () => {
    const activity = {
      id: 5,
      type: "note",
      description: "First note",
      event_time: "2026-03-01T12:00:00Z",
      contact_id: 2,
      deal_id: null,
      follow_up_date: "2026-03-02",
      follow_up_done_at: null,
      kind: "activity",
    };
    const fetchMock = mockApi({
      "GET /api/activities?contact_id=2": [activity],
      "GET /api/deals": [],
      "PUT /api/activities/5": (init?: RequestInit) =>
        JSON.parse(String(init?.body)),
      "POST /api/activities/5/complete": {
        ...activity,
        follow_up_done_at: "2026-03-01T13:00:00Z",
      },
    });
    render(<Timeline entity="contact" id={2} />);
    expect(await screen.findByText("First note")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Edit" }));
    fireEvent.change(screen.getByLabelText("Description"), {
      target: { value: "Revised note" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save activity" }));
    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/activities/5",
        expect.objectContaining({ method: "PUT" }),
      ),
    );
    fireEvent.click(screen.getByRole("button", { name: "Mark done" }));
    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/activities/5/complete",
        expect.objectContaining({ method: "POST" }),
      ),
    );
  });
});
