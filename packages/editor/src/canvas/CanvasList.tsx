import type { Canvas, CanvasNode } from "@forkleaf/markdown-engine";

export function nodeLabel(node: CanvasNode): string {
  if (node.type === "text") return node.text.replace(/\s+/g, " ").trim() || "Empty card";
  if (node.type === "file")
    return node.file
      .split("/")
      .pop()!
      .replace(/\.mdx?$/i, "");
  if (node.type === "link") return node.url;
  return node.label || "Group";
}

/**
 * Any board, read from top to bottom: each card, what group it is in and
 * where its lines lead. A drawing says that by position, which a screen
 * reader cannot see and a phone can hardly show.
 */
export function CanvasList({
  canvas,
  onOpenNote,
  className,
}: {
  canvas: Canvas;
  onOpenNote?: (path: string) => void;
  className?: string;
}) {
  const inReadingOrder = (a: CanvasNode, b: CanvasNode) => a.y - b.y || a.x - b.x;
  const names = new Map(canvas.nodes.map((node) => [node.id, nodeLabel(node)]));
  const groups = canvas.nodes.filter((node) => node.type === "group").sort(inReadingOrder);
  const cards = canvas.nodes.filter((node) => node.type !== "group").sort(inReadingOrder);
  const groupOf = (card: CanvasNode) => {
    const [x, y] = [card.x + card.width / 2, card.y + card.height / 2];
    // The smallest one around it, for groups inside groups.
    return groups
      .filter((g) => x >= g.x && x <= g.x + g.width && y >= g.y && y <= g.y + g.height)
      .sort((a, b) => a.width * a.height - b.width * b.height)[0]?.id;
  };

  const list = (inside: CanvasNode[]) => (
    <ul className="grid gap-1.5">
      {inside.map((card) => {
        const leads = canvas.edges.filter((edge) => edge.fromNode === card.id);
        return (
          <li
            key={card.id}
            className="rounded-lg border border-[var(--fl-border)] bg-[var(--fl-surface)] px-3 py-2"
          >
            {card.type === "file" && onOpenNote ? (
              <button
                type="button"
                onClick={() => onOpenNote(card.file)}
                className="text-left text-[var(--fl-accent)] underline underline-offset-2"
              >
                {nodeLabel(card)}
              </button>
            ) : (
              nodeLabel(card)
            )}
            {leads.length > 0 && (
              <ul className="mt-1 text-[12.5px] text-[var(--fl-muted)]">
                {leads.map((edge) => (
                  <li key={edge.id}>
                    {edge.label ? `${edge.label}: ` : "Leads to "}
                    {names.get(edge.toNode) ?? "a missing card"}
                  </li>
                ))}
              </ul>
            )}
          </li>
        );
      })}
    </ul>
  );

  const loose = cards.filter((card) => !groupOf(card));
  return (
    <div className={`overflow-auto text-[14px] text-[var(--fl-text)] ${className ?? ""}`}>
      <div className="grid gap-4 p-1">
        {cards.length === 0 && <p className="text-[var(--fl-muted)]">No cards yet.</p>}
        {groups.map((group) => {
          const inside = cards.filter((card) => groupOf(card) === group.id);
          return inside.length === 0 ? null : (
            <section key={group.id} aria-label={nodeLabel(group)}>
              <h4 className="mb-1.5 font-semibold">{nodeLabel(group)}</h4>
              {list(inside)}
            </section>
          );
        })}
        {loose.length > 0 && list(loose)}
      </div>
    </div>
  );
}
