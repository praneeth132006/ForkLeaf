# Changelog

Notable changes to ForkLeaf, newest first, one dated section per day that
something shipped. The same timeline is on the site at `/changelog`, linked from
every page's footer; the git history is the full record.

New entries go under **Unreleased** as `### Title` followed by a short
description, and the heading becomes the day's date when they ship.

## Unreleased

### Far less work for the server

Live conversations no longer hold a connection open for every tab. ForkLeaf asks for news every 10 seconds instead, so a new message can take a few seconds longer to show. Checking for changes on GitHub is now one small request rather than one more for every open note, and a page nobody has touched for five minutes checks less often until you come back. Links load their page when you point at them instead of all at once, which took the home page from dozens of background requests to almost none. If you host ForkLeaf yourself on a plan that limits server time, this uses a small fraction of what it did.

### Tables full of code paste as tables

Copying an answer or a page whose table holds code samples turned the whole paste into one code block. It now arrives as it looked: headings, writing and table. A table pasted as plain text is rebuilt too, and backticks inside pasted code are kept.

### Big pictures resize themselves

A PNG, JPEG or WebP too big for GitHub is now made to fit and sent, instead of waiting for you to press Resize. That includes pictures already stuck, and ones over 3 MB that used to be refused when pasted. The smaller copy replaces the original; to choose for yourself, turn it off in **Settings**, under Pictures. Animated pictures are left alone, since resizing would keep only one frame.

### Add a folder anywhere from the New Note menu

The arrow beside **New Note** now has **New folder…**, which starts at the top of the notebook and lets you choose where the folder goes. Adding one inside the folder you are in is still there below it.

### No stray line beside the first folder

Opening an empty folder drew its line at the top of the list, over whichever folder came first. It now stays beside the word Empty.

### No more false "(other tab)" copies

Coming back to ForkLeaf and pasting or typing straight away could save an old copy of the note as "(other tab)", with only one tab open. A note is no longer mistaken for somebody else's when it is checked against GitHub. If it really was changed on GitHub at that moment, you are asked which version to keep.

### Dashboard clicks take you there

Choosing a notebook, folder or tag closes the repository list and brings its notes into view, wherever you were on the page. Choosing a repository to connect opens it straight away, without a second button.

### Bold text in tables is saved whole

Saving a table with bold text in it could drop a letter or two and leave stray asterisks, seen once the note was reopened. Every cell is now saved as it was written.

### Pasted tables use the full width

A table pasted from a chat, a web page or a spreadsheet no longer arrives squeezed into narrow columns until the note is reopened.

### An unfinished diagram leaves nothing behind

Closing the diagram window without drawing anything no longer leaves an empty box in the note, even after choosing a type. One already in a note is now a single line that offers to draw it or remove it. A selected drawing has one outline, not two.

### A clearer diagram window and / menu

