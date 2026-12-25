import { afterEach, beforeEach, expect, it, vi } from "vitest";

const session = vi.fn();
vi.mock("@/lib/session", () => ({
  getSession: () => session(),
  getLiveSession: () => session(),
}));
const lookup = vi.fn();
vi.mock("node:dns/promises", () => ({ lookup: (...args: unknown[]) => lookup(...args) }));

const { GET } = await import("./route");
const { resetRateLimits } = await import("@/lib/rate-limit");

const get = async (doi: string) => {
  const response = await GET(
    new Request(`http://localhost/api/reference?doi=${encodeURIComponent(doi)}`) as never,
  );
  return { status: response.status, body: await response.json() };
};

beforeEach(() => {
  resetRateLimits();
  session.mockResolvedValue({ token: "t" });
  lookup.mockResolvedValue([{ address: "93.184.216.34", family: 4 }]);
});
afterEach(() => vi.unstubAllGlobals());

it("follows doi.org to whoever holds the reference", async () => {
  const asked: string[] = [];
  vi.stubGlobal("fetch", async (url: URL | string) => {
    asked.push(String(url));
    return asked.length === 1
      ? new Response(null, { status: 302, headers: { location: "https://api.example.org/x" } })
      : new Response(" @article{Smith_2020, title={A}}");
  });
  const { body } = await get("https://doi.org/10.1000/ab(c)");
  expect(body).toEqual({ bibtex: "@article{Smith_2020, title={A}}" });
  expect(asked[0]).toBe("https://doi.org/10.1000/ab(c)");
});

it("asks nobody about something that is not a DOI, or for somebody signed out", async () => {
  const fetch = vi.fn();
  vi.stubGlobal("fetch", fetch);
  expect((await get("http://127.0.0.1/")).status).toBe(400);
  session.mockResolvedValue(null);
  expect((await get("10.1000/abc")).status).toBe(401);
  expect(fetch).not.toHaveBeenCalled();
});

it("says when a DOI is not registered, and never passes a web page on", async () => {
  vi.stubGlobal("fetch", async () => new Response("", { status: 404 }));
  expect((await get("10.1000/abc")).status).toBe(404);
  vi.stubGlobal("fetch", async () => new Response("<html>"));
  expect((await get("10.1000/abc")).status).toBe(502);
});
