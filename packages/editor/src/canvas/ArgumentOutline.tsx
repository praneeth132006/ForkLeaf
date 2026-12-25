"use client";

import { useRef, useState } from "react";
import type { ArgumentBoard, ArgumentCard, ArgumentCheck } from "@forkleaf/markdown-engine";

/**
 * An argument read down the page: the claim, each reason with its evidence
 * under it, then the objections.
 *
 * The same cards as the map. A map shows the shape of a case; reading thirty
 * cards of it, or reading any of it on a phone, needs a list.
 */

type AddedRole = "reason" | "evidence" | "objection";

export interface ArgumentOutlineProps {
  argument: ArgumentBoard;
  /** Classes that set the height, shared with the map so switching does not jump. */
  className?: string;
  /** Without these the list is only for reading. */
  onEdit?: (id: string, text: string) => void;
  onDelete?: (id: string) => void;
  onAdd?: (role: AddedRole, owner: string, text: string) => void;
  onRole?: (id: string, role: AddedRole) => void;
  /** How the argument and the note compare, when it is in a note. */
  check?: ArgumentCheck;
  onFind?: (id: string) => void;
}

const quiet =
  "rounded-md px-1.5 py-0.5 text-[12px] text-[var(--fl-muted)] hover:bg-[var(--fl-elevated)] hover:text-[var(--fl-text)]";

