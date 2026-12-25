"use client";

import { useState } from "react";
import { Dialog } from "@/components/Dialog";
import type { Command } from "@/components/CommandPalette";
import { isTaken, keysOf, showKeys, withShortcut, type Shortcut } from "@/lib/shortcuts";

/** Gives any command a key combination of the person's own. */
export function ShortcutsDialog({
  commands,
  shortcuts,
  onChange,
  onClose,
}: {
  commands: readonly Pick<Command, "id" | "label">[];
  shortcuts: readonly Shortcut[];
  onChange: (next: Shortcut[]) => void;
  onClose: () => void;
}) {
  const [command, setCommand] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const mac = /mac|iphone|ipad/i.test(navigator.platform);
  const labels = new Map(commands.map((each) => [each.id, each.label]));
  const sorted = [...commands].sort((a, b) => a.label.localeCompare(b.label));

  return (
    <Dialog
      title="Your own shortcuts"
      subtitle="Any command, on the keys you choose. Kept on this device."
      onClose={onClose}
    >
      <div className="grid gap-4 text-[13.5px] text-[var(--fl-text)]">
        <label className="grid gap-1">
          Command
          <select
            value={command}
            onChange={(event) => setCommand(event.target.value)}
            className="fl-input"
          >
            <option value="">Choose one…</option>
            {sorted.map((each) => (
              <option key={each.id} value={each.id}>
                {each.label}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-1">
          Keys
          <input
            readOnly
            disabled={!command}
            value=""
            placeholder={
              command
                ? `Click here, then hold ${mac ? "⌘ and ⇧ or ⌥" : "Ctrl and Shift or Alt"} and press a letter`
                : "Choose a command first"
            }
            onKeyDown={(event) => {
              if (event.key === "Tab" || event.key === "Escape") return;
              event.preventDefault();
              event.stopPropagation();
              if (["Shift", "Meta", "Control", "Alt"].includes(event.key)) return;
              const keys = keysOf(event.nativeEvent);
              if (!keys) {
                setProblem(
                  `Hold ${mac ? "⌘ together with ⇧ or ⌥" : "Ctrl together with Shift or Alt"}, and press a letter or a number.`,
                );
              } else if (isTaken(keys)) {
                setProblem(`Your browser uses ${showKeys(keys, mac)} itself. Choose another.`);
              } else {
                setProblem(null);
                onChange(withShortcut(shortcuts, { keys, command }));
                setCommand("");
              }
            }}
            className="fl-input"
          />
        </label>
        {problem && (
          <p role="alert" className="text-[var(--fl-danger)]">
            {problem}
          </p>
        )}
        {shortcuts.length > 0 ? (
          <ul aria-label="Your shortcuts" className="grid gap-1.5">
            {shortcuts.map((each) => (
              <li key={each.keys} className="flex items-center gap-3">
                <kbd className="rounded border border-[var(--fl-border)] px-1.5 py-0.5 text-[12px]">
                  {showKeys(each.keys, mac)}
                </kbd>
                <span className="min-w-0 flex-1 truncate">
                  {labels.get(each.command) ?? "Not available in this note"}
                </span>
                <button
                  type="button"
                  onClick={() => onChange(shortcuts.filter((other) => other !== each))}
                  aria-label={`Remove ${showKeys(each.keys, mac)}`}
                  className="fl-btn fl-btn-ghost !px-2 !py-1 !text-[12px]"
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-[var(--fl-muted)]">None yet. The built-in ones keep working.</p>
        )}
      </div>
    </Dialog>
  );
}