The kinds of diagram are listed as two branches, one to draw and one to type. The **/** menu is one line for each block, hanging off the group it belongs to, and the line lights up to where you are.

### Compare, support and the rest, in the same design

The comparisons, support, changelog, profile, privacy, terms and smaller pages now match the home page, with lines in place of boxes. The privacy policy and terms list their headings beside the text.

### A calmer dashboard

Notebooks and their folders are branches down the left, and search comes first. The notes you last worked on are commits on a line, and the counts are one line under your name. Choosing a folder or a tag, or searching, brings the matching notes straight to the top.

### Sign-in and footer, drawn as branches

The sign-in page shows what happens after you press the button, as a branch that leaves main and is merged back. The footer is four branches off one line, with each link listed once. Signing in for public repositories only has moved to the home page and the documentation.

### Features and documentation, easier to find your way in

The features page is a list you can scan, each feature a commit on its area's branch with where to find it beside it. The documentation has a search for its pages, opens only the section you are reading, lists the headings of the page beside it, and has its contents on a phone too.

### The dashboard opens as a tree

Your notes appear in their folders first. List and Cards are one press away, and a view you have already chosen is kept.

### A calmer editor

The note is one page, with the notes list resting on the background beside it and drawn as branches. The formatting bar floats at the top with Rich, Split and Source in it, and what is used less often is under its **+**. The document panel starts closed.

### Ocean

One clear blue across the site, the editor, the logo and the app icons. It takes the place of Slate and Fog Blue, and a browser set to either now shows Ocean.

### Diagrams in the app's colours

Diagrams take the app's background, typeface and the accent you chose, and change when you change it. A **Diagram** button at the top of the note adds one. Drawings are no longer cut off for people whose device asks for less motion, and two in one note no longer swap colours.

### Quotes from a PDF arrive whole

Selecting a sentence in a PDF beside a note could lose the selection half way, and the quote was cut short. The page no longer moves while you select.

### Icons with a wash of colour

The editor's icons share one drawing style, with a light tint of the accent inside. Settings shows the accent colours themselves instead of a list of names. A note in no folder is a dot in the list.

### The note as a branch

Down the right side of a note is a branch with a commit for each heading, filled as far as you have read. Point at it for the names, click one to go there. A note without headings shows the notes in its folder. It steps aside when the side panel is open.

### Side columns that wait at the edge

Settings → Appearance can hide the notes list, the side panel or both until the mouse reaches that edge of the window.

### Everything in the / menu

Typing / lists every block and tool, all six headings included. Earlier versions, export and publishing a page have buttons at the top of the note, and All tools is under ⋯.

### A link anyone can read

Send a note to somebody with no account: the note travels inside the link and nothing is uploaded.

### Very long notes stay quick

In a note over 200,000 characters the spelling and glossary underlines pause, and the status bar says so.

### Swipe a note for its actions

On a phone or tablet, swipe a note or folder to the left in the list to open its actions.

### Lists keep their bullets

A list written with * or + stays that way when you change it in Rich view. Settings has the bullet for a note's first list.

### Hide parts of a picture

Cover the labels on a picture, and each one becomes a flashcard that shows the picture with that part hidden. The boxes move with the note.

### Your own shortcuts

Put any command on the keys you choose, from ⌘K → Choose your own shortcuts.

### References by DOI

Look a paper up by its DOI and its reference is filled in. Only the DOI is sent, by our server, and only when asked.

### A clearer import

Before importing, see which lines will change and which links lead nowhere; an import can be paused; an Obsidian vault's own folders for templates and daily notes can be kept.

### Each note has its own commits

Quick saves are combined only when they are about the same note, so the history never files one note's changes under another's name.

### Adding a block no longer erases selected words

A table, diagram, card, picture or other block goes after the selected text. In Source, Code block fences the selection.

### A renamed note keeps its conversation

Renaming or moving a note takes its Chat and the threads on its passages along, once the rename reaches GitHub.

### Reviews show the whole conversation

Review & merge shows general remarks and a reviewer's overall message, and quotes the paragraph each comment is really about.

### Changing branch keeps your place

Proposing changes, trying a rewrite or switching branch brings back the same open notes, with your pins, locks and folder order.

### Deleting keeps its promise

Deleting, renaming or moving a note is always a commit of its own, so the last text of a note deleted minutes after writing it stays in the repository's history.

### Links and notes that end in a card

A [[link]] in Rich view no longer stays marked missing until you type, and opening a note that ends in a card no longer saves it.

### Who wrote what shows only your writing

The properties at the top of a note, which change with every save, are left out.

### Names stay as typed when renaming

Renaming keeps capitals and spaces, and typing the .md no longer adds a second one.

### Every note on this device

Search, links, tasks and the study tools now cover the whole GitHub notebook on a new device, not only the notes opened there. Settings says when a notebook is ready for offline and can turn this off.

### Changes from other devices

A note you had edited stopped receiving changes from GitHub until the page was reloaded, and its tab kept the unsaved dot.

### Settling a conflict

After Keep both, the original note shows GitHub's version instead of yours, and a second copy never replaces the first. Use GitHub's puts your version in Earlier versions.

### Other languages

Claims, Explain it back and Ask understand Spanish, French, German, Portuguese, Italian, Dutch, Hindi, Chinese and Japanese as well as English.

### Very long tables

Typing in a table of thousands of rows is about three times as fast, and the pause after you stop is shorter.

### Word documents

Import takes .docx files: headings, lists, checkboxes, tables, links, footnotes and pictures come across. Nothing is uploaded to convert them.

### Publishing a book

Changing notebook while the window is open no longer leaves the old notebook's pictures in the book.

### What left this device

The list of what an AI has read now also says where notes are saved, which sites pictures may be asked for from, and whether visits are counted.

### Simple mode and lecture view

Simple mode keeps GitHub, code and study tools out of the menus; searching still finds them. Lecture view shows just the note in very large type.

### Live tables

A `dataview` block with TABLE, LIST or TASK shows matching notes under it, with FROM, WHERE, SORT and LIMIT.

### Boards

Any canvas can be read as a list: each card, its group and where its lines lead.

### References

Add references from BibTeX: `[@key]` becomes a numbered note with the reference at the end.

### Long notes and lists

Split a note by its headings into linked notes. Untick a whole list to use it again, or remove what is ticked. There is a Shopping list template.

### Private mode

One switch, in Settings or ⌘K, that stops AI, visit counting and pictures from other sites, and locks unlocked notes after 3 minutes.

### Notes in other languages

A note with a `lang` property, such as `lang: fr`, is no longer underlined by the English dictionary, and its exports say what language they are in.

### Exam planning

Give the date of the real exam to see how many questions a day cover everything, and print them all with the answers on their own pages.

### Next meeting

In a meeting note, ⌘K → “Start the next meeting” makes one with the same name and moves over the to-dos still open.

### To-dos

Put a to-do off or give it to someone from the list. “Write a status note” sums up what is overdue, next and done, for a folder or a person.

### Picture descriptions

Click a picture to say what it shows. “What has gone stale” lists the pictures that have no description.

### Word limit

Set one under Stats in the side panel. The count turns red past it and says by how much.

### High contrast

Settings → Contrast makes words and lines darker, in light and dark. Left alone, it follows your device.

### Chemistry

Formulas draw chemistry: `$\ce{2H2 + O2 -> 2H2O}$`. Type / and “Chemical formula” to start one.

### Storage and backup

⌘K → “Storage and backup” saves every note and picture as one .zip, says when a copy is due, shows the space used and the largest notes, and can ask the browser not to clear them.

### Earlier versions

Every note keeps how it read before, in this browser, for 30 days and without GitHub. ⌘K → “Earlier versions of this note” shows what changed and puts one back. Erasing, encrypting or deleting a note for good removes them.

### Sharing

On a phone, Export has “Share as text…”, which sends a note to any other app.

### Argument map

A reply to an objection is drawn as its answer, beside it, instead of as one more reason for the claim. “Answer it” in the list adds one.

### Linked notes

The side panel lists each note once, with how many times it links. “Copy as Markdown” leaves out the times you wrote it.

### New note shortcut

⌘⌥N (Ctrl Alt N) makes a note in every browser. Chrome keeps ⌘⇧N for a private window. If the bookmarklet cannot be copied, it is shown for you to copy.

### Tags and previews

`#project/alpha` is also found under `#project`, and `#include` in code is not a tag. Note previews show words, not symbols.

### Names

A title made only of emoji keeps them as its file name. Renaming with a slash says it becomes a dash.

### The / menu

It keeps looking after a space, so /numbered list finds the numbered list. A sentence still closes it.

### Bold, highlights and the rest

Typing `**bold**`, `*italic*`, `~~struck~~` or `==highlight==` works on every line and inside brackets, not only on the first line of a paragraph.

### The tour

Somebody new gets an example note to look around in. On a phone the tour talks about tapping, and its card stays on screen when you turn it.

### Is it backed up?

The status bar, dashboard and profile say “Saved on this device, not backed up” or “Everything is on GitHub”, and count notes that live only on this device.

### Faster public pages

Every public page is made once and served from a cache. The home page is shorter: the full list of features is on its own page.

### Comparisons on a phone

Each question shows every answer under it, instead of a table with columns off the screen.

### Website

A missing page says so and offers a way on. /login, /signin, /signup and /register lead to sign-in.

### Analytics

Nothing used for counting is downloaded until you say yes.

### PDFs

Highlights work in a PDF opened from your computer without signing in, and follow it if you save it to the notebook. Quoting says which note the passage went to.

### Slides

Each slide is sized to the screen it is shown on, and footnotes appear on the slide that refers to them.

### Courses

With no folders yet, a course block lets you make one and add its first lesson.

### Diagrams and code blocks

Save a diagram as a PNG or SVG from its corner. Signed out, a code block says “Sign in to run” instead of failing after you press Run.

### Diagrams

A box written `B[[Clean]]` keeps its shape. Chains (`A --> B --> C`) and fans (`A & B --> C`) can be edited on the canvas, which now starts laid out in the direction the diagram is written. Two fingers zoom it, and it fills a phone's screen.

### Spaced reading

Highlights in your own notes come back too, not only those in PDFs and saved pages.

### Exams

Answers from your notes are shown formatted, you can change any mark yourself, and a term is asked once, as a question.

### Explain it back

A wrong figure is caught and set beside the one in your note. To-dos and formulas are no longer asked for.

### Contradictions

“Is” against “is not” is found even in short sentences, and log entries are compared without their dates.

### Claim checker

A bar counts the claims in a note, lists which are backed and by what, and goes to each one, in every view. Sentences are no longer cut at “10 a.m.” or “Dr.”

### Calendar and decisions

A month of every dated to-do and note, with a file your calendar app can open, and a list of everything that was decided, with open questions first.

### Pasting a whole note

The block of properties at its top becomes this note's properties, instead of a line and headings.

### Boards in Source

A board's data is folded to one line, so your writing is not lost in it.

### Printing

⌘P prints the open note, laid out as its PDF is, not the whole app around it.

### A clearer table

Late items are marked, times are shown as days, and exam results and review files stay out of the board and table unless you open their folder.

### Exports that stand on their own

Flashcards come out with their answers, formulas appear once, and plain text shows ☐ and ☑. Links work between pages in an archive and become words elsewhere. In Word, each numbered list starts at 1, picture widths are kept, and lists inside quotes survive. Copy with formatting pastes into an email or a document as it looks.

### Callouts and private comments

> [!warning] draws a coloured box with its title, folded if you ask, in Rich view, the preview and exports. Text between %% and %% is dimmed for you and left out of every export.

### More comes across when you import

Notion databases become notes with their columns as properties, so Table and Board show them. Canvas boards and .txt files are imported, embeds keep their heading, block or width, PDFs become links, and the preview is in order.

### File names that work everywhere, and picture sizes

Very long names are shortened and names Windows reserves, such as CON, are changed. ![Chart|400](chart.png) sets a picture's width, as in Obsidian.

### Templates that start clean

Saving a note as a template removes its title, ticks and due dates. New notebooks offer Meeting, Project, Launch plan, Essay, Lecture notes and Recipe. Saved exam results keep their title and tags as properties, and say where they went.

### A fuller weekly review

The review now lists what was finished, decided and is blocked.

### Decisions keep your own lines

Lines written by hand in a decision block are kept and shown. They used to vanish at the first edit.

### One column for To do and todo

A board treats “To do”, “todo” and “to-do” as the same status.

### To-dos understand the dates people write

“by Friday”, “28.12.2026” and “due 12/28” are read as dates, to-dos inside quotes and callouts are found, and each list starts with what is due first. There is a view by date, links show as names, and a long list from one note folds.

### Easier to see, press and hear

Fields have a clearer edge and the focus ring is thicker, buttons are finger-sized on touch screens, and saves, trouble with saving and search results are read out. Source view and Help say how to leave the text with the keyboard, and scrolling no longer glides if your device asks for less motion.

### Typing Japanese, Chinese and Korean

Pressing Enter to choose a word no longer also sends the message, opens the result or closes the window.

### Right-to-left text, and checkboxes with names

Arabic, Hebrew and other right-to-left text now runs from the right in the editor, the preview, web pages and Word files, paragraph by paragraph. Each checkbox in the preview is named after its task.

### Diagrams say what they show

A diagram now has a spoken name that says what kind it is and what is in it, and Show as text lists its arrows or messages. Exported pages carry the name too, and Enter opens a diagram in the preview.

### Spelling in other languages and British English

Words in other scripts, and paragraphs in another language, are no longer underlined. British spellings such as colour and organise are accepted, along with more science words, and so are the terms a note puts in bold or defines.

### Phones and narrow windows

The top bar no longer runs off the edge of a phone. Search and the document panel (export, history, properties) always have a button, and what does not fit is in a **More** menu. Below 1200px the side panel opens over the note instead of squeezing it. Open tabs keep a readable width, with a list of all open notes beside them. Passing messages float at the bottom instead of pushing the text down, and “Only on this device” takes one line. The page can be zoomed again. From the keyboard there is “Skip to the note”, the toolbar and every row of tabs is one Tab stop, and the arrow keys move inside them.

### Move, rename and delete notes from the keyboard or by touch

Every row in the notes list has a “…” button with the same menu as a right click, and that menu works with the arrow keys. “Move to folder…” is in the menu and in ⌘K, so moving a note no longer needs dragging. The list itself is one Tab stop: arrows move in it, F2 renames, Delete deletes. When a dialog closes, the keyboard goes back to where it was, and a card moved on a board keeps the focus and is announced.

### Large notebooks: table, board, to-dos and graph

Table, Board, To-dos and Flashcards draw a screenful and add more as you
scroll. Table, Board, To-dos and the graph have a **Full window** button. The
graph no longer piles names on top of each other, more of them appear as you
zoom in, and it can show one tag at a time. To-dos can be narrowed to one
person (`@sam`) or one folder.

### Word counts for Japanese, Chinese and Thai

Text written without spaces was counted as a few very long words. Its words
are now counted properly, and reading time goes by characters.

### Typing keeps up in long notes

In a note of 20,000 words every key took about half a second, because the
outline and the statistics read the whole note again each time. They now wait
for a pause. Flashcards are counted again only in notes that changed.

### Importing a large vault takes seconds

1,500 notes used to take almost three minutes with nothing but "Importing…" on
screen. The same import takes about ten seconds, counts along, and can be
stopped.

### Settings in one place, and a ⌘K that finds the right thing

Settings gathers the theme, text size, spelling, folders for templates and daily
notes, PDFs, study and privacy. The writing and the interface can each be made
larger, and the smallest labels have grown. ⌘K puts the command you named first,
can insert any block, and lists what needs GitHub instead of saying nothing
matches. All tools is grouped by what you want to do.

### A shorter / menu and a toolbar that fits

A bare `/` now shows what you used last and the blocks for writing, and typing
finds every other tool. In Source view the list follows what you type, `/check`
makes a checklist, and a chosen command no longer leaves its name in the note.
Toolbar buttons that do not fit move into More instead of sliding out of sight,
and screen readers hear which menu row is chosen.

### Opens without a connection

After one visit, the editor and the dashboard open with no internet at all. The
newest version is still used whenever there is a connection.

### Pictures from other sites wait for a yes

Opening a note no longer fetches pictures from other websites on its own, which
told those sites who was reading. A bar above the note offers to show them, to
always show them, or, when signed in, to save copies in the notebook. Exporting
can leave them out.

### Erase everything on this device

⌘K has a command that removes every note, picture, setting and study record kept
in the browser. Deleting a note also removes its name from the list of notes you
read lately.

### Safer encrypted notes

A passphrase needs at least 12 characters. It can be changed without the note
ever being saved unsealed. Open notes lock themselves after 15 minutes with
nobody at the keyboard, and **Lock now** does it at once. Encrypting can also
swap the filename for one that says nothing. Exporting asks whether the words or
the sealed text should leave, and Ask, to-dos and contradictions say how many
encrypted notes they left out.

### Nothing is counted until you say so

Usage statistics are off until you agree to them, Do Not Track counts as a no,
and the choice can be changed on the privacy page. Opening ForkLeaf without
signing in no longer creates an account record. The privacy page now lists every
party that can receive something, and when.

### Links that keep up, in every language

Renaming or moving a note or a folder updates the links to it in your other
notes and says how many changed. Links find a note by its `aliases` too, and by
the end of its path, so `[[Archive/Index]]` survives an import into a folder.
File names in Japanese, Hindi, Korean, Persian and other scripts keep their
letters, and the word count reads them correctly.

### Find things by what they say

⌘K searches the text of every note on this device, opened or not, and shows the
line it found. Titles, aliases and tags count, accents do not matter, and words
inside Japanese, Chinese and Thai text are found. The sidebar filter matches
titles as well as file names. Typing `[[` offers your notes, `[[Note#` their
headings and `#` the tags you already use, in Rich view and in Source.

### Rich view leaves the rest of the note alone

Typing in Rich view used to rewrite the whole file: footnotes, callouts, HTML,
table alignment and line continuations in code could all change in places you
never touched. Now only the blocks you edit are written again and every other
one keeps its exact text. Undo brings the original back. Formulas are drawn in
Rich view, `$x$` becomes one as you type, and the `/` menu has **Equation**.
A list with both bullets and tasks shows boxes only for the tasks.

### Notes that cannot be lost by accident

Deleting a note or a folder now offers **Undo**, and a copy waits in **Recently
deleted** for 30 days, pictures included, even in a notebook that lives only in
this browser. Renaming or dragging a note onto a name that is taken no longer
replaces the other note. Two tabs on the same notebook show each other's edits,
and if both type at the same instant both versions are kept. When the browser
cannot store what you typed, ForkLeaf says so, keeps the text and tries again.
Renaming a folder on a device-only notebook keeps its pictures.

### Argument maps you can read

An argument map now reads left to right, and several pieces of evidence share
one frame and one arrow instead of drawing a line each through the other cards.
**Full window** opens any canvas over the whole screen, **List** shows an
argument as text you can edit, and **Tidy up** straightens an old map. Boards
have Undo and Redo, zoom with two fingers, and open at a size that can be read.
Pictures in the note are named on their cards rather than leaving them empty.

In a note, a map too wide to read opens as the list; the full window draws it.
Any card can be made a reason, evidence or an objection, cards can be reached
with Tab, and Escape drops an edit instead of saving it. Mapping reads the
thesis an essay states, keeps the bibliography out, and is in ⌘K as well as the
`/` menu. Exports and the preview write a canvas out in words, where they used to
print its JSON, and the word count leaves it out.

### Renamed repositories are followed

Renaming a repository on GitHub, or moving it to another owner, now updates its
name in ForkLeaf by itself. Notes, unpushed changes, open tabs and settings stay
where they were. Connecting it again no longer lists it twice.

### Large repositories open quickly

The file list is now kept with the version it was read from, so opening a
repository that has not changed asks GitHub one small question instead of
downloading every file name again. The sidebar draws only the rows on screen,
which makes opening folders and filtering immediate with tens of thousands of
notes.

### A tour for newcomers

The first time somebody opens the editor, a short tour points out where things
are. It can be skipped, and taken again from Help or the ⌘K menu.

### A more dependable desktop app

The Mac app is signed properly, so macOS no longer calls it damaged. Signing in
happens in your own browser, where passkeys and Google work. The window can be
closed while changes are waiting for GitHub, the menu works with no window open,
right-click has cut, copy, paste and spelling, and New Note makes a note. Voice
notes can use the microphone again, in the app and on the site.

### A security review

ForkLeaf was tested end to end and what turned up was fixed. The site's
protective headers now apply to every request, signing in can only ever return
you to ForkLeaf, and a page or a public notebook written to stall the server is
given up on instead. Pictures in the assistant's answers are no longer fetched,
because an address could be made to carry a note's words away. The desktop app
grants permissions such as the microphone to ForkLeaf's own pages only.

### Underline, on and off

Text pasted from a web page could arrive underlined with no button to take the
underline off. There is now a **U** in the toolbar, in the bar over a selection
and in the `/` menu, beside ⌘U. Underlines are also kept: they are written to
the note as `<u>text</u>`, which GitHub renders too, where before they vanished
the next time the note was opened.

### A caret the size of the text

In Safari, and in the home-screen app on a Mac or iPhone, the caret in a note
stood nearly twice as tall as the words beside it: Safari draws it the full
height of the line, and a note has generous spacing between lines. The rich
editor now draws its own caret, sized to the text it is in — a paragraph's
caret matches the paragraph, a heading's the heading — and hands back to the
browser's own while something is selected or being typed with an input method.

### Choosing a spelling correction from the keyboard

The corrections under a misspelt word can now be picked without the mouse: ↓
and ↑ move through them, Enter or Tab takes the highlighted one, and Escape
closes the bubble. The bubble also stops following you around — it used to stay
open while the next words were typed, and now closes as soon as the next word
is begun. The misspelt word keeps its underline, to come back to.

### Assistants can only be sent back to addresses ForkLeaf knows

A security researcher reported that anyone could register an assistant whose
sign-in answer went to their own web site, then send someone a "connect" link.
Web addresses are now accepted only for the assistants ForkLeaf documents —
Claude, ChatGPT and VS Code, each at its exact callback — plus apps on your own
computer. Registrations made before are held to the same rule when used or
renewed, browser-opening link schemes are refused, a code is redeemable only by
the client it was issued to, and assistant names are cleaned of hidden
characters. Self-hosters can allow another web client with
`MCP_ALLOWED_REDIRECT_HOSTS`.

### Staying signed in on the home-screen app

The installed app on a phone kept signing people out. A GitHub App's sign-in
renews every eight hours, and a phone waking the app sends a burst of requests
whose answers arrive in any order: a request sent with the old cookie could
land after the renewal and delete the brand-new session. Ending a session now
names the exact sign-in that ended instead of deleting the cookie, renewals are
remembered for ten minutes so late requests share them, and the browser checks
with the server — and retries once — before treating a refusal as signed out.

### Spelling suggestions as you type

Misspelt words are underlined in every view; finishing one offers corrections
in a bubble, replaced in the case you typed. Add to dictionary, Ignore, Esc.
The English dictionary runs in a worker on the device.

### Auto-glossary

A term defined anywhere (`**Term** means …`, or a Glossary section) is
underlined wherever it appears, with its definition on hover. ⌘K → Glossary
lists them all.

### Contradictions, argument maps and exams

- ⌘K → **Find contradictions in my notes**: sentence pairs that differ on a
  figure, a "not", or an opposite word.
- `/` → **Map the argument**: claim, reasons, evidence and objections as a
  canvas, unbacked reasons in red.
- ⌘K → **Take an exam on my notes**: a timed mock exam from a folder, marked,
  with a results note linking every miss to what to reread.

### Live code from a repository

`/` → **Live code from a repository** embeds a function from GitHub, keeps a
copy in the note, and says — with a diff — when the code has changed.

### Text from pictures, and quotes from books

⌘K → **Text from a picture** reads a screenshot or photo on the device and adds
it as Markdown; ⌘K → **Quote from a book (photo)** keeps chosen lines from a
photographed page in the book's note, and spaced reading brings them back.

### Notebooks I follow

Follow public notebooks, read what they wrote lately with new paragraphs
marked, and quote a paragraph into your note with a permanent link.

### Course websites and study rooms

Right-click a folder → **Publish as course website…** for lessons with progress
and a quiz on GitHub Pages. A shared deck's **Study room** is a leaderboard
kept in the deck's GitHub Discussions; decks shared from now on have
Discussions switched on.

### Highlights on any web page

Select text and right-click → **Highlight and save to ForkLeaf**. The words are
marked on the page, remembered by the extension, and added to one note per page
in `forkleaf-saves/highlights/` as `==marked==` lines, so they come back in
spaced reading. **Show my ForkLeaf highlights here** marks them again on a later
visit. Still no host permissions.

### Publish a folder as a digital garden

**Publish as book…** has a **Publish as a digital garden** option: every page
lists the notes that link to it, and the contents page carries a map of how the
notes connect, drawn ahead of time as a plain SVG so it works without scripts.

### Replay how the notebook grew

⌘K → **Replay how my notebook grew** steps through a month, a quarter, a year
or three years of history and shows every note as a dot that appears, grows and
shrinks. It reads only the repository's file lists, so a replay is about a dozen
requests however large the notebook.

### `npx @forkleaf/mcp`

The MCP server builds to a single dependency-free file with a `forkleaf-mcp`
command, ready to publish to npm so it can run without cloning the repository.

### Fixes

- Building the link graph was quadratic: about a minute for a 2,000-note
  notebook, re-run after every pause in typing. Links now resolve through an
  index built once per rebuild (about 75 ms for the same notebook), in the
  editor, courses, books and the MCP server.
- The properties panel counted `[[wikilinks]]` as zero links, and counted
  checklists inside code blocks as tasks.
- A note made in a notebook kept only on this device was said to be saved "at
  the top of the repository", which it does not have.

### An assistant's notes, where you can find them — in any of your repositories

- **Other repositories.** Connecting an assistant used to tie it to one
  repository for good. The consent screen now has **Also let it use my other
  repositories** (ticked to begin with): the repository you pick stays the
  default, and the assistant uses another when you name it — "add this to my
  work repository". A new `list_repositories` tool shows which it can use.
  Connections made before this keep to their one repository and say how to
  reconnect.
- **No more notes in random places.** A new note goes beside related notes, in
  `inbox/` when you did not say where, or at the top. A folder that does not
  exist is refused, with the list of folders there are, unless you asked for a
  new one.
- **It says where.** Every write answers with the repository, the full path and
  a link to the note, and the assistant is told to pass that on.

### Import Markdown files from your computer

**Import**, at the top of the notes list (or ⌘K → **Import Markdown files**),
brings `.md` files into a repository: pick files, pick a folder, or drop them on
the dialog. Choose which connected repository and which folder they go into,
see where each note will land, then import. They come across exactly as
written, with pictures beside them copied too; a name already taken gets a
number, and the dialog says which. Obsidian vaults and Notion exports are the
other two options in the same dialog.

### Drawing diagrams, made calmer

The diagram canvas works more like a whiteboard:

- **Arrows meet the middle of a side.** They used to leave a box wherever the
  line between two centres happened to cross its edge. Each now attaches to the
  middle of the side facing the other box, leaves it square-on and curves
  smoothly into the other — and re-routes as boxes move. Two arrows on the same
  side sit a little apart rather than merging.
- **Lines you can see.** Outlines and arrows are drawn close to text colour
  instead of in the faint border grey.
- **Less on screen.** The eight labelled shape buttons are a floating bar of
  icons at the bottom of the canvas; the strip of eight hints is behind a
  **?**; the four connection dots show only on the box under the pointer or the
  selected one; a selected box gets a soft halo.
- While dragging a new arrow onto a box, the preview is the connector that will
  be made.

### Tidy up that tidies

**Tidy up** on the diagram canvas handles loops now. A "No → try again" arrow
used to push the step it returns to below everything else, so the main arrow
into that step ran through every box in between. Loops are drawn as an arrow
going back instead; each row is ordered to cross as few arrows as it can; boxes
of different widths are centred on one line; and bottom-to-top and
right-to-left diagrams are laid out that way round.

### Diagrams open on the diagram

The diagram editor opens on the diagram alone now, not on a column of Mermaid
source beside it. **Diagram**, **Both** and **Source** at the top switch
between the three — one choice rather than two toggles that could not both be
off.

### Sign in with one click

**Sign in** and **Continue with GitHub** go straight to GitHub now. The sign-in
page that used to sit in between — two permission cards, each with what it
covers, what it never does and a caveat — is one card with one button. Keeping
to public repositories only is still a link under it, and the documentation
still explains both.

### Borders you can see

Panel, card, field and dialog edges were drawn in a grey barely different from
the background — in the dark theme, `#1f1f1f` on black — so the layout had to
be found by squinting. Every border is stronger now, in both themes, and the
stronger hairline used for hover and dividers moved up with it.

### A changelog you can read

The changelog is a dated timeline now, newest first, at **Changelog** in every
page's footer — each day's changes beside its date, labelled New, Fixed or
Security. It is rendered from `CHANGELOG.md`, which is laid out the same way.

## 2026-09-29

### Encrypted for the people who should read it

A note or a folder can now be sealed for a list of people, each opening it with
their own key, instead of for one shared passphrase that can never be taken
back. Each person's key pair is made in the browser and the private half is
only ever stored sealed with their passphrase. Fingerprints are checked, and a
reader whose key changes blocks sealing until the change is confirmed.

### If I stop writing…

Builds a GitHub Action for the notebook's own repository that counts the days
since anything was written. Two weeks before the limit it opens an issue as a
reminder; at the limit it does what was chosen, once — publishes a folder to
GitHub Pages, and/or opens an issue naming someone trusted. It never deletes a
note, and deleting the workflow file turns it off.

### Explain it back, out loud

**Say it instead** listens and writes each finished phrase into the answer,
still editable by hand, and the comparison works as it does for typed answers.
Where the browser has no speech recognition, there is no button.

### A note's family

⌘K → **This note's family** finds the notes that share passages with this one —
a meeting note split in three, a draft pasted into the final version — with how
many words each shares and the passages themselves.

### How often a paragraph was rewritten

**Where did this paragraph come from?** has a second shading, **Times
rewritten**, marking each paragraph "settled" or "rewritten N×" from the note's
own history.

### Changed your mind? Say why

When an edit reverses what a note said — one thing named for another, a
negation put in or taken out — the note's header offers to record why, as one
dated line in the note itself. Typo fixes and rewrites from scratch are left
alone.

### Security and privacy, tightened

- The assistant consent screen says where access will be delivered, not only
  the name a client gave itself.
- Server-side fetches are pinned to the address that was checked.
- Rate limits and one-time codes hold across server instances.
- MCP batches and the public badge are bounded; decks publish only into decks.
- Note names are kept out of analytics: addresses are reduced to origin and
  path before they reach any analytics service.
- CI runs with a read-only token.

## 2026-09-28

### Echoes

One sentence from what you wrote a day, a week, a month and a year ago, on the
dashboard, with one question: is it still true?

### Notes fading from memory

Every note gets a forgetting curve from the days you open it, and the dashboard
lists the notes you came back to that are fading now. Visits are kept on this
device only.

### A receipt for everything the AI has read

Every time a note is sent to an assistant or the flashcard writer, a receipt
records when, to which provider and model, and how much of which note. ⌘K →
**See what the AI has read** lists them. Kept in this browser only.

### Search by meaning

Search learns which words keep company across your notes, so "customers
leaving" finds the note about churn. Built in the browser from your own notes —
nothing downloaded, nothing sent.

### Templates on a schedule

A template with a `schedule` — daily, weekdays, weekly, monthly, or a day such
as `friday` — makes its note the first time ForkLeaf is open in that period.
Never back-filled, so a month away does not leave thirty empty stand-ups.

### This note, then and now

⌘K → **This note, then and now** shows the note as it was a month, six months
or a year ago beside today's, with what was added and let go.

### A note's map of contents

⌘K → **Write this note's map of contents** writes a `## Map of contents` section
of ordinary `[[wikilinks]]`: what the note links to, what links here, and what
shares its tags. Running it again replaces only that section.

### Present a note as slides

⌘K → **Present this note** shows it full screen, one slide at a time, split at
`---` lines or, without them, at its `##` sections.

### Maths, typeset

`$…$` inline and `$$…$$` block maths render with KaTeX in the preview, the split
view and published pages. Prices such as "$5 and $10" stay prices.

### Flashcards, all the way through

- Study in one click, and every card option under `/cards`.
- Make a card from selected text, from a passage in a PDF, or from the
  diagrams in a note — or have your own model write them from the note.
- Type the answer before seeing it; tap to turn a card over and swipe to grade.
- Schedule with FSRS if you choose it; find the cards that keep slipping.
- A study streak, and a grid of the days you studied.
- Import decks from Anki, and export them back.

## 2026-09-20

### Fixed — a critical Next.js vulnerability

Next.js and other vulnerable dependencies were patched, and the key the rate
limiter counts by was hardened.

## 2026-09-17

### Fixed — a stuck change says why when clicked

Clicking "1 change stopped trying — click to see why" opened nothing, because
the status bar clipped the panel that opens out of it. The panel opens, wraps
and scrolls again.

## 2026-09-16

### An assistant beside the note

A model in a column beside the note you are writing — Claude, OpenAI, Gemini,
or one on your own machine, with your own key. Open it with ⌥⌘A, the sparkle in
the header, or ⌘K. The open note travels with the question unless you hold it
back, and any answer is one button from being part of the page.

- A plan limit is told apart from a busy queue, and failed questions no longer
  stack up.
- The model picker offers the model that works rather than a list to guess in.
- The assistant can write into the note.

### Fixed — the status bar, and pictures copied between notes

The status bar fits on one line, help explains setting up Claude, and pictures
survive being copied from one note to another.

## 2026-09-14

### Fixed — pasted lists no longer turn into code

A bulleted list copied from a web page became one "Plain text" code block,
because indentation counted as a sign of code. Lines that read as sentences no
longer do, and pasted HTML with lists or headings is kept as written.

## 2026-09-13

### Connect an AI assistant, from the bottom bar

**Connect AI assistant** now sits in the editor's bottom bar and opens the MCP
setup for Claude Code, Claude Desktop, Cursor and VS Code; the site footer links
to the MCP guide too. It was only reachable from ⌘K before.

### What I learned this month

⌘K or `/` → **What I learned this month** writes a journal page from the month's
new notes, flashcard progress and the decisions made in decision blocks and
meetings — ready to add a few thoughts to and publish as a page.

### Notebook health badge

A README badge for a notes repository — broken links, stale notes and the
flashcard review streak — served by `/api/badge` for public repositories and
added to a note with `/` → **Notebook health badge**. It never shows as a broken
image: a repository it cannot read gets a grey badge saying why.

### Decision notes

`/` → **Decision** lays out options with weighed pros and cons and a score for
each, then keeps the chosen option with a dated history of every choice and
change of mind — as plain lines in a ` ```decision ` block in the note.

### Claim checker

⌘K or `/` → **Check claims in this note** underlines, as you write, sentences
that state something nothing in your other notes, saved sources or highlights
backs — and says which note and line backs the ones that are. On per note,
remembered on this device, and the note's text is never touched.

### Map this note

`/` → **Map this note** builds a canvas of the note and every note it links with
— links out on the right, links in on the left, arrows following each link — laid
out automatically and placed in the note, one or two links deep.

### Hands-free review

`/` → **Hands-free review** reads a note's cards aloud, listens for the answer,
says the right one when it was missed, and grades each card — with "repeat",
"skip", "I don't know" and "stop" by voice — for studying while walking.

### Decks you can fork

`/` → **Shared deck** shares a note's cards as a public GitHub repository
(after asking, and with only the card lines), copies someone's shared deck into
a note, and later pulls in a newer version — adding, changing and removing
cards while keeping any card you rewrote or added. Progress stays private in
your own schedule.

### A folder as a course

`/` → **Course from a folder** turns a folder's notes into lessons ordered by how
they link, with an index note first, ticks for what is done, a progress bar and
the next lesson, flashcards counted per lesson, and a quiz at the end drawn from
all of them — in the note, with progress kept in the note's ` ```course `
block.

### The editor no longer slides sideways in a narrow column

With both side panels open, a wide window still leaves a narrow column for the
note, but the header chose its labels by the window's width. Search and All
tools were drawn in full, the last buttons were pushed past the edge, the open
note tabs shrank to nothing, and the whole column scrolled sideways whenever a
button in it took focus. The header now sizes its labels by its own width.

### Writing below a card, a board or a diagram at the end of a long note

A note that ended in a canvas, a flashcard, a spaced-reading block or a diagram
had nowhere to type after it once it was taller than the screen: the space
under the last block belongs to the page around the editor, and clicks there
were never seen. Clicking below the last block now puts a line there, and
clicking below text puts the caret at its end.

### Spaced reading

Highlights were made and never seen again. `/` → **Spaced reading** puts a
block in the note that brings back a few passages a day — PDF highlights, saved
quotes, and highlights on saved pages — on the flashcard schedule, in your own
repository. Each is sent back soon, later, or never, and says when it returns.

### Explain it back

⌘K or `/` → **Explain it back** hides the note where it was and asks for what
you remember of it, then compares the two side by side: each sentence of the
note marked remembered, partly or missed, the words left out named, a score for
the key ideas recalled, and anything written that the note does not support
flagged. Stemmed word matching on the device — no account, no upload.

### Flashcards and canvases where you write them

A `Question :: Answer` line stayed a line of text, with nothing to say it was a
card or how to study it. It now turns into a card the moment Enter is pressed —
and every such line is drawn as one when a note opens. Click to turn it over,
grade it in place, and it says when it is next due; the grade goes into the same
`reviews/flashcards.md` the review session uses. **Edit** changes it in place.
The file keeps the plain line. The preview draws the same lines as cards that
open to their answer. `Use std::vector here` is no longer read as a card.

A canvas made from `/` opened in a window over the note and left nothing on the
page, so a diagram you drew could not be seen where you were writing. `/` →
**Canvas** now draws the board in the note itself, stored as a ` ```canvas `
block of JSON Canvas. A board's Delete and Enter keys only act while the board
has focus, so they no longer take Backspace from the paragraph below.
`.canvas` files still open on their own.

### A flashcards home you can start from

Flashcards opened straight into a review with no explanation, so there was no
way to tell what a card was, how to make one, or why cards came back. `/` →
**Flashcards** now opens a home: how many cards are waiting, a three-step **How
flashcards work**, **Add a card** with question and answer fields (no syntax),
**Cards from this note** — definitions the open note already holds, ticked and
added under `## Flashcards` — and **Decks**, one per note, each studied or
practised on its own. Grades say what they mean (Forgot it, Barely, Knew it,
Too easy) and when the card comes back, and a session ends with a way back.

### Canvas cards can be edited again

Double-clicking a card made a new empty card under it instead of opening the
card: pressing a card captures the pointer on the board so it can be dragged,
and the browser then sends the double-click to the board. Double presses are
now timed on the card itself, so double-clicking writes in a card or renames a
group, double-clicking empty space adds one, and a selected card also opens with
Enter or the new **Edit** button.

### Canvases

`/` → **New canvas** opens a board for placing cards, notes, links and groups
freely and joining them with arrows. Cards are added from the toolbar or by
double-clicking, moved by dragging (Shift-click for several), resized from the
corner, connected by dragging a card's edge dot onto another, coloured with the
six JSON Canvas presets, and deleted with their arrows; a group carries the
cards inside it. The board pans and zooms around the cursor, and **Fit** shows
all of it. `.canvas` files open from the sidebar and ⌘K.

Boards are saved a moment after each change as JSON Canvas 1.0, tab-indented as
Obsidian writes it, keeping fields this app does not read. A file that is not a
canvas is reported and never opened as an empty board, so it cannot be
overwritten.

The store now saves and opens files that are not markdown exactly as written:
it used to stamp `updated` and `generator` front matter onto every file, which
would have put YAML at the top of a JSON file. The GitHub tree lists `.canvas`
files beside notes and PDFs.

### Dialogs keep focus where you put it

Every dialog moved focus back to its first field whenever the page behind it
re-rendered — after a save, a sync, a grade in a flashcard review — because it
treated each new close handler as a new dialog. It now sets focus once, when it
opens, and still closes with the newest handler.

### Save to ForkLeaf in Firefox

The extension now loads in Firefox 121 and later, from the same folder as in
Chrome: `about:debugging` → **Load Temporary Add-on…** → `manifest.json`. The
manifest declares both `background.service_worker` (Chrome) and
`background.scripts` (Firefox), which each browser ignores the other of, and a
Gecko add-on id. It still asks for no access to any site; a test holds the
manifest to all three.

### Ask your notebook

`/` or ⌘K → **Ask your notebook** answers a question with the passages in your
notes that answer it: paragraphs and list items, ranked by how much of the
question they cover with rare words counting for more (BM25-style), quoted with
the note, the heading and the line, matching words highlighted, at most two
from one note. **Open at line N** opens the note there — the line in Split and
Source, the paragraph in Rich text. No model writes anything, so it cannot say
what your notes do not, and nothing leaves the device.

### Meeting notes

`/` → **Start meeting notes** makes a dated note in `meetings/`. **Pull out
decisions and to-dos** reads the notes — or a voice note's transcript — for
`Decision:`, "we agreed", `Action:`, "@Sam will", "Leo will review", `Question:`
and speaker labels, and writes a Summary at the end: decisions, action items as
to-dos with owner and date, and open questions. The summary sits under its own heading, so running it again replaces it, and it is never read back in.

### Flashcards that work the way they are written

Cards written in the rich editor came out wrong. The editor escapes what it
saves, so `2 * 3 :: 6` was asked as "2 \* 3", `[[links]]` kept escaped
brackets, formatting marks showed raw, and every line ending inside a paragraph
left a backslash on its answer. `Question::Answer` without spaces made no card.

Cards are now shown as a person reads them, and the spellings Obsidian's
spaced-repetition plugin reads all work: `::` with or without spaces (a tight
card needs a question that reads like one, so `std::vector` stays code), `:::`
for a card each way, a line holding only `?` or `??` to split a card over
several lines, and `==highlights==` as fill-in-the-blank cards in notes tagged
`flashcards`. `::` inside inline code is not a separator, a card written twice
is asked once, and the review keeps multi-line answers' line breaks and says
when a card is reversed or a blank.

### Worth revisiting

A few older notes come back each day — in the document panel and through `/` →
**Open a note worth revisiting** — each with the reason it was chosen: linked to
the open note and untouched for a month, written on this day in an earlier year,
or among the longest forgotten. The choice holds for the day. Templates, the
flashcard schedule and encrypted notes are never suggested.

### Stale notes in the weekly review

The weekly review runs the notebook check over the same notes and adds **Worth
a look**: notes pointing at files or notes that no longer exist, then notes it
thinks have gone out of date, each with the reason. Notes that are merely old
are left out, so the section stays short enough to read.

### Everything in the `/` menu, input for code, a repository for saves, and one-step MCP

- **The `/` menu holds every feature.** Blocks and the app's tools are listed
  together under headings — Text, Lists, Insert, Study, Plan, Templates,
  Capture, See, Protect, History, Help, Formatting — and one search covers all
  of them, by name, keyword or group. Flashcards, dated to-dos, voice notes,
  the graph, board and table, encryption and history were reachable only
  through ⌘K before. A tool appears only when its command can run, and running
  it is running the command, so the two cannot disagree. A flashcard and a
  dated to-do are typed straight in. The same list works in Source view.
- **The menu no longer covers what is being typed.** It was positioned against
  the editor's box while drawn inside a padded container, so it landed a line
  too high, over the `/` it was answering. It is now fixed at the caret — below
  the line, or above it near the bottom of the window — follows scrolling, and
  repeats the query at the top.
- **Code that asks for input works.** A run's standard input comes from a
  file written beside the script, so `input()`, `read` and `process.stdin` get
  answers instead of an immediate end-of-file. Pressing Run on a program that
  reads input opens a **Program input** box first; a run that still stops for
  want of input reopens it and says why. The interpreter and script reach bash
  as arguments, never as shell text. The input is not written into the note.
- **Saves have their own repository.** The extension, bookmarklet and share
  sheet now open `/save`, which files each save into a private
  `forkleaf-saves` repository — `pages/`, `quotes/`, `links/`, `images/`, each
  by year and month, with the date first in every name — and rewrites
  `INDEX.md` (by month and kind, newest first) and `index.json` in the same
  commit. Saving the same page twice says when it was saved before. Signed out,
  the page offers to sign in (the request survives the trip) or to keep the
  save in this device's inbox. **Everything I saved** shows both, and opens a
  repository save on GitHub. An old `/editor?save=1` address redirects.
- **Connecting an AI assistant is one address and a sign-in.** `/api/mcp` is a
  remote MCP server (Streamable HTTP) with OAuth 2.1: the assistant registers
  itself, opens a ForkLeaf page where the person chooses the repository —
  optionally a folder, a branch and read-only — and gets tokens it keeps and
  renews. Nothing is stored on the server: registrations, codes and tokens are
  sealed with the session secret and carry their purpose, and each assistant
  gets a GitHub grant of its own, since GitHub refresh tokens can be spent only
  once. Codes need the PKCE verifier and last five minutes. **All tools →
  Connect an AI assistant** has a copy-ready step for Claude Code, Claude
  Desktop and claude.ai, Cursor and VS Code. The local `packages/mcp` server
  remains for people who want to run it themselves.
- **A documentation page for every feature**, in a new _Everyday features_
  section: the `/` menu, templates and journal, to-dos, flashcards, views,
  saving from the web, running code with input, voice notes, encrypted notes
  and importing. The MCP and extension guides are rewritten for the above.
- `future-implementations.md` tracks what is done and what is next.
- The All tools button and the extension and MCP guides, which were pushed
  after #69 was merged, are included here.

### Every tool as a button, and setup guides for the extension and MCP

- **All tools** in the editor header opens every command as a clickable button,
  grouped, filterable, with its shortcut beside it. Until now many features were
  reachable only through ⌘K or a shortcut, which is invisible to anyone who has
  not read about them. It is the same list the palette runs, so nothing can be
  in one and missing from the other.
- **/docs/browser-extension** and **/docs/mcp**, under a new _Connect_ section
  of the documentation: installing Save to ForkLeaf step by step, and connecting
  Claude Code, Claude Desktop or Cursor with a fine-grained token, including
  what to do when it does not connect. Reachable from All tools, ⌘K, and a
  _Step-by-step setup_ link on both cards of the features page.

