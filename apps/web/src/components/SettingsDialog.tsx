"use client";

import React, { useState, useSyncExternalStore } from "react";
import { readListMarker, writeListMarker } from "@/lib/list-marker";
import {
  EDGE_COLUMNS,
  onEdgeColumns,
  readEdgeColumns,
  writeEdgeColumns,
  type EdgeColumns,
} from "@/lib/edge-columns";
import { AnalyticsSetting } from "@/components/AnalyticsConsent";
import { Dialog } from "@/components/Dialog";
import { usePalette, useTheme } from "@/hooks/useTheme";
import {
  DISPLAY_SIZES,
  onDisplaySize,
  readContrast,
  readDisplaySize,
  writeContrast,
  writeDisplaySize,
  type DisplaySize,
} from "@/lib/display-size";
import { readScheduler, writeScheduler, type Scheduler } from "@/lib/flashcards";
import { PALETTES } from "@/lib/palette";
import {
  onRemoteChoice,
  parseRemoteChoice,
  readRemoteChoice,
  writeRemoteChoice,
} from "@/lib/remote-pictures";
import { keepsNotebook, onKeepsNotebook, setKeepsNotebook } from "@/lib/keep-notebook";
import { onResizesPictures, resizesPictures, setResizesPictures } from "@/lib/resize-pictures";
import { onPrivateMode, privateMode, setPrivateMode } from "@/lib/private-mode";
import { onSimpleMode, setSimpleMode, simpleMode } from "@/lib/simple-mode";
import { journalFolder, setNoteFolder, templateFolder } from "@/lib/templates";

/**
 * Every preference in one place.
 *
 * Each of these could already be changed, by whoever knew the command for it.
 * All of them belong to this browser; nothing here is sent anywhere.
 */
export interface SettingsDialogProps {
  onClose: () => void;
  spelling: { on: boolean; toggle: () => void };
  glossary: { on: boolean; toggle: () => void };
  pdf: {
    placement: string;
    options: readonly { value: string; label: string }[];
    choose: (value: string) => void;
    following: boolean;
    setFollowing: (on: boolean) => void;
  };
  /** The notebook's folders, to choose the template and journal folder from. */
  folders: readonly string[];
  onErase: () => void;
  /** How many of a GitHub notebook's notes are on this device. Absent without one. */
  kept?: { here: number; total: number };
}

