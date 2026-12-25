// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { SEAL_DELAY_MS, useEncryptedNotes, type WriteDocument } from "./useEncryptedNotes";
import { WrongPassphraseError, decryptNote, encryptNote, isEncrypted } from "@/lib/encryption";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const FAST = 100_000;
const PASS = "river piano lantern oak";

function setup() {
  const files = new Map<string, { content: string; frontmatter: Record<string, unknown> }>();
  const writeDocument = vi.fn(
    async (path: string, content: string, frontmatter: Record<string, unknown>) => {
      files.set(path, { content, frontmatter });
      return true;
    },
  );
  const hook = renderHook(() => useEncryptedNotes(writeDocument, { iterations: FAST }));
  return { hook, files, writeDocument };
}

describe("useEncryptedNotes", () => {
  it("encrypts a note, writing no title or tags, and keeps it open", async () => {
    const { hook, files } = setup();
    await act(() =>
      hook.result.current.encrypt(
        "diary.md",
        "# Dear diary",
        { title: "Diary", tags: ["x"] },
        PASS,
      ),
    );

    const file = files.get("diary.md")!;
    expect(isEncrypted(file.content)).toBe(true);
    expect(file.frontmatter).toEqual({});
    expect(await decryptNote(file.content, PASS)).toContain("title: Diary");

    const opened = hook.result.current.openedFor({ path: "diary.md", content: file.content });
    expect(opened?.body).toBe("# Dear diary");
  });

  it("opens a sealed note with its passphrase, and refuses a wrong one", async () => {
    const { hook } = setup();
    const content = await encryptNote("---\ntitle: Plans\n---\n\nSecret plans", PASS, FAST);

    // Asserted inside act: a rejected act() leaves the test renderer broken for every test after it.
    await act(async () => {
      await expect(
        hook.result.current.open("plans.md", content, "wrong passphrase"),
      ).rejects.toBeInstanceOf(WrongPassphraseError);
    });
    expect(hook.result.current.openedFor({ path: "plans.md", content })).toBeUndefined();

    await act(() => hook.result.current.open("plans.md", content, PASS));
    const opened = hook.result.current.openedFor({ path: "plans.md", content });
    expect(opened?.body.trim()).toBe("Secret plans");
    expect(opened?.frontmatter).toEqual({ title: "Plans" });
  });

  it("seals and writes typing after a pause, and the result still opens", async () => {
    const { hook, files, writeDocument } = setup();
    await act(() => hook.result.current.encrypt("n.md", "first", {}, PASS));
    writeDocument.mockClear();

    act(() => {
      hook.result.current.save("n.md", "second");
      hook.result.current.save("n.md", "third");
    });
    expect(writeDocument).not.toHaveBeenCalled();

    await waitFor(() => expect(writeDocument).toHaveBeenCalledTimes(1), {
      timeout: SEAL_DELAY_MS + 3000,
    });
    const written = files.get("n.md")!.content;
    expect(await decryptNote(written, PASS)).toBe("third");
    // The note the editor now sees is still one this tab sealed, so it stays open.
    expect(hook.result.current.openedFor({ path: "n.md", content: written })?.body).toBe("third");
  });

  it("locks again when the file changes underneath, instead of overwriting it", async () => {
    const { hook, files } = setup();
    await act(() => hook.result.current.encrypt("n.md", "mine", {}, PASS));
    const fromElsewhere = await encryptNote("theirs", PASS, FAST);
    expect(files.get("n.md")!.content).not.toBe(fromElsewhere);
    expect(hook.result.current.openedFor({ path: "n.md", content: fromElsewhere })).toBeUndefined();
  });

  it("writes pending typing before locking, then forgets the key", async () => {
    const { hook, files } = setup();
    await act(() => hook.result.current.encrypt("n.md", "draft", {}, PASS));
    act(() => hook.result.current.save("n.md", "draft, finished"));
    await act(() => hook.result.current.lock("n.md"));

    const content = files.get("n.md")!.content;
    expect(await decryptNote(content, PASS)).toBe("draft, finished");
    expect(hook.result.current.openedFor({ path: "n.md", content })).toBeUndefined();
  });

  it("changes the passphrase without ever writing the words", async () => {
    const { hook, files, writeDocument } = setup();
    await act(() => hook.result.current.encrypt("n.md", "secret words", {}, PASS));
    act(() => hook.result.current.save("n.md", "secret words, edited"));
    await act(async () => {
      expect(await hook.result.current.changePassphrase("n.md", "another long phrase")).toBe(true);
    });
    const content = files.get("n.md")!.content;
    expect(await decryptNote(content, "another long phrase")).toBe("secret words, edited");
    await expect(decryptNote(content, PASS)).rejects.toThrow();
    expect(writeDocument.mock.calls.some((call) => call[1].includes("secret"))).toBe(false);
    expect(hook.result.current.openedFor({ path: "n.md", content })?.body).toContain("edited");
  });

  it("locks every open note at once, writing what was waiting", async () => {
    const { hook, files } = setup();
    await act(() => hook.result.current.encrypt("a.md", "a", {}, PASS));
    await act(() => hook.result.current.encrypt("b.md", "b", {}, PASS));
    act(() => hook.result.current.save("b.md", "b2"));
    await act(() => hook.result.current.lockAll());
    expect(hook.result.current.anyOpen).toBe(false);
    expect(await decryptNote(files.get("b.md")!.content, PASS)).toBe("b2");
  });

  it("removes encryption, writing the words and properties back", async () => {
    const { hook, files } = setup();
    await act(() => hook.result.current.encrypt("n.md", "plain again", { tags: ["a"] }, PASS));
    await act(async () => {
      expect(await hook.result.current.decrypt("n.md")).toBe(true);
    });
    expect(files.get("n.md")).toEqual({ content: "plain again", frontmatter: { tags: ["a"] } });
  });

  it("forgets a note it could not write when encrypting", async () => {
    const writeDocument = vi.fn<WriteDocument>(async () => false);
    const hook = renderHook(() => useEncryptedNotes(writeDocument, { iterations: FAST }));
    let written = true;
    await act(async () => {
      written = await hook.result.current.encrypt("n.md", "x", {}, PASS);
    });
    expect(written).toBe(false);
    const envelope = writeDocument.mock.calls[0]![1];
    expect(hook.result.current.openedFor({ path: "n.md", content: envelope })).toBeUndefined();
  });

  it("ignores a plain note", () => {
    const { hook } = setup();
    expect(hook.result.current.openedFor({ path: "p.md", content: "# Plain" })).toBeUndefined();
    expect(hook.result.current.openedFor(null)).toBeUndefined();
  });
});

