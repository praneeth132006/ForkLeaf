# ForkLeaf: what 14 testers found

24 December 2026. Fourteen role-played testers used the app and its website. Duplicates are merged; the names after each point show who raised it.

**Update, 25 December 2026:** the critical, high, medium and small points below have been worked through on the branch `fix/tester-findings`, except for the ones listed next. The points are kept as they were written, as a record of what was found.

### Still open

| Point                       | Why                                                                          |
| --------------------------- | ---------------------------------------------------------------------------- |
| No proof that others use it | Needs real quotes, numbers or screenshots from real users. None were made up |

Long tables, Word import and the text tools beyond English, open in the last update, are done.

### Ideas built since

- A link anyone can read without an account: the note travels inside the link, and nothing is uploaded
- Shortcuts people choose themselves
- Hiding parts of a picture as flashcards
- Looking up a reference by its DOI
- An import that shows changed lines and broken links, can be paused, and keeps an Obsidian vault's own folders
- Lists that keep the bullets a note uses, swiping a note for its actions, and underlines that pause in very long notes
- Keeping the whole notebook on a device, with a "Ready for offline" sign

### Ideas not built

- A translated interface: every sentence in the app would need translating and checking by speakers
- Vim keys: they need a new package
- One saved index of the whole notebook: parts of the reading are remembered, but there is no single index
- Comments from people without GitHub: the new link is for reading only

### Tested behind the GitHub sign-in

In two repositories made for it, with made-up notes: connecting, saving, conflicts, changes from another device, history, restoring, renaming, moving, deleting, offline writing, proposing and merging changes, review comments, conversations, pictures, publishing a page and a book, trying a rewrite, and following a notebook. The faults found there are fixed.

### Never checked

Shared decks and study rooms (they make a new repository), live notifications, archiving a captured page, comments on a published page, a real phone, a screen reader, a Japanese or Hindi keyboard, and files saved by Microsoft Word itself (files from LibreOffice and TextEdit were). The privacy page has been corrected but not read by a lawyer.

**As first reported:** 11 critical, 43 high, 64 medium and 31 small points.

## Where to start (as first reported)

1. Stop notes being lost: 2 to 6, plus a check that Rich view leaves untouched text alone (1).
2. Keep links and names intact: 7 and 8.
3. Fix the privacy order and wording: 9.
4. Make the phone usable: 10 and 11.
5. Then search and speed: ⌘K should find words inside notes, and large notebooks should not freeze.

## Critical

### 1. Typing one letter in Rich view rewrites the whole file

Text you never touched changes: footnotes and citations become `\[^1\]`, formulas gain backslashes, `<kbd>` and HTML comments turn into visible text, callouts break, a table cell containing | splits in two, column alignment is lost. Undo does not bring the original back. Switching views without typing is safe.

- **Fix:** Save only the blocks that changed and keep the original text of the rest. Until that exists, detect notes that would not survive and open them in Source with a short explanation.
- **Raised by:** developer 1, professor 1, student 1
- **Check:** Reproduced or measured by me (WysiwygEditor.tsx:57-62, 366, 561)

### 2. Renaming a note to a name in use destroys the other note

Rename “two” to “one” and the old “one” is gone, with no question asked.

- **Fix:** Check the target first; refuse or save as “one-2”. Compare without case, so Keep.md and keep.md count as the same.
- **Raised by:** breaker 1
- **Check:** Confirmed in the code (note-repository.ts:604, EditorWorkspace.tsx:2903)

### 3. Dragging a note into a folder with the same filename destroys that note

Same cause as the rename: nothing checks whether the place is taken.

- **Fix:** The same check inside renameNote covers both.
- **Raised by:** breaker 2
- **Check:** Confirmed in the code (note-repository.ts:604)

### 4. Two tabs on one note silently overwrite each other

Work written in tab B vanishes when tab A, still showing the old text, saves. The message meant to tell other tabs exists in the code, but nothing sends it.

- **Fix:** Tell other tabs after each save, reload the note there, and refuse to save over a newer version.
- **Raised by:** breaker 3
- **Check:** Confirmed in the code (tab-channel.ts:29)

### 5. A failed save still says “Saved locally”

With storage full, new text is lost on reload and no error appears.

- **Fix:** Catch the failure, show a warning that stays, and warn before closing the tab.
- **Raised by:** breaker 5 (failure was simulated)
- **Check:** Confirmed in the code (useNotebook.ts:1057)

