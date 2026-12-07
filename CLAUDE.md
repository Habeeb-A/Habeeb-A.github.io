# Personal website: notes for Claude

Static personal site (no build step) for an AI safety & evaluations researcher, mechatronics engineer and community builder.
Home page sections in order: intro, News, Research, Projects, Community, Experience, Education, Writing, Talks & events, Outside work, Contact. A section with no visible entries is hidden automatically.
Label projects honestly: only call something AI/ML work if it actually is.

## Where content lives
- **`data/content.json` is the single source of truth.** All pages render from it.
- `data/content.js` is generated from it. Never hand-edit it. After changing `content.json`, run:
  `python tools/studio.py --build` (also refreshes the managed `<!-- meta:start -->` block in `index.html`).
- Editor UI: `python tools/studio.py` (or `Studio.cmd`) opens `http://127.0.0.1:5180/admin/`. It autosaves to `content.json` and keeps backups in `data/backups/`.

## Schema reminders
- Every list entry has a short unique `id` (random 7 chars) and an optional `hidden: true` (draft, not shown).
- `profile`: `name, role, tagline (small line above the name), headline (one-sentence lede), about (bio, markdown), location, facts[{label,value}], highlights[{label: big figure, value: caption}], photo, cv, …`.
- `research[]`: research interests `{title, blurb}` (shown as a grid in Research).
- `projects[]`: `title, year, kind (product → Projects | research → Research | other → "Other projects & concepts"), status (Live|Shipped|In build|Ongoing|Complete|Coming soon|Concept|Concept note|Archived|""), domain (plain-words area, e.g. "Mobility"), featured, summary, links{code,demo,paper,pdf,arxiv,video,slides,website,…}, image, role, collaborators, stack[], body (markdown-lite → gets its own project page), github, stars`.
- `publications[]`: `title, authors (comma-separated), venue, year, type (Conference|Journal|Workshop|Preprint|Thesis|Book chapter|Poster|Abstract), status (""|Under review|Accepted|To appear|In preparation), selected, links{}, abstract, bibtex`.
- `journey[]`: `kind (Research|Community|Education|Work|Teaching|Program|Award), title, org, place, start (YYYY or YYYY-MM), end (YYYY[-MM] | "now" | "" for single date), desc, url`, plus for degrees `grade, thesis, advisors`. Community → Community section; Research/Work/Teaching → Experience timeline; Volunteer → Volunteering; Education/Program/Award → Education. Community and Experience show entries in their `journey[]` array order (the user chose it), not by date: insert new entries where they belong.
- `news[]`: `date (YYYY-MM), text (one or two sentences; **bold** and [links](url) allowed), url`. Good home for dated facts from notes (acceptances, new roles, talks).
- `events[]`: `date (YYYY-MM), title, role (Hosted|Organised|Workshop|Talk|Lecture|Panel|Poster|Participant|Mentor|Judge|Attended), org, place, url, desc`.
- `writing[]`: `title, date, venue, url, blurb`. `now[]`: `role, org, period, desc, url`. `profile.personal`: optional short "Outside work" note (markdown). `profile.skills`: `[{label, value}]`, shown on the printable CV. `links[]`: `label, url, icon (github|scholar|linkedin|orcid|x|researchgate|medium|youtube|mail|link)`.
- Uploaded files go in `assets/uploads/`; reference them with relative paths like `assets/uploads/photo.jpg`.

## "Process my inbox"
When the user asks to process their inbox:
1. Read every file in `inbox/` (skip `README.md` and `processed/`). Includes `inbox/notes.md` (dated notes typed in the Studio).
2. Extract facts and add/merge them into the right arrays in `data/content.json`. Don't duplicate entries that already exist (match on title/URL), and update existing entries when the new info is better.
3. Replace sample/placeholder entries (marked "(sample)", "Your Lab", "your-handle", `"#"` links, etc.) when real data covers them. Ask before deleting samples that have no real replacement.
4. Copy images/PDFs that belong on the site into `assets/uploads/` and reference them (e.g. portrait → `profile.photo`, CV PDF → `profile.cv`).
5. Never invent details (dates, venues, co-authors, numbers). Leave a field empty if it's unknown and list what's missing in your reply.
6. Run `python tools/studio.py --build`, preview the site, then move processed files into `inbox/processed/` (for `notes.md`, move it and leave no empty file behind).
7. Summarise what was added and changed, section by section, and what still needs the user's input.
