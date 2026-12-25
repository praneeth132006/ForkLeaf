"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { BootScreen } from "@/components/BootScreen";
import { unpackNote, type SharedNote } from "@/lib/read-link";
import { waitingPicture } from "@/lib/remote-pictures";

const Preview = dynamic(() => import("@forkleaf/editor").then((mod) => mod.Preview), {
  ssr: false,
});

/** Nothing is fetched for a note somebody else wrote, its pictures included. */
const noPictures = (src: string) => (src.startsWith("data:image/") ? src : waitingPicture(src));

/** The note held in this page's own address. */
export function ReadWindow() {
  const [note, setNote] = useState<SharedNote | null | undefined>(undefined);

  useEffect(() => {
    let turn = 0;
    const read = () => {
      const mine = ++turn;
      void unpackNote(window.location.hash).then((found) => {
        if (mine !== turn) return;
        setNote(found);
        if (found?.title) document.title = `${found.title} · ForkLeaf`;
      });
    };
    read();
    window.addEventListener("hashchange", read);
    return () => {
      turn = -1;
      window.removeEventListener("hashchange", read);
    };
  }, []);

  if (note === undefined) return <BootScreen message="Opening the note…" />;
  return (
    <main className="mx-auto min-h-screen max-w-3xl px-5 py-10 text-[var(--fl-text)]">
      {note === null ? (
        <>
          <h1 className="text-[22px] font-semibold">This link does not open</h1>
          <p className="mt-3">
            It was probably cut short on its way here. Ask for it again, as a file or in a message
            that keeps long links whole.
          </p>
        </>
      ) : (
        <>
          <p className="mb-8 rounded-lg border border-[var(--fl-border)] px-4 py-2.5 text-[13px] text-[var(--fl-muted)]">
            {note.title ? `“${note.title}”, shared` : "A note shared"} with you to read. ForkLeaf
            has no copy of it and did not check who wrote it.
          </p>
          <Preview markdown={note.markdown} resolveImageSrc={noPictures} />
        </>
      )}
    </main>
  );
}