### 6. A deleted note on this device cannot be recovered

No bin and no Undo. The dialog talks about recovering it from GitHub history, which a signed-out person does not have.

- **Fix:** Recently deleted, kept 30 days, plus an Undo message. Say “This cannot be undone” wherever that is true.
- **Raised by:** everyday 1, ux 9, mobile 4, breaker 10, journalist 13
- **Check:** Confirmed in the code (EditorWorkspace.tsx:3134, 3065)

### 7. Renaming a note breaks every link to it

Links in other notes keep the old name and show as missing. Nothing warns you.

- **Fix:** Update the links in other notes as part of the rename, and say how many notes changed.
- **Raised by:** switcher 2
- **Check:** Confirmed in the code (useNotebook.ts:1245)

### 8. Japanese and Hindi file names are saved as different words

プログラミングのガイド is saved as フロクラミンクのカイト. Hindi vowel signs become dashes. Korean is stored in an unusual form that other tools may not match.

- **Fix:** Remove accents from Latin letters only, keep combining marks, and finish in the standard (NFC) form.
- **Raised by:** international 1
- **Check:** Reproduced or measured by me (paths.ts:60)

### 9. Analytics start before anyone agrees

Google Analytics and PostHog load on the first visit, with no choice offered. The tester also saw an anonymous Firebase account created before signing in. The privacy page calls the cookies “all strictly necessary” and later says the analytics ones are not.

- **Fix:** Ask first or use analytics without cookies, honour Do Not Track, create no account until sign-in, and rewrite the privacy page. Get legal advice for EU visitors.
- **Raised by:** journalist 1 and 2, marketing 9
- **Check:** Confirmed in the code (Analytics.tsx, posthog.ts:49, privacy/page.tsx:105, 147)

### 10. On a phone, the button for export, publish and history is off the screen

At 393px the top bar is wider than the screen and cannot be scrolled. With a note open, that button starts at 394px. It is the only way to the note’s panel on a phone.

- **Fix:** Move theme, help, lock and chat into one menu and always show the panel button.
- **Raised by:** mobile 1, everyday 15, accessibility 13
- **Check:** Reproduced or measured by me (EditorWorkspace.tsx:5646)

### 11. The app cannot open without a connection

The site promises offline as “the default”, but nothing stores the app itself for offline use. Notes are on the device; the page to read them is not.

- **Fix:** Add a service worker that stores the editor. Until then, soften the promise.
- **Raised by:** mobile 2, breaker
- **Check:** Confirmed in the code (no service worker in apps/web)

## High

### Search and links