### Import from Obsidian and Notion

⌘K → **Import notes from Obsidian or Notion** reads a folder picked from disk,
shows what will come across — how many notes and files, how many links were
updated, what was left out and why — and imports only when asked, into a folder
of its own so a mistaken import is one folder to delete.

- **Obsidian vaults** keep their folders and front matter. `![[picture.png]]`
  embeds, which Obsidian resolves by filename anywhere in the vault, become
  ordinary markdown images pointing at where the picture landed, so they
  render here and on github.com; `![[Note]]` embeds become `[[Note]]` links.
  `.obsidian`, `.trash` and other hidden folders are left behind.
- **Notion exports** (Markdown & CSV, unzipped) lose the 32-character id Notion
  appends to every page and folder name, and their URL-encoded relative links
  are rewritten to the cleaned paths. Database tables come out of Notion as CSV
  and are skipped with that reason.

Nothing already in the notebook is overwritten. Pictures, PDFs and recordings
are copied through the same queue as a pasted image; anything else, and any
file over the 3 MB a commit carries, is listed as left out. Up to 2,000 notes
at a time. The notes are saved and then added to the sidebar in one step — one
update per note would have kept only the last of them.

### Voice notes

⌘K → **Record a voice note** records in the browser, lets the recording be heard
back and redone, and **Add to note** saves it in `assets/` beside the note — like
a pasted picture, so it goes through the same queue, the same commit and the
same history — with a **Listen to the recording** link at the end of the note.

