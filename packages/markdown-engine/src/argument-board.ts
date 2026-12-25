import {
  bounds,
  newId,
  removeNodes,
  type Canvas,
  type CanvasEdge,
  type CanvasNode,
  type GroupNode,
  type TextNode,
} from "./canvas";

/**
 * An argument on a canvas: which cards are the claim, the reasons, the evidence
 * and the objections, and where each of them goes.
 *
 * The board stays an ordinary JSON Canvas. A card's part in the argument is the
 * word on its first line, and what it belongs to is the arrow leaving it — so a
 * map made before this file existed, or rearranged by hand, still reads.
 */

export type BoardRole = "claim" | "reason" | "evidence" | "objection";

export interface ArgumentCard {
  id: string;
  /** The card's words, without the role on its first line. */
  text: string;
  evidence: ArgumentCard[];
  /** On an objection: the reasons given in reply to it. */
  answers?: ArgumentCard[];
}

export interface ArgumentBoard {
  claim: ArgumentCard;
  reasons: ArgumentCard[];
  objections: ArgumentCard[];
  /** Evidence with no arrow to anything. */
  loose: ArgumentCard[];
  /** Cards with words but no part in the argument yet. */
  others: ArgumentCard[];
}

const ROLE = /^(Claim|Reason|Evidence|Objection)[ \t]*(?:\n+|$)/;
const NO_EVIDENCE = "(No evidence yet)";

/** JSON Canvas's preset colours: 1 red, 2 orange, 4 green, 5 cyan, 6 purple. */
export const ARGUMENT_COLORS = {
  claim: "6",
  supported: "4",
  weak: "1",
  evidence: "5",
  objection: "2",
} as const;

export function argumentRole(text: string): BoardRole | null {
  const match = ROLE.exec(text);
  return match ? (match[1]!.toLowerCase() as BoardRole) : null;
}

export function argumentText(text: string): string {
  const body = text.replace(ROLE, "").trimEnd();
  return body.endsWith(NO_EVIDENCE) ? body.slice(0, -NO_EVIDENCE.length).trimEnd() : body;
}

/** The text of a card in a given role, as it is stored. */
export function argumentCardText(role: BoardRole, text: string): string {
  return `${role[0]!.toUpperCase()}${role.slice(1)}\n\n${text}`;
}

const isInside = (node: CanvasNode, group: GroupNode) =>
  node.x >= group.x &&
  node.y >= group.y &&
  node.x + node.width <= group.x + group.width &&
  node.y + node.height <= group.y + group.height;

/** The argument drawn on a board, or null when the board does not hold one. */
export function readArgumentBoard(canvas: Canvas): ArgumentBoard | null {
  const roles = new Map<string, BoardRole>();
  const cards = new Map<string, ArgumentCard>();
  const others: ArgumentCard[] = [];
  for (const node of canvas.nodes) {
    if (node.type !== "text") continue;
    const role = argumentRole(node.text);
    if (!role) {
      if (node.text.trim()) others.push({ id: node.id, text: node.text.trim(), evidence: [] });
      continue;
    }
    roles.set(node.id, role);
    cards.set(node.id, { id: node.id, text: argumentText(node.text), evidence: [] });
  }
  const claimId = [...roles].find(([, role]) => role === "claim")?.[0];
  if (!claimId || cards.size < 2) return null;

  const target = new Map<string, string>();
  for (const edge of canvas.edges) {
    const to = roles.get(edge.toNode);
    if (!to || to === "evidence") continue;
    // A reason joined to an objection answers it, whatever else it points at.
    const answers = to === "objection" && roles.get(edge.fromNode) === "reason";
    if (answers || !target.has(edge.fromNode)) target.set(edge.fromNode, edge.toNode);
  }
  // Evidence in a group belongs to whatever the group's arrow points at.
  const groups = canvas.nodes.filter(
    (node): node is GroupNode => node.type === "group" && target.has(node.id),
  );

  const board: ArgumentBoard = {
    claim: cards.get(claimId)!,
    reasons: [],
    objections: [],
    loose: [],
    others,
  };
  for (const node of canvas.nodes) {
    const role = roles.get(node.id);
    if (!role || node.id === claimId) continue;
    const card = cards.get(node.id)!;
    if (role === "reason") {
      const about = target.get(node.id);
      const objection = about && roles.get(about) === "objection" ? cards.get(about) : undefined;
      if (objection) (objection.answers ??= []).push(card);
      else board.reasons.push(card);
    } else if (role === "objection") board.objections.push(card);
    else if (role === "evidence") {
      const group = groups.find((each) => isInside(node, each));
      const owner = target.get(node.id) ?? (group && target.get(group.id));
      const list = owner ? cards.get(owner)?.evidence : undefined;
      (list ?? board.loose).push(card);
    } else if (role === "claim") {
      // A second claim is still something being argued.
      board.reasons.push(card);
    }
  }
  return board;
}

