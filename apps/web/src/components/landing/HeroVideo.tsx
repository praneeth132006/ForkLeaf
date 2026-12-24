"use client";

import { useState } from "react";
import { track } from "@/lib/firebase/analytics";

/**
 * The walkthrough, as a facade.
 *
 * The hero used to mount the YouTube iframe on load. Two things were wrong
 * with that. The first is what it looked like: the embed brings its own title
 * bar, channel name and "Watch on YouTube" button, so the most valuable
 * rectangle on the page was wearing somebody else's interface. The second is
 * what it cost — the player is the better part of a megabyte of script, fetched
 * on every visit, for a video most visitors never press.
 *
 * So nothing is requested until somebody asks for it. The still below is drawn
 * in CSS: no poster image, not even one from `i.ytimg.com`, because a request
 * to Google's CDN on page load is exactly the thing the section two screens
 * further down promises does not happen. Pressing play swaps in the real
 * iframe with `autoplay=1`, which is the first moment YouTube hears about any
 * of this.
 */
export function HeroVideo({ videoId, title }: { videoId: string; title: string }) {
  const [playing, setPlaying] = useState(false);

  return (
    <div className="overflow-hidden rounded-2xl border border-[var(--fl-border)] bg-[var(--fl-surface)] p-1.5 shadow-[0_30px_80px_-30px_rgba(0,0,0,0.45)]">
      <div className="relative aspect-video overflow-hidden rounded-xl bg-[#0a0a0a]">
        {playing ? (
          <iframe
            src={`https://www.youtube-nocookie.com/embed/${videoId}?rel=0&modestbranding=1&autoplay=1`}
            title={title}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
            className="absolute inset-0 h-full w-full border-0"
          />
        ) : (
          <button
            type="button"
            onClick={() => {
              track("walkthrough_video_played");
              setPlaying(true);
            }}
            aria-label={`Play: ${title}`}
            className="group absolute inset-0 flex h-full w-full flex-col items-center justify-center gap-5"
          >
            {/* The still. A wash and a dot grid rather than a frame of the
                video, because a frame would have to be fetched from
                somewhere, and the one claim this page cannot afford to be
                loose about is which servers it talks to. */}
            <span
              aria-hidden="true"
              className="fl-dotgrid absolute inset-0 opacity-30 [mask-image:radial-gradient(ellipse_70%_60%_at_50%_50%,#000_10%,transparent_75%)]"
            />
            <span
              aria-hidden="true"
              className="absolute left-1/2 top-1/2 h-[320px] w-[520px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[var(--fl-accent)] opacity-[0.18] blur-[110px] transition-opacity duration-500 group-hover:opacity-[0.26]"
            />

            <span className="relative flex h-16 w-16 items-center justify-center rounded-full border border-white/20 bg-white/10 backdrop-blur-sm transition-transform duration-300 group-hover:scale-105">
              <svg viewBox="0 0 24 24" aria-hidden="true" className="ml-0.5 h-6 w-6 fill-white">
                <path d="M8 5.5v13l11-6.5z" />
              </svg>
            </span>

            <span className="relative flex flex-col items-center gap-1.5 px-6 text-center">
              <span className="text-[15px] font-medium text-white/90">Watch the walkthrough</span>
              <span className="text-[13px] text-white/50">
                A couple of minutes, from empty repo to published note
              </span>
            </span>
          </button>
        )}
      </div>
    </div>
  );
}