That link is the whole format. A paragraph that is only a link to a recording in
the repository now renders as an audio player in the preview and on published
pages, and stays a plain link to the file on github.com. Only repository files
play: a link to audio on another site stays a link, because playing it would
mean the page fetching from that site. The player is built after sanitising,
from a link the sanitiser has already passed, and a recording that is not on this
device stays a link rather than becoming a broken player.

Recordings are WebM or Ogg with Opus where the browser can, MP4 in Safari, and
stop at ten minutes, which keeps them inside the 3 MB a single commit carries.
Audio joins the allowlist the commit and raw-file routes share, and the content
security policy gains `media-src 'self' blob:` so a recording not yet pushed can
play from this device.

A transcript is optional, off by default, and says before it is switched on that
the browser does it — Chrome sends the audio to Google. Refusing microphone
permission is explained rather than failing silently, and a failed save keeps
the recording. Recording is not offered in an encrypted note, whose audio would
be stored in the clear.

### Your notebook, from an AI assistant

`packages/mcp` is a Model Context Protocol server. Added to Claude Code, Claude
Desktop or another MCP client, it lets the assistant search the notebook
(`search_notes`), list notes (`list_notes`), read one with the notes that link to
it (`read_note`), create or replace a note (`write_note`) and add to today's
journal note (`append_to_daily_note`).