const answersOf = (board: ArgumentBoard) =>
  board.objections.flatMap((objection) => objection.answers ?? []);

/** Keeps "no evidence yet" and its red true to what the board now holds. */
export function refreshArgument(canvas: Canvas): Canvas {
  const board = readArgumentBoard(canvas);
  if (!board) return canvas;
  const weak = new Map(board.reasons.map((card) => [card.id, card.evidence.length === 0]));
  // A reply is complete as it stands; it is not a reason waiting for evidence.
  for (const card of answersOf(board)) weak.set(card.id, false);
  const ours = (color: string | undefined) =>
    color === ARGUMENT_COLORS.weak || color === ARGUMENT_COLORS.supported;

  const nodes = canvas.nodes.map((node) => {
    const isWeak = weak.get(node.id);
    if (node.type !== "text" || isWeak === undefined || argumentRole(node.text) !== "reason") {
      return node;
    }
    const text = argumentCardText("reason", argumentText(node.text));
    return {
      ...node,
      text: isWeak ? `${text}\n\n${NO_EVIDENCE}` : text,
      // A colour somebody picked themselves is theirs.
      ...(ours(node.color)
        ? { color: isWeak ? ARGUMENT_COLORS.weak : ARGUMENT_COLORS.supported }
        : {}),
    };
  });
  const edges = canvas.edges.map((edge) => {
    const isWeak = weak.get(edge.fromNode);
    if (isWeak === undefined) return edge;
    if (isWeak) return edge.color ? edge : { ...edge, color: ARGUMENT_COLORS.weak };
    if (edge.color !== ARGUMENT_COLORS.weak) return edge;
    const rest = { ...edge };
    delete rest.color;
    return rest;
  });
  return { ...canvas, nodes, edges };
}

const WIDTH = 320;
const GAP = 32;
/** Room between columns for the arrows and their labels. */
const GUTTER = 140;
const PADDING = 24;
const GROUP_TOP = 40;

/** Tall enough for the words, so a card does not cut its own text off. */
export function argumentCardHeight(text: string): number {
  const lines = text
    .split("\n")
    .reduce((sum, line) => sum + Math.max(1, Math.ceil(line.length / 36)), 0);
  return Math.min(420, 32 + lines * 20);
}

/**
 * Lays an argument out to be read left to right: objections, the claim, its
 * reasons one under another, and beside each reason the evidence for it.
 *
 * Several pieces of evidence share a frame with a single arrow. One arrow each
 * drew twenty lines through the cards between them and what they back.
 */