const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export function ArgumentOutline({
  argument,
  className = "",
  onEdit,
  onDelete,
  onAdd,
  onRole,
  check,
  onFind,
}: ArgumentOutlineProps) {
  const [editing, setEditing] = useState<string | null>(null);
  const [adding, setAdding] = useState<{ role: AddedRole; owner: string } | null>(null);

  const missing = new Set(check?.missing);
  const { claim, reasons, objections, loose, others } = argument;
  const weak = reasons.filter((card) => card.evidence.length === 0).length;
  const answers = objections.flatMap((card) => card.answers ?? []);
  const evidence = [claim, ...reasons, ...objections, ...answers].reduce(
    (sum, card) => sum + card.evidence.length,
    loose.length,
  );

  const point = (card: ArgumentCard, strong = false) =>
    editing === card.id && onEdit ? (
      <Writer
        label="Card text"
        initial={card.text}
        onDone={(text) => {
          setEditing(null);
          if (text) onEdit(card.id, text);
        }}
        onCancel={() => setEditing(null)}
      />
    ) : (
      <div className="flex items-start gap-2">
        <p
          className={`min-w-0 flex-1 whitespace-pre-wrap break-words ${strong ? "font-semibold" : ""}`}
        >
          {strong && card.text.includes("\n") ? (
            <>
              {card.text.slice(0, card.text.indexOf("\n"))}
              <span className="mt-0.5 block font-normal">
                {card.text.slice(card.text.indexOf("\n") + 1).trim()}
              </span>
            </>
          ) : (
            card.text
          )}
          {!card.text && <span className="text-[var(--fl-muted)]">No words on this card</span>}
          {missing.has(card.id) && (
            <span className="block text-[12px] font-normal text-[var(--fl-muted)]">
              Not in the note’s words. The note may have changed since.
            </span>
          )}
        </p>
        {onFind && check?.found.has(card.id) && (
          <button
            type="button"
            className={quiet}
            aria-label={`Show in the note: ${card.text.slice(0, 60)}`}
            onClick={() => onFind(card.id)}
          >
            Show
          </button>
        )}
        {onEdit && (
          <button
            type="button"
            className={quiet}
            aria-label={`Edit: ${card.text.slice(0, 60)}`}
            onClick={() => setEditing(card.id)}
          >
            Edit
          </button>
        )}
        {onDelete && card.id !== claim.id && (
          <button
            type="button"
            className={quiet}
            aria-label={`Delete: ${card.text.slice(0, 60)}`}
            onClick={() => onDelete(card.id)}
          >
            Delete
          </button>
        )}
      </div>
    );

  const adder = (role: AddedRole, owner: string, label: string) => {
    if (!onAdd) return null;
    return adding?.role === role && adding.owner === owner ? (
      <Writer
        label={label}
        initial=""
        onDone={(text) => {
          setAdding(null);
          if (text) onAdd(role, owner, text);
        }}
        onCancel={() => setAdding(null)}
      />
    ) : (
      <button
        type="button"
        className={`${quiet} -ml-1.5`}
        onClick={() => setAdding({ role, owner })}
      >
        + {label}
      </button>
    );
  };

  const evidenceOf = (card: ArgumentCard) => (
    <div className="mt-2 space-y-2 border-l-2 border-[#05a2c2] pl-3">
      {card.evidence.length > 0 && (
        <ul className="space-y-2">
          {card.evidence.map((each) => (
            <li key={each.id}>{point(each)}</li>
          ))}
        </ul>
      )}
      {adder("evidence", card.id, "Add evidence")}
    </div>
  );

  const roleButtons = (choose: (role: AddedRole) => void) => (
    <p className="flex flex-wrap items-center gap-1 text-[12px] text-[var(--fl-muted)]">
      Make it
      {(["reason", "evidence", "objection"] as const).map((role) => (
        <button key={role} type="button" className={quiet} onClick={() => choose(role)}>
          {role === "reason" ? "a reason" : role === "objection" ? "an objection" : role}
        </button>
      ))}
    </p>
  );

  const heading =
    "mb-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--fl-muted)]";

  return (
    <div
      className={`overflow-y-auto rounded-xl border border-[var(--fl-border)] bg-[var(--fl-bg)] text-[14.5px] leading-relaxed text-[var(--fl-text)] ${className}`}
    >
      <div className="mx-auto max-w-3xl space-y-7 p-4 sm:p-6">
        <section aria-label="Claim">
          <h3 className={heading}>Claim</h3>
          <div className="text-[17px]">{point(claim, true)}</div>
          <p className="mt-2 text-[12.5px] text-[var(--fl-muted)]">
            {count(reasons.length, "reason")} · {evidence} {evidence === 1 ? "piece" : "pieces"} of
            evidence · {count(objections.length, "objection")}
            {weak > 0 && (
              <span className="text-[var(--fl-danger)]">
                {" "}
                · {count(weak, "reason")} with no evidence
              </span>
            )}
          </p>
        </section>

        <section aria-label="Reasons">
          <h3 className={heading}>Reasons</h3>
          <ol className="space-y-5">
            {reasons.map((card) => (
              <li key={card.id}>
                {point(card, true)}
                {card.evidence.length === 0 && (
                  <p className="text-[12.5px] text-[var(--fl-danger)]">No evidence yet</p>
                )}
                {evidenceOf(card)}
              </li>
            ))}
          </ol>
          <div className="mt-3">{adder("reason", claim.id, "Add a reason")}</div>
        </section>

        {claim.evidence.length > 0 && (
          <section aria-label="Evidence for the claim itself">
            <h3 className={heading}>Evidence for the claim itself</h3>
            {evidenceOf(claim)}
          </section>
        )}

        <section aria-label="Objections">
          <h3 className={heading}>Objections</h3>
          <ul className="space-y-3">
            {objections.map((card) => (
              <li key={card.id}>
                {point(card)}
                {card.evidence.length > 0 && evidenceOf(card)}
                {(card.answers ?? []).map((answer) => (
                  <div key={answer.id} className="mt-2 border-l-2 border-[#30a46c] pl-3">
                    <p className="text-[12px] font-medium text-[var(--fl-muted)]">Answer</p>
                    {point(answer)}
                    {answer.evidence.length > 0 && evidenceOf(answer)}
                  </div>
                ))}
                <div className="mt-1">{adder("reason", card.id, "Answer it")}</div>
              </li>
            ))}
          </ul>
          <div className="mt-3">{adder("objection", claim.id, "Add an objection")}</div>
        </section>

        {loose.length > 0 && (
          <section aria-label="Evidence not joined to anything">
            <h3 className={heading}>Evidence not joined to anything</h3>
            <ul className="space-y-2">
              {loose.map((card) => (
                <li key={card.id}>{point(card)}</li>
              ))}
            </ul>
          </section>
        )}

        {check && check.unmapped.length > 0 && (
          <details>
            <summary className="w-fit cursor-pointer text-[12.5px] text-[var(--fl-muted)]">
              {count(check.unmapped.length, "sentence")} in the note{" "}
              {check.unmapped.length === 1 ? "is" : "are"} not on the map
            </summary>
            <ul className="mt-2 space-y-2">
              {check.unmapped.slice(0, 100).map((sentence, index) => (
                <li key={`${index}:${sentence}`}>
                  <p>{sentence}</p>
                  {onAdd && roleButtons((role) => onAdd(role, claim.id, sentence))}
                </li>
              ))}
            </ul>
          </details>
        )}

        {others.length > 0 && (
          <section aria-label="Other cards">
            <h3 className={heading}>Other cards</h3>
            <ul className="space-y-2">
              {others.map((card) => (
                <li key={card.id}>
                  {point(card)}
                  {onRole && roleButtons((role) => onRole(card.id, role))}
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
}

/** A text box that is kept with Enter or by leaving it, and dropped with Escape. */
function Writer({
  label,
  initial,
  onDone,
  onCancel,
}: {
  label: string;
  initial: string;
  onDone: (text: string) => void;
  onCancel: () => void;
}) {
  const [text, setText] = useState(initial);
  // Closing the box also takes focus from it, and leaving it is one of the ways
  // to keep what was typed: Escape saved the very change it was pressed to drop.
  const finished = useRef(false);
  const finish = (action: () => void) => {
    if (finished.current) return;
    finished.current = true;
    action();
  };
  return (
    <textarea
      autoFocus
      data-owns-escape
      onFocus={(event) => {
        const end = event.currentTarget.value.length;
        event.currentTarget.setSelectionRange(end, end);
      }}
      rows={Math.min(8, Math.max(2, Math.ceil(text.length / 60)))}
      aria-label={label}
      placeholder={initial ? "" : `${label}…`}
      value={text}
      onChange={(event) => setText(event.target.value)}
      onBlur={() => finish(() => onDone(text.trim()))}
      onKeyDown={(event) => {
        if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
          event.preventDefault();
          finish(() => onDone(text.trim()));
        } else if (event.key === "Escape") {
          event.stopPropagation();
          event.nativeEvent.stopImmediatePropagation();
          finish(onCancel);
        }
      }}
      className="w-full resize-none rounded-lg border border-[var(--fl-accent)] bg-[var(--fl-surface)] px-2.5 py-1.5 text-[14px] font-normal leading-snug outline-none"
    />
  );
}
