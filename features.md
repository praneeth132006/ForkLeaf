# ForkLeaf features

Everything ForkLeaf can do, and how to do it. Almost everything is reachable
from the command palette: press **⌘K** (Ctrl+K on Windows and Linux) and type
a few words of what you want.

Notes are plain markdown files in your own GitHub repository (or in this
browser, before you connect one). Every feature below writes ordinary files, so
nothing only works inside ForkLeaf.

- [Roadmap checklist](#roadmap-checklist)
- [Writing](#writing)
- [Everyday writing](#everyday-writing)
- [Links between notes](#links-between-notes)
- [Search](#search)
- [Reading PDFs](#reading-pdfs)
- [Diagrams](#diagrams)
- [Checks and history](#checks-and-history)
- [Sync and GitHub](#sync-and-github)
- [Publishing and exporting](#publishing-and-exporting)
- [Desktop](#desktop)
- [Keyboard shortcuts](#keyboard-shortcuts)

---

## Roadmap checklist

Being built in this order. Ticked items are shipped and documented below.

- [x] Templates, today's note, every open to-do, focus mode
- [x] Bring back a deleted note
- [x] Graph view of the links between notes
- [x] Kanban board for a folder
- [x] Database views over note properties (table)
- [x] Flashcards from notes, with spaced repetition
- [x] Weekly review written from your notes
- [x] Save from anywhere: share sheet, bookmarklet and save address
- [x] Browser extension (save pages, quotes, images) and the Mind view
- [x] Encrypted notes
- [x] Notebook checks as a GitHub Action
- [x] MCP server so AI assistants can use your notebook
- [x] Voice notes
- [x] Import from Obsidian and Notion
- [x] Every tool grouped in the `/` menu, opening beside the line being typed
- [x] Program input for runnable code blocks
- [x] Saves from the web in their own repository, filed automatically
- [x] Connect an AI assistant in one step
- [x] A documentation page for every feature
- [x] Talk about a note with collaborators, in GitHub Discussions
- [x] The Lounge: every conversation as channels, answers, and threads saved as notes
- [x] Threads about passages, comments on published books, and conversations for AI assistants
- [x] Live conversations through GitHub webhooks, and notifications
- [x] Spelling suggestions as you type, in every view
- [x] Auto-glossary, contradiction detector and argument maps
- [x] Exam simulator
- [x] Live code from a repository that says when it changes
- [x] Text from a picture, and quotes photographed from books
- [x] Following other people's notebooks
- [x] A folder as a course website, and study rooms for shared decks

What comes next is tracked in [future-implementations.md](future-implementations.md).

---

## Finding every tool

Every command has a button. Press **All tools** (the four-squares button at the
top right of the editor) for the whole list, grouped and filterable, with each
shortcut shown beside its command. ⌘K is the same list, for when you know what
to type.

## Writing

| Feature                    | How to use it                                                                                                                                                                            |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Three views of a note**  | The Rich / Split / Source switch in the header, or **⌘1 / ⌘2 / ⌘3**. Switching never rewrites the file.                                                                                  |
| **Insert anything**        | Type **/** at the start of a line for headings, lists, to-dos, tables, code, images, YouTube videos, footnotes and diagrams. Works in all three views.                                   |
| **Formatting toolbar**     | Bold, italic, underline, strikethrough, code, highlight, lists, links, images, tables and dividers. In Split and Source it edits the markdown itself.                                    |
| **Paste images**           | Paste or drop a picture. On a connected repository it is committed to `assets/` and linked by a relative path.                                                                           |
| **Properties**             | The Title and Tags fields in the right-hand panel are the note's YAML front matter, so notes open correctly in Obsidian, Jekyll and Hugo.                                                |
| **Outline and statistics** | The right-hand panel shows headings, word count, reading time and to-do progress.                                                                                                        |
| **Lock a note**            | The padlock in the header, or **⌘⇧L**. Stops typing and pasting without stopping reading or incoming sync.                                                                               |
| **Resize the columns**     | Drag the seam between two panels. Double-click it to reset.                                                                                                                              |
| **Try a rewrite**          | ⌘K → **Try a rewrite of this note**. You work on a git branch; **Compare**, **Keep it** or **Throw it away** from the bar at the top.                                                    |
| **Borrow a note**          | ⌘K → **Borrow a note from another notebook**, then `owner/name`. Writes a link pinned to the version you read — nothing is copied.                                                       |
| **Capture a web page**     | ⌘K → **Capture a web page as a source…**. Writes the address, the time you read it and a Wayback Machine copy into the note.                                                             |
| **Run code blocks**        | `bash`, `python` and `javascript` blocks have a **Run** button. Output is written under the block, and code runs in a throwaway virtual machine, never on your computer.                 |
| **Open files from disk**   | ⌘K → **Open a file from this computer…**, or "Open with ForkLeaf" from your operating system. **⌘S** writes the file back to where it came from; **⇧⌘S** is Save as (Chromium browsers). |

## Everyday writing

### Templates

1. Put any markdown file in a `templates/` folder — or open a note and choose
   ⌘K → **Save this note as a template**.
2. ⌘K → **New note from template: _name_**, give it a title.

These placeholders are filled in when the note is made:

| Placeholder     | Becomes             |
| --------------- | ------------------- |
| `{{title}}`     | The title you typed |
| `{{date}}`      | Today, `2026-09-13` |
| `{{time}}`      | Now, `14:05`        |
| `{{weekday}}`   | `Sunday`            |
| `{{yesterday}}` | `2026-09-12`        |
| `{{tomorrow}}`  | `2026-09-14`        |

Any other `{{braces}}` are left alone. A template's tags and other properties
are copied; its title and dates are not.

### Today's note

⌘K → **Open today's note** opens `journal/YYYY-MM-DD.md`, creating it if
needed. Write `templates/daily.md` to decide what a new day looks like;
otherwise it starts with the date, a to-do list and a notes section.

### Every open to-do

⌘K → **Show every open to-do** lists every unticked `- [ ]` in the notebook.

- Tick a box in the list and it is ticked in its note.
- Give a to-do a date with `📅 2026-09-14` or `due: 2026-09-14`. Overdue items
  come first and are marked.
- To-dos inside code blocks and in `templates/` are ignored.

### What I learned this month

⌘K or `/` → **What I learned this month** writes `journal/YYYY-MM-learned.md` and
opens it: the notes started this month (and how many words), the notes worked
on, how the flashcards are coming along — mature (a gap of three weeks or more),
still learning, not started, and the biggest decks — and the decisions made,
both from decision blocks chosen this month and from meeting notes. It ends
with an empty **Looking back** section to write in. Running it again later in
the month opens the page already written. It is an ordinary note, so ⌘K →
**Publish this note as a page…** shares it.

### Notebook health badge

`/` → **Notebook health badge** (in a notebook on GitHub) types the markdown for a
badge — put it in your repository's `README.md`. The badge shows how many links
and file references go nowhere, how many notes have probably gone stale, and how
many days in a row flashcards have been reviewed: green when all is well, yellow
when notes are stale, red when something is broken. It is drawn by
`/api/badge?owner=…&repo=…`, which reads public repositories only, without
signing in, and is cached for an hour; a private or missing repository gets a
grey badge saying so.

### Decision notes

`/` → **Decision** puts a decision in the note: the question, options side by
side, and for each option pros and cons weighed 1 to 3. Each option shows its
score (pros less cons) and the highest one is marked. **Choose** records the
choice with the date and every option's score at the time; choosing again later
adds a "changed to" line, so the history of the decision stays with it. **+ Add
an option** and **×** add and remove. The note holds a readable
` ```decision ` block — `question:`, `option:`, `+ pro (2)`, `- con (1)`,
`chosen:` and `history:` lines.

### Claim checker

⌘K or `/` → **Check claims in this note** turns the checker on for the open note
(it stays on for that note on this device). While you write, a sentence that
states something — a number, "is", "causes", "always" — gets a dotted underline
when nothing in your other notes, saved pages and quotes, or PDF highlights backs
it: most of its words and every number in it. Hover a backed sentence to see which
note and line backs it. Questions, plans, opinions ("I think", "maybe") and
sentences that already cite a link are left alone. It says where you have a
source, not whether a claim is true, and the note's text is never changed. Run
the command again to turn it off.

### Map this note

`/` → **Map this note** draws a canvas right where you typed it: the open note in
the middle, the notes it links to on the right, the notes that link to it on the
left, notes linked both ways across the top, and an arrow for every link between
them. **Map this note, two links deep** also places the notes those lead to on
an outer ring. It is an ordinary canvas block — move cards, add your own, and it
is saved in the note.

### Hands-free review

`/` → **Hands-free review** puts a block in the note. Press **Start** and every
card in the note is read aloud — due and new ones first. Answer out loud: a
right answer is confirmed, a missed one is read out, and each card is graded on
its schedule. Say **repeat**, **skip**, **I don't know** or **stop** at any
question; it stops by itself after hearing nothing a few times. Answers are
judged on their words, so "it's water" counts for `Water` and "six" for `6`.
Needs a browser that can both speak and listen (Chrome, Edge, Safari), which may
send what you say to its speech service. Nothing said is kept.

### Study rooms

A shared or copied deck block has a **Study room** button: everybody studying
the deck, ranked by cards reviewed this week, then streak, then how much of the
deck they have mastered. **Share my progress** writes one line in the deck
repository's GitHub Discussions (opening the room if need be) and updates the
same line next time. Nothing else from the notebook is shared.

### Decks you can fork

`/` → **Shared deck** puts a deck block in the note.

- **Share:** in a note with cards, **Share as a public repository** (signed in
  with GitHub) asks first, then makes `your-name/<title>-deck` holding a README
  and `deck.md` — only the `Question :: Answer` lines, nothing else from the
  note. Change the cards later and **Publish changes**.
- **Copy:** paste `owner/repo` or a GitHub link and **Copy the cards here**. The
  cards land under the block as your own; your progress stays in your own
  schedule. Works without signing in for public decks.
- **Update:** **Check for updates** compares the version you copied with the
  newest one and lists new, changed and removed cards; **Pull them in** applies
  them. Cards you rewrote, and cards you added yourself, are left alone.

The block is a ` ```deck ` fence naming the repository and version.

### A folder as a course

`/` → **Course from a folder** puts a course block in the note. Pick a folder
(or press **Make a course of** the note's own folder) and its notes become
lessons, in the order they build on one another: a note comes after the notes
it links to, a folder's `index.md` / `README.md` / `Overview.md` comes first and
its links set the order, and circles of links are broken sensibly. Each lesson
shows what it builds on and how many flashcards it holds; tick a lesson off and
the progress bar and **Next** move on. **Take the quiz** asks up to ten cards
drawn from every lesson in turn, answered in place, with a score at the end. The
note stores a ` ```course ` block with the folder and the lessons done.

### Spaced reading

`/` → **Spaced reading** puts a block in the note — today's note is a good home
for it — listing a few passages to reread each day: highlights from your PDFs
(the `.highlights.md` beside each document), quotes saved from the web, and
`==highlights==` on saved pages. Reread one, then choose **Again soon**,
**Later** or **Done with it**; it says when the passage returns. Passages share
the flashcard schedule in `reviews/flashcards.md`, so it syncs like everything
else. Click where a passage came from to open it. The note stores only an empty
` ```reading ` block — the passages are always read fresh.

### Explain it back

⌘K or `/` → **Explain it back** hides the open note, in its own place, and asks
you to write down everything you remember about it. **Compare with the note**
(⌘↵) then shows the two side by side: every sentence of the note marked
**Remembered**, **Partly** or **Missed**, with the words you left out named
under it, and a score for how many of the note's key ideas came back. Anything
you wrote that the note does not say is marked too, so a confident wrong memory
is caught. **Edit my answer** or **Try again**, and **Back to the note** when
done. The comparison runs on the device and nothing is saved.

### Flashcards

**In the note.** Type `Question :: Answer` and press Enter — the line turns into
a card right there. Click the card to turn it over, then grade it (**Forgot** /
**Hard** / **Good** / **Easy**); each grade says when the card comes back, and
the card shows **New card**, **Due today** or when it is next due. **Edit** opens
question and answer fields in place. `/` → **Flashcard** inserts an empty card
with its fields open. The note still holds the plain line `Question :: Answer`,
so it reads the same on GitHub and in Obsidian. A line with bold, a link or code
in it stays text (and is still a card in reviews); so does `std::vector`.

**Reviewing many at once.** ⌘K → **Flashcards** opens the flashcards home: how
many cards are waiting today, a short **How flashcards work**, and everything below.

- **Add a card** — type a question and answer, choose **Save to**, press **Add
  card**. The first card goes into `flashcards/Flashcards.md`.
- **Cards from this note** — definitions the open note already has (`**Term**:
meaning`, `- Term — meaning`, a `## Question?` heading with its paragraph) are
  listed; untick what you do not want and add the rest under `## Flashcards`.
- **Write them yourself** — `Question :: Answer` (spaces optional when the
  question reads like one), `:::` for both ways, a `?` line for multi-line
  cards, `==highlights==` as blanks in notes tagged `flashcards`.
- **Study** everything due, or one **deck** (a note with cards); **Practise** a
  deck when nothing is due. Show the answer (**Space**), then **Again** / **Hard**
  / **Good** / **Easy** (**1**–**4**) — each says when the card comes back.

The schedule is kept in `reviews/flashcards.md`, one row per card, so it syncs
to every device. Delete a row to start that card over.

### Save from anywhere

Keep a page, a quote, a link or an image from outside ForkLeaf. Signed in, it
goes to a private repository of its own, `forkleaf-saves` — never into your
notebooks — filed automatically by kind, year and month:

```text
pages/2026/09/2026-09-13-how-rivers-move.md
quotes/2026/09/2026-09-13-cities-are-for-people.md
links/…   images/…
INDEX.md      everything, newest first, grouped by month and kind
```

The repository is created (private) on your first save, and `INDEX.md` and
`index.json` are rewritten in the same commit as each save. Not signed in, the
save page offers to sign in, or **Keep it on this device instead**, which puts
it in the open notebook's `inbox/`.

- **From your phone:** install ForkLeaf from the browser, then use **Share →
  ForkLeaf** in any app.
- **From any browser:** ⌘K → **Copy the Save to ForkLeaf bookmarklet**, make a
  new bookmark, and paste it as the address. Press it on any page to save the
  page — or, with text selected, to save that text as a quote.
- **From anything else:** open
  `/save?kind=quote&url=…&title=…&text=…` (`kind` is `page`, `quote`,
  `link` or `image`).

ForkLeaf always asks **Save to ForkLeaf?** first, showing exactly what will
be written, because anyone can put that address in a link. It also tells you
when you have saved the same link before. Only `http` and `https` addresses are
kept.

### Browser extension

**Save to ForkLeaf** lives in `apps/extension` and works in Chrome, Edge, Brave, Arc and Firefox (121+; load `manifest.json` from `about:debugging`). Load it from
`chrome://extensions` → **Developer mode** → **Load unpacked**, then set your
ForkLeaf address in its **Options**.

- Toolbar button or **Alt+Shift+S** saves the page — or the selected text as a
  quote.
- Right-click a page, selection, link or image → **Save … to ForkLeaf**.
- Select text → right-click → **Highlight and save to ForkLeaf**: the words are
  marked on the page and added to one note for that page in `highlights/`, as
  `==marked==` lines that come back in spaced reading. On a later visit,
  right-click → **Show my ForkLeaf highlights here** marks them again.

It opens ForkLeaf's save address, so ForkLeaf still asks before saving. It needs
no account and no host permissions. Step-by-step install: [/docs/browser-extension](https://www.forkleaf.in/docs/browser-extension), or `apps/extension/README.md`.

### Everything you saved

⌘K → **Show everything I saved** shows your saves repository and `inbox/` as a grid: quotes as quotes,
pictures as pictures, links with their site, newest first.

- Filter by **Quotes**, **Links**, **Notes** or **Images**, or search inside all
  of them (titles, text, sites and tags).
- Click a card to open it (a save in the repository opens on GitHub);
  **Original** opens the page it came from.
- Pictures load through ForkLeaf's image proxy, so the sites never see you
  looking.

### Weekly review

⌘K → **Write this week's review** makes `journal/YYYY-wWW.md` (for example
`journal/2026-w37.md`) and opens it. It lists:

- **Started** — notes created this week, and how many words they came to
- **Worked on** — notes changed this week
- **Deleted** — notes removed this week (connected repositories only)
- **Overdue** and **Coming up** — dated to-dos, with a link to their note
- **Worth a look** — notes pointing at files or notes that no longer exist, and
  notes the notebook check thinks are out of date, each with the reason (only
  when there are any)
- **Looking back** — an empty heading for your own thoughts

Running it again the same week opens the existing review instead of making a
second one. Weeks start on Monday. To-dos are copied as plain lines, not boxes,
so they are not counted twice in **Show every open to-do**.

### Canvases

- `/` → **Canvas** draws a board inside the note, where you typed it, and it
  stays there: the note holds it as a ` ```canvas ` block of JSON Canvas.
  Scrolling over it scrolls the page; Shift-scroll pans the board, and
  **Taller** gives it more room. Drag the strip along its top to move it.
- ⌘K → **New canvas file** makes `canvases/Canvas YYYY-MM-DD.canvas` instead;
  click any `.canvas` file in the sidebar (or ⌘K → **Open canvas: name**) to
  open one.
- **Add card** or double-click empty space for a text card; **Add a note…** puts
  a note on the board (with **Open note**); paste an address for a link card;
  **Add group** makes a group that carries the cards inside it.
- Double-click a card to write in it (or select it and press Enter, or **Edit**);
  double-click a group to rename it.
- Drag cards to move them (Shift-click for several), drag the corner square to
  resize, and drag the dot on a selected card's right edge onto another card to
  draw an arrow. Six colours, and Delete removes cards with their arrows.
- Drag the background or scroll to move; pinch or ⌘/Ctrl-scroll to zoom; **Fit**
  shows everything.
- Saved a moment after each change as [JSON Canvas](https://jsoncanvas.org), the
  format Obsidian uses — boards open in either, and fields Obsidian wrote are
  kept. A file that is not a canvas is never opened as an empty board.

### Ask your notebook

`/` or ⌘K → **Ask your notebook**, type a question, press **Ask**.

- The passages that answer it are quoted — paragraphs and list items — best
  first, with the note, the heading and the line, and the matching words
  highlighted.
- **Open at line N** opens the note there (Split and Source scroll to the line;
  Rich text scrolls to the paragraph).
- Passages covering more of the question rank higher, rare words count for
  more, word forms meet (`shipping` finds `ship`), and at most two passages
  come from one note.
- No AI writes the answer: everything shown is something you wrote, and nothing
  leaves the device. Code, templates and encrypted notes are never quoted.

### Spelling suggestions

On by default, in rich text, split and source view. A misspelt word gets a wavy
underline; finishing one — typing the space or full stop after it — opens a
bubble under it with up to five corrections, best first, and picking one
replaces the word in the case you typed it (`Teh` → `The`). Click, tap or arrow
into any underlined word to open it again. **Add to dictionary** keeps a word in
this browser, **Ignore** until reload, **Esc** closes it. ⌘K → **Turn spelling
suggestions off**. Code, link addresses, file names, emails, `#tags`,
`@mentions`, acronyms and mixed-case names are never checked, and neither is the
word still being typed. The English dictionary runs in a worker on the device;
nothing typed is sent anywhere.

### Auto-glossary

Define a term the way you would anyway — `**Idempotent** means running it twice
changes nothing.`, or `- Term: definition` lines under a `## Glossary` heading —
and it gets a faint dotted underline wherever it appears in any note, with the
definition and its note on hover (or tap). Plurals match, the longest term wins,
acronyms match only in capitals. ⌘K → **Glossary** lists every term A to Z with
every definition; ⌘K → **Stop underlining glossary terms** switches it off.

### Contradictions

⌘K → **Find contradictions in my notes** lists pairs of sentences that say
nearly the same thing but differ on a figure (2019 or 2021), where one denies
the other, or where they use opposite words (rose or fell) — side by side, what
differs marked, each opening at the line. **Not a contradiction** hides a pair
on this device. It says where to look, never which sentence is right.

### Map the argument

`/` → **Map the argument** draws an essay as a canvas read left to right:
objections, the claim, each reason (a `##` section, or a sentence starting _Because_, _First_, _Moreover_…)
with the evidence beside it (a link, citation, figure or quotation), and the
objections (_However_, _Critics argue_, sections called Objections or Risks)
pointing at the claim. A reason with no evidence is drawn in red. `Claim:`,
`Reason:`, `Evidence:`, `Objection:` and `Rebuttal:` labels always win.

A map too wide to read in the note opens as the list. **Full window** draws it on
the whole screen. **List** shows the same cards as
text, where reasons, evidence and objections can be edited, added and deleted.
**Tidy up** lays the cards out again, also on maps made before this layout, and
**Undo** / **Redo** (⌘Z, ⇧⌘Z) cover every change on any board.

### Exam simulator

⌘K → **Take an exam on my notes** (also `/` → Study): pick a folder, 5–30
questions and a time limit. Questions are your flashcards, your definitions
("What does _latency_ mean?") and your sections ("Explain _Photosynthesis_"),
answered by typing; ⌘↵ moves on and the paper is handed in when time runs out.
The marks show every miss beside what the notes say. **Save results as a note**
writes `exams/<time> <folder> exam.md` with a _To go over again_ checklist
linking to the headings to reread.

### Live code

`/` → **Live code from a repository** embeds a function, class or line range
from any GitHub repository (this notebook's by default). The note keeps a copy
of the code inside a ` ```live-code ` fence, so it still reads correctly on
GitHub; in ForkLeaf the current code is fetched each time and the block says
**Matches the repository**, or **The code has changed since this note was
written** with **Show what changed** and **Update the note**, or that the
function has gone.

### Text from a picture, and quotes from books

- ⌘K → **Text from a picture**: paste, drop or choose a screenshot, slide or
  photo. Its words are read on the device (Tesseract, in the browser), tidied
  into Markdown — paragraphs rejoined, bullets as a list — for checking, then
  added to the end of the note with or without the picture.
- ⌘K → **Quote from a book (photo)**: **Take a photo of the page** opens the
  camera on a phone. Tap the lines to keep, correct any misreading, name the
  book and page; the passage goes into `books/<title>.md` as a quotation with
  its page and date, and comes back in spaced reading. The photo is not kept.

### Notebooks I follow

⌘K → **Notebooks I follow**. Follow any public repository of notes by
`owner/name` or its address; each lists the notes it added or changed since you
last caught up. Open one to read it with the new paragraphs marked, and **Add to
my note** quotes a paragraph into the open note with a permanent link to the
commit and line. Who you follow is `following.md` — remove a line to unfollow.

### Meeting notes

- `/` → **Start meeting notes** makes a dated note in `meetings/` with Date,
  Attendees, Agenda and Notes.
- Write as you go: `Decision: …`, `We agreed …`, `Action: Sam to … by
2026-09-20`, `@Priya will …`, `Leo will review …`, `Question: …`. Transcript
  lines like `**Ana:** Action: send the survey` give the action to the speaker.
- `/` → **Pull out decisions and to-dos** writes a **Summary** at the end:
  Decisions, Action items (as `- [ ]` to-dos with `@owner` and `📅 date`, so they
  show in every open to-do and the weekly review) and Open questions. Running it
  again replaces the summary instead of adding another.

### Worth revisiting

A few older notes come back each day, in **Worth revisiting** in the document
panel (below Links), or with `/` → **Open a note worth revisiting**:

1. notes linked to the open one, either way, untouched for a month;
2. notes written on this day in an earlier year;
3. the longest-forgotten notes, a different few each day.

Each says why it was chosen, and the list holds still for the day. Templates,
the flashcard schedule, encrypted notes and anything edited in the last month
are never suggested.

### Encrypted notes

⌘K → **Encrypt this note…**, choose a passphrase, type it twice and tick that
you understand it cannot be recovered.

- The words, title and tags are sealed with AES-256-GCM; the key comes from
  your passphrase and never leaves the browser. **The filename is not
  encrypted** — rename the note first if the name is private.
- Opening the note asks for the passphrase. It then edits normally and stays
  open until you close the tab or ⌘K → **Lock this encrypted note**.
- ⌘K → **Remove encryption from this note** writes it back as plain text.
- On github.com the file says it is encrypted and shows only sealed text.
- Its properties cannot be edited in the panel while it is encrypted, and
  search, backlinks and to-dos do not see inside it.

### Voice notes

⌘K → **Record a voice note**, then **Start recording**, **Stop**, listen back,
and **Add to note**.

- The recording is saved in `assets/` beside the note, like a pasted picture,
  and a **Listen to the recording** link is added to the end of the note.
- In Split and Source view, and on published pages, that link plays as an
  audio player. On github.com it is a link to the file.
- Up to 10 minutes a recording (a file is committed in one request of up to
  3 MB).
- **Write a transcript as well** is optional and off by default. Your browser
  does the transcribing, not ForkLeaf — Chrome sends the audio to Google — and
  the transcript is quoted under the recording.
- Not available in an encrypted note, whose recording would be stored
  unencrypted.

### Focus mode

**⌘⇧F** (or ⌘K → **Enter focus mode**) hides the file tree, tabs, side panel
and status bar. Press it again, or **Leave focus** in the corner, to get your
layout back.

### The / menu

Type `/` at the start of a line or after a space. The menu opens under the line
(or above it near the bottom of the window), so what you type stays visible, and
it repeats `/what you typed` at the top.

- **Text, Lists, Insert** — headings, lists, to-dos, tables, images, code,
  diagrams.
- **Study** — insert a flashcard (`Question :: Answer`), review flashcards.
- **Plan** — a to-do due tomorrow, every open to-do, today's note, weekly review.
- **Templates** — a new note from each template, save this note as one.
- **Capture** — voice note, import, everything you saved, the bookmarklet.
- **See** — graph, board, table, focus mode.
- **Protect** — encrypt, lock, remove encryption, lock against editing.
- **History** — versions, replay, who wrote what, deleted notes, time machine.
- **Help** — all tools, connect an AI assistant, the extension, help.
- **Formatting, Advanced** — bold, italic, headings 4–6, footnotes, front matter.

Keep typing to search every group (`/flash`, `/voice`, `/graph`, or a group name
like `/study`). ↑↓ to choose, Enter or Tab to use, Esc to close. A tool only
appears when it can be used — board and table with a folder, unlock with an
encrypted note open.

### Programs that ask for input

A `bash`, `python` or `javascript` block that reads input (`input()`, `read`,
`process.stdin`, `readline`) needs its answers before it runs.

1. Press **Run**. ForkLeaf sees the program reads input and opens **Program
   input** instead of running it.
2. Type the answers, one per line.
3. Press **Run** again. Each line is what the program reads the next time it
   asks.

**Input** in the block's header opens the box at any time (**Input ✓** when it
has something in it). If a program still runs out of input, the box opens and
says so. The input is not saved into the note; the output is.

## Links between notes

| Feature                       | How to use it                                                                                                         |
| ----------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| **Wikilinks**                 | `[[Note title]]`, `[[path/to/note]]`, `[[note\|shown text]]`, `[[note#heading]]`.                                     |
| **Backlinks**                 | The right-hand panel lists every note linking to this one, with the line the link is on.                              |
| **Links to unwritten notes**  | Drawn muted rather than broken. Click one to create the note.                                                         |
| **Link hover cards**          | Hover an external link to see its title, description and picture — fetched by the server, so the site never sees you. |
| **Links to repository files** | `[[repo:scripts/deploy.sh]]`, optionally pinned with `@a1b2c3d`. Opens the file in place.                             |
| **Clickable diagram boxes**   | A `[[wikilink]]` in a Mermaid label makes the box open that note.                                                     |

## Seeing the notebook

### Graph

⌘K → **Show the graph of my notes**. Every note is a dot and every `[[link]]`
between two notes is a line.

- Opens on the notes within two links of the one you are in. **Whole notebook**
  shows everything; tick **Notes with no links** to include unlinked notes.
- Scroll to zoom, drag to move, **Reset view** to fit everything again.
- Point at a note to light up its neighbours. Type in **Find a note** to pick
  one out. Click (or Tab to it and press Enter) to open it.

### Board

⌘K → **Show this folder as a board**.

- Notes in the folder (and its subfolders) are laid out in columns by their
  `status` property. **Columns from** switches to any other property.
- Drag a card to another column — or use the menu on the card — and that
  note's property is changed. Moving a card to **No status** removes it.
- **Add** makes a new, empty column to move cards into.
- **Notes in** switches folder.

### Table

⌘K → **Show this folder as a table**.

- One row per note, one column per property the notes have.
- Click a column header to sort; click it again to reverse. Numbers sort as
  numbers, and empty cells go last.
- Type in **Filter** to show only rows containing every word.
- Click a cell to edit it; **Enter** saves, **Esc** cancels. Lists stay lists
  (`a, b, c`), numbers stay numbers, and an empty cell removes the property.
- **Add** gives every row a new property column to fill in.

The board and table store nothing of their own: every change is written into
the note's front matter. Notes in `templates/` are left out, and a note locked
on this device is not changed.

## Search

- **⌘K** searches every word of every note, ranked, with the matching line
  quoted. `"Quoted phrases"` must match exactly.
- Notes linked to the one you have open rank higher.
- The text of PDFs you have opened is searched too, under **Documents**.
- The **dashboard** (⌘⇧D) indexes every note across every connected repository.

## Reading PDFs

| Feature                          | How to use it                                                                                                                     |
| -------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| **Open a PDF**                   | Click a `.pdf` in the sidebar, drop one on the window, or ⌘K → **Open a PDF…**.                                                   |
| **Choose where PDFs open**       | ⌘K → **Open PDFs in this window / beside the note / in their own browser tab**.                                                   |
| **Quote into note**              | Select text → **Quote into note**. Writes a blockquote and a link that finds the sentence even after revisions.                   |
| **Highlights**                   | Select text → **Highlight**. Stored as lines in `<document>.highlights.md` beside the PDF.                                        |
| **Notes about this paper**       | The **Notes** tab beside a document lists every note quoting it.                                                                  |
| **Start a note from a paper**    | **Write about this** — title, author, date and section headings filled in.                                                        |
| **Follow along**                 | Read beside a note in Split or Source view: the cursor and the page follow each other through your citations.                     |
| **Scans**                        | Commit the recognised text as `<name>.text.md` (a `## Page 1` heading per page), or ⌘K → **Keep this document's text beside it**. |
| **Save a PDF into the notebook** | **Save to notebook** commits a dropped file to `papers/`.                                                                         |
| **Copy a citation link**         | Select text → **Copy link** for `paper.pdf#page=12&q=…`.                                                                          |

## Diagrams

- **/ → Diagram** or the toolbar button opens a gallery of 14 templates:
  flowchart, sequence, class, state, ER, Gantt, mind map, pie, journey,
  timeline, git graph, quadrant and more.
- **Visual** mode lets you drag boxes and draw arrows for flowchart, sequence,
  class, state, ER and mind-map diagrams. **Source** mode has autocomplete and
  plain-language errors.
- **Open in tab** gives a diagram its own browser tab, saving into the note as
  you edit.
- Stored as ordinary ` ```mermaid ` blocks, so they render on github.com.

## Checks and history

| Feature                             | How to use it                                                                                                                                                                                             |
| ----------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Version history**                 | Properties panel → **Version history**: every commit of the note, with a diff.                                                                                                                            |
| **Replay how a note was written**   | ⌘K → **Replay how this note was written**.                                                                                                                                                                |
| **When each paragraph was written** | ⌘K → **See when each paragraph was written**; point at a paragraph to see what it used to say.                                                                                                            |
| **The notebook on a past date**     | ⌘K → **Show me my notebook as it was on…**. Read-only.                                                                                                                                                    |
| **Replay how the notebook grew**    | ⌘K → **Replay how my notebook grew**: pick a span, then play or scrub; every note is a dot that appears, grows and shrinks.                                                                               |
| **Bring back a deleted note**       | ⌘K → **Bring back a deleted note**, pick how far back, preview, then **Bring it back**. Restored at its old path with its properties; a note that was only moved is marked. Needs a connected repository. |
| **Stale notes**                     | ⌘K → **Check which of my notes have gone stale**: missing files, dead links, aged claims.                                                                                                                 |
| **Citation check**                  | ⌘K → **Check my citations against their documents**, with one-press page-number fixes.                                                                                                                    |
| **What changed in a PDF**           | ⌘K → **See what changed in this document**, then pick a page to compare side by side.                                                                                                                     |
| **Unused images**                   | Lists images no note refers to, so they can be removed.                                                                                                                                                   |

### Notebook check on every pull request

Copy `docs/workflows/notebook-check.yml` into your notes repository as
`.github/workflows/notebook-check.yml`. On every pull request that touches
markdown, and every push to `main`, it:

- checks that every file a note points at exists and every `[[link]]` finds a
  note, reading the notes at that exact commit;
- writes a report to the job summary and marks each broken reference on its
  file;
- fails only for broken references — notes that may have aged are listed as
  worth re-reading, never failed;
- warns and passes if ForkLeaf cannot be reached.

Public repositories need nothing else. For a private one, set the repository
variable `FORKLEAF_SEND_TOKEN` to `true` so the job's own short-lived
`GITHUB_TOKEN` is sent with the request, or run your own ForkLeaf and set
`FORKLEAF_URL`.

### Use your notebook from an AI assistant

Claude Code, Claude Desktop, claude.ai, Cursor, VS Code or any other MCP client
can work with your notes. Setup is one address and a sign-in:

1. In the editor, **All tools → Connect an AI assistant** (or `/connect`) shows
   the address, `https://www.forkleaf.in/api/mcp`, and a copy-ready step
   for each assistant — for Claude Code:
   `claude mcp add --transport http forkleaf https://www.forkleaf.in/api/mcp`.
2. The assistant opens ForkLeaf in your browser. Choose the repository it may
   use (optionally a folder, a branch, and **Read only**) and press **Allow**.

There is no token to create. The assistant keeps and renews its own sign-in;
ForkLeaf stores nothing about the connection. `packages/mcp` is the same set of
tools as a local server, for anyone who would rather run it themselves. Full
guide: [/docs/mcp](https://www.forkleaf.in/docs/mcp).

| Tool                     | What the assistant can do                              |
| ------------------------ | ------------------------------------------------------ |
| `search_notes`           | Search every note, with the line each match is on      |
| `list_notes`             | List the notes, or those in one folder                 |
| `read_note`              | Read a note in full, with the notes that link to it    |
| `write_note`             | Create or replace a note, as one commit                |
| `append_to_daily_note`   | Add to today's `journal/YYYY-MM-DD.md`                 |
| `read_note_conversation` | What collaborators said about a note, and its passages |
| `list_conversations`     | Every conversation, or only unanswered questions       |
| `read_conversation`      | One conversation in full                               |
| `reply_to_conversation`  | Post a reply, under your name, when you ask it to      |

It works only on the repository you chose. It will not touch anything
but notes, anything in a hidden folder, or anything outside the notebook, and it
neither shows nor overwrites encrypted notes. Tick **Read only** when connecting
(or set `FORKLEAF_READ_ONLY=true` for the local server) to offer only the tools
that read.

### Import from Obsidian or Notion

⌘K → **Import notes from Obsidian or Notion**, pick the source, choose the
folder, check what will come across, then **Import**.

- **Obsidian:** choose the vault folder. Folders and front matter come across
  as they are; `![[picture.png]]` embeds become ordinary images pointing at
  where the picture landed, and `![[Note]]` embeds become `[[Note]]` links.
  `.obsidian` settings and `.trash` are left behind.
- **Notion:** Settings → Export all workspace content → Markdown & CSV, unzip
  it, and choose the folder. The long ids Notion adds to every name are
  removed, and links between pages are rewritten so they still work. Database
  tables (CSV) are skipped, with the reason shown.
- Everything goes into one folder of its own (`Imported/Obsidian` or
  `Imported/Notion` unless you change it), and nothing already in the notebook
  is overwritten. Pictures, PDFs and recordings are copied; other files, and
  anything over 3 MB, are listed as left out.

## Sync and GitHub

- **Local first.** Every keystroke is saved in the browser; a background queue
  pushes commits to GitHub. **⌘S** pushes now.
- **Clean history.** Rapid edits are combined into one commit rather than
  hundreds.
- **Offline.** Changes wait and are sent when you reconnect.
- **Conflicts.** When a note changed here and on GitHub, you choose what to keep.
- **Branches.** Switch the branch from the status bar.
- **Propose changes.** For a repository you cannot push to, ForkLeaf forks it
  and opens a pull request.
- **Review a pull request.** ⌘K → **Review this note as a pull request**:
  comments beside the paragraphs they are about, replies and merge.
- **A file too big to send.** Pictures are resized and sent for you. Turn that off
  in **Settings → Pictures** to choose each time: click the sync status →
  **Resize** or **Remove**.
- **Several repositories.** Connect as many as you like from the sidebar and
  switch between them.

### Talk about a note

The column beside the note has three tabs: **Note** (properties, export,
history), **Chat** and **Assistant**. One click switches between them.

1. Open **Chat**, the speech bubble in the header, or ⌘K → **Talk about this
   note**.
2. Write a message. **Enter** starts a new line and **⌘↵** sends. **Reply**
   answers one message.
3. The first message starts a GitHub Discussion in the repository's General
   category. Collaborators can reply here or on github.com.

The Chat tab counts unread messages while something else is showing. New
messages are checked every 15 seconds while Chat is open and every minute
otherwise, never while the tab is in the background. Discussions must be
switched on in the repository's settings, and the Chat tab links there when it
is off. Encrypted notes never get a conversation.

### The Lounge

⌘K → **Open the Lounge**, or the Lounge button in the Chat tab, shows every
conversation in the notebook: the ones about notes and the ones people started
on github.com.

- **Channels** are the repository's Discussions categories, each with an unread
  count. **Unanswered** lists questions nobody has answered yet.
- **Threads** show unread ones in bold, which are answered, which are about a
  note, and which are locked. **Older threads** loads more.
- **A thread** opens with its first post and a line above what is new since you
  last read it. **Reply**, **Mark as answer** in Q&A-style categories, **Open
  note** and **Save as note**.
- **New thread** starts one in any channel except Polls.

### Talk about a passage

Select words in a note and press **Discuss**, the button that appears under the
selection. The Chat tab opens with the passage quoted, and your first message
starts a thread about those words. The Chat tab lists a note's passage threads
above its own messages: **New** ones, answered ones, and ones whose words have
since been rewritten. **Show in note** selects the passage on the page.

`[[Links]]` in any message open the note they name.

### Live updates and notifications

New messages arrive as they are posted, without a refresh. The filled dot on the
**bell** (in the Chat tab and the Lounge) means it is working; hollow means
ForkLeaf is checking every 15 seconds instead. The bell also turns on
notifications for **Threads I'm in** or **Everything**, per repository and per
device. You are only notified while ForkLeaf is not the window in front, never
about your own messages, and the tab's title counts new messages either way.

### Comments on published books and gardens

In **Publish as a book…**, tick **Comments on every page**. Readers sign in with
GitHub to comment, through [giscus](https://giscus.app), and each page's
comments are the same conversation as its note's Chat tab. It needs a public
repository with Discussions on, and the giscus app installed on it; the dialog
says which is missing.

**Save as note** (in the Lounge or the Chat tab) writes the conversation into
`conversations/`: who said what and when, the answer marked, and a link back.
With the assistant set up, tick **Add a summary** for decisions, to-dos and
open questions at the top. Nothing is sent to a model unless you tick it.

## Publishing and exporting

| Feature                        | How to use it                                                                                                                                                                                                                                                                           |
| ------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Publish a note**             | ⌘K → **Publish this note as a page…**. Commits a page to `docs/` and switches on GitHub Pages.                                                                                                                                                                                          |
| **Publish a folder as a book** | Right-click a folder → **Publish as book…**. Contents page, one page per note, working links.                                                                                                                                                                                           |
| **Course website**             | Right-click a folder → **Publish as course website…**: lessons in the order they build on each other, a progress bar and **Mark this lesson done** on every page, ticks on the contents page, and `quiz.html` from the folder's flashcards. Progress is kept in each visitor's browser. |
| **Digital garden**             | In **Publish as book…**, tick **Publish as a digital garden**: backlinks on every page, a map.                                                                                                                                                                                          |
| **Suggestions from readers**   | Published pages carry **Suggest an edit**; ⌘K → **See what other people have suggested**.                                                                                                                                                                                               |
| **Export**                     | **⌘⇧E**: PDF, Word, HTML, Markdown, plain text or JSON, made in your browser.                                                                                                                                                                                                           |

## Desktop

Install ForkLeaf from the browser's address bar. On Linux, run
`./desktop/install-linux.sh` and `xdg-mime default forkleaf.desktop text/markdown`
to make it open `.md` files.

## Keyboard shortcuts

| Shortcut         | Does                             |
| ---------------- | -------------------------------- |
| **⌘K**           | Search notes, or run any command |
| **/**            | Insert menu                      |
| **⌘S**           | Push to GitHub now               |
| **⇧⌘S**          | Save as a file on this computer  |
| **⌘⇧N**          | New note                         |
| **⌘⇧D**          | Dashboard                        |
| **⌘⇧E**          | Export                           |
| **⌘⇧L**          | Lock or unlock the note          |
| **⌘⇧F**          | Focus mode                       |
| **⌘1 / ⌘2 / ⌘3** | Rich, Split and Source views     |
| **⌘\\**          | Show or hide the sidebar         |
| **⌥⌘A**          | Open or close the assistant      |
| **⌘⇧?**          | Help                             |
| **Esc**          | Close a dialog                   |