export function SettingsDialog({
  onClose,
  spelling,
  glossary,
  pdf,
  folders,
  onErase,
  kept,
}: SettingsDialogProps) {
  const [theme, setTheme] = useTheme();
  const accents = usePalette();
  const textSize = useSyncExternalStore(
    onDisplaySize,
    () => readDisplaySize("textSize"),
    () => "normal" as const,
  );
  const uiSize = useSyncExternalStore(
    onDisplaySize,
    () => readDisplaySize("uiSize"),
    () => "normal" as const,
  );
  const edges = useSyncExternalStore(onEdgeColumns, readEdgeColumns, () => "off" as const);
  const contrast = useSyncExternalStore(onDisplaySize, readContrast, () => "auto" as const);
  const remote = parseRemoteChoice(
    useSyncExternalStore(onRemoteChoice, readRemoteChoice, () => ""),
  );
  const hushed = useSyncExternalStore(onPrivateMode, privateMode, () => false);
  const keeping = useSyncExternalStore(onKeepsNotebook, keepsNotebook, () => true);
  const resizing = useSyncExternalStore(onResizesPictures, resizesPictures, () => true);
  const simple = useSyncExternalStore(onSimpleMode, simpleMode, () => false);
  const [scheduler, setScheduler] = useState<Scheduler>(readScheduler);
  const [bullet, setBullet] = useState(readListMarker);
  const [places, setPlaces] = useState({ templates: templateFolder(), journal: journalFolder() });
  const choosePlace = (which: "templates" | "journal", folder: string) => {
    setNoteFolder(which, folder);
    setPlaces({ templates: templateFolder(), journal: journalFolder() });
  };

  return (
    <Dialog
      title="Settings"
      subtitle="Kept in this browser. Each change applies straight away."
      onClose={onClose}
      wide
      steady
    >
      <div className="flex flex-col gap-7 text-[14px] text-[var(--fl-text)]">
        <Section title="Appearance">
          <Choice
            label="Theme"
            value={theme}
            options={[
              { value: "light", label: "Light" },
              { value: "dark", label: "Dark" },
            ]}
            onChange={(value) => setTheme(value as "light" | "dark")}
          />
          <AccentChoice theme={theme} accents={accents} />
          <Choice
            label="Contrast"
            value={contrast}
            options={[
              { value: "auto", label: "As my device asks" },
              { value: "more", label: "High" },
            ]}
            onChange={(value) => writeContrast(value === "more" ? "more" : "auto")}
          />
          <Choice
            label="Size of the writing"
            value={textSize}
            options={DISPLAY_SIZES}
            onChange={(value) => writeDisplaySize("textSize", value as DisplaySize)}
          />
          <Choice
            label="Size of buttons and menus"
            value={uiSize}
            options={DISPLAY_SIZES}
            onChange={(value) => writeDisplaySize("uiSize", value as DisplaySize)}
          />
          <Choice
            label="Hide side columns until the mouse reaches the edge"
            value={edges}
            options={EDGE_COLUMNS}
            onChange={(value) => writeEdgeColumns(value as EdgeColumns)}
          />
          <Toggle
            label="Simple mode: keep GitHub, code and study tools out of the menus. Searching still finds them"
            on={simple}
            onChange={() => setSimpleMode(!simple)}
          />
        </Section>

        <Section title="Writing">
          <Toggle
            label="Underline misspelt English words"
            on={spelling.on}
            onChange={spelling.toggle}
          />
          <Toggle
            label="Underline terms my notes define"
            on={glossary.on}
            onChange={glossary.toggle}
          />
          <Choice
            label="Bullets in a note's first list"
            value={bullet}
            options={[
              { value: "-", label: "- dash" },
              { value: "*", label: "* star" },
              { value: "+", label: "+ plus" },
            ]}
            onChange={(value) => {
              writeListMarker(value);
              setBullet(value);
            }}
          />
          <Folder
            label="Folder for templates"
            value={places.templates}
            folders={folders}
            onChange={(folder) => choosePlace("templates", folder)}
          />
          <Folder
            label="Folder for daily notes and reviews"
            value={places.journal}
            folders={folders}
            onChange={(folder) => choosePlace("journal", folder)}
          />
        </Section>

        <Section title="Pictures">
          <Toggle
            label="Resize pictures that are too big for GitHub, so they are sent without asking. The smaller copy replaces the original"
            on={resizing}
            onChange={() => setResizesPictures(!resizing)}
          />
        </Section>

        <Section title="Reading and study">
          <Choice
            label="Open PDFs"
            value={pdf.placement}
            options={pdf.options}
            onChange={pdf.choose}
          />
          <Toggle
            label="Turn the PDF's pages along with my note"
            on={pdf.following}
            onChange={() => pdf.setFollowing(!pdf.following)}
          />
          <Choice
            label="When flashcards come back"
            value={scheduler}
            options={[
              { value: "sm2", label: "Classic (SM-2)" },
              { value: "fsrs", label: "Newer (FSRS)" },
            ]}
            onChange={(value) => {
              writeScheduler(value as Scheduler);
              setScheduler(value as Scheduler);
            }}
          />
        </Section>

        {kept && (
          <Section title="On this device">
            <Toggle
              label="Keep every note here, so search, links, renaming and working offline cover the whole notebook"
              on={keeping}
              onChange={() => setKeepsNotebook(!keeping)}
            />
            <p role="status" className="text-[12.5px] text-[var(--fl-muted)]">
              {!keeping
                ? "Only notes you open are kept. The ones already here stay until you erase them."
                : kept.total > 0 && kept.here >= kept.total
                  ? `Ready for offline: all ${kept.total} notes are here.`
                  : `${kept.here} of ${kept.total} notes are here so far.`}
            </p>
          </Section>
        )}

        <Section title="Privacy">
          <Toggle
            label="Private mode: no AI, no counting, no pictures from other sites, and unlocked notes lock after 3 minutes"
            on={hushed}
            onChange={() => setPrivateMode(!hushed)}
          />
          <Toggle
            label="Always show pictures from other sites, which lets those sites see when I open a note"
            on={remote.always}
            onChange={() => writeRemoteChoice({ ...remote, always: !remote.always })}
          />
          {remote.hosts.length > 0 && (
            <p className="text-[13px] text-[var(--fl-muted)]">
              Pictures are shown from {remote.hosts.join(", ")}.{" "}
              <button
                type="button"
                className="underline underline-offset-2 hover:text-[var(--fl-text)]"
                onClick={() => writeRemoteChoice({ ...remote, hosts: [] })}
              >
                Ask again for these
              </button>
            </p>
          )}
          <AnalyticsSetting />
          <button
            type="button"
            onClick={onErase}
            className="fl-btn fl-btn-ghost self-start text-[var(--fl-danger)]"
          >
            Erase everything on this device…
          </button>
        </Section>
      </div>
    </Dialog>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section aria-label={title}>
      <h3 className="mb-3 text-[15px] font-semibold">{title}</h3>
      <div className="flex flex-col gap-3.5">{children}</div>
    </section>
  );
}