export function layoutArgument(input: Canvas): Canvas {
  const board = readArgumentBoard(input);
  if (!board) return input;

  // Frames from an earlier layout are drawn again from what they hold.
  const evidenceIds = new Set(
    [board.claim, ...board.reasons, ...board.objections, ...answersOf(board)].flatMap((card) =>
      card.evidence.map((each) => each.id),
    ),
  );
  const oldFrames = new Set(
    input.nodes
      .filter(
        (node): node is GroupNode =>
          node.type === "group" &&
          input.edges.some((edge) => edge.fromNode === node.id) &&
          input.nodes.some((each) => evidenceIds.has(each.id) && isInside(each, node)) &&
          input.nodes.every(
            (each) => each.id === node.id || evidenceIds.has(each.id) || !isInside(each, node),
          ),
      )
      .map((node) => node.id),
  );
  let canvas = refreshArgument(input);
  canvas = removeNodes(canvas, oldFrames);

  const place = new Map<string, { x: number; y: number; width: number; height: number }>();
  const heights = new Map(
    canvas.nodes.flatMap((node) =>
      node.type === "text" ? [[node.id, argumentCardHeight(node.text)] as const] : [],
    ),
  );
  const frames: GroupNode[] = [];
  // The arrow from evidence to what it backs is drawn again; any other arrow
  // somebody drew from it is theirs.
  const ownerOf = new Map(
    [board.claim, ...board.reasons].flatMap((card) =>
      card.evidence.map((each) => [each.id, card.id] as const),
    ),
  );
  const edges: CanvasEdge[] = canvas.edges.filter(
    (edge) => ownerOf.get(edge.fromNode) !== edge.toNode,
  );
  const freshId = () => newId({ ...canvas, nodes: [...canvas.nodes, ...frames], edges });
  const put = (id: string, x: number, y: number) =>
    place.set(id, { x, y, width: WIDTH, height: heights.get(id)! });
  const arrow = (from: string, to: string, toSide: "left" | "right", label: string) =>
    edges.push({
      id: freshId(),
      fromNode: from,
      fromSide: "left",
      toNode: to,
      toSide,
      toEnd: "arrow",
      label,
    });

  /** Cards in rows, three across at most. Returns the height used. */
  const evidenceBlock = (owner: string, cards: ArgumentCard[], x: number, y: number): number => {
    if (cards.length === 0) return 0;
    if (cards.length === 1) {
      const id = cards[0]!.id;
      put(id, x, y);
      arrow(id, owner, "right", "evidence");
      return heights.get(id)!;
    }
    const across = cards.length > 6 ? 3 : 2;
    let top = y + GROUP_TOP;
    for (let start = 0; start < cards.length; start += across) {
      const row = cards.slice(start, start + across);
      row.forEach((card, column) => put(card.id, x + PADDING + column * (WIDTH + GAP), top));
      top += Math.max(...row.map((card) => heights.get(card.id)!)) + GAP;
    }
    const height = top - GAP + PADDING - y;
    const id = freshId();
    frames.push({
      id,
      type: "group",
      label: `Evidence (${cards.length})`,
      x,
      y,
      width: PADDING * 2 + across * WIDTH + (across - 1) * GAP,
      height,
      color: ARGUMENT_COLORS.evidence,
    });
    arrow(id, owner, "right", "evidence");
    return height;
  };

  const reasonX = WIDTH + GUTTER;
  const evidenceX = reasonX + WIDTH + GUTTER;
  let y = 0;
  for (const reason of board.reasons) {
    const own = heights.get(reason.id)!;
    const used = evidenceBlock(reason.id, reason.evidence, evidenceX, y);
    const row = Math.max(own, used);
    put(reason.id, reasonX, y + (row - own) / 2);
    if (used > 0 && used < own) {
      const only = place.get(reason.evidence[0]!.id)!;
      only.y = y + (own - used) / 2;
    }
    y += row + GAP * 1.5;
  }
  const direct = evidenceBlock(board.claim.id, board.claim.evidence, reasonX, y);
  if (direct > 0) y += direct + GAP * 1.5;
  const middle = Math.max(0, y - GAP * 1.5) / 2;

  put(board.claim.id, 0, middle - heights.get(board.claim.id)! / 2);

  // Each objection with what backs it, and its answers beside it further left.
  const withEvidence = (cards: ArgumentCard[]) => cards.flatMap((card) => [card, ...card.evidence]);
  const stackHeight = (cards: ArgumentCard[]) =>
    cards.reduce((sum, card) => sum + heights.get(card.id)! + GAP, 0);
  const rows = board.objections.map((card) => {
    const own = withEvidence([card]);
    const answers = withEvidence(card.answers ?? []);
    return { own, answers, height: Math.max(stackHeight(own), stackHeight(answers)) };
  });
  let top = middle - (rows.reduce((sum, row) => sum + row.height, 0) - GAP) / 2;
  for (const row of rows) {
    [row.own, row.answers].forEach((cards, column) => {
      let at = top;
      for (const card of cards) {
        put(card.id, -(WIDTH + GUTTER) * (column + 1), at);
        at += heights.get(card.id)! + GAP;
      }
    });
    top += row.height;
  }
  const placed = canvas.nodes.map((node) => {
    const at = place.get(node.id);
    return at
      ? {
          ...node,
          x: Math.round(at.x),
          y: Math.round(at.y),
          width: at.width,
          height: Math.round(at.height),
        }
      : node;
  });
  const isPlaced = (node: CanvasNode) => place.has(node.id);

  // Anything else on the board — notes, links, cards of the reader's own — is
  // moved clear of the argument together, so it keeps its own arrangement.
  const others = placed.filter((node) => !isPlaced(node));
  const main = bounds([...placed.filter(isPlaced), ...frames]);
  const rest = bounds(others);
  const dx = main && rest ? Math.round(main.x - rest.x) : 0;
  const dy = main && rest ? Math.round(main.y + main.height + GAP * 3 - rest.y) : 0;

  const ids = new Set(board.reasons.map((card) => card.id));
  const against = new Set(board.objections.map((card) => card.id));
  const replies = new Set(answersOf(board).map((card) => card.id));
  return {
    ...canvas,
    nodes: [
      ...placed.map((node) =>
        isPlaced(node) ? node : ({ ...node, x: node.x + dx, y: node.y + dy } as CanvasNode),
      ),
      ...frames,
    ],
    edges: edges.map((edge) => {
      if (replies.has(edge.fromNode) && against.has(edge.toNode)) {
        return { ...edge, fromSide: "right", toSide: "left" };
      }
      if (edge.toNode !== board.claim.id) return edge;
      if (ids.has(edge.fromNode)) return { ...edge, fromSide: "left", toSide: "right" };
      if (against.has(edge.fromNode)) return { ...edge, fromSide: "right", toSide: "left" };
      return edge;
    }),
  };
}

