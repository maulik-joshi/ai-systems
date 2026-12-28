import { afterEach, describe, expect, it, vi } from "vitest";
import { api } from "./client";

afterEach(() => vi.unstubAllGlobals());

describe("API client", () => {
  it("returns parsed responses and reports server validation errors", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: async () => ({ id: 1 }),
        })
        .mockResolvedValueOnce({
          ok: false,
          status: 422,
          json: async () => ({ detail: "Name is required" }),
        }),
    );
    await expect(api.get<{ id: number }>("/organizations/1")).resolves.toEqual({
      id: 1,
    });
    await expect(api.post("/organizations", {})).rejects.toMatchObject({
      name: "ApiError",
      status: 422,
      message: "Name is required",
    });
  });

  it("formats validation lists and supports empty responses", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce({
          ok: false,
          status: 422,
          json: async () => ({
            detail: [{ msg: "Name is required" }, { msg: "Too short" }],
          }),
        })
        .mockResolvedValueOnce({ ok: true, status: 204 }),
    );
    await expect(api.post("/organizations", {})).rejects.toMatchObject({
      message: "Name is required; Too short",
    });
    await expect(api.delete("/organizations/1")).resolves.toBeNull();
  });

  it("keeps the default error when an error response is not JSON", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValueOnce({
        ok: false,
        status: 500,
        json: async () => {
          throw new SyntaxError("invalid JSON");
        },
      }),
    );
    await expect(api.get("/organizations")).rejects.toMatchObject({
      message: "Request failed",
      status: 500,
    });
  });
});
