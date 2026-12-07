# Personal website

A fast static site with no build step and no dependencies, plus a local editor called **Studio** for keeping it up to date.

## Updating your site

**Double-click `Studio.cmd`** (or run `python tools/studio.py`). The editor opens in your browser at http://127.0.0.1:5180/admin/.

- Every section has forms: Profile, links, current roles, news, research areas, projects, publications, writing, education & experience, and talks/workshops/events.
- Changes **save automatically**. Click **Preview** to see the site update as you type.
- **Shortcuts:**
  - *Import from GitHub*: paste a repo link, or your username to pick from all your repos.
  - *Add from arXiv / DOI*: fills in title, authors, venue, year, PDF link and BibTeX.
  - *Add from a link*: for articles and events.
- Drag entries to reorder them. Tick *Hide from the website* to keep an entry as a draft.
- Items still containing sample text get an orange dot. Once they're all replaced, turn off the draft badge in **Settings**.
- **Settings & history** has automatic backups (one-click restore) and the share image used for link previews.

The Studio only runs on your computer (127.0.0.1). The public website is just the static files.

## The inbox: collecting things over time

Don't have the details ready? Put anything in the `inbox/` folder, or use **Inbox** in the Studio: quick notes, CVs, certificates, photos, slides, lists of links.
When you're ready, ask Claude to **"process my inbox"**. It sorts everything into the right sections and moves the originals to `inbox/processed/`.
The inbox is private: it never appears on the site and is excluded from publishing.

## Going live

Ask Claude to **"set up GitHub Pages hosting for my site"** (free). After that, the **Publish** page in the Studio pushes your updates live in one click.
Netlify, Vercel and Cloudflare Pages also work with no build settings. Move the `inbox/` folder out before uploading.

## Files

| Path | What it is |
|---|---|
| `data/content.json` | **All your content.** The Studio edits this. |
| `data/content.js` | Generated from content.json. Don't edit it. |
| `index.html`, `project.html`, `cv.html`, `404.html` | Home page, project case-study page, printable CV, not-found page |
| `css/styles.css` | Design system: dark and light themes, editorial grid, typography (Newsreader, Geist, Geist Mono) |
| `js/neural.js` | Hero: a live leaky integrate-and-fire spiking network you can stimulate with the cursor |
| `js/viz.js` | Research figures (optimizer on a loss surface, robot-arm inverse kinematics, spike raster) and generated project thumbnails |
| `js/core.js`, `js/main.js` | Shared helpers, and rendering for the home page |
| `admin/` | The Studio editor UI |
| `tools/studio.py` | The Studio server (Python standard library only). `--build` regenerates content.js without starting the editor. |
| `assets/uploads/` | Files uploaded through the Studio |
| `inbox/` | Private holding area for unsorted material |