describe("useEncryptedNotes — encrypted for people", () => {
  it("seals for readers, reseals on save, and another reader opens it", async () => {
    const { createKey, isShared, openShared } = await import("@/lib/shared-encryption");
    const alice = await createKey("alice", "alice passphrase long", FAST);
    const bob = await createKey("bob", "bob passphrase is long", FAST);
    const readers = [alice, bob].map((made) => ({
      name: made.file.name,
      fingerprint: made.file.fingerprint,
      publicKey: made.file.publicKey,
    }));
    const { hook, files } = setup();

    await act(() =>
      hook.result.current.encryptFor("team/plan.md", "# Plan\n\nv1", { tags: ["x"] }, readers),
    );
    const first = files.get("team/plan.md")!;
    expect(isShared(first.content)).toBe(true);
    expect(isEncrypted(first.content)).toBe(true);
    expect(first.frontmatter).toEqual({});

    vi.useFakeTimers();
    act(() => hook.result.current.save("team/plan.md", "# Plan\n\nv2"));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(SEAL_DELAY_MS + 10);
    });
    vi.useRealTimers();
    // The timer only starts the reseal; the WebCrypto work behind it is real,
    // and on a loaded machine it can still be running at this point.
    await waitFor(() => expect(files.get("team/plan.md")!.content).not.toBe(first.content));
    const second = files.get("team/plan.md")!.content;
    expect(second).not.toContain("# Plan");
    expect((await openShared(second, bob.identity)).plaintext).toContain("# Plan\n\nv2");

    const other = setup();
    await act(() => other.hook.result.current.openFor("team/plan.md", second, bob.identity));
    expect(
      other.hook.result.current.openedFor({ path: "team/plan.md", content: second })?.body.trim(),
    ).toBe("# Plan\n\nv2");
  });
});