It reads and commits to the notes repository with a GitHub token the person
gives it, directly — nothing passes through ForkLeaf. Writes are ordinary
commits marked `forkleaf:`, so each one is in the history. It refuses anything
that is not a `.md` or `.mdx` note, anything in a hidden folder such as
`.github`, any path that climbs out with `..` (checked before normalising, which
would otherwise quietly drop it), and anything outside `FORKLEAF_DIR` when that
is set. Encrypted notes are neither shown nor overwritten — the server has no
passphrase, so writing one could only destroy it. `FORKLEAF_READ_ONLY=true`
removes the two writing tools entirely. Configuration mistakes are reported as a
sentence naming the variable to set.

The protocol is written by hand, like the GitHub client: newline-delimited
JSON-RPC over stdio, with a malformed request answered as a JSON-RPC error and a
tool that could not do what it was asked answered with `isError`, so the
assistant can read why.

### Notebook check on every pull request

The stale-notes check that lived only in the editor now runs in CI.
`docs/workflows/notebook-check.yml` is a workflow to copy into a notes
repository: on a pull request it asks ForkLeaf to read the notes at that
commit, puts the report in the job summary, marks each broken reference on its
file, and fails the check when a note points at a file that is not there or a
`[[link]]` matches no note. Notes whose claims may have aged are listed as worth
re-reading and never fail anything. If ForkLeaf is unreachable the step warns
and passes, so an outage elsewhere does not block a merge.