- **⌘K does not search inside notes.** It checks titles and about the first 140 characters. features.md promises “every word of every note”. The Dashboard search does work. **Fix:** Give ⌘K the same full-text search as the Dashboard and show the matching line. _manager 1, switcher 1, everyday 3. Confirmed in the code (CommandPalette.tsx:103)._
- **⌘K cannot find an unopened note by its title.** Notes with a title property are listed by filename, so three “status.md” files all read “Status”. **Fix:** Index the titles of all local notes. _manager 2, switcher 14. Confirmed in the code (library.ts:129)._
- **No suggestions when typing [[ or #.** You must remember exact note names. **Fix:** Suggest notes, headings and tags while typing. _switcher 6. Confirmed in the code._
- **A link can open the wrong Japanese note.** Two different words are treated as the same. **Fix:** Fold accents on Latin letters only. _international 2. Confirmed in the code (wikilinks.ts:125)._
- **The sidebar filter misses accents and other scripts.** Typing café, Über, हिन्दी or プログラミング finds nothing even when the note exists. **Fix:** Fold the query and the names the same way, and match titles too. _international 3. Seen by testers, not rechecked (FileTree.tsx:1019)._

### Editing

- **The / menu in Source view ignores what you type.** At normal speed the list never filters, so Enter inserts a heading instead of the command you typed. **Fix:** Remove the setting that reuses the first list. _manager 3. Confirmed in the code (slash-markdown.ts:105)._
- **/check runs “Check claims” instead of making a checklist.** The text disappears and nothing visible happens. **Fix:** Rank blocks above tools, add “checklist”, and always show a result. _everyday 2. Seen by testers, not rechecked._
- **The / menu holds 68 items in a small box.** Blocks are mixed with app actions such as installing the browser extension. **Fix:** Show about 20 blocks and recent ones; reach the rest by typing. _ux 13. Seen by testers, not rechecked._
- **Formulas do not show in Rich view.** There is no equation block; the dollar signs stay as text. **Fix:** Draw formulas in Rich and add an Equation block. _student 2. Seen by testers, not rechecked._
- **The toolbar scrolls and hides Undo and Bold.** Nothing shows that it scrolls. On a phone about a third of it is visible. **Fix:** Move what does not fit into More; add a fade at the edge on phones. _everyday 4, mobile 5. Seen by testers, not rechecked._
- **A decision block deletes text it does not recognise.** Hand-written lines disappear at the first edit. **Fix:** Keep unknown lines, or show the block as unreadable without changing it. _breaker 6. Confirmed in the code (decision.ts:59)._
- **Pasted properties become body text.** A pasted --- block shows as a rule and headings; title and tags stay empty. **Fix:** Read a pasted block as properties. _developer 2. Seen by testers, not rechecked._
- **Saved exam results show their properties as a heading.** The exam note’s title and tags are written into its body. **Fix:** Pass them as properties when the note is created. _student 5. Confirmed in the code (exam.ts:383)._
- **There is no text size setting.** Much of the interface is 9 to 12.5px. **Fix:** One Display setting for the text and the interface. _professor 14. Seen by testers, not rechecked._

### Export

- **Flashcard answers are missing from PDF and HTML.** Only the question prints, because each card is exported closed. **Fix:** Export cards open, or as question and answer. _student 3. Confirmed in the code (render.ts:70)._
- **Formulas appear twice in exported HTML.** The equation, then the same thing as flat text. **Fix:** Include the formula styles in the file. _student 4. Seen by testers, not rechecked._

### Import from Obsidian and Notion

- **Aliases are ignored.** Links by alias show as missing, and backlinks and the graph leave them out. **Fix:** Resolve aliases in links, backlinks, graph and search. _switcher 3. Confirmed in the code._
- **Folder links break on import.** [[Archive/Index]] shows as missing although the file came across. **Fix:** Match by the end of the path, or add the new folder while importing. _switcher 4. Seen by testers, not rechecked._
- **Canvas files are left behind.** Obsidian’s .canvas is the format ForkLeaf itself uses. **Fix:** Import them and correct the paths inside. _switcher 5. Confirmed in the code (importer.ts)._
- **Embeds lose the part they pointed at.** The heading, block or width is removed from the file; an embedded PDF becomes a broken picture. **Fix:** Keep the heading and block, and turn PDFs into links. _switcher 7. Confirmed in the code (importer.ts:192)._
- **Notion databases and page properties are lost.** Table, Board and tags get nothing. **Fix:** Turn the leading lines into properties and import the CSV rows. _switcher 12. Seen by testers, not rechecked._

### Tasks and boards

- **To-dos cannot be filtered by person.** A lead cannot see what one person owes. **Fix:** Read @name, and filter by person and folder. _manager 6. Seen by testers, not rechecked._
- **The board shows both “To do” and “todo”.** One status, two columns. **Fix:** Ignore spaces, hyphens and capitals when matching. _marketing 1, switcher 15. Confirmed in the code (folder-views.ts:59)._
- **Board, table, graph and canvas files cannot be made larger.** A fixed 768px box; the last board column is cut off. (The canvas file dialog is already enlarged in this round.) **Fix:** The same Full window button as the map. _marketing 2, ux 8. Seen by testers, not rechecked._

### Accessibility

- **The / menu says nothing to a screen reader.** The highlighted item is never announced. **Fix:** Link the menu to the editor and announce the choice and the number of results. _accessibility 1. Confirmed in the code._
- **The note menu cannot be used from the keyboard.** Arrows and Tab never reach it, and renaming or deleting a folder exists only there. **Fix:** Follow the standard menu behaviour and add a visible “…” button on each row. _accessibility 2. Confirmed in the code (ContextMenu.tsx:28)._
- **Notes can be moved only by dragging.** Impossible by keyboard, and on a phone. **Fix:** Add “Move to folder…” to the menu and ⌘K. _accessibility 3, everyday 7, mobile 3. Seen by testers, not rechecked (FileTree.tsx:822)._
- **Focus is lost when dialogs close.** The next Tab starts again at the top of the page. Also after moving a board card. **Fix:** Return focus to the button that opened the dialog, and announce moves and deletes. _accessibility 5 and 6. Seen by testers, not rechecked._
- **Diagrams have no description.** A screen reader hears an unnamed image. **Fix:** Build a description from the source and offer “Show as text”. _accessibility 7. Confirmed in the code (Preview.tsx)._
- **47 Tab presses to reach the text.** There is no way to skip ahead. **Fix:** Add “Skip to editor” and make the toolbar one stop. _accessibility 8. Seen by testers, not rechecked._

### Languages

- **Arabic and Hebrew are laid out left to right.** In the editor and in HTML and Word exports. **Fix:** Let each paragraph take its direction from its text. _international 4. Seen by testers, not rechecked._
- **Nearly every non-English word is underlined in red.** The checker is on by default and knows only English. **Fix:** Skip other scripts and languages; leave those to the browser. _international 5. Confirmed in the code (spelling.ts:47)._
- **Word count is wrong for Japanese and Hindi.** 3,121 Japanese characters count as 240 words and 1 minute. **Fix:** Use the browser’s own word splitter and a separate reading speed. _international 6. Confirmed in the code (analyze.ts:90)._
- **Enter while choosing Japanese characters triggers the app.** It opens a result or closes the card. **Fix:** Ignore Enter while the keyboard is composing. _international 7 (simulated). Confirmed in the code (CommandPalette.tsx:174)._

### Privacy and trust

- **Pictures from other sites load by themselves.** Whoever hosts the picture learns you opened the note. Exports keep the link. **Fix:** Load on click, and offer to save the picture into the notebook. _journalist 3. Confirmed in the code (proxy.ts:153)._
- **Encryption accepts a one-character passphrase.** Advice appears, but nothing stops you. **Fix:** Require the same 12 characters as “Encrypt for people”. _journalist 4. Confirmed in the code (EncryptDialog.tsx:35)._
- **A passphrase cannot be changed.** You must remove the encryption first, which writes the readable note. **Fix:** Add “Change passphrase” that never writes readable text. _journalist 5. Seen by testers, not rechecked._
- **The home page promises more than works signed out.** “Works whether or not you have signed in” covers publishing, blame and pull requests, which need GitHub. **Fix:** Mark those rows and correct the sentence. _marketing 8. Confirmed in the code (Toolkit.tsx:155)._

### Study

- **Explain it back missed a wrong figure.** “100 ATP” passed when the note says 34, and to-dos and formulas are scored as ideas. **Fix:** Compare figures directly; skip tasks and formulas. _student 10. Seen by testers, not rechecked._

### Speed with large notebooks

- **Importing 1,504 notes took 2 min 53 s.** It shows only “Importing…”. It slows as it goes, because every saved note rewrites the whole waiting list. **Fix:** Write the import in one go, save only the changed item, and show “n of N” with Cancel. The same fix helps every autosave. _power user 1. Confirmed in the code (sync-engine.ts:992)._
- **The editor freezes for several seconds on load.** 7.6 s before the note list appears. Finding titles reads every note from top to bottom. **Fix:** Remember each title until its note changes, and move whole-notebook work off the main thread. _power user 2. Confirmed in the code (analyze.ts:183, flashcard-due.ts:35)._
- **Opening a note freezes the page.** The text appears in under 0.2 s, then the page stops for 1.7 to 4.3 s in blocks, because every flashcard is recounted. **Fix:** Recount only the note that changed. _power user 3. Confirmed in the code (EditorWorkspace.tsx:2023)._
- **Typing lags in a very long note.** About 0.35 s per key at 20,000 words, against 0.02 s in a 500-word note. A 5,000-row table took 46 s to paste. **Fix:** Update title and statistics after typing pauses; draw only the visible rows of a table. _power user 4, breaker 13. Confirmed in the code (EditorWorkspace.tsx:827, 838)._

## Medium

### Editing and layout

- **Notices stack up above the note.** Up to five bands push the writing a third of the way down. **Fix:** Floating messages; one line for “only on this device”. _ux 10, mobile 6, everyday 14._
- **Tabs shrink to two letters.** With three or four notes open at 1440px. **Fix:** A minimum width and a list of open notes. _everyday 5, developer 11, student 20, breaker 14._
- **Side columns do not give way.** At 1100px only about 475px is left for writing. **Fix:** Turn the panel into a drawer below about 1200px. _ux 11._
- **The whole app scrolls off the screen.** When a note has many backlinks, the page grows past the window. **Fix:** Scroll inside the side panel only. _switcher 11._
- **A list mixing bullets and a task shows an extra empty box.** Rich view only. **Fix:** Split the list without an empty first item. _international 11._
- **/pull stays in the note after it runs.** And then appears in the slides. **Fix:** Remove the typed command before reading the note. _manager 4._
- **Printing prints the whole app.** Sidebars and toolbar included. **Fix:** A print style, or send ⌘P to PDF export. _professor 23._
- **Source view is swamped by a map’s data.** Hundreds of lines after your prose. **Fix:** Fold canvas blocks to one line. _professor 16._
- **File names can fail on other computers.** 303 characters, or CON, which Windows reserves. **Fix:** Limit the length and rename reserved words. _breaker 8._

### Finding things

- **All tools is one long list.** About 66 commands, 40 of them under “Notes”. **Fix:** Group as Write, Organise, Study, Share, Advanced. _ux 14, everyday 10._
- **The first result can be the wrong command.** “flashcards” or “publish” then Enter writes a monthly report. /map runs something else first. **Fix:** Rank by name before description. _student 14, marketing 7, journalist 15, professor 15._
- **GitHub-only tools vanish when signed out.** Search says “Nothing matches”. **Fix:** List them, marked “needs GitHub”. _professor 24, marketing 7, journalist 15._
- **⌘K cannot insert a diagram or live code.** Although the docs say nearly everything is there. **Fix:** Add every block as “Insert: …”. _developer 6._
- **There is no Settings page.** Preferences are scattered commands. **Fix:** One Settings page. _ux 15, developer 6._
- **Search is hard to find on a phone.** The only way in is a tiny ⌘K label. **Fix:** A search icon in the top bar. _mobile 14, everyday 15._

### Words on screen

- **“1 to push” when nothing will be sent.** The Dashboard says “Everything is pushed” for the same notes. People believe they are backed up. **Fix:** “Saved on this device, not backed up”. _everyday 6, student 21, marketing 22, mobile 15, breaker 11._
- **Too much jargon for a newcomer.** Repository, commit, YAML, frontmatter. **Fix:** Lead with “Write notes, free, no account”. _everyday 9 and 11._
- **The tour points at things that are not there.** It describes / and views with no note open, and right-click on a phone. **Fix:** Open a sample note, with touch wording on phones. _everyday 8, ux 19, mobile 10._
- **“Nothing is stored on our servers” is too broad.** Account details and analytics are. **Fix:** “Your notes are never stored on our servers”. _marketing 10._

### Tasks, templates and reviews

- **Open to-dos are not in date order.** An overdue item can sit below one due next year. **Fix:** Sort by date, or offer a choice. _manager 5._
- **Dates other than 2026-12-31 are dropped silently.** “by Friday”, “12/28” and “30.12.2026” get no due date. **Fix:** Understand common forms, or list items with no date. _manager 7, international 10._
- **Tasks inside callouts and quotes are missed.** The preview shows the box; the list does not. **Fix:** Allow > in front. _switcher 9._
- **Templates copy old ticks and dates.** A new status note starts with last week’s work. **Fix:** Untick boxes and replace the title. _manager 10._
- **Weekly review leaves out what was finished and decided.** **Fix:** Add Done, Decisions and Blocked. _manager 11._
- **No list of decisions, timeline or calendar.** **Fix:** Show every decision; add a month view from dates. _manager 12, marketing ideas._
- **Imported templates and daily-note settings are ignored.** **Fix:** Let people choose the folder. _switcher 8._
- **No starter templates.** A new notebook offers none. **Fix:** Launch plan, meeting, recipe, essay. _marketing 19, everyday ideas._
- **Exam results flood the to-do list.** With raw [[links]]. **Fix:** Show readable titles, grouped. _student 13._

### Study and thinking

- **Exam answers show raw formatting.** Asterisks and dollar signs in one line. **Fix:** Show them formatted; allow marking your own answer. _student 11._
- **Spaced reading ignores highlights in notes.** It is empty even after highlighting. **Fix:** Include them, or say so. _student 15._
- **Claim checker underlines without explaining.** No count or list; it splits at “10 a.m.”; nothing shows in Source. **Fix:** A small results bar. _professor 17, journalist 11._
- **Contradictions misses “is” and “is not”.** Also when lines begin with dates. **Fix:** Add both cases as tests. _professor 18, journalist 12._
- **Text tools understand only English.** Claims, glossary and Explain it back, without saying so. **Fix:** Say so, and use the browser’s sentence splitter. _international 8._
- **PDF reader: no highlights signed out, no confirmation of a quote.** **Fix:** Keep highlights on the device; name the note a quote went to. _professor 19 and 20._
- **Slides show footnotes as [^1] and do not scale.** **Fix:** Use the preview’s renderer and fill the screen. _professor 21, marketing 18._
- **Course is a dead end without folders.** **Fix:** A picker and a New folder button. _professor 22._

### Diagrams, code and export

- **A diagram shape is mistaken for a link.** B[[Clean]] is drawn as a plain “BClean” box. **Fix:** Treat [[ ]] as a link only inside a label. _developer 3._
- **The diagram editor ignores the direction.** A vertical funnel opens as a row. **Fix:** Lay it out in the direction written. _marketing 17._
- **Diagrams cannot be saved as a picture.** **Fix:** SVG and PNG download. _developer 7._
- **Run is offered when signed out, then fails.** **Fix:** “Sign in to run”. _developer 5._
- **Diagram editor on a phone covers new boxes.** **Fix:** Full screen, with pinch to zoom. _mobile 9._
- **Plain text export loses which tasks are done.** **Fix:** Use ☐ and ☑. _manager 8._
- **Exporting an unlocked encrypted note gives scrambled text.** **Fix:** Ask which one is wanted. _journalist 6._
- **No simple Share button.** **Fix:** The phone’s share sheet, and Copy as formatted text. _everyday 12._
- **Import refuses .txt files.** **Fix:** Accept .txt, and later .docx. _everyday 13._
- **Callouts and %%comments%% are not understood.** **Fix:** Draw callouts and hide comments. _switcher 10, marketing 20._

### Privacy

- **Names of deleted and encrypted notes stay in the browser.** **Fix:** Remove them on delete; add “Erase all local data”. _journalist 7._
- **The file name still gives an encrypted note away.** **Fix:** Offer a neutral name in the dialog. _journalist 8._
- **Search never says encrypted notes were skipped.** **Fix:** “1 encrypted note was not searched”. _journalist 9._
- **Unlocked notes never lock again by themselves.** **Fix:** Lock after a while, plus a button. _journalist 10._

### Accessibility and phone

- **Tab is trapped in Source view.** Escape then Tab leaves, but nothing says so. **Fix:** Say it in the editor’s description and in Help. _accessibility 9._
- **Tabs and the tree do not follow arrow keys.** **Fix:** Standard behaviour, or plain buttons. _accessibility 10._
- **Saves and empty results are not announced.** **Fix:** One place that announces them. _accessibility 11._
- **Preview checkboxes have no name.** **Fix:** Label them with the task. _accessibility 12._
- **Borders are too faint.** 1.5:1 where 3:1 is expected. **Fix:** A stronger border for fields and a 2px focus ring. _accessibility 14._
- **Buttons are too small for a finger.** 35 of 40 were under 40px. **Fix:** 44px on touch screens. _mobile 11, accessibility 17._
- **The page cannot be zoomed on some phones.** **Fix:** Remove the limit and use 16px inputs. _mobile 13 and 12._

### Website

- **No proof that others use it.** No quotes, stars or real screenshots. **Fix:** A small strip under the headline. _marketing 11._
- **The home page is very long.** 15,274px, with features presented several times. **Fix:** One Features entry; keep the full list on its page. _marketing 12._
- **Comparison tables hide the other product on phones.** **Fix:** Stack the rows. _marketing 13._
- **The “not found” page is bare.** And /login does not lead to sign-in. **Fix:** A branded page and two redirects. _marketing 14._
- **Public pages are never cached and are heavy.** About 730 KB of script even on the privacy page. **Fix:** Serve them as static pages. _marketing 15._

### Speed

- **Table, Board, To-dos and Flashcards take about a second to open.** At 1,500 notes they build over 12,000 page elements every time. **Fix:** Draw only visible rows and reuse one index. _power user 5._
- **The whole-notebook graph is unreadable.** 1,502 dots with labels on top of each other in a small box. **Fix:** Hide labels until zoomed in; add Full window and a tag filter. _power user 6._

## Small

- Backlinks count one note twice; outgoing links repeat _(developer 4, switcher 14)_
- Raw timestamps such as 2026-12-24T15:54:53Z in Table _(ux 18, marketing 21, mobile 16, switcher 14, manager 13, power user 7)_
- Same thing, different names (Search / command palette; Saved / All changes saved) _(ux 16)_
- Dialogs place their buttons differently _(ux 17)_
- The narrow side panel ignores Escape _(ux 12)_
- Dashboard previews show raw symbols _(everyday 17)_
- The Assistant asks for an “sk-ant” key without saying it is optional _(everyday 16)_
- Shortcuts such as ⌘⇧N may belong to the browser _(developer 9)_
- / search stops at a space _(developer 10, marketing 6)_
- A card question can be a single word, asked twice in the exam _(student 12)_
- ==highlight== shows as symbols until you switch view _(student 16)_
- Bold typed at the start of a line can stay as asterisks (seen once) _(student 17)_
- The spell checker rejects science words you defined _(student 18)_
- No message after saving exam results _(student 19)_
- A slash in a title nests folders by surprise; in a rename it becomes a dash _(student 22, mobile 3)_
- Emoji-only titles become “untitled” _(breaker 9)_
- ⌘K misses spellings without accents (manana) _(international 9)_
- Links in an exported page lead nowhere _(manager 9)_
- Late items are not marked in Table _(manager 13)_
- Study files appear among notes in Board and Table _(mobile 16)_
- Tags have no levels and are read from code _(switcher 13)_
- The documented import command has another name _(switcher 16)_
- “Encrypt for people” offers a repository form without a repository _(journalist 14)_
- Copied text carries a timestamp and the app’s address _(journalist 16)_
- Highlight button and one placeholder have weak contrast _(accessibility 15)_
- Tour steps are probably not announced _(accessibility 16)_
- Smooth scrolling ignores “reduce motion” _(accessibility 18)_
- Blocked Google and Firebase requests in the console _(mobile 17)_
- Page descriptions too long for search results; no dates in the sitemap _(marketing 16)_
- No fallback when the bookmarklet cannot be copied _(marketing 23)_
- The import preview lists files in no order _(power user 8)_

## The argument map

### Fixed in this round (not committed yet)

| Before                                                 | Now                                                                                       | Raised by                                                                |
| ------------------------------------------------------ | ----------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| No way to make the map larger                          | Full window, for the map and any canvas in a note                                         | your screenshot, ux 3                                                    |
| Lines crossing through cards; evidence scattered       | One left-to-right layout; evidence sits in one frame with one arrow                       | your screenshot                                                          |
| Empty evidence cards                                   | Pictures are named, e.g. “Picture: login.png”                                             | your screenshot                                                          |
| Cropped and tiny in the note, and on phones            | Opens as a readable list when the drawing cannot fit; Full window draws it                | ux 3, professor 10 and 11, student 8, developer 8, marketing 5, mobile 8 |
| Dragging a card barely moved it                        | It follows the pointer                                                                    | found while checking                                                     |
| No undo                                                | Undo and Redo, also after deleting in the list                                            | professor 9                                                              |
| Escape saved an edit, or closed the window             | Cancels the edit; deselects first, closes second                                          | professor 7, ux 6                                                        |
| Cursor at the start when editing                       | At the end                                                                                | professor 8                                                              |
| Leaving quickly lost the last change                   | Saved at once                                                                             | breaker 4                                                                |
| New cards had no role and were missing from the list   | Choose Reason, Evidence or Objection; the list shows every card                           | ux 5                                                                     |
| Two or three rows of buttons                           | One row, with the rest under More                                                         | ux 4                                                                     |
| Title taken as the claim                               | A stated thesis comes first; a one-word title is skipped                                  | professor 4, marketing 3                                                 |
| Bibliography and conclusion counted as evidence        | Left out                                                                                  | professor 3 and 6                                                        |
| “Smaller risk” filed as an objection                   | Only headings that are about objections count                                             | ux 1                                                                     |
| Reasons showed only the heading, or were dropped       | The first sentence and further “Because…” sentences are kept                              | professor 5, student 6                                                   |
| Raw [^1] marks on cards; “/argument” drawn as a reason | Removed                                                                                   | professor 12, accessibility 19                                           |
| Missing from ⌘K and All tools                          | Added to both                                                                             | ux 2, marketing 6                                                        |
| Exports and Split preview printed code                 | Written out in words                                                                      | professor 2, breaker 7                                                   |
| Word count included the map                            | Left out                                                                                  | ux 7, professor 13, breaker 12                                           |
| Cards unreachable by keyboard                          | Tab selects a card, arrows move it, Enter edits. Connecting two cards still needs a mouse | accessibility 4                                                          |
| A finger scrolling the note got stuck on the map       | Vertical swipes scroll the note                                                           | mobile 7                                                                 |
| The list took on the note’s styles                     | It looks the same everywhere                                                              | student 9                                                                |

### Open on the map when this was written (since built)

- Rebuttals are drawn as reasons rather than answering the objection _(student 7)_
- Sentences that fit nowhere are not listed _(marketing 4)_
- Jump from a card to its sentence; warn when the map is out of date _(ux and professor ideas)_
- Save the map as a picture or a one-page handout _(ux and professor ideas)_
- Connect cards from the keyboard _(accessibility 4)_
- Only English cue words are understood _(international 8)_

## Future ideas (as first written; see “Ideas not built” above)

### Speed

- One saved index of titles, tags, tasks, cards and links, updated note by note
- Long-note mode that pauses live statistics and spelling
- Background import that can be paused and resumed
- Offer to split a very long note by its headings
- A page showing notebook size and largest notes

### Safety and backup

- Version history for each note without GitHub
- One button to back up all notes, with a reminder
- A storage meter and a request that the browser keep the notes
- “Source protection mode”: no analytics, no outside pictures, no AI, automatic lock
- A list of everything that left the device

### Study and academic

- Exam countdown with a daily plan
- Printable revision sheet with answers
- Hide labels on a picture as cards
- Chemistry notation
- Bibliography from BibTeX or a DOI
- Word-limit mode
- Large-type lecture view

### Work and teams

- One-click status report for each project
- A page for each person: open, overdue, done
- Carry unfinished actions into the next meeting
- Snooze or reassign from the to-do list
- Calendar view and .ics export
- Read-only review link for people without GitHub

### Moving in

- Repair list of broken links after an import
- Use Obsidian’s own settings
- Notion database as one note per row
- Simple dataview queries as live tables
- Preview of every line an import will change

### Everyday and phone

- Simple mode that hides GitHub, code and study tools
- Quick capture from the home screen
- Shopping-list mode
- Swipe actions; “ready for offline” sign

### Developers

- Show what an edit changed
- Formatting preferences that Rich follows
- Custom shortcuts and Vim keys

### Languages and access

- A language for each note, driving direction, spelling and voice
- A translated interface with real right-to-left layout
- High-contrast setting
- Outline of any canvas for screen readers
- Missing-description check in Notebook checks

## What each tester thought

| Tester                   | Liked                                  | Biggest problem                                | Would they use it?             |
| ------------------------ | -------------------------------------- | ---------------------------------------------- | ------------------------------ |
| Student                  | Flashcards and mock exams              | Formulas are damaged; answers missing on paper | Would use for cards, not notes |
| Professor                | Seminar drafts                         | Footnotes destroyed                            | Not for papers yet             |
| Everyday user            | Pleasant writing, pictures, no account | Lost a note for good; jargon                   | Recipes and trips, yes         |
| Developer                | Clean Source view and shortcuts        | Rich rewrites files                            | Daily, once Rich is safe       |
| UX researcher            | Calm writing surface                   | Heavy menus and stacked bars                   | Yes, for writing               |
| Marketing manager        | Honest comparison pages                | No proof; cramped board                        | Own documents, not the team    |
| Accessibility user       | Flashcards, strong text contrast       | Silent menu, lost focus                        | Not yet                        |
| Phone commuter           | Writing, lists, cards                  | Cut-off top bar; not offline                   | Not on the train               |
| Bug hunter               | Typing survives any reload             | Four ways to lose work                         | Not yet                        |
| Journalist               | Encryption and blocked scripts held up | Tracking; weak passphrase allowed              | Public records only            |
| International writer     | Text itself is kept                    | Names corrupted; no right-to-left              | Not yet                        |
| Project manager          | Meeting summaries                      | Search; no view by person                      | Meeting notebook only          |
| Obsidian/Notion switcher | Import preview, table                  | Links, aliases, search                         | Not yet                        |
| Power user, 1,500 notes  | Fast sidebar, search and Ask           | Freezes and a three-minute import              | Not yet                        |

## Limits of this test

- The testers were AI agents playing roles, not real people. Treat opinions as leads and check the important ones with real users.
- Everything ran signed out in a headless Chromium browser. GitHub sync, publishing, chat, pull requests, blame and AI answers were not tested.
- No real phone, screen reader, Japanese keyboard, microphone or print dialog was used; those findings come from simulation or from the code.
- Testers worked from different moments of the same evening, so a few map findings describe a version that has since been fixed.
- Speed figures come from a busy computer that was short of memory. Compare them with each other; do not read them as exact.
