# Mathematician's Toolkit

A personal dashboard for mathematicians: teaching, research, daily reading and math news in one place.

**Open the app:** https://khalidomer.github.io/mathematicians-toolkit/ (published by `.github/workflows/deploy.yml` on every change to `main`).

## Run it on your computer

You need [Node.js](https://nodejs.org) (version 20 or newer) installed once.

```bash
npm install     # first time only
npm run dev     # then open the address it prints, e.g. http://localhost:5173
```

`npm run dev` also prints a "Network" address you can open on your phone when it's on the same Wi-Fi.

## What's built so far

- **Base:** top bar (date, next event, problem of the day), navigation (side menu on laptop, bottom bar on phone).
- **Profiles:** welcome questions (name, field, research interests, teaching level, daily routine, AI) create a profile. Several people can have their own profile; switch from the avatar menu.
- **My teaching:** add any number of courses with a guided setup (name, level, dates, class times). Each course has its own page:
  - Overview ("where am I", next class, homework due, exams)
  - Lessons, Schedule (class times, exams, days off), Homework, Materials (syllabus, textbook, files or links)
  - **Add syllabus:** reads a PDF, a Word file (.docx) or pasted text and builds the lessons, exams and homework. It uses your AI if one is connected, or a simple reader otherwise (week-by-week tables in Word files, or "Week N: …" lines).
  - Copy to next semester, Course file (CRC) button (placeholder)
  - **Problem of the day** (built-in bank, or fresh from your AI at your level or your students' current topic), also in the top bar
  - **Worksheet generator:** AI worksheets on any topic, or built-in problem makers (Calc II, pre-calc) with exact answer keys; print/PDF, LaTeX writer, Overleaf
  - **Classroom tools:** LaTeX writer (saved documents, templates: worksheet/exam/notes/Beamer, quick preview, "Compile in Overleaf" for the real PDF, .tex download) and graph plotter (download SVG)
- **My research:**
  - *New papers*: recent papers in your research interests, via OpenAlex (covers arXiv and journals; no key needed). Search the last year, filter to arXiv preprints. Paywalled papers show title, authors and a link. Optional AI summary.
  - *Saved papers*: save or mark "to read", then track as read.
  - *Ideas notebook*: notes with LaTeX math, tags, search, export to .tex or Overleaf.
  - *Following*: follow authors (name or ORCID) and see their new papers.
  - *My papers & citations*: link your OpenAlex/ORCID profile; see your papers, h-index, and new citations from the last year (with "new" badges).
  - *Submissions*: track each paper from drafting to published, with journal, status history and time with the journal.
  - *BibTeX*: copy an entry from any paper, or export saved papers / your papers as a .bib file. Ideas can link to saved papers (listed in the .tex export).
  - *Graph explorer*: zero-divisor, unit, unitary Cayley and total graphs of ℤₙ, ℤₘ×ℤₙ, ℤₙ[i]; power, enhanced power, commuting and non-commuting graphs of cyclic, product, dihedral, symmetric, alternating and quaternion groups. Draws the graph, computes invariants (diameter, girth, clique and independence numbers, bipartite…), exports TikZ or opens in Overleaf, saves to the ideas notebook.
  - *Deadlines & conferences*: submissions, conferences, grants, reviews with countdowns. With AI on, suggests conferences (always verify dates).
- **Today's reading:**
  - *Today*: three suggestions each morning (from your digest time, default 7:00): continue what you were reading, your reading list or research "to read" papers, a well-cited open-access paper in your interests, an AI-suggested chapter/article/lecture (with AI on), or a good place to browse. Pick one.
  - Reading view: timer toward your daily minutes, "I stopped here" bookmark with % progress, LaTeX notes with preview. Unfinished items come back as "Continue" the next day.
  - *Reading list*: add papers, book chapters, blog posts, videos; add research "to read" papers.
  - *Notes*: all reading notes, searchable; export to PDF (print), .tex or Overleaf.
  - *This week*: minutes per day vs target, streak, what you read, notes, and an optional AI summary of the week.
- **Math news:** up to 10 stories a day: the latest mathematics stories from Quanta Magazine (RSS via rss2json.com) and the most-discussed math stories on Hacker News this week (with discussion links). Mark read, hide read, "Read later" adds to the reading list. Side card: "On this day in math" (mathematicians born/died and events, from Wikipedia).

## How it's organised

| Path | What |
| --- | --- |
| `src/types.ts` | Data model (Profile, …) |
| `src/store.ts` | Storage. Saves in the browser for now; the one file to swap for a server later |
| `src/schedule.ts` | Class dates, next class, progress ("where am I") |
| `src/storage.ts` | Safe saving in the browser, and the "storage is full" warning |
| `src/syllabus.ts` | Syllabus reader (PDF and Word text + AI or simple reader) |
| `src/files.ts` | Stores uploaded files on the device (IndexedDB) |
| `src/sections.ts` | The four sections and what's planned for each |
| `src/components/` | Screens: Onboarding, TopBar, Shell (layout), Home, placeholders |
| `src/styles.css` | Look and feel (brown + black on cream) |

Stack: React + TypeScript + Vite. No server yet; everything is saved in your browser.

## AI (optional, bring your own)

Each person connects their own AI in the welcome questions or in Edit profile: a free Google Gemini key, or their own Claude or ChatGPT key. The key stays in that browser and is sent only to the chosen service (`src/ai.ts`). "Sign in with a paid ChatGPT/Claude plan" is shown as coming soon; those need the app to be approved by the provider. With no AI, everything still works.

## Settings and connections (avatar menu → Settings)

- **Install as an app** on phone or laptop (PWA, works offline).
- **Morning digest at 7:00** pushed to your phone with the free [ntfy](https://ntfy.sh) app: problem of the day, new arXiv papers in your interests, math news, on this day. GitHub Actions prepares it during the day (GitHub starts timed runs hours late) and ntfy delivers it at 7:00 (`.github/workflows/digest.yml`, script `scripts/digest.ts`). Setup: secret `NTFY_TOPIC`; variables `DIGEST_INTERESTS`, `APP_URL`, `DIGEST_TZ`, optional `DIGEST_LEVEL`, `DIGEST_TIME`. Try locally: `DRY_RUN=1 node --experimental-strip-types scripts/digest.ts`.
- **Calendar:** download an .ics (classes as weekly events, exams, holidays, homework due dates, research deadlines) and import into Google Calendar; per-deadline "Add to Google Calendar" links; optional live read-only Google Calendar connection (needs your own OAuth client ID) that shows your next event in the top bar.
- **CRC app:** set its address (with `{code}`, `{name}`, `{term}`, `{id}`) and the course page button opens it; "Export course data" saves the course as JSON for import.
- **Backup / restore** all app data to move between devices.