Behind it is `GET /api/gh/notebook-check?owner=&repo=&ref=`, which reads every
markdown file at one commit — so a push landing mid-check cannot produce a
report mixing two versions — runs the same survey as the editor, and returns
the findings and a ready-made markdown report. It answers without signing in for
public repositories. A private repository needs a token: the signed-in session,
or an explicit `Authorization: Bearer` header, which the workflow sends only when
`FORKLEAF_SEND_TOKEN` is `true` and which is used for that request's reads and
nothing else. It reads at most 400 notes and skips any over 512 KB, saying how
many it skipped, and is rate limited.

Shipped as a template in `docs/` rather than switched on for this repository:
enabling it here would fail ForkLeaf's own pull requests against a production
deployment that does not have the route yet.

### Encrypted notes

⌘K → **Encrypt this note…** seals a note so that only its passphrase can read
it — in ForkLeaf, on github.com, in a clone on somebody else's machine. The
words, the title and the tags all go inside; the file keeps nothing about the
note but the fields ForkLeaf stamps on every note. It is still one ordinary
`.md` file, which explains on github.com what it is and carries the sealed
text, with the parameters needed to open it written beside it: AES-256-GCM,
the key derived from the passphrase with PBKDF2-SHA256 at 600,000 iterations.

Opening an encrypted note shows a passphrase box where the editor would be, so
the sealed text is never on screen as if it were the note. Once opened it edits
like any other note until the tab closes or ⌘K → **Lock this encrypted note**;
typing is sealed again after a short pause, reusing the key derived when it was
opened, with a fresh IV every save. **Remove encryption from this note** writes
it back as plain text, after asking. A passphrase that is wrong, and a file that
has been tampered with, both fail rather than showing garbage.

What it does not hide, said before encrypting: the filename. What it cannot do:
recover a forgotten passphrase — nobody holds a copy, ForkLeaf included. If a
newer version of an open note arrives from another device, the note locks
again instead of this tab overwriting it with what it remembered.

### A browser extension, and everything you saved in one place

- **Save to ForkLeaf**, a Chromium extension in `apps/extension`. The toolbar
  button (or Alt+Shift+S) saves the page, or the selection as a quote; the
  right-click menu saves a page, a selection, a link or an image. It opens
  ForkLeaf's save address in a new tab rather than writing anything itself, so
  it needs no account, holds no token, asks for no host permissions, and every
  save still goes through ForkLeaf's confirmation. A selection too long for an
  address is cut to fit and marked as cut. The decisions — what to save for each
  menu, which addresses count, where ForkLeaf is — are plain modules with tests.

- **Everything you saved.** ⌘K → **Show everything I saved** lays the inbox out
  as a grid of what each thing is: quotes set as quotes, pictures shown, links
  with their site and date. Filter by kind, search across titles, text, sites
  and tags, open the note, or open the original. Pictures are fetched through
  ForkLeaf's image proxy rather than by the browser, so browsing the inbox does
  not tell every site in it that you looked; one that will not load is hidden
  rather than drawn broken.

### Save from anywhere

Things worth keeping are mostly found somewhere other than a notes app. There
are now three ways to send them here, and all of them arrive the same way.

- **The share sheet.** Installed ForkLeaf registers as a share target, so
  **Share → ForkLeaf** works from any app on a phone.
- **A bookmarklet.** ⌘K → **Copy the Save to ForkLeaf bookmarklet** gives a
  bookmark that saves the page you are on, or the text you selected as a quote.
- **An address**, `/editor?save=1&kind=…&url=…&title=…&text=…`, for anything
  else — the browser extension will use the same one.

What is saved is a note in `inbox/` — a blockquote with its source for a quote,
a link for a page, the picture for an image — with `type`, `url`, `site` and
`saved` as properties. Nothing is fetched to make it; the words are the ones
that were shared.

**It always asks first.** A link to that address can be put on any website, so
arriving at it is not consent to write into somebody's repository. A dialog
shows exactly what will be saved, with Save focused so it is still one tap from
the share sheet; declining writes nothing. The address is cleared afterwards, so
a reload cannot save twice. Only `http` and `https` addresses are kept —
`javascript:` and `data:` are dropped — control characters are stripped, lengths
are capped, and parentheses in an address are escaped so they cannot break the
link. Saving the same link again says where the first copy is.

### This week, written down

⌘K → **Write this week's review** makes `journal/2026-w37.md`: the notes started
this week (and how many words they came to), the notes worked on, the notes
deleted, the to-dos that are overdue and the ones due in the next seven days —
each with a link to its note — and an empty **Looking back** heading for the part
only you can write. Running it again the same week opens the note rather than
writing a second one.

Read from the notes themselves — their `created` dates and when they were last
saved — so it works offline and in a notebook with no repository. On a
connected repository, notes deleted this week are found the same way **Bring
back a deleted note** finds them. To-dos are copied as plain lines rather than
boxes, so a review does not add a second copy of every task to the to-do list.
Weeks are ISO weeks, starting on Monday.

### Flashcards

A line written `Question :: Answer` in any note is a flashcard, and ⌘K →
**Review flashcards** goes through the ones due today: the question, the answer
when asked for, then **Again**, **Hard**, **Good** or **Easy** (or 1–4 on the
keyboard). The gap before a card returns grows as it is remembered — SM-2, the
schedule most flashcard apps descend from — and each button says what that gap
will be. A forgotten card comes round again before the session ends.

The schedule lives in `reviews/flashcards.md` as a table, one row per card, and
each grade is written to it straight away: it syncs, it has history, and
deleting a row starts that card over. A card is identified by its note and its
question, so editing the answer or the rest of the note keeps its progress.
`::` in code blocks, indented code, tables, headings and inline code is never
read as a card. The spelling is the one Obsidian's spaced-repetition plugin
reads, so the cards are not a ForkLeaf format.

### A graph of the notebook, and a folder as a board or a table

- **Graph.** ⌘K → **Show the graph of my notes** draws every note as a dot and
  every `[[link]]` between two notes as a line. It opens on the notes within two
  links of the one you are in; **Whole notebook** shows everything, and notes
  with no links are hidden until asked for. Scroll to zoom, drag to move, point
  at a note to light up its neighbours, type to find one, click to open it. The
  layout is computed here rather than by a library, and is deterministic — the
  same notebook draws the same picture every time, so where things are can be
  learned.

- **Board.** ⌘K → **Show this folder as a board** puts the folder's notes in
  columns by their `status` property — or any other property you pick. Drag a
  card, or use the menu on it, and that note's `status` changes; moving it to
  **No status** removes the property. Columns come from the values the notes
  already use, with To do / Doing / Done offered when the folder uses those or
  nothing yet.

- **Table.** ⌘K → **Show this folder as a table** lists the folder's notes with
  a column for every property they have. Click a header to sort (numbers as
  numbers, empty cells last), type to filter, click a cell to edit it. A
  property keeps the shape it had: a list stays a list and a number a number.
  **Add** gives every note a new, empty property column to fill in.

Neither view stores anything of its own. The board and the table are rebuilt
from the notes' front matter each time they open, so they cannot disagree with
the files, and every change is an ordinary edit to one note. A note locked on
this device is not changed, and the view says so.

### Fixed — focus mode, and a new day's note

- ⌘⇧F in the source view entered focus mode _and_ opened the editor's
  find-and-replace bar underneath it. The shortcut is now taken before the
  editor sees it.
- The **Leave focus** button sat under the "only on this device" banner. The
  banner steps away in focus mode with everything else.
- A new day's note began with an empty `- [ ]`, which the rich editor showed
  as a bullet reading "[ ]". It begins with the headings alone now.

### Bring back a deleted note

⌘K → **Bring back a deleted note** compares the notebook as it stood a week, a
month, three months or a year ago with the notebook now, and lists the notes
that have gone. Each can be read before deciding, and **Bring it back** writes
it at the path it had, properties included, as an ordinary new change. When a
file with the same name has appeared elsewhere since, the row says the note was
probably moved rather than deleted. Nothing new on the server: the comparison is
the time machine's read of an earlier day. When something new already lives at
the old path, the note comes back beside it instead of over it.

### Everyday writing: templates, today's note, to-dos and focus

Four things every notes app is expected to do, which ForkLeaf did not. Each one
is ordinary files and ordinary markdown, so nothing here works only inside
ForkLeaf.

- **Templates are files in `templates/`.** Every markdown file there appears in
  ⌘K as **New note from template**, and **Save this note as a template** makes
  one from what you have open. `{{title}}`, `{{date}}`, `{{time}}`,
  `{{weekday}}`, `{{yesterday}}` and `{{tomorrow}}` are filled in; any other
  braces are left alone, in case they are yours. A template's tags come along;
  its own title and creation date do not, or every meeting note would claim to
  have been written the day the template was.