const LABEL = { reason: "supports", evidence: "evidence", objection: "objects" } as const;
const ANSWERS = "answers";

/**
 * Gives a card a part in the argument, or a different one. A reason or an
 * objection that points at nothing is pointed at the claim; evidence is left for
 * whoever knows what it is evidence of.
 */
export function setArgumentRole(
  canvas: Canvas,
  id: string,
  role: Exclude<BoardRole, "claim">,
): Canvas {
  const board = readArgumentBoard(canvas);
  const node = canvas.nodes.find((each) => each.id === id);
  if (!board || node?.type !== "text" || id === board.claim.id) return canvas;

  const text = argumentCardText(role, argumentText(node.text));
  const color = role === "reason" ? ARGUMENT_COLORS.weak : ARGUMENT_COLORS[role];
  const objections = new Set(board.objections.map((card) => card.id));
  const edges = canvas.edges.map((edge) => {
    if (edge.fromNode !== id) return edge;
    const answers = role === "reason" && objections.has(edge.toNode);
    const rest = { ...edge, label: answers ? ANSWERS : LABEL[role] };
    delete rest.color;
    return role === "objection" ? { ...rest, color } : rest;
  });
  if (role !== "evidence" && !edges.some((edge) => edge.fromNode === id)) {
    edges.push({
      id: newId(canvas),
      fromNode: id,
      toNode: board.claim.id,
      toEnd: "arrow",
      label: LABEL[role],
      ...(role === "objection" ? { color } : {}),
    });
  }
  return refreshArgument({
    ...canvas,
    nodes: canvas.nodes.map((each) =>
      each.id === id
        ? { ...node, text, color, height: Math.max(node.height, argumentCardHeight(text)) }
        : each,
    ),
    edges,
  });
}

/** Adds a card to the argument, joined to what it is about and clear of the rest. */
export function addToArgument(
  canvas: Canvas,
  role: Exclude<BoardRole, "claim">,
  text: string,
  owner: string,
): { canvas: Canvas; id: string } {
  const about = canvas.nodes.find((node) => node.id === owner);
  const id = newId(canvas);
  if (!about) return { canvas, id };

  const full = argumentCardText(role, text);
  const height = argumentCardHeight(full);
  // A reason given to an objection is the answer to it.
  const answers =
    role === "reason" && about.type === "text" && argumentRole(about.text) === "objection";
  const leftwards = role === "objection" || answers;
  const x = leftwards ? about.x - WIDTH - GUTTER : about.x + about.width + GUTTER;
  let y = about.y;
  // Straight down until it is clear, so it stays in its own column.
  for (;;) {
    const hit = canvas.nodes.find(
      (node) =>
        x < node.x + node.width &&
        x + WIDTH > node.x &&
        y < node.y + node.height + GAP / 2 &&
        y + height + GAP / 2 > node.y,
    );
    if (!hit) break;
    y = hit.y + hit.height + GAP;
  }
  const color =
    role === "evidence"
      ? ARGUMENT_COLORS.evidence
      : role === "objection"
        ? ARGUMENT_COLORS.objection
        : answers
          ? ARGUMENT_COLORS.supported
          : ARGUMENT_COLORS.weak;
  const node: TextNode = { id, type: "text", text: full, x, y, width: WIDTH, height, color };
  const edge: CanvasEdge = {
    id: newId({ ...canvas, nodes: [...canvas.nodes, node] }),
    fromNode: id,
    fromSide: leftwards ? "right" : "left",
    toNode: owner,
    toSide: leftwards ? "left" : "right",
    toEnd: "arrow",
    label: answers ? ANSWERS : LABEL[role],
    ...(role === "objection" ? { color } : {}),
  };
  return {
    canvas: refreshArgument({
      ...canvas,
      nodes: [...canvas.nodes, node],
      edges: [...canvas.edges, edge],
    }),
    id,
  };
}
