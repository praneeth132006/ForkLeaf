/**
 * The size written into a picture's description: `![A chart|400](chart.png)`.
 *
 * Markdown has no way to say how wide a picture is. This is Obsidian's, so a
 * vault keeps its sizes here and the file still reads sensibly on github.com.
 */
export function imageSize(alt: string): { alt: string; width?: number; height?: number } {
  const size = /^(.*)\|(\d{1,4})(?:x(\d{1,4}))?$/.exec(alt);
  if (!size) return { alt };
  return {
    alt: size[1]!.trim(),
    width: Number(size[2]),
    ...(size[3] ? { height: Number(size[3]) } : {}),
  };
}
