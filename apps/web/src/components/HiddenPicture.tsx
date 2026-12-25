import type { Box } from "@/lib/picture-cards";

/** A picture with one part covered, or outlined once the answer is shown. */
export function HiddenPicture({
  src,
  alt,
  box,
  revealed,
}: {
  src: string;
  alt: string;
  box: Box;
  revealed: boolean;
}) {
  return (
    <span className="relative mx-auto mb-4 block w-fit">
      {/* eslint-disable-next-line @next/next/no-img-element -- a note's own picture */}
      <img
        src={src}
        alt={alt}
        draggable={false}
        className="block max-h-[45vh] max-w-full rounded"
      />
      <span
        data-testid="hidden-part"
        className={`absolute rounded-sm border-2 border-[var(--fl-accent)] ${
          revealed ? "" : "bg-[var(--fl-accent)]"
        }`}
        style={{
          left: `${box.left}%`,
          top: `${box.top}%`,
          width: `${box.width}%`,
          height: `${box.height}%`,
        }}
      />
    </span>
  );
}
