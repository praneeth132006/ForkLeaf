import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { ACTIVE_COOKIE } from "./lib/session-cookies";
import { config, policy, proxy } from "./proxy";

/** One directive's sources, split out of the header. */
function directive(csp: string, name: string): string[] {
  const found = csp
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${name} `));
  return found ? found.split(/\s+/).slice(1) : [];
}

describe("the content security policy and PostHog", () => {
  it("lets events reach PostHog, which it used to block on every page", () => {
    const csp = policy("abc", false, undefined);
    expect(directive(csp, "connect-src")).toContain("https://*.i.posthog.com");
  });

  it("lets Google Analytics hits that go to google.com through, and nothing else there", () => {
    const sources = directive(policy("abc", false, undefined), "connect-src");
    expect(sources).toContain("https://www.google.com/g/collect");
    expect(sources).not.toContain("https://www.google.com");
    expect(sources).not.toContain("https://*.google.com");
  });

  it("lets prerendered pages load PostHog's config, where there is no strict-dynamic", () => {
    expect(directive(policy(null, false, undefined), "script-src")).toContain(
      "https://*.i.posthog.com",
    );
  });

  it("allows a configured host, and nothing that is not https", () => {
    expect(
      directive(policy("abc", false, "https://eu.posthog.example.com/"), "connect-src"),
    ).toContain("https://eu.posthog.example.com");
    const insecure = directive(policy("abc", false, "http://tracker.example.com"), "connect-src");
    expect(insecure.join(" ")).not.toContain("tracker.example.com");
    expect(directive(policy("abc", false, "not a url"), "connect-src")).not.toContain("not");
  });

  it("lets the assistant reach a model, and nothing else new", () => {
    const sources = directive(policy("abc", false, undefined), "connect-src");
    // Claude, OpenAI and OpenRouter by name; Gemini is under the googleapis
    // wildcard Firebase already needed.
    expect(sources).toContain("https://api.anthropic.com");
    expect(sources).toContain("https://api.openai.com");
    expect(sources).toContain("https://openrouter.ai");
    expect(sources).toContain("https://*.googleapis.com");
    // A model on the reader's own machine, on whichever port it chose.
    expect(sources).toContain("http://localhost:*");
    expect(sources).toContain("http://127.0.0.1:*");
    // The widening is to named hosts only: nothing here allows any https host.
    expect(sources).not.toContain("https:");
    expect(sources).not.toContain("*");
  });

  /**
   * The bug this is here for: an image kept on this device is handed to the
   * page as an object URL, and reading it back — which is how an export
   * carries its pictures — is a connection as far as this policy goes. Every
   * exported PDF, HTML and Word file left with its images missing.
   */
  it("lets the page read back bytes it holds, which is how an export carries its images", () => {
    const sources = directive(policy("abc", false, undefined), "connect-src");
    expect(sources).toContain("blob:");
    // Reading a handle to our own bytes is not permission to reach a host.
    expect(sources).not.toContain("https:");
    expect(sources).not.toContain("data:");
  });

  it("keeps a nonced page strict", () => {
    const script = directive(policy("abc", false, undefined), "script-src");
    expect(script).toContain("'strict-dynamic'");
    expect(script).not.toContain("'unsafe-inline'");
  });
});

describe("which requests get the security headers", () => {
  it("does not let a request header opt out of them", () => {
    // `missing` or `has` here would hand the decision to whoever is asking.
    for (const rule of config.matcher) expect(Object.keys(rule)).toEqual(["source"]);
  });
});

describe("the home page", () => {
  const visit = (url: string, cookie = "") =>
    proxy(new NextRequest(url, cookie ? { headers: { cookie } } : {})).headers.get("location");

  it("sends somebody signed in to their notes, unless they asked for the page", () => {
    const cookie = `${ACTIVE_COOKIE}=1`;
    expect(visit("https://forkleaf.test/", cookie)).toBe("https://forkleaf.test/dashboard");
    expect(visit("https://forkleaf.test/?home=1", cookie)).toBeNull();
    expect(visit("https://forkleaf.test/?error=access_denied", cookie)).toBeNull();
    expect(visit("https://forkleaf.test/")).toBeNull();
  });
});