- **Today's note.** ⌘K → **Open today's note** opens `journal/2026-09-12.md`,
  making it first if needed — from `templates/daily.md` when there is one, and a
  plain dated page with a to-do list when there is not. "Today" is the writer's
  own day, not UTC's.

- **Every open to-do, in one list.** A `- [ ]` written in Tuesday's meeting
  note was invisible from Wednesday's. ⌘K → **Show every open to-do** lists
  every unticked box in the notebook, soonest due first, and ticking one there
  ticks it in its note — one character, synced and in history like any edit.
  Due dates are `📅 2026-09-14` (the Obsidian Tasks spelling) or
  `due: 2026-09-14`. Boxes inside code blocks and templates are not tasks. When
  a note has changed since the list was read and the line cannot be found
  unambiguously, nothing is ticked and the list reads again.

- **Focus mode.** ⌘⇧F puts away the file tree, the tabs, the document panel and
  the status bar, and brings back exactly the layout you had when pressed again.

## 2026-09-06

### Comparing two things, side by side

Three places in ForkLeaf could tell you that something had changed and then
leave you to work out _how_ on your own. All three can now show you.

- **A rewrite, beside the original.** Trying a rewrite already gave you a copy
  to work in and two buttons — keep it, throw it away — with nothing in between
  to base the choice on. The bar now has a third: **Compare** puts the two
  versions in two columns with the changed words picked out.

  Compared against the commit the rewrite grew from rather than the original's
  current tip. If anything landed on the original while the rewrite was being
  written, comparing against the tip would report that work as something the
  rewrite deletes — and talk you out of keeping a rewrite that deletes nothing.
  When the original has moved on, it says so instead.

- **Two versions of a paper, page beside page.** Comparing two versions of a
  PDF said which pages changed, compared as words rather than bytes. Picking
  one of those pages now draws it from both files at once, so "page 12 changed"
  becomes the paragraph that changed. The arrow beside it still takes the
  reader there.

- **A suggestion, read where you accept it.** A correction sent back from a
  published page could be accepted here but only read on github.com — three
  context switches to approve the one-word fixes that most of them are. The
  note before and after is now in the list itself. **Discuss on GitHub** stays,
  for the half that genuinely belongs there: replying to whoever sent it.

## 2026-09-02

### A document's text, kept beside it

Two problems with one answer.

A scan is a photograph of a page. There is no text in it, so there is nothing
to search, nothing to quote and nothing to check a citation against — the
reader said so honestly and then there was nowhere to go. And a paper that
_does_ carry its text still had it extracted from scratch on every device,
every time, and thrown away at the end.

The reader now looks for `<name>.text.md` beside a document and uses it when
the document has nothing of its own. Recognise a scan's words once — with
`ocrmypdf`, `tesseract`, or anything else — commit the file, and search,
quotations, highlights and the citation check all start working on it, on every
device. For a paper that already has text, ⌘K → **Keep this document's text
beside it** writes the same file from what has already been read.

Markdown with a `## Page 1` heading per page, deliberately: somebody will make
these by hand and will want to correct a mangled line when they find one, which
means the format has to be something a person can open and read. Correcting a
line there corrects it everywhere.

A document's own text always wins. A file beside a paper never silently
replaces what the paper actually says.

**Recognising the words inside ForkLeaf is still not possible**, and that is a
decision rather than an omission — see `docs/ideas.md`.

### Fixed — renaming a folder duplicated it, and broke every picture in it

Three faults in one action, which together made renaming a folder unsafe.

**The links to the pictures were repointed at the old folder.** A note's links
are relative to where the note sits, so moving one is normally accompanied by
rewriting them — but when the whole folder moves, the pictures move with it,
and `assets/chart.png` was being rewritten to `../../old-folder/assets/chart.png`,
which no longer exists. Every image in a renamed folder broke immediately, and
the note looked fine until somebody opened it. Links that point _out_ of the
folder are still rewritten, because those files did not move.

**The old folder stayed on screen beside the new one.** The sidebar corrects
the repository's file list with whatever has not been pushed yet, and it knew
about renames and deletions but not about _moves_ — which is how everything
that is not a note travels, a PDF included. So a folder holding a paper
appeared twice.

**An open tab kept pointing at the old path.** The next keystroke in it saved
the note back to where it used to be, recreating the folder that had just been
renamed with one note inside it. Tabs now follow the rename, and so do the
locks on the notes in them.

Between them these explain the duplicate folder people were left deleting — and
why deleting it took real files with it: the duplicate was not a copy, it was
the original.

### Borrow a note from somebody else's notebook

When a friend writes a good note, what people do is copy and paste it. Now
there are two copies, one is already out of date, and neither of you can tell
which. Installing a library solved this for code thirty years ago and nobody
has solved it for the things people know.

⌘K → **Borrow a note from another notebook** takes a repository as
`owner/name`, lists the notes in it, and writes a link into yours —
`[[repo:ada/notes:runbook.md@a1b2c3d]]` — pinned to the revision you read.
Theirs stays theirs, nothing is copied here, and the link keeps working after
they change it, because it names the version you actually read rather than
&ldquo;whatever is there now&rdquo;. Unpin it if following along is what you
wanted.

### See what changed between two versions of a document

A paper in your repository has every version of itself kept beside it, which no
other reading app can say. ⌘K → **See what changed in this document** picks an
earlier version and reports which pages changed — and whether one of them is a
page you quoted.

Compared as text, not as bytes: a paper re-exported from the same source
differs in every byte while saying exactly the same thing, and a comparison
that reported four hundred changed pages every time somebody re-saved it would
be one nobody reads twice. Hyphenation across a line break, ligatures and runs
of spaces are not edits.

Whether the words you quoted survived is a different question, and one **Check
my citations against their documents** already answers.

### Publish your reading, not just your notes

A note written from a paper is commentary with the passages set into it, each
linked back to the page it came from. That is the thing worth sharing — not
&ldquo;here is a PDF&rdquo; and not &ldquo;here is an opinion&rdquo;, but the
argument with its receipts.

It did not survive publishing. A citation is written relative to the note,
which is right in the repository and reaches nothing from a page served out of
`docs/` — so every quotation on a published reading page was a dead link,
silently, which is worse than no link at all because it looks like there is a
source behind it.

Citations are now rewritten on the way out, to the document in your repository,
fragment and all. Only the published copy changes: the note keeps its relative
links, because that is what makes it readable on github.com and in any other
editor.

### Highlights that are just text files

Everybody else locks a highlight inside the PDF — a binary annotation only a
PDF reader can see — or inside their own app, where you can never get it out.
Both mean the marks you made on a paper are worth nothing away from the tool
you made them in, which is a strange fate for the part that is actually yours.

Select a passage and press **Highlight**. It becomes a line in
`attention.highlights.md`, committed beside the document, and is drawn in green
over the page when you read it. The file renders on github.com, opens in
Notepad, greps and diffs.

The PDF is never touched. And because each line records the words rather than a
page number, a highlight made against last year's version of a paper is still
drawn in the right place after the author adds a figure to page 4 — one that has
genuinely gone is simply not drawn, rather than drawn somewhere wrong.

### Try a rewrite without losing what you had

Rewriting a note you care about is a small act of courage: the old version goes
into the history, where you have to know it exists and how to get it back. In
practice people either do not try, or paste the original into a second note
called `runbook-old.md`.

⌘K → **Try a rewrite of this note** gives you a copy of the notebook to
experiment in, and a bar at the top that says so and never goes away. **Keep
it** puts the rewrite back onto the branch it came from as one change; **Throw
it away** deletes the experiment and leaves the original exactly as it was.

It is a git branch — named `try/<branch>/<what>`, so the name itself says what
it is and where it has to land, and a second device picks the experiment up
knowing both. Nothing is written down anywhere else, because anything written
down anywhere else is the thing that gets lost.

### Readers can suggest a change to your notes

Programmers have had &ldquo;here is a fix for what you wrote&rdquo; for twenty
years and call it a pull request. Nobody has ever offered it to people writing
notes: a published page is something you read, and that is where it ends.

- Every page you publish now carries **Suggest an edit**. A reader who spots a
  mistake follows it, fixes the note in GitHub's own editor, and their change
  becomes a suggestion — GitHub does the forking and the pull request, and
  neither of you has to say those words
- ⌘K → **See what other people have suggested** lists what has come in: who,
  what, and when. **Read what changed** opens the diff and the conversation on
  GitHub, which is a thing GitHub does very well; **Accept** merges it into your
  notes from here, and the next sync brings it down to this device

The link points at the note in the repository it came from, never at the
published copy — a suggestion against a copy is one you could not accept
without hand-copying it back.

### The paper and the note stay on the same page

Read a document beside a note and the two follow each other: move the cursor
past a citation and the document turns to that page; turn to a page and the
note scrolls to what you wrote about it. This is what people open two windows
to fake.

Nothing is guessed. Every citation already records the page it came from, so
the mapping is the notebook's own. Above the first citation nothing follows —
a cursor in a heading is not a statement about any page. ⌘K → **Stop the
document following the note** switches it off; it works in Split and Source
view, where there is a cursor to follow.

### The citation format, written down

A ForkLeaf citation was always an ordinary Markdown link — a relative path plus
the `#page=` fragment every PDF reader has understood for twenty years, with the
W3C Web Annotation text selector spelled into a query string. That is only
useful to anybody else if it is written down, so it now is:
[the citation link format](/docs/citation-links), field by field, with what a
tool has to do to read one.

**Copy link** on a selected passage puts exactly that form on the clipboard, for
pasting into anything that is not ForkLeaf.

### Help knows about all of it

Ten features have gone in lately and the help dialog had not heard of any of
them. It now covers every one, in the same three beats: what it is in one line,
the exact words to press, and what happens when you do. Two new topics —
**Papers & PDFs** and **Checks & history** — and the existing ones gained the
resizable columns, the search that weighs what you are working on, diagram boxes
that are notes, and what to do about an image too big to send.

## 2026-08-31

### Your notebook, on a day you choose

**Show me my notebook as it was on…** in the palette takes the whole notebook
back to a date: the files that existed that day, and any of them readable as it
stood. The per-note history answers "how did this page come to be?"; this
answers "what did I know when I made that decision?", which is a question about
the shape of the notebook rather than about one file in it.

Read-only, deliberately. Restoring one note is something the history panel does
well; a button that rolled a whole notebook back to March would be the most
dangerous control in the app.

Nothing new is stored. Git already holds every version of every file — a tree
read at an old commit is the same call as a tree read at the newest one.

### What a paragraph used to say