function Toggle({ label, on, onChange }: { label: string; on: boolean; onChange: () => void }) {
  return (
    <label className="flex items-start gap-2.5">
      <input
        type="checkbox"
        checked={on}
        onChange={onChange}
        className="mt-1 accent-[var(--fl-accent)]"
      />
      <span>{label}</span>
    </label>
  );
}

function Choice({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: readonly { value: string; label: string }[];
  onChange: (value: string) => void;
}) {
  return (
    <label className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:justify-between sm:gap-x-4">
      <span>{label}</span>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="h-9 w-full shrink-0 cursor-pointer rounded-lg border border-[var(--fl-border)] bg-[var(--fl-surface)] pl-3 text-[14px] transition-colors hover:border-[var(--fl-border-strong)] hover:bg-[var(--fl-elevated)] sm:w-56"
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}

/** The colours themselves, because a name like "Sage Slate" does not say what it looks like. */
function AccentChoice({
  theme,
  accents,
}: {
  theme: "light" | "dark";
  accents: ReturnType<typeof usePalette>;
}) {
  const shown = [
    ...PALETTES.map(({ id, name, light, dark }) => ({
      id,
      name,
      color: (theme === "dark" ? dark : light).accent,
    })),
    ...(accents.palette === "custom" && accents.customHex
      ? [{ id: "custom" as const, name: "Your own", color: accents.customHex }]
      : []),
  ];

  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="float-left mb-2">Accent colour</legend>
      <div className="clear-both grid grid-cols-2 gap-2 sm:grid-cols-4">
        {shown.map(({ id, name, color }) => (
          <label
            key={id}
            className="group flex cursor-pointer flex-col gap-2 rounded-xl border border-[var(--fl-border)] p-2 text-[13px] text-[var(--fl-muted)] transition-colors hover:border-[var(--fl-border-strong)] has-checked:border-[var(--fl-accent)] has-checked:text-[var(--fl-text)] has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-[var(--fl-accent)]"
          >
            <input
              type="radio"
              name="accent-colour"
              className="sr-only"
              checked={accents.palette === id}
              onChange={() => {
                if (id !== "custom") accents.choose(id);
              }}
            />
            <span aria-hidden="true" className="h-9 rounded-lg" style={{ background: color }} />
            <span className="flex items-center justify-between gap-1 px-0.5">
              {name}
              <svg
                viewBox="0 0 16 16"
                aria-hidden="true"
                className="h-3.5 w-3.5 opacity-0 group-has-checked:opacity-100"
                fill="none"
                stroke="var(--fl-accent)"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="m3 8.5 3.5 3.5L13 4.5" />
              </svg>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function Folder({
  label,
  value,
  folders,
  onChange,
}: {
  label: string;
  value: string;
  folders: readonly string[];
  onChange: (folder: string) => void;
}) {
  const names = [...new Set([value, ...folders.filter(Boolean)])].sort((a, b) =>
    a.localeCompare(b),
  );
  return (
    <Choice
      label={label}
      value={value}
      options={names.map((name) => ({ value: name, label: name }))}
      onChange={onChange}
    />
  );
}
