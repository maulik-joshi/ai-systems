import { vi } from "vitest";

export function mockApi(
  routes: Record<string, unknown | ((init?: RequestInit) => unknown)>,
) {
  const fetchMock = vi.fn(
    async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = new URL(String(input), "http://localhost");
      const key = `${init?.method || "GET"} ${url.pathname}${url.search}`;
      const baseKey = `${init?.method || "GET"} ${url.pathname}`;
      const handler = routes[key] ?? routes[baseKey];
      if (handler === undefined)
        return response({ detail: `No mock for ${key}` }, 404);
      const result =
        typeof handler === "function"
          ? (handler as (request?: RequestInit) => unknown)(init)
          : handler;
      return response(result, init?.method === "POST" ? 201 : 200);
    },
  );
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

function response(data: unknown, status: number): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => data,
  } as Response;
}