Pointing at a paragraph in the blame view now shows the wording it replaced,
taken from the revision before the commit that last changed it. A paragraph you
rewrote in March is one you changed your mind about, and what you changed it
_from_ is usually the most interesting thing on the page.

Nothing is shown for a paragraph that was added rather than rewritten, or for a
change older than the history that can be read — those are different facts, and
inventing a previous wording for them would be a lie.

### A diagram can be a map of your notebook

Write a `[[wikilink]]` in a box's label — `A["[[Deploy runbook]]"]` — and the
box becomes the way to that note. The label reads as the words you wrote, and
clicking it in the preview opens the note.

It stays plain text in the file: an ordinary mermaid label, so the diagram
still renders on github.com and in every other mermaid tool, showing the
brackets exactly as a `[[wikilink]]` in prose does there. Aliases work
(`[[deploy/runbook|The runbook]]`), and so do anchors.

In the rich editor a click on a diagram still opens it for editing, which is
what a click there has always meant — but the labels read correctly there too,
and in exports and published pages.

### What has gone stale, across the whole notebook

The freshness panel beside a note answers the question for the note you happen
to have open. **Check which of my notes have gone stale** answers it for all of
them: notes pointing at a file that is not in the repository, `[[links]]`
matching no note, and datable claims — version numbers, CVEs,
&ldquo;currently&rdquo; — in a note nobody has touched in a long time.

The first two are facts and are labelled as such; the third is an inference and
is reported as one. Nothing is changed: every row opens the note and gets out
of the way. **It is fine** takes a note off the list until it is edited again.

### Start a note from a paper

**Write about this** in the reader makes a note that is already about the
document: its title, its author and the date it was published in the
frontmatter, and its own table of contents as the note's headings — each one
linked to the page that section starts on. The document then moves aside and
sits beside the note you are writing.

Nothing is invented. A paper with no contents list of its own gets a single
"Notes" heading rather than a structure somebody would have to argue with.

### Search knows what you are working on

⌘K now weighs which notes are connected to the one you are in. Searching
"setup" in the middle of a project finds that project's setup rather than the
other five. A note you linked to and a note that linked to you count the same,
and the effect fades with distance — but it never beats a better kind of match,
so a note actually called what you typed still wins.

### Citations that check themselves

Every other tool stores a page number, and a page number quietly stops being
true: the author adds a figure to page 4 and every citation after it points one
page short. Nothing tells you. A ForkLeaf citation records the sentence, so the
question has an answer — and now there is somewhere to ask it.

- **Check my citations against their documents** in the palette reads every
  paper you have quoted and reports what it found: quotations that have moved
  to another page, quotations that matched only loosely, and the ones that are
  no longer in the document at all
- A moved quotation can have its page number corrected in place, one press per
  citation. The words, the context and the path are left exactly as they were —
  it is the page hint beside them that had gone stale
- A document that could not be read is reported as unread, never as a document
  full of broken citations

### ⌘K searches inside your documents

The reader has always extracted every page's text — that is what makes
find-in-document work through hyphenation and ligatures — and then threw it
away when the document closed. It is now kept beside the notebook, so ⌘K
searches the papers as well as the notes and jumps straight to the page. A
document is indexed the first time it is opened, and by the citation check.

## 2026-08-30

### Fixed — another account could read this browser's notebook

Signing out and signing in as a different GitHub account on the same browser
left the previous account's workspaces and notes in place: their repository
names, their folder structure, the full text of every note they had opened,
and an editor willing to let the new arrival type into them.

GitHub itself was never exposed — every request is authorised server-side by
the session cookie, which is why a repository the new account could not read
reported "Not Found" rather than handing over its contents. What leaked was the
local cache, which is where the words are.

A repository workspace now records the account that connected it and is listed
for nobody else, across the editor, the dashboard and the profile page. Nothing
is deleted: a notebook is hidden from other accounts and comes back intact when
its own account signs in. Being offline is treated as "could not ask" rather
than "signed out", so a notebook still opens without a network.

### Reading PDFs

ForkLeaf opens PDFs, beside the note you are writing from them.

- A reader in its own pane: page rendering, the document's own table of
  contents, and find-across-the-document that matches through line breaks,
  hyphenation and ligatures — so searching for "find" matches a page that
  really contains "ﬁnd"
- Open one by dragging it onto the window, from the command palette, from a
  `.pdf` in the repository file tree, from an ordinary markdown link in a note,
  or from the operating system's "Open with" list
- **Quote into note** turns a selected passage into a blockquote and a link.
  Nothing bespoke lands in the file: `[On Attention, p. 12](paper.pdf#page=12…)`
  renders on github.com and opens the right page in every other PDF reader
- Citations record the sentence, not the page. Clicking one finds those words
  in the document as it is now — so a citation still points at the right
  paragraph after the author adds a figure to page 4, and says so plainly when
  the passage has genuinely gone
- Nothing is ever written back to the PDF. The file in your repository stays
  exactly as it was committed

### Reading PDFs — in the window you are already in

- Clicking a PDF in the file tree now opens it **here**, in the middle of the
  editor, with the document's contents pinned open on the right. It used to
  throw you into a second browser tab, which is a strange thing for a notes
  app to do with a file that lives in the notebook you are looking at
- The contents column is a real column: **Contents** and **Find** as two tabs
  of it, and a seam you can drag. Documents with no table of contents of their
  own say so rather than showing an empty list
- Where PDFs open is now a choice of three rather than a toggle — in this
  window, beside the note, or in a browser tab — and the command palette shows
  all three with the current one marked, so it answers "where do they open
  now?" as well as changing it

### A picture too big to send can be resized instead of deleted

When an image cannot be pushed — a screenshot is larger than GitHub will take
in one request — the panel offered exactly one way out: remove it. The picture
was fine; there was simply more of it than the wire would carry.

- **Resize** now sits beside Remove for any PNG, JPEG or WebP that is stuck.
  Pick how small — as large as will still send, 1 MB, or 500 KB — and the
  picture is re-encoded, replaces the copy on this device, and is pushed again.
  Your notes keep showing it, at the same path, in the same format
- Quality comes down before size does, so a photograph stays full-size where it
  can; a screenshot comes down in scale, which is what actually makes it small
- Animated GIFs are not offered: a canvas holds one frame, so "resizing" one
  would silently throw away every frame but the first

### Fixed — removing a stuck image left the note pointing at nothing

**Remove** took the file out of the queue and off this device and left the
markdown in place, so a note that used to show a chart showed a broken-image
icon instead — with no file left anywhere to put back. It now takes the image
out of every note that used it, in every form a reference can take. A link to
the file keeps its words and loses the link; a line that held nothing but the
image goes with it.

### Everything you have written about a paper, on the paper

Open a PDF from your repository and the contents column has a third tab:
every note that quotes this document, each one showing the passage it took and
the page it came from, in the document's own order. Click the passage to go to
that page, or the note to open it.

Nothing new is stored to make this work. ForkLeaf already writes a citation as
an ordinary markdown link, so the notebook always knew which notes quote which
paper — it had no way of being asked. Months after reading something, that
list is the useful artefact: your own argument, assembled out of notes written
weeks apart, with the paper's words set into it.

### The columns are the width you want them

Every panel in the editor was a width somebody chose once. Each seam between
panels is now a handle: drag it and the column follows, double-click it and it
goes back to where it started. The widths are remembered on this device.

The handles are real separator widgets, so arrow keys move them, shift moves
them further, and Home and End take them to their limits. Nothing moves for
anyone who never touches a seam — the defaults are the widths the panels
already had.

### Reading PDFs — a tab of their own

- A PDF from your repository now opens in **its own tab**, full width. Half a
  laptop screen is not a width anybody reads a typeset page at. The tab is a
  real link — bookmark it, open two side by side, or send it to somebody with
  access to the same repository
- Reading _beside_ the note is still there and is now a choice rather than the
  only option: **Open beside this note** on a PDF in the sidebar for once, or
  **Open PDFs beside the note instead** in the palette for good
- **Save to notebook** commits a PDF opened from your desktop into a `papers/`
  folder beside the note you are reading it with, so its citations become real
  links. Documents too large for a browser commit say so rather than failing
- Opening a PDF has a button beside **New Note** — it used to be reachable only
  from the command palette, which meant only by people who already knew
- The reader's contents and find panels now slide over the page in a narrow
  window instead of taking a column from it, which had left about a hundred and
  sixty pixels for the document
- The header wraps rather than pushing **Close** off its own right edge
- Fitting to width uses the document's most common page size rather than its
  widest, so one fold-out no longer shrinks every ordinary page to suit it

## 1.0.0 — 2026-08-26

The first release.

ForkLeaf is a local-first Markdown workspace whose storage is a GitHub
repository you already own. Every note is a plain `.md` file committed to your
repo: real version history, no database to be locked out of, and nothing to
export because there was never anything to import.

### Writing

- Three editing modes per note — rich text, split source/preview, raw markdown
- Slash commands, a command palette (`⌘K`), and a properties panel that edits
  the note's YAML frontmatter directly
- Enter makes a line, not a paragraph, so the rich and source views agree about
  what the file contains
- Code blocks with syntax highlighting and a language picker; pasted code is
  detected and fenced with the language it appears to be in
- Document outline, word count, reading time, task progress

### Links and search

- `[[Wikilinks]]` in the Obsidian dialect, resolved by path, filename or title
- Backlinks that quote the line they were written on
- Full-text BM25 search across every note, in the browser, offline

### Diagrams

- A Mermaid studio: pick a diagram type, drag shapes onto a canvas, or write
  the source with autocomplete and plain-language errors
- 14 templates; six types drawable rather than typed
- Stored as ordinary ` ```mermaid ` blocks, so they render on github.com too

### Sync and history

- Local-first: edits land in IndexedDB immediately and push in the background
- Rapid edits coalesce into one commit rather than a thousand autosaves
- Offline-safe queue, conflict prompts, branch switching from the status bar
- Every version of every note read from the repository's own commit log
- Propose changes as a pull request against a repository you cannot push to
- Notes refresh themselves when someone else commits, without a reload

### Sharing and export

- Publish a note as a self-contained page committed to `docs/` and served by
  GitHub Pages
- Export to PDF, Word, HTML, Markdown, plain text or JSON — one note or the
  whole workspace, rendered in the browser

### Desktop

- Installs as an app and registers as a Markdown editor: `xdg-open note.md`
  opens it, and `⌘S` writes back to the file it came from

### Known limits

- No real-time multiplayer editing
- Editing files on your machine needs a Chromium-based browser (File System
  Access API); everything else works everywhere
