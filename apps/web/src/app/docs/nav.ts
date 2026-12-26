/**
 * The documentation table of contents.
 *
 * Single source of truth for the sidebar, the index page cards and the
 * previous/next links at the foot of each article, so a new page cannot appear
 * in one place and be missing from the others.
 */
export interface DocPage {
  slug: string;
  title: string;
  summary: string;
}

export interface DocSection {
  title: string;
  pages: DocPage[];
}

export const DOC_SECTIONS: DocSection[] = [
  {
    title: "Start here",
    pages: [
      {
        slug: "getting-started",
        title: "Getting started",
        summary:
          "Write your first note, sign in with GitHub, and understand what happens to your text.",
      },
      {
        slug: "how-it-works",
        title: "How ForkLeaf works",
        summary:
          "The whole architecture in one page: local-first storage, the sync queue, and why there is no database.",
      },
    ],
  },
  {
    title: "Writing",
    pages: [
      {
        slug: "editor",
        title: "The editor",
        summary:
          "Rich text, split and source view, the formatting bar, images, and the slash commands.",
      },
      {
        slug: "diagrams",
        title: "Diagrams",
        summary:
          "Every Mermaid diagram type, the visual builder, the source editor, and how they are stored.",
      },
      {
        slug: "properties",
        title: "Properties & front matter",
        summary: "Titles, tags and custom fields, and how they map onto YAML in the file.",
      },
      {
        slug: "reading",
        title: "Reading a note",
        summary:
          "Following links, the hover card that says where they go, reading a linked file, reading and citing a PDF, and locking a note so reading it cannot change it.",
      },
      {
        slug: "citation-links",
        title: "The citation link format",
        summary:
          "How a quotation from a PDF is written into a note, field by field — a relative path plus a standard fragment, so other tools can read and write the same links.",
      },
      {
        slug: "export",
        title: "Exporting",
        summary: "Markdown, PDF, HTML, Word, plain text and JSON — all produced in your browser.",
      },
      {
        slug: "shortcuts",
        title: "Keyboard shortcuts",
        summary: "Every shortcut in the app, in one table.",
      },
      {
        slug: "features",
        title: "What notes-as-commits gets you",
        summary:
          "Replay, blame, runnable blocks, review as a pull request, links to files, freshness, publishing from a private notebook, and capturing sources — with where each button is.",
      },
    ],
  },
  {
    title: "Everyday features",
    pages: [
      {
        slug: "slash-menu",
        title: "The / menu and All tools",
        summary:
          "Every block and every feature, grouped, one keystroke away — and the same list as buttons.",
      },
      {
        slug: "journal",
        title: "Templates, today's note & weekly review",
        summary: "Notes you write often, a note for every day, and a weekly look back.",
      },
      {
        slug: "tasks",
        title: "To-dos",
        summary: "Check boxes with due dates, and one list of every open to-do in the notebook.",
      },
      {
        slug: "flashcards",
        title: "Flashcards",
        summary:
          "Question :: Answer cards, both-way cards, multi-line cards and fill-in-the-blanks, with spaced repetition.",
      },
      {
        slug: "canvases",
        title: "Canvases",
        summary:
          "Cards, notes and links placed freely and joined with arrows, saved as JSON Canvas.",
      },
      {
        slug: "ask",
        title: "Ask your notebook",
        summary:
          "Questions answered with passages quoted from your own notes, and where each came from.",
      },
      {
        slug: "meetings",
        title: "Meeting notes",
        summary:
          "Decisions, action items and open questions, gathered from what was written or said.",
      },
      {
        slug: "resurfacing",
        title: "Worth revisiting",
        summary: "A few older notes each day, chosen for what you are working on.",
      },
      {
        slug: "views",
        title: "Graph, board, table & focus",
        summary: "The notebook as a map, a board or a spreadsheet — or nothing but the note.",
      },
      {
        slug: "saving",
        title: "Saving from the web",
        summary:
          "The extension, share sheet and bookmarklet, and the repository that files every save by kind and month.",
      },
      {
        slug: "running-code",
        title: "Running code, with input",
        summary: "Run bash, Python and JavaScript blocks — including programs that ask for input.",
      },
      {
        slug: "voice-notes",
        title: "Voice notes",
        summary: "Record into a note, with an optional transcript.",
      },
      {
        slug: "encrypted-notes",
        title: "Encrypted notes",
        summary: "Seal a note so only its passphrase can read it.",
      },
      {
        slug: "importing",
        title: "Importing from Obsidian & Notion",
        summary: "Bring a vault or an export across, links and pictures included.",
      },
    ],
  },
  {
    title: "Thinking, studying & sharing",
    pages: [
      {
        slug: "spelling",
        title: "Spelling suggestions",
        summary:
          "Misspelt words underlined as you type, with corrections a tap away — on the device.",
      },
      {
        slug: "glossary",
        title: "Auto-glossary",
        summary: "Define a term once and it explains itself, on hover, wherever it appears.",
      },
      {
        slug: "contradictions",
        title: "Contradictions",
        summary: "Sentences in different notes that say nearly the same thing, but not quite.",
      },
      {
        slug: "argument-map",
        title: "Map the argument",
        summary:
          "An essay as claim, reasons, evidence and objections, with the weak reasons in red.",
      },
      {
        slug: "exam",
        title: "Exam simulator",
        summary: "A timed mock exam from a folder, marked, with what to reread linked.",
      },
      {
        slug: "live-code",
        title: "Live code",
        summary: "A function from a repository in a note, that says when it has changed.",
      },
      {
        slug: "pictures",
        title: "Pictures & book quotes",
        summary: "Text from screenshots and photos, and quotes photographed from paper books.",
      },
      {
        slug: "following",
        title: "Following notebooks",
        summary: "What the people whose notes you read have written, and their passages in yours.",
      },
      {
        slug: "course-website",
        title: "Course websites",
        summary: "A folder published as lessons with progress and a quiz, on GitHub Pages.",
      },
      {
        slug: "study-rooms",
        title: "Study rooms",
        summary: "A leaderboard for everybody studying the same shared deck.",
      },
    ],
  },
  {
    title: "GitHub",
    pages: [
      {
        slug: "signing-in",
        title: "Signing in",
        summary:
          "Which permissions ForkLeaf asks GitHub for, what it uses them for, and how to revoke them.",
      },
      {
        slug: "repositories",
        title: "Repositories & workspaces",
        summary:
          "The notes repo, connecting and disconnecting repositories, publishing a note as a page, branches, subdirectories and switching between them.",
      },
      {
        slug: "sync",
        title: "Syncing & commits",
        summary:
          "How edits become commits, what the status bar means, offline behaviour and commit squashing.",
      },
      {
        slug: "conflicts",
        title: "Conflicts",
        summary: "What happens when two devices edit the same note, and how to resolve it.",
      },
    ],
  },
  {
    title: "Connect",
    pages: [
      {
        slug: "browser-extension",
        title: "Browser extension",
        summary:
          "Install Save to ForkLeaf in Chrome, Edge, Brave or Arc, and save pages, quotes, links and pictures with one click.",
      },
      {
        slug: "assistant",
        title: "The assistant beside your notes",
        summary:
          "Claude, OpenAI, Gemini or a model on your own machine, in a column next to the note — with your own key, kept in your browser.",
      },
      {
        slug: "conversations",
        title: "Talk about a note",
        summary:
          "Chat with collaborators beside the note. Every message is a GitHub Discussion in the notebook's own repository.",
      },
      {
        slug: "mcp",
        title: "Connect an AI assistant (MCP)",
        summary:
          "Let Claude Code, Claude Desktop, Cursor or any MCP client search, read and write your notebook — step by step.",
      },
    ],
  },
  {
    title: "Account",
    pages: [
      {
        slug: "plans",
        title: "What it costs",
        summary: "Free, all of it, with no tiers — and what funds the project instead.",
      },
      {
        slug: "privacy-and-data",
        title: "Your data",
        summary: "Exactly what ForkLeaf stores, where, and how to get rid of all of it.",
      },
      {
        slug: "security",
        title: "Security model",
        summary: "How the GitHub token is held, and what protects your notes and your history.",
      },
    ],
  },
  {
    title: "Help",
    pages: [
      {
        slug: "troubleshooting",
        title: "Troubleshooting",
        summary: "The errors people actually hit, and what each one means.",
      },
      {
        slug: "faq",
        title: "FAQ",
        summary: "Short answers to the questions that come up most.",
      },
      {
        slug: "support",
        title: "Contact support",
        summary:
          "Where to write when the documentation does not have it, what to include, and how long a reply takes.",
      },
    ],
  },
];

export const ALL_DOC_PAGES: DocPage[] = DOC_SECTIONS.flatMap((section) => section.pages);

export function findDocPage(slug: string): DocPage | undefined {
  return ALL_DOC_PAGES.find((page) => page.slug === slug);
}

/** The sections cut down to the pages that have every word typed. */
export function findDocPages(query: string): DocSection[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  return DOC_SECTIONS.map((section) => ({
    ...section,
    pages: section.pages.filter((page) => {
      const text = `${page.title} ${page.summary}`.toLowerCase();
      return words.every((word) => text.includes(word));
    }),
  })).filter((section) => section.pages.length > 0);
}

/** Previous and next in reading order, for the footer links. */
export function docNeighbours(slug: string): { previous?: DocPage; next?: DocPage } {
  const index = ALL_DOC_PAGES.findIndex((page) => page.slug === slug);
  if (index === -1) return {};

  return {
    ...(index > 0 ? { previous: ALL_DOC_PAGES[index - 1]! } : {}),
    ...(index < ALL_DOC_PAGES.length - 1 ? { next: ALL_DOC_PAGES[index + 1]! } : {}),
  };
}
