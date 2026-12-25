import { stripExtension } from "@forkleaf/markdown-engine";

/**
 * Templates to begin with, for a notebook that has none of its own.
 *
 * They are only text held by the app until one is used. A file of the same
 * name in the notebook's own template folder takes its place.
 */
export interface StarterTemplate {
  name: string;
  hint: string;
  content: string;
}

export const STARTER_TEMPLATES: readonly StarterTemplate[] = [
  {
    name: "Meeting",
    hint: "Agenda, notes, decisions and who does what",
    content: `# {{title}}

**Date:** {{date}}
**People:**

## Agenda

1.

## Notes

## Decisions

## Actions
`,
  },
  {
    name: "Project",
    hint: "Goal, status, milestones and risks",
    content: `---
status: To do
---

# {{title}}

## Goal

What will be true when this is done?

## Milestones

| Milestone | Owner | Date |
| --------- | ----- | ---- |
|           |       |      |

## Risks

## Log

- {{date}}: started
`,
  },
  {
    name: "Launch plan",
    hint: "Audience, message, channels and checklist",
    content: `---
status: To do
---

# {{title}}

## Who it is for

## What we are saying

One sentence they could repeat to a friend.

## Channels

| Channel | What | Owner | Date |
| ------- | ---- | ----- | ---- |
|         |      |       |      |

## Before

- [ ] Page is live and checked on a phone
- [ ] Announcement written and read by someone else

## On the day

- [ ] Publish
- [ ] Answer questions

## Afterwards

What worked, and what to change next time.
`,
  },
  {
    name: "Essay",
    hint: "Question, thesis, argument, objections and sources",
    content: `# {{title}}

**Question:**

**Thesis:**

## Introduction

## Argument

### First reason

### Second reason

## Objections and answers

## Conclusion

## Sources
`,
  },
  {
    name: "Lecture notes",
    hint: "Key ideas, terms and questions to revise from",
    content: `# {{title}}

**Date:** {{date}}
**Course:**

## Key ideas

## Terms

## Questions I still have

## Summary in my own words
`,
  },
  {
    name: "Shopping list",
    hint: "Boxes to tick, used again with ⌘K → Start this list again",
    content: `# {{title}}

- [ ] Milk
- [ ] Bread
- [ ] Fruit
`,
  },
  {
    name: "Recipe",
    hint: "Ingredients, steps and notes for next time",
    content: `---
tags: [recipe]
---

# {{title}}

**Serves:**
**Time:**

## Ingredients

## Method

1.

## Next time
`,
  },
];

/** The starters not already covered by a template of the notebook's own. */
export function startersFor(paths: readonly string[]): StarterTemplate[] {
  const taken = new Set(
    paths.map((path) => stripExtension(path.split("/").pop() ?? "").toLowerCase()),
  );
  return STARTER_TEMPLATES.filter(({ name }) => {
    const lower = name.toLowerCase();
    return !taken.has(lower) && !taken.has(lower.replace(/\s+/g, "-"));
  });
}
