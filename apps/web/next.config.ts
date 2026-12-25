import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Nobody needs telling what this runs on.
  poweredByHeader: false,

  /**
   * The floating "N" badge in the corner of every dev page.
   *
   * It overlaps the bottom-left of the editor — the sidebar's sign-in button
   * and the status bar both sit under it — so it is not a neutral overlay, it
   * hides controls. Development only; it never shipped to production, but the
   * people looking at ForkLeaf most often are looking at a dev server.
   */
  devIndicators: false,

  // Workspace packages ship TypeScript source rather than a build output, which
  // removes the build-order dance between packages and keeps HMR working across
  // the monorepo. Next compiles them as part of the app.
  transpilePackages: [
    "@forkleaf/types",
    "@forkleaf/markdown-engine",
    "@forkleaf/github-client",
    "@forkleaf/store",
    "@forkleaf/diagrams",
    "@forkleaf/exporter",
    "@forkleaf/editor",
    "@forkleaf/pdf",
    "@forkleaf/mcp",
  ],

  /**
   * `/changelog` renders the repository's CHANGELOG.md, copied into
   * `content/` by scripts/copy-changelog.mjs before dev and build. Shipped with
   * that page explicitly, because the page reads it with a path the tracer is
   * told to leave alone.
   */
  outputFileTracingIncludes: {
    "/changelog": ["./content/CHANGELOG.md"],
  },

  /**
   * Baseline headers for every response, including the static assets that
   * `src/proxy.ts` deliberately skips. The policy work that needs a per-request
   * value — Content-Security-Policy with its nonce, HSTS, the cross-origin
   * isolation headers — lives in the proxy instead.
   */
  /** Addresses people guess. */
  async redirects() {
    return ["/login", "/signin", "/signup", "/register"].map((source) => ({
      source,
      destination: "/sign-in",
      permanent: false,
    }));
  },

  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            // The microphone is for voice notes, on ForkLeaf's own pages. The
            // browser still asks before the first recording.
            value:
              "camera=(), microphone=(self), geolocation=(), payment=(), usb=(), interest-cohort=()",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
