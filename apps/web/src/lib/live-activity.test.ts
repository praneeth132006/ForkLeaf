import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { noteMarker } from "@forkleaf/github-client";
import {
  activityFromWebhook,
  activityKey,
  excerptOf,
  readActivity,
  verifySignature,
} from "./live-activity";

const sign = (secret: string, body: string) =>
  `sha256=${createHmac("sha256", secret).update(body).digest("hex")}`;

describe("verifySignature", () => {
  it("accepts GitHub's signature and refuses anything else", async () => {
    const body = '{"action":"created"}';
    expect(await verifySignature("s3cret", body, sign("s3cret", body))).toBe(true);
    expect(await verifySignature("s3cret", body, sign("wrong", body))).toBe(false);
    expect(await verifySignature("s3cret", `${body} `, sign("s3cret", body))).toBe(false);
    expect(await verifySignature("s3cret", body, null)).toBe(false);
    expect(await verifySignature("s3cret", body, "sha1=abc")).toBe(false);
    expect(await verifySignature("s3cret", body, "sha256=zz")).toBe(false);
  });

  it("accepts an upper-case signature", async () => {
    const body = "{}";
    expect(
      await verifySignature("k", body, sign("k", body).toUpperCase().replace("SHA256", "sha256")),
    ).toBe(true);
  });
});

describe("activityFromWebhook", () => {
  const now = new Date("2026-10-10T09:00:00Z");
  const base = {
    repository: { full_name: "Me/Notes" },
    sender: { login: "ada" },
    discussion: { number: 12, title: "Rotate keys?", body: `x\n${noteMarker("ops/keys.md")}` },
  };

  it("turns a new comment into an entry, with the start of the message", () => {
    expect(
      activityFromWebhook(
        "discussion_comment",
        {
          ...base,
          action: "created",
          comment: { body: "Monthly, with the script.", parent_id: null },
        },
        now,
      ),
    ).toEqual({
      owner: "Me",
      repo: "Notes",
      entry: {
        n: 12,
        kind: "comment",
        title: "Rotate keys?",
        by: "ada",
        at: "2026-10-10T09:00:00.000Z",
        note: "ops/keys.md",
        excerpt: "Monthly, with the script.",
      },
    });
  });

  it("tells a reply from a comment", () => {
    const activity = activityFromWebhook("discussion_comment", {
      ...base,
      action: "created",
      comment: { body: "Thanks", parent_id: 4 },
    });
    expect(activity?.entry.kind).toBe("reply");
  });

  it("keeps no text for an edit or a deletion", () => {
    for (const action of ["edited", "deleted"]) {
      const activity = activityFromWebhook("discussion_comment", {
        ...base,
        action,
        comment: { body: "secret new wording" },
      });
      expect(activity?.entry).toMatchObject({ kind: action, excerpt: null });
    }
  });

  it("records a new discussion with its opening words, and answers, locks and the rest", () => {
    expect(
      activityFromWebhook("discussion", {
        ...base,
        action: "created",
        discussion: { number: 13, title: "New", body: "What about **this**?" },
      })?.entry,
    ).toMatchObject({ n: 13, kind: "discussion", excerpt: "What about **this**?", note: null });
    expect(activityFromWebhook("discussion", { ...base, action: "answered" })?.entry.kind).toBe(
      "answered",
    );
    expect(activityFromWebhook("discussion", { ...base, action: "transferred" })?.entry.kind).toBe(
      "other",
    );
  });

  it("ignores anything that is not about a discussion", () => {
    expect(activityFromWebhook("push", base)).toBeNull();
    expect(activityFromWebhook("discussion", { action: "created" })).toBeNull();
  });
});

describe("excerptOf", () => {
  it("drops markers, folds whitespace and shortens", () => {
    expect(excerptOf(`Hello\n\n  there <!-- sha1: abc -->`)).toBe("Hello there");
    expect(excerptOf("x".repeat(200))).toHaveLength(140);
    expect(excerptOf("x".repeat(200))!.endsWith("…")).toBe(true);
    expect(excerptOf("<!-- only a marker -->")).toBeNull();
    expect(excerptOf(null)).toBeNull();
  });
});

describe("activityKey", () => {
  it("is one log per repository, whatever the case it is written in", () => {
    expect(activityKey("Me", "Notes")).toBe(activityKey("me", "notes"));
  });
});

describe("readActivity", () => {
  const store = (version: number, versions: number[]) => {
    const reads = { log: 0 };
    return {
      reads,
      logVersion: async () => version,
      log: async () => {
        reads.log += 1;
        return { version, entries: versions.map((v) => ({ v, n: v })) };
      },
    };
  };

  it("starts from now for a browser that has seen nothing", async () => {
    expect(await readActivity(store(5, [5, 4]), "k", null)).toEqual({ version: 5, entries: [] });
  });

  it("gives what is new, oldest first", async () => {
    const news = await readActivity(store(7, [7, 6, 5]), "k", 5);
    expect(news.version).toBe(7);
    expect(news.entries.map((entry) => entry.v)).toEqual([6, 7]);
  });

  it("reads the entries only when the version has moved", async () => {
    const quiet = store(5, [5]);
    expect(await readActivity(quiet, "k", 5)).toEqual({ version: 5, entries: [] });
    expect(quiet.reads.log).toBe(0);
  });

  it("starts again when the log has been reset under it", async () => {
    expect(await readActivity(store(2, [2, 1]), "k", 40)).toEqual({ version: 2, entries: [] });
  });

  it("does not skip an entry that is counted but not written yet", async () => {
    expect(await readActivity(store(6, [5]), "k", 5)).toEqual({ version: 5, entries: [] });
  });
});
