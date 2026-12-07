/* Studio — local editor for data/content.json */
(() => {
  "use strict";

  /* ------------------------------------------------------------------ utils */
  const $ = (s, r = document) => r.querySelector(s);
  const h = (tag, attrs = {}, ...kids) => {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v == null || v === false) continue;
      if (k === "class") el.className = v;
      else if (k === "html") el.innerHTML = v;
      else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v === true ? "" : v);
    }
    for (const kid of kids.flat()) if (kid != null && kid !== false) el.append(kid.nodeType ? kid : document.createTextNode(kid));
    return el;
  };
  const uid = () => Math.random().toString(36).slice(2, 9);
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
  const fmtSize = (n) => (n < 1024 ? n + " B" : n < 1048576 ? (n / 1024).toFixed(0) + " KB" : (n / 1048576).toFixed(1) + " MB");

  async function api(path, opts = {}) {
    const res = await fetch(path, opts);
    let body = null;
    try { body = await res.json(); } catch { /* ignore */ }
    if (!res.ok || (body && body.error)) throw new Error((body && body.error) || `Request failed (${res.status})`);
    return body;
  }
  const post = (path, data) => api(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
  async function upload(file, dest = "uploads") {
    const r = await api(`/api/upload?dest=${dest}&name=${encodeURIComponent(file.name || "file")}`, { method: "POST", body: file });
    return r.path;
  }

  const toastEl = $("#toast");
  function toast(msg, ms = 2200) { toastEl.textContent = msg; toastEl.classList.add("show"); clearTimeout(toast.t); toast.t = setTimeout(() => toastEl.classList.remove("show"), ms); }

  /* ------------------------------------------------------------------ schema */
  const KINDS = [{ v: "product", l: "Product or tool (Projects section)" }, { v: "research", l: "Research project or benchmark (Research section)" }, { v: "other", l: "Other project or concept (smaller list)" }];
  const KIND_L = { product: "Product", research: "Research", other: "Other" };
  const PSTATUS = [{ v: "", l: "No label" }, "Live", "Shipped", "In build", "Ongoing", "Complete", "Coming soon", "Concept", "Concept note", "Archived"];
  const LINK_KEYS = ["code", "demo", "paper", "pdf", "arxiv", "video", "slides", "poster", "website", "project", "data"];
  const ICONS = [["github", "GitHub"], ["scholar", "Google Scholar"], ["linkedin", "LinkedIn"], ["orcid", "ORCID"], ["x", "X / Twitter"], ["researchgate", "ResearchGate"], ["medium", "Medium / blog"], ["youtube", "YouTube"], ["mail", "Email"], ["link", "Other link"]];
  const hidden = { k: "hidden", type: "check", label: "Hide from the website (keep as a draft)" };
  let TZ = [];
  try { TZ = Intl.supportedValuesOf("timeZone"); } catch { TZ = ["UTC", "Africa/Lagos", "Europe/London", "America/New_York"]; }

  const VIEWS = {
    profile: {
      label: "Profile", type: "object", path: "profile", group: "You",
      desc: "Your name, headline, bio and contact details: the first things people see.",
      fields: [
        { k: "name", label: "Full name", type: "text", req: true },
        { k: "initials", label: "Initials", type: "text", half: true },
        { k: "authorName", label: "Name on papers", type: "text", half: true, help: "e.g. “H. Abdulfatah”. Used to highlight you in author lists." },
        { k: "role", label: "One-line description", type: "text", help: "Shown in the browser tab, search results and link previews." },
        { k: "tagline", label: "Tagline", type: "text", help: "The small line above your name, e.g. “AI safety & evaluations · Mechatronics · Community building”." },
        { k: "headline", label: "Headline", type: "textarea", rows: 3, help: "The larger sentence under your name. Also used as the description in search results and link previews." },
        { k: "about", label: "Bio", type: "markdown", rows: 10, help: "Shown under the headline. Leave a blank line between paragraphs; two or three short paragraphs read best." },
        { k: "highlights", label: "Highlights", type: "pairs", help: "Up to four “at a glance” figures under your intro. Label = the big text (e.g. “250+”), value = what it means (e.g. “members in AI Safety Hub Nigeria”)." },
        { k: "personal", label: "Outside work (optional)", type: "markdown", rows: 4, help: "A short, personal note: hobbies, what you read, where to find you for coffee. Gets its own small section; leave empty to hide it." },
        { k: "facts", label: "Quick facts", type: "pairs", help: "Short label + value pairs shown under “Currently”, e.g. Studying, Languages." },
        { k: "skills", label: "Skills", type: "pairs", help: "Area + skills, e.g. “Programming” → “Python, TypeScript”. Shown on the printable CV." },
        { sep: "Contact & location" },
        { k: "email", label: "Public email", type: "email", half: true },
        { k: "githubUser", label: "GitHub username", type: "text", half: true, help: "Used to import your repositories." },
        { k: "location", label: "Location", type: "text", half: true },
        { k: "timezone", label: "Time zone", type: "select", half: true, options: [{ v: "", l: "Don't show local time" }, ...TZ.map((z) => ({ v: z, l: z.replace(/_/g, " ") }))], help: "Shows your local time on the site." },
        { sep: "Files" },
        { k: "photo", label: "Portrait photo", type: "image", help: "Shown beside your intro. A portrait-shaped photo (4:5) works best." },
        { k: "cv", label: "CV (PDF)", type: "file", accept: ".pdf,application/pdf" },
        { k: "cvUpdated", label: "CV last updated", type: "text", half: true, placeholder: "e.g. March 2027" },
      ],
    },
    links: {
      label: "Profiles & links", path: "links", group: "You", noun: "link",
      desc: "LinkedIn, GitHub, Google Scholar and any other profiles. Order here is the order on the site.",
      title: (e) => e.label || "Untitled link", sub: (e) => e.url,
      defaults: () => ({ label: "", url: "", icon: "link" }),
      fields: [
        { k: "label", label: "Label", type: "text", req: true, half: true },
        { k: "icon", label: "Icon", type: "select", half: true, options: ICONS.map(([v, l]) => ({ v, l })) },
        { k: "url", label: "URL", type: "url", req: true, placeholder: "https://" },
      ],
    },
    now: {
      label: "Current roles", path: "now", group: "You", noun: "role",
      desc: "What you're doing right now: positions, fellowships, things you lead.",
      title: (e) => e.role || "Untitled role", sub: (e) => [e.org, e.period].filter(Boolean).join(" · "),
      defaults: () => ({ role: "", org: "", period: "", desc: "", url: "" }),
      fields: [
        { k: "role", label: "Role / title", type: "text", req: true, half: true },
        { k: "org", label: "Organisation", type: "text", half: true },
        { k: "period", label: "Period", type: "text", half: true, placeholder: "e.g. 2025 – now" },
        { k: "url", label: "Link (optional)", type: "url", half: true },
        { k: "desc", label: "One-line description", type: "textarea", rows: 2 },
        hidden,
      ],
    },
    news: {
      label: "News", path: "news", group: "You", noun: "update",
      desc: "Short dated updates: a paper accepted, a new role, a talk coming up. Newest first on the site; the five latest show, the rest fold away.",
      title: (e) => (e.text || "Untitled update").replace(/\*\*|\[|\]\([^)]*\)/g, "").slice(0, 80), sub: (e) => e.date,
      defaults: () => ({ date: new Date().toISOString().slice(0, 7), text: "", url: "" }),
      fields: [
        { k: "date", label: "Date", type: "month", half: true },
        { k: "url", label: "Link (optional)", type: "url", half: true },
        { k: "text", label: "What happened", type: "textarea", rows: 3, req: true, help: "One or two sentences. **Bold** a paper title; [text](https://…) makes a link." },
        hidden,
      ],
    },
    research: {
      label: "Research interests", path: "research", group: "Work", noun: "interest",
      desc: "The questions you work on, shown at the top of the Research section. Six or fewer reads best.",
      title: (e) => e.title || "Untitled interest", sub: (e) => (e.blurb || "").slice(0, 60),
      defaults: () => ({ title: "", blurb: "" }),
      fields: [
        { k: "title", label: "Title", type: "text", req: true },
        { k: "blurb", label: "One-line description", type: "textarea", rows: 2 },
        hidden,
      ],
    },
    projects: {
      label: "Projects", path: "projects", group: "Work", noun: "project",
      desc: "Everything you've built or researched. The type decides where it appears: products in Projects, research work in Research, the rest in a smaller list. Drag to set the order.",
      title: (e) => e.title || "Untitled project", sub: (e) => [KIND_L[e.kind] || "Other", e.domain, e.year].filter(Boolean).join(" · "),
      badges: (e) => [e.status && [e.status], e.featured && ["Featured", "star"]],
      defaults: () => ({ title: "", year: new Date().getFullYear(), kind: "product", status: "", domain: "", featured: false, summary: "", links: {} }),
      importers: ["github"],
      fields: [
        { k: "title", label: "Title", type: "text", req: true },
        { k: "year", label: "Year", type: "number", half: true },
        { k: "featured", label: "Feature it (larger card, listed first)", type: "check", half: true },
        { k: "kind", label: "Type", type: "select", half: true, options: KINDS },
        { k: "status", label: "Status", type: "select", half: true, options: PSTATUS },
        { k: "domain", label: "Area", type: "text", help: "A short label shown on the card, e.g. “Mobility”, “Education”, “AI evaluations”." },
        { k: "summary", label: "Short summary", type: "textarea", rows: 3, help: "One or two sentences." },
        { k: "links", label: "Links", type: "links" },
        { k: "image", label: "Image (optional)", type: "image", help: "A screenshot or photo shown at the top of the card. Leave empty for a text-only card." },
        { sep: "Case study (optional, gives the project its own page)" },
        { k: "role", label: "Your role", type: "text", half: true },
        { k: "collaborators", label: "Collaborators", type: "text", half: true },
        { k: "stack", label: "Tools / stack", type: "list" },
        { k: "body", label: "Write-up", type: "markdown", rows: 12, help: "Use ## for headings, - for bullet lists, ![caption](image) for images." },
        hidden,
      ],
    },
    publications: {
      label: "Publications", path: "publications", group: "Work", noun: "publication",
      desc: "Papers, preprints, theses and posters. Paste an arXiv link or DOI to fill everything in automatically. Sorted by year on the site.",
      title: (e) => e.title || "Untitled publication", sub: (e) => [e.year, e.venue].filter(Boolean).join(" · "),
      badges: (e) => [e.type && [e.type], e.selected && ["Selected", "star"]],
      defaults: () => ({ title: "", authors: "", venue: "", year: new Date().getFullYear(), type: "Conference", links: {} }),
      importers: ["paper"],
      fields: [
        { k: "title", label: "Title", type: "text", req: true },
        { k: "authors", label: "Authors", type: "text", help: "Comma-separated. Your name is highlighted automatically." },
        { k: "venue", label: "Venue", type: "text", half: true, placeholder: "e.g. NeurIPS 2026" },
        { k: "year", label: "Year", type: "number", half: true },
        { k: "type", label: "Type", type: "select", half: true, options: ["Conference", "Journal", "Workshop", "Preprint", "Thesis", "Book chapter", "Poster", "Abstract"] },
        { k: "selected", label: "Mark as selected / highlighted", type: "check", half: true },
        { k: "status", label: "Status", type: "select", half: true, options: [{ v: "", l: "Published (no label)" }, "Under review", "Accepted", "To appear", "In preparation"] },
        { k: "links", label: "Links", type: "links" },
        { k: "abstract", label: "Abstract (optional)", type: "textarea", rows: 4 },
        { k: "bibtex", label: "BibTeX (optional)", type: "textarea", rows: 5, mono: true },
        hidden,
      ],
    },
    writing: {
      label: "Writing", path: "writing", group: "Work", noun: "article",
      desc: "Blog posts, essays, articles and newsletters. Paste a link to fill in the title and date.",
      title: (e) => e.title || "Untitled", sub: (e) => [e.date, e.venue].filter(Boolean).join(" · "),
      defaults: () => ({ title: "", date: "", venue: "", url: "", blurb: "" }),
      importers: ["link"],
      fields: [
        { k: "title", label: "Title", type: "text", req: true },
        { k: "url", label: "Link", type: "url" },
        { k: "venue", label: "Where", type: "text", half: true, placeholder: "Blog, Medium, Substack…" },
        { k: "date", label: "Date", type: "month", half: true },
        { k: "blurb", label: "One-line description", type: "textarea", rows: 2 },
        hidden,
      ],
    },
    journey: {
      label: "Education & experience", path: "journey", group: "Background", noun: "entry",
      desc: "Degrees, research positions, jobs, programs, summer schools, fellowships and awards. Grouped by type and sorted by date on the site.",
      title: (e) => e.title || "Untitled", sub: (e) => [e.kind, e.org, e.start].filter(Boolean).join(" · "),
      defaults: () => ({ kind: "Program", title: "", org: "", place: "", start: "", end: "", desc: "", url: "" }),
      fields: [
        { k: "kind", label: "Type", type: "select", half: true, options: [{ v: "Research", l: "Research position" }, { v: "Community", l: "Community & leadership" }, { v: "Education", l: "Education / degree" }, { v: "Work", l: "Work / industry" }, { v: "Teaching", l: "Teaching / facilitation" }, { v: "Volunteer", l: "Volunteering" },{ v: "Program", l: "Program, school or fellowship" }, { v: "Award", l: "Award or honour" }] },
        { k: "title", label: "Title", type: "text", req: true, half: true, placeholder: "e.g. B.Sc. Computer Science" },
        { k: "org", label: "Organisation", type: "text", half: true },
        { k: "place", label: "Location", type: "text", half: true },
        { k: "start", label: "Start (or date)", type: "month", half: true },
        { k: "end", label: "End", type: "month", half: true, help: "Type “now” if ongoing. Leave empty for a single date." },
        { k: "url", label: "Link (optional)", type: "url" },
        { k: "desc", label: "Details (optional)", type: "textarea", rows: 2 },
        { sep: "For degrees (optional)" },
        { k: "grade", label: "Result / honours", type: "text", half: true, placeholder: "e.g. First Class, Distinction" },
        { k: "advisors", label: "Supervisor(s)", type: "text", half: true },
        { k: "thesis", label: "Thesis / dissertation title", type: "text" },
        hidden,
      ],
    },
    events: {
      label: "Talks, workshops & events", path: "events", group: "Background", noun: "event",
      desc: "Events you hosted or organised, workshops you led, talks, panels and mentoring. Sorted by date on the site.",
      title: (e) => e.title || "Untitled event", sub: (e) => [e.date, e.role, e.org].filter(Boolean).join(" · "),
      defaults: () => ({ date: "", title: "", role: "Hosted", org: "", place: "", url: "" }),
      importers: ["link"],
      fields: [
        { k: "title", label: "Title", type: "text", req: true },
        { k: "role", label: "Your role", type: "select", half: true, options: ["Hosted", "Organised", "Workshop", "Talk", "Lecture", "Panel", "Poster", "Participant", "Volunteer", "Mentor", "Judge", "Attended"] },
        { k: "date", label: "Date", type: "month", half: true },
        { k: "org", label: "Organisation / event", type: "text", half: true },
        { k: "place", label: "Location", type: "text", half: true, placeholder: "City, Online, Hybrid…" },
        { k: "url", label: "Link (optional)", type: "url" },
        { k: "desc", label: "Details (optional)", type: "textarea", rows: 2, help: "e.g. number of attendees, topics covered." },
        hidden,
      ],
    },
  };
  const LIST_KEYS = Object.keys(VIEWS).filter((k) => VIEWS[k].type !== "object");

  const PLACEHOLDER = /your[- ]?(handle|domain|lab|university|community|degree|thesis)|\(sample\)|XXXX|0000-0000|City, Country|Program name|Event name|Awarding body|Institute or company|Conference or meetup|"#"|hello@your|replace this/i;
  const isPlaceholder = (obj) => PLACEHOLDER.test(JSON.stringify(obj));

  /* ------------------------------------------------------------------ state + saving */
  let data = null;
  let view = "home";
  let selected = {}; // view -> id
  let saveState = "saved";
  const stateEl = $("#save-state");
  function setSave(state, text) {
    saveState = state;
    stateEl.className = "save-state " + state;
    stateEl.textContent = text;
  }
  async function save() {
    clearTimeout(save.t);
    setSave("saving", "Saving…");
    try {
      const r = await post("/api/content", data);
      data.meta.updated = r.updated;
      setSave("saved", "Saved");
      refreshSide();
      reloadPreview();
    } catch (e) {
      setSave("error", "Not saved: " + e.message);
      save.t = setTimeout(save, 5000);
    }
  }
  const scheduleSave = debounce(save, 700);
  function changed() { setSave("saving", "Unsaved changes"); scheduleSave(); }
  window.addEventListener("beforeunload", (e) => { if (saveState !== "saved") { e.preventDefault(); e.returnValue = ""; } });
  window.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") { e.preventDefault(); save(); }
    if (e.key === "Escape" && !$("#modal").hidden) closeModal();
  });

  /* ------------------------------------------------------------------ preview */
  const preview = $("#preview"), frame = $("#preview-frame"), pbtn = $("#preview-btn");
  function anchorFor(v) { return { profile: "top", links: "contact", now: "top", journey: "experience", events: "talks" }[v] || v; }
  function togglePreview(force) {
    const show = force ?? preview.hidden;
    preview.hidden = !show;
    pbtn.setAttribute("aria-pressed", show);
    if (show) frame.src = "/?studio=1#" + anchorFor(view);
  }
  function reloadPreview() { if (!preview.hidden) frame.contentWindow?.location.reload(); }
  pbtn.onclick = () => togglePreview();
  $("#preview-close").onclick = () => togglePreview(false);
  $("#preview-reload").onclick = reloadPreview;

  /* ------------------------------------------------------------------ sidebar */
  const NAV = [
    { group: null, items: [["home", "Overview"]] },
    { group: "You", items: [["profile"], ["links"], ["now"], ["news"]] },
    { group: "Work", items: [["research"], ["projects"], ["publications"], ["writing"]] },
    { group: "Background", items: [["journey"], ["events"]] },
    { group: "Collect & publish", items: [["inbox", "Inbox"], ["publish", "Publish"], ["settings", "Settings & history"]] },
  ];
  function refreshSide() {
    $("#side-name").textContent = data.profile.name || "Your website";
    $("#side-updated").textContent = data.meta.updated ? "Last saved " + data.meta.updated : "";
    const nav = $("#side-nav");
    nav.innerHTML = "";
    for (const g of NAV) {
      if (g.group) nav.append(h("div", { class: "group" }, g.group));
      for (const [key, label] of g.items) {
        const v = VIEWS[key];
        const list = v && v.type !== "object" ? data[v.path] || [] : null;
        const warn = v && (v.type === "object" ? isPlaceholder(data[v.path]) : list.some((e) => isPlaceholder(e)));
        nav.append(h("button", { type: "button", class: view === key ? "active" : "", onclick: () => go(key) },
          h("span", {}, label || v.label),
          list ? h("span", { class: "count" }, String(list.length)) : null,
          warn ? h("span", { class: "flag", title: "Contains sample text to replace" }) : null));
      }
    }
  }
  $("#menu-btn").onclick = () => $("#app").classList.toggle("nav-open");

  function go(key) {
    view = key;
    $("#app").classList.remove("nav-open");
    refreshSide();
    render();
    $("#view").scrollTop = 0;
    if (!preview.hidden) frame.src = "/?studio=1#" + anchorFor(view);
    history.replaceState(null, "", "#" + key);
  }

  /* ------------------------------------------------------------------ render */
  function render() {
    const root = $("#view");
    root.innerHTML = "";
    $("#crumb").textContent = VIEWS[view]?.label || { home: "Overview", inbox: "Inbox", publish: "Publish", settings: "Settings & history" }[view];
    if (view === "home") return renderHome(root);
    if (view === "inbox") return renderInbox(root);
    if (view === "publish") return renderPublish(root);
    if (view === "settings") return renderSettings(root);
    const v = VIEWS[view];
    if (v.type === "object") {
      root.append(head(v.label, v.desc));
      const pad = h("div", { class: "pad" });
      pad.append(buildForm(v.fields, data[v.path]));
      root.append(pad);
      return;
    }
    renderList(root, view);
  }

  function head(title, desc, actions = []) {
    return h("div", { class: "view-head" }, h("div", {}, h("h1", {}, title), desc ? h("p", {}, desc) : null), actions.length ? h("div", { class: "actions" }, actions) : null);
  }

  /* --- list views --- */
  function renderList(root, key) {
    const v = VIEWS[key];
    const arr = (data[v.path] = data[v.path] || []);
    arr.forEach((e) => { if (!e.id) e.id = uid(); });
    const acts = [];
    if (v.importers?.includes("github")) acts.push(h("button", { class: "btn ghost", type: "button", onclick: importGithub }, "Import from GitHub"));
    if (v.importers?.includes("paper")) acts.push(h("button", { class: "btn ghost", type: "button", onclick: importPaper }, "Add from arXiv / DOI"));
    if (v.importers?.includes("link")) acts.push(h("button", { class: "btn ghost", type: "button", onclick: () => importLink(key) }, "Add from a link"));
    acts.push(h("button", { class: "btn", type: "button", onclick: () => addItem(key) }, `+ Add ${v.noun}`));
    root.append(head(v.label, v.desc, acts));

    const split = h("div", { class: "split" });
    const listPane = h("div", { class: "list-pane" });
    const search = h("input", { class: "search", type: "search", placeholder: `Search ${arr.length} ${v.noun}${arr.length === 1 ? "" : "s"}…` });
    const ul = h("ul", { class: "items" });
    listPane.append(search, ul, h("p", { class: "list-hint" }, arr.length ? "Drag ⠿ to reorder." : ""));
    const formPane = h("div", { class: "form-pane" });
    split.append(listPane, formPane);
    root.append(split);

    if (!selected[key] || !arr.find((e) => e.id === selected[key])) selected[key] = arr[0]?.id;

    const drawItems = () => {
      const q = search.value.trim().toLowerCase();
      ul.innerHTML = "";
      arr.forEach((e, i) => {
        if (q && !JSON.stringify(e).toLowerCase().includes(q)) return;
        const badges = (v.badges ? v.badges(e) : []).filter(Boolean);
        if (e.hidden) badges.unshift(["Hidden"]);
        if (isPlaceholder(e)) badges.push(["Sample text", "warn"]);
        const li = h("li", { class: "item" + (e.id === selected[key] ? " active" : ""), draggable: "true", "data-i": i },
          h("span", { class: "grip", "aria-hidden": "true" }, "⠿"),
          h("div", { class: "item-main" },
            h("div", { class: "item-title" }, v.title(e)),
            h("div", { class: "item-sub" }, v.sub(e) || " "),
            badges.length ? h("div", { class: "badges" }, badges.map(([t, c]) => h("span", { class: "badge " + (c || "") }, t))) : null));
        li.onclick = () => { selected[key] = e.id; drawItems(); drawForm(); };
        // drag & drop reordering
        li.addEventListener("dragstart", (ev) => { ev.dataTransfer.setData("text/plain", String(i)); ev.dataTransfer.effectAllowed = "move"; li.classList.add("dragging"); });
        li.addEventListener("dragend", () => li.classList.remove("dragging"));
        li.addEventListener("dragover", (ev) => {
          ev.preventDefault();
          const r = li.getBoundingClientRect(), after = ev.clientY > r.top + r.height / 2;
          li.classList.toggle("drop-after", after); li.classList.toggle("drop-before", !after);
        });
        li.addEventListener("dragleave", () => li.classList.remove("drop-after", "drop-before"));
        li.addEventListener("drop", (ev) => {
          ev.preventDefault();
          const from = +ev.dataTransfer.getData("text/plain");
          const r = li.getBoundingClientRect(), after = ev.clientY > r.top + r.height / 2;
          let to = i + (after ? 1 : 0);
          if (from < to) to--;
          if (from !== to && !Number.isNaN(from)) { const [m] = arr.splice(from, 1); arr.splice(to, 0, m); changed(); }
          drawItems();
        });
        ul.append(li);
      });
      if (!arr.length) ul.append(h("li", { class: "list-hint" }, `No ${v.noun}s yet.`));
    };
    const drawForm = () => {
      formPane.innerHTML = "";
      const e = arr.find((x) => x.id === selected[key]);
      if (!e) { formPane.append(h("div", { class: "empty" }, h("p", {}, `Nothing selected. Use “+ Add ${v.noun}” to create one.`))); return; }
      const idx = arr.indexOf(e);
      formPane.append(h("div", { class: "form-toolbar" },
        h("span", { class: "title" }, `${v.noun[0].toUpperCase() + v.noun.slice(1)} ${idx + 1} of ${arr.length}`),
        h("button", { class: "btn ghost small", type: "button", disabled: idx === 0, onclick: () => { arr.splice(idx, 1); arr.splice(idx - 1, 0, e); changed(); drawItems(); drawForm(); } }, "↑ Move up"),
        h("button", { class: "btn ghost small", type: "button", disabled: idx === arr.length - 1, onclick: () => { arr.splice(idx, 1); arr.splice(idx + 1, 0, e); changed(); drawItems(); drawForm(); } }, "↓ Move down"),
        h("button", { class: "btn ghost small", type: "button", onclick: () => { const c = clone(e); c.id = uid(); arr.splice(idx + 1, 0, c); selected[key] = c.id; changed(); drawItems(); drawForm(); } }, "Duplicate"),
        h("button", { class: "btn danger small", type: "button", onclick: () => {
          if (!confirm(`Delete “${v.title(e)}”?\n\nA backup of your content is kept in Settings & history.`)) return;
          arr.splice(idx, 1); selected[key] = arr[Math.min(idx, arr.length - 1)]?.id; changed(); refreshSide(); drawItems(); drawForm();
        } }, "Delete")));
      formPane.append(buildForm(v.fields, e, () => {
        const li = ul.querySelector(`[data-i="${arr.indexOf(e)}"]`);
        if (li) { li.querySelector(".item-title").textContent = v.title(e); li.querySelector(".item-sub").textContent = v.sub(e) || " "; }
      }));
    };
    search.oninput = drawItems;
    drawItems();
    drawForm();
    render.focusFirst = () => formPane.querySelector("input, textarea")?.focus();
  }

  function addItem(key, values = {}) {
    const v = VIEWS[key];
    const e = Object.assign({ id: uid() }, v.defaults(), values);
    data[v.path].unshift(e);
    selected[key] = e.id;
    changed();
    if (view !== key) view = key;
    refreshSide();
    render();
    setTimeout(() => render.focusFirst && render.focusFirst(), 30);
    return e;
  }

  /* --- form builder --- */
  function buildForm(fields, obj, onAny = () => {}) {
    const form = h("div", { class: "form" });
    const touch = () => { changed(); onAny(); };
    for (const f of fields) {
      if (f.sep) { form.append(h("div", { class: "sep" }, f.sep)); continue; }
      const id = "f-" + uid();
      const wrap = h("div", { class: "field" + (f.half ? " half" : "") });
      const label = h(["check"].includes(f.type) ? "div" : "label", { for: id, class: "label" }, f.type === "check" ? "" : f.label, f.req ? h("span", { class: "req" }, " *") : null);
      if (f.type !== "check") wrap.append(label);
      wrap.append(input(f, obj, id, touch));
      if (f.help) wrap.append(h("div", { class: "help" }, f.help));
      form.append(wrap);
    }
    return form;
  }

  function input(f, obj, id, touch) {
    const val = obj[f.k];
    switch (f.type) {
      case "text": case "email": case "url": case "number": case "month": {
        const el = h("input", { id, class: "input", type: f.type === "month" ? "text" : f.type, value: val ?? "", placeholder: f.placeholder || (f.type === "month" ? "YYYY-MM or YYYY" : f.type === "url" ? "https://" : "") });
        if (f.type === "month") el.pattern = "\\d{4}(-\\d{2})?";
        el.oninput = () => { obj[f.k] = f.type === "number" ? (el.value === "" ? "" : Number(el.value)) : el.value; touch(); };
        return el;
      }
      case "textarea": case "markdown": {
        const el = h("textarea", { id, rows: f.rows || 3, class: f.type === "markdown" || f.mono ? "md" : "" });
        el.value = val ?? "";
        el.oninput = () => { obj[f.k] = el.value; touch(); };
        if (f.type !== "markdown") return el;
        const imgBtn = h("button", { class: "btn ghost small", type: "button" }, "Insert image…");
        const file = h("input", { type: "file", accept: "image/*", hidden: true });
        imgBtn.onclick = () => file.click();
        file.onchange = async () => {
          if (!file.files[0]) return;
          try {
            const p = await upload(file.files[0]);
            const ins = `\n\n![Caption](${p})\n\n`;
            const at = el.selectionStart ?? el.value.length;
            el.value = el.value.slice(0, at) + ins + el.value.slice(at);
            obj[f.k] = el.value; touch();
          } catch (e) { toast(e.message); }
        };
        return h("div", { class: "rows" }, el, h("div", { class: "md-tools" }, imgBtn, file, h("span", { class: "help" }, "**bold**  *italic*  [link](https://…)  ## Heading  - list")));
      }
      case "select": {
        const opts = f.options.map((o) => (typeof o === "string" ? { v: o, l: o } : o));
        const el = h("select", { id }, opts.map((o) => h("option", { value: o.v, selected: (val ?? "") === o.v }, o.l)));
        if (val && !opts.some((o) => o.v === val)) el.prepend(h("option", { value: val, selected: true }, val));
        el.onchange = () => { obj[f.k] = el.value; touch(); };
        return el;
      }
      case "check": {
        const cb = h("input", { id, type: "checkbox", checked: !!val });
        cb.onchange = () => { obj[f.k] = cb.checked; touch(); };
        return h("label", { class: "check", for: id }, cb, f.label);
      }
      case "tags": {
        obj[f.k] = Array.isArray(val) ? val : [];
        const box = h("div", { class: "chips", id });
        const draw = () => {
          box.innerHTML = "";
          f.options.forEach((o) => {
            const on = obj[f.k].includes(o.v);
            box.append(h("button", { type: "button", class: "chip", "aria-pressed": String(on), onclick: () => {
              obj[f.k] = on ? obj[f.k].filter((x) => x !== o.v) : [...obj[f.k], o.v]; touch(); draw();
            } }, (on ? `${obj[f.k].indexOf(o.v) + 1}. ` : "") + o.l));
          });
        };
        draw();
        return box;
      }
      case "list": {
        obj[f.k] = Array.isArray(val) ? val : val ? String(val).split(",").map((s) => s.trim()).filter(Boolean) : [];
        const box = h("div", { class: "chip-input" });
        const inp = h("input", { id, placeholder: "Type and press Enter" });
        const draw = () => {
          box.innerHTML = "";
          obj[f.k].forEach((t, i) => box.append(h("span", { class: "chip" }, t, h("button", { class: "x", type: "button", "aria-label": "Remove " + t, onclick: () => { obj[f.k].splice(i, 1); touch(); draw(); } }, "✕"))));
          box.append(inp);
        };
        const commit = () => {
          inp.value.split(",").map((s) => s.trim()).filter(Boolean).forEach((s) => obj[f.k].push(s));
          inp.value = ""; touch(); draw(); inp.focus();
        };
        inp.onkeydown = (e) => {
          if (e.key === "Enter" || e.key === ",") { e.preventDefault(); if (inp.value.trim()) commit(); }
          else if (e.key === "Backspace" && !inp.value && obj[f.k].length) { obj[f.k].pop(); touch(); draw(); inp.focus(); }
        };
        inp.onblur = () => { if (inp.value.trim()) commit(); };
        box.onclick = (e) => { if (e.target === box) inp.focus(); };
        draw();
        return box;
      }
      case "pairs": {
        obj[f.k] = Array.isArray(val) ? val : [];
        const box = h("div", { class: "rows", id });
        const draw = () => {
          box.innerHTML = "";
          obj[f.k].forEach((p, i) => {
            const a = h("input", { class: "input", value: p.label || "", placeholder: "Label" });
            const b = h("input", { class: "input", value: p.value || "", placeholder: "Value" });
            a.oninput = () => { p.label = a.value; touch(); };
            b.oninput = () => { p.value = b.value; touch(); };
            box.append(h("div", { class: "row" }, a, b, h("button", { class: "icon-btn", type: "button", "aria-label": "Remove", onclick: () => { obj[f.k].splice(i, 1); touch(); draw(); } }, "✕")));
          });
          box.append(h("button", { class: "btn ghost small add-row", type: "button", onclick: () => { obj[f.k].push({ label: "", value: "" }); touch(); draw(); } }, "+ Add"));
        };
        draw();
        return box;
      }
      case "links": {
        obj[f.k] = val && typeof val === "object" ? val : {};
        const box = h("div", { class: "rows", id });
        const draw = () => {
          box.innerHTML = "";
          Object.entries(obj[f.k]).forEach(([key, url]) => {
            const keys = LINK_KEYS.includes(key) ? LINK_KEYS : [key, ...LINK_KEYS];
            const sel = h("select", {}, keys.map((k) => h("option", { value: k, selected: k === key }, k[0].toUpperCase() + k.slice(1))));
            const u = h("input", { class: "input", type: "url", value: url || "", placeholder: "https://" });
            sel.onchange = () => {
              if (obj[f.k][sel.value] !== undefined) { toast("That link type is already added"); sel.value = key; return; }
              const entries = Object.entries(obj[f.k]).map(([k, v]) => (k === key ? [sel.value, v] : [k, v]));
              obj[f.k] = Object.fromEntries(entries); touch(); draw();
            };
            u.oninput = () => { obj[f.k][key] = u.value; touch(); };
            box.append(h("div", { class: "row" }, sel, u, h("button", { class: "icon-btn", type: "button", "aria-label": "Remove link", onclick: () => { delete obj[f.k][key]; touch(); draw(); } }, "✕")));
          });
          const free = LINK_KEYS.find((k) => !(k in obj[f.k]));
          if (free) box.append(h("button", { class: "btn ghost small add-row", type: "button", onclick: () => { obj[f.k][free] = ""; touch(); draw(); box.querySelector(".row:last-of-type input")?.focus(); } }, "+ Add link"));
        };
        draw();
        return box;
      }
      case "image": case "file": {
        const isImg = f.type === "image";
        const box = h("div", { class: "file-box" });
        const fileIn = h("input", { type: "file", accept: f.accept || (isImg ? "image/*" : "*/*"), hidden: true });
        const path = h("input", { id, class: "input", value: val || "", placeholder: isImg ? "assets/uploads/photo.jpg or https://…" : "assets/uploads/file.pdf" });
        const thumb = isImg ? h("img", { alt: "" }) : null;
        const sync = () => { if (thumb) { thumb.src = obj[f.k] ? (/^https?:/.test(obj[f.k]) ? obj[f.k] : "/" + obj[f.k]) : ""; thumb.style.visibility = obj[f.k] ? "visible" : "hidden"; } };
        const doUpload = async (file) => {
          try { obj[f.k] = await upload(file); path.value = obj[f.k]; touch(); sync(); toast("Uploaded"); }
          catch (e) { toast(e.message, 4000); }
        };
        path.oninput = () => { obj[f.k] = path.value; touch(); sync(); };
        fileIn.onchange = () => fileIn.files[0] && doUpload(fileIn.files[0]);
        box.addEventListener("dragover", (e) => { e.preventDefault(); box.classList.add("drag"); });
        box.addEventListener("dragleave", () => box.classList.remove("drag"));
        box.addEventListener("drop", (e) => { e.preventDefault(); box.classList.remove("drag"); e.dataTransfer.files[0] && doUpload(e.dataTransfer.files[0]); });
        box.append(thumb || "", h("div", { class: "fb-main" }, path, h("div", { class: "fb-actions" },
          h("button", { class: "btn ghost small", type: "button", onclick: () => fileIn.click() }, "Upload…"),
          !isImg ? h("a", { class: "btn ghost small", href: "#", onclick: (e) => { e.preventDefault(); if (obj[f.k]) window.open("/" + obj[f.k]); } }, "Open") : null,
          h("button", { class: "btn danger small", type: "button", onclick: () => { obj[f.k] = ""; path.value = ""; touch(); sync(); } }, "Remove"),
          h("span", { class: "help" }, "or drop a file here"))), fileIn);
        sync();
        return box;
      }
    }
    return h("span", {}, "Unknown field");
  }

  /* ------------------------------------------------------------------ modal */
  const modal = $("#modal");
  function openModal(title, body, foot = []) {
    $("#modal-title").textContent = title;
    const mb = $("#modal-body"); mb.innerHTML = ""; mb.append(...[].concat(body));
    const mf = $("#modal-foot"); mf.innerHTML = ""; mf.append(...foot);
    modal.hidden = false;
    setTimeout(() => mb.querySelector("input")?.focus(), 20);
  }
  function closeModal() { modal.hidden = true; }
  modal.addEventListener("click", (e) => { if (e.target.closest("[data-close]")) closeModal(); });

  function lookupForm(placeholder, initial, onGo) {
    const inp = h("input", { class: "input", placeholder, value: initial || "" });
    const btn = h("button", { class: "btn", type: "button" }, "Look up");
    const out = h("div", {});
    const run = async () => {
      if (!inp.value.trim()) return;
      out.innerHTML = ""; out.append(h("span", { class: "spinner" }), " Fetching…");
      btn.disabled = true;
      try { await onGo(inp.value.trim(), out); }
      catch (e) { out.innerHTML = ""; out.append(h("p", { class: "err" }, e.message)); }
      btn.disabled = false;
    };
    btn.onclick = run;
    inp.onkeydown = (e) => { if (e.key === "Enter") run(); };
    return [h("div", { class: "inline" }, inp, btn), out];
  }

  /* --- GitHub --- */
  function importGithub() {
    const have = new Set(data.projects.map((p) => (p.github || "").toLowerCase()).filter(Boolean));
    data.projects.forEach((p) => { const m = /github\.com\/([^/]+\/[^/#?]+)/i.exec(p.links?.code || ""); if (m) have.add(m[1].toLowerCase().replace(/\.git$/, "")); });
    const toProject = (p) => { const { fork, updatedAt, ...rest } = p; return Object.assign(VIEWS.projects.defaults(), rest, { featured: false }); };
    openModal("Import from GitHub", [
      h("p", { class: "muted" }, "Paste a repository link to add one project, or your username to choose from all your public repositories."),
      ...lookupForm("github.com/you/repo  or  your-username", data.profile.githubUser, async (q, out) => {
        const r = await api("/api/github?q=" + encodeURIComponent(q));
        out.innerHTML = "";
        if (r.kind === "repo") {
          if (have.has(r.project.github.toLowerCase())) { out.append(h("p", { class: "err" }, "That repository is already in your projects.")); return; }
          closeModal(); addItem("projects", toProject(r.project)); toast("Project added. Review the details.");
          return;
        }
        if (!data.profile.githubUser) { data.profile.githubUser = r.user; changed(); }
        const list = h("ul", { class: "repo-list" });
        const boxes = [];
        r.projects.forEach((p) => {
          const dup = have.has(p.github.toLowerCase());
          const cb = h("input", { type: "checkbox", disabled: dup });
          boxes.push([cb, p]);
          list.append(h("li", { class: dup ? "disabled" : "" }, h("label", {}, cb, h("div", {},
            h("strong", {}, p.title), p.fork ? h("span", { class: "badge" }, " fork") : null,
            h("div", { class: "muted" }, p.summary || "No description"),
            h("div", { class: "rmeta" }, [`★ ${p.stars}`, p.stack[0], "updated " + p.updatedAt, dup ? "already added" : ""].filter(Boolean).join("  ·  "))))));
        });
        const addBtn = h("button", { class: "btn", type: "button", onclick: () => {
          const chosen = boxes.filter(([cb]) => cb.checked).map(([, p]) => p);
          if (!chosen.length) return toast("Tick at least one repository");
          chosen.reverse().forEach((p) => data.projects.unshift(Object.assign({ id: uid() }, toProject(p))));
          selected.projects = data.projects[0].id;
          closeModal(); changed(); go("projects"); toast(`Added ${chosen.length} project${chosen.length > 1 ? "s" : ""}`);
        } }, "Add selected");
        out.append(h("p", { class: "muted" }, `${r.projects.length} public repositories for ${r.user}. Tick the ones to add. You can edit them afterwards.`), list);
        $("#modal-foot").innerHTML = ""; $("#modal-foot").append(h("button", { class: "btn ghost", type: "button", "data-close": "" }, "Cancel"), addBtn);
      }),
    ]);
  }

  /* --- arXiv / DOI --- */
  function importPaper() {
    openModal("Add a publication", [
      h("p", { class: "muted" }, "Paste an arXiv link or ID (2401.01234) or a DOI (10.xxxx/…). Title, authors, venue, year, PDF link and BibTeX are filled in for you."),
      ...lookupForm("https://arxiv.org/abs/…  or  10.1038/…", "", async (q, out) => {
        const p = await api("/api/paper?q=" + encodeURIComponent(q));
        out.innerHTML = "";
        out.append(h("div", { class: "paper-card" }, h("strong", {}, p.title), h("div", { class: "muted" }, p.authors), h("div", {}, `${p.venue} · ${p.year} · ${p.type}`)));
        $("#modal-foot").innerHTML = "";
        $("#modal-foot").append(h("button", { class: "btn", type: "button", onclick: () => { closeModal(); addItem("publications", p); toast("Publication added"); } }, "Add publication"));
      }),
    ]);
  }

  /* --- any link (writing / events) --- */
  function importLink(key) {
    openModal(key === "writing" ? "Add writing from a link" : "Add an event from a link", [
      h("p", { class: "muted" }, "Paste the link. The title, date and description are read from the page. Check them afterwards."),
      ...lookupForm("https://…", "", async (url, out) => {
        const m = await api("/api/meta?url=" + encodeURIComponent(url));
        closeModal();
        if (key === "writing") addItem("writing", { title: m.title, url: m.url, venue: m.site, date: m.date, blurb: m.description.slice(0, 200) });
        else addItem("events", { title: m.title, url: m.url, org: m.site, date: m.date, desc: m.description.slice(0, 200) });
        toast("Added. Review the details.");
      }),
    ]);
  }

  /* ------------------------------------------------------------------ home */
  function renderHome(root) {
    const first = (data.profile.name || "").split(" ")[0];
    root.append(head(`Hello${first ? ", " + first : ""}.`, "This is where you keep your website up to date. Everything you change is saved automatically and shows up on the site straight away."));
    const pad = h("div", { class: "pad stack" });
    const cards = h("div", { class: "cards" });
    LIST_KEYS.forEach((k) => {
      const v = VIEWS[k], arr = data[v.path] || [];
      const samples = arr.filter(isPlaceholder).length;
      cards.append(h("button", { class: "stat-card", type: "button", onclick: () => go(k) },
        h("div", { class: "n" }, String(arr.length)), h("div", { class: "l" }, v.label),
        samples ? h("div", { class: "w" }, `${samples} with sample text`) : null));
    });
    const remaining = LIST_KEYS.reduce((n, k) => n + (data[VIEWS[k].path] || []).filter(isPlaceholder).length, 0) + (isPlaceholder(data.profile) ? 1 : 0);
    pad.append(
      remaining ? h("div", { class: "callout" }, h("strong", {}, `${remaining} item${remaining > 1 ? "s" : ""} still contain sample text. `), "They're marked with an orange dot in the sidebar. Replace or delete them as you go, then switch off the draft badge in Settings.") : null,
      h("div", { class: "card" }, h("h3", {}, "Quick add"), h("div", { class: "actions", style: "margin-top:10px" },
        h("button", { class: "btn ghost", type: "button", onclick: () => addItem("projects") }, "+ Project"),
        h("button", { class: "btn ghost", type: "button", onclick: importGithub }, "+ From GitHub"),
        h("button", { class: "btn ghost", type: "button", onclick: importPaper }, "+ Paper (arXiv / DOI)"),
        h("button", { class: "btn ghost", type: "button", onclick: () => addItem("events") }, "+ Event or talk"),
        h("button", { class: "btn ghost", type: "button", onclick: () => addItem("journey") }, "+ Program / education"),
        h("button", { class: "btn ghost", type: "button", onclick: () => go("inbox") }, "+ Quick note"))),
      cards,
      h("div", { class: "card" }, h("h3", {}, "Collecting things over time?"),
        h("p", {}, "Don't have the details yet? Drop files (CV, certificates, slides, photos) or quick notes into the ", h("a", { href: "#inbox", onclick: (e) => { e.preventDefault(); go("inbox"); } }, "Inbox"), ". When you're ready, ask Claude to “process my inbox” and everything gets sorted into the right sections.")));
    root.append(pad);
  }

  /* ------------------------------------------------------------------ inbox */
  async function renderInbox(root) {
    root.append(head("Inbox", "A holding area for anything you haven't sorted yet: notes, CVs, certificates, photos, slides, links. Nothing here appears on the website until it's processed."));
    const pad = h("div", { class: "pad stack" });
    root.append(pad);

    const note = h("textarea", { rows: 4, placeholder: "e.g. Hosted an ML workshop at Lagos Tech Hub on 12 March 2025, ~80 attendees. Slides: https://…" });
    const noteCard = h("div", { class: "card field" }, h("h3", {}, "Quick note"), note,
      h("div", { class: "actions" }, h("button", { class: "btn", type: "button", onclick: async () => {
        try { await post("/api/note", { text: note.value }); note.value = ""; toast("Added to inbox/notes.md"); loadFiles(); } catch (e) { toast(e.message); }
      } }, "Add to inbox")));
    const fileIn = h("input", { type: "file", multiple: true, hidden: true });
    const drop = h("div", { class: "dropzone" }, h("p", {}, h("strong", {}, "Drop files here"), " or ", h("a", { href: "#", onclick: (e) => { e.preventDefault(); fileIn.click(); } }, "choose files")), h("p", { class: "help" }, "CV, transcripts, certificates, photos, slides, posters, anything."), fileIn);
    const sendFiles = async (files) => {
      for (const f of files) { try { await upload(f, "inbox"); } catch (e) { toast(e.message); } }
      toast(`Added ${files.length} file${files.length > 1 ? "s" : ""} to the inbox`); loadFiles();
    };
    fileIn.onchange = () => sendFiles([...fileIn.files]);
    drop.addEventListener("dragover", (e) => { e.preventDefault(); drop.classList.add("drag"); });
    drop.addEventListener("dragleave", () => drop.classList.remove("drag"));
    drop.addEventListener("drop", (e) => { e.preventDefault(); drop.classList.remove("drag"); sendFiles([...e.dataTransfer.files]); });

    const listCard = h("div", { class: "card" });
    async function loadFiles() {
      listCard.innerHTML = "";
      const r = await api("/api/inbox");
      listCard.append(h("div", { class: "actions", style: "justify-content:space-between;align-items:center;margin-bottom:10px" },
        h("h3", { style: "margin:0" }, `In the inbox (${r.items.length})`),
        h("button", { class: "btn ghost small", type: "button", onclick: () => post("/api/open-inbox", {}).catch((e) => toast(e.message)) }, "Open folder")));
      if (!r.items.length) listCard.append(h("p", {}, "Empty. Notes and files you add will show up here."));
      else listCard.append(h("ul", { class: "file-list" }, r.items.map((it) => h("li", {}, h("span", {}, it.dir ? "📁 " + it.name : it.name), h("span", { class: "meta" }, `${fmtSize(it.size)} · ${it.modified.replace("T", " ")}`)))));
      if (r.processed) listCard.append(h("p", { class: "help", style: "margin-top:8px" }, `${r.processed} item(s) already processed (in inbox/processed).`));
    }
    pad.append(noteCard, drop, listCard,
      h("div", { class: "callout" }, h("strong", {}, "When you're ready: "), "open Claude in this website folder and say ", h("code", {}, "process my inbox"), ". Claude reads everything here, adds it to the right sections (projects, publications, events, education…), and moves the originals to ", h("code", {}, "inbox/processed"), "."));
    loadFiles().catch((e) => listCard.append(h("p", { class: "err" }, e.message)));
  }

  /* ------------------------------------------------------------------ publish */
  async function renderPublish(root) {
    root.append(head("Publish", "Put your latest changes on the live website."));
    const pad = h("div", { class: "pad stack" });
    root.append(pad);
    pad.append(h("p", {}, h("span", { class: "spinner" }), " Checking…"));
    let st;
    try { st = await api("/api/git"); } catch (e) { pad.innerHTML = ""; pad.append(h("p", { class: "err" }, e.message)); return; }
    pad.innerHTML = "";
    if (!st.repo) {
      pad.append(h("div", { class: "card" }, h("h3", {}, "Not connected to hosting yet"),
        h("p", {}, "Your site is ready to go online for free with GitHub Pages. This is a one-time setup."),
        h("p", { style: "margin-top:10px" }, "Open Claude in this website folder and say: ", h("code", {}, "set up GitHub Pages hosting for my site"), ". After that, this page gets a one-click Publish button.")),
        h("div", { class: "card" }, h("h3", {}, "Other free options"), h("p", {}, "Netlify, Vercel and Cloudflare Pages also work: drag and drop the website folder onto their dashboard. No build settings are needed. Move the ", h("code", {}, "inbox"), " folder out first, because it's private.")));
      return;
    }
    const log = h("div", { class: "log", hidden: true });
    const btn = h("button", { class: "btn", type: "button", disabled: !st.remote, onclick: async () => {
      if (saveState !== "saved") await save();
      btn.disabled = true; btn.textContent = "Publishing…";
      try { const r = await post("/api/publish", {}); log.hidden = false; log.textContent = r.log; toast(r.ok ? "Published. Your site updates within a minute or two." : "Publishing failed: see the log", 4000); }
      catch (e) { log.hidden = false; log.textContent = e.message; }
      btn.disabled = false; btn.textContent = "Publish now";
    } }, "Publish now");
    pad.append(h("div", { class: "card" },
      h("h3", {}, st.changes ? `${st.changes} unpublished change${st.changes > 1 ? "s" : ""}` : "Everything is published"),
      h("p", {}, st.remote ? `Publishing to ${st.remote} (${st.branch}).` : "This folder is a git repository, but no GitHub remote is set up."),
      st.last ? h("p", { class: "help" }, "Last published: " + st.last) : null,
      h("div", { class: "actions", style: "margin-top:12px" }, btn)), log);
  }

  /* ------------------------------------------------------------------ settings */
  async function renderSettings(root) {
    root.append(head("Settings & history", "Site-wide options, the share image, and automatic backups."));
    const pad = h("div", { class: "pad stack" });
    root.append(pad);
    data.meta = data.meta || {};
    pad.append(h("div", { class: "card" }, buildForm([
      { k: "draft", label: "Show the “draft · sample content” badge on the site", type: "check", help: "Turn this off once you've replaced the sample entries." },
      { k: "siteUrl", label: "Website address", type: "url", help: "Your live address, e.g. https://yourname.github.io. Used for link previews on LinkedIn, X and WhatsApp." },
    ], data.meta)));

    // Share image
    const cv = h("canvas", { class: "og", width: 1200, height: 630 });
    const genBtn = h("button", { class: "btn", type: "button" }, "Save as share image");
    pad.append(h("div", { class: "card stack" }, h("h3", {}, "Share image"),
      h("p", {}, "The picture shown when someone shares your link on LinkedIn, X, WhatsApp or Slack. It's generated from your name and description."),
      cv, h("div", { class: "actions" }, h("button", { class: "btn ghost", type: "button", onclick: () => drawOG(cv) }, "Regenerate pattern"), genBtn)));
    drawOG(cv);
    genBtn.onclick = () => cv.toBlob(async (b) => {
      try { await api("/api/upload?dest=og&name=og.png", { method: "POST", body: b }); toast("Share image saved"); } catch (e) { toast(e.message); }
    }, "image/png");

    // History
    const hist = h("div", { class: "card" }, h("h3", {}, "History"), h("p", {}, "A backup is saved automatically every 10 minutes while you edit (the last 60 are kept). Restore one if something goes wrong."));
    pad.append(hist);
    try {
      const list = await api("/api/backups");
      if (!list.length) hist.append(h("p", { class: "help", style: "margin-top:8px" }, "No backups yet."));
      else hist.append(h("ul", { class: "file-list", style: "margin-top:10px" }, list.slice(0, 25).map((b) => {
        const m = /content-(\d{4})(\d{2})(\d{2})-(\d{2})(\d{2})/.exec(b.name);
        const when = m ? new Date(+m[1], m[2] - 1, +m[3], +m[4], +m[5]).toLocaleString([], { dateStyle: "medium", timeStyle: "short" }) : b.name;
        return h("li", {}, h("span", {}, when), h("span", { class: "meta" }, fmtSize(b.size)),
          h("button", { class: "btn ghost small", type: "button", onclick: async () => {
            if (!confirm(`Restore the version from ${when}?\n\nYour current content is backed up first.`)) return;
            try { await post("/api/restore?name=" + encodeURIComponent(b.name), {}); data = await api("/api/content"); toast("Restored"); go("home"); reloadPreview(); } catch (e) { toast(e.message); }
          } }, "Restore"));
      })));
    } catch (e) { hist.append(h("p", { class: "err" }, e.message)); }
  }

  async function drawOG(c) {
    try { await Promise.all([document.fonts.load("300 96px Newsreader"), document.fonts.load("400 28px Geist"), document.fonts.load("400 20px 'Geist Mono'")]); } catch { /* fonts optional */ }
    const x = c.getContext("2d"), W = 1200, H = 630;
    x.fillStyle = "#0b0c0e"; x.fillRect(0, 0, W, H);
    const pts = Array.from({ length: 70 }, () => [520 + Math.random() * 680, Math.random() * H]);
    x.strokeStyle = "rgba(232,230,225,0.10)"; x.lineWidth = 1.2;
    pts.forEach((p) => {
      pts.map((q) => [q, (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2]).sort((a, b) => a[1] - b[1]).slice(1, 4)
        .forEach(([q]) => { x.beginPath(); x.moveTo(p[0], p[1]); x.lineTo(q[0], q[1]); x.stroke(); });
    });
    pts.forEach((p, i) => {
      const hot = i % 9 === 0;
      x.fillStyle = hot ? "#ff6a3d" : "rgba(232,230,225,0.45)";
      x.beginPath(); x.arc(p[0], p[1], hot ? 5 : 2.6, 0, 7); x.fill();
      if (hot) { x.strokeStyle = "rgba(255,106,61,0.35)"; x.beginPath(); x.arc(p[0], p[1], 16, 0, 7); x.stroke(); x.strokeStyle = "rgba(232,230,225,0.10)"; }
    });
    const g = x.createLinearGradient(0, 0, 760, 0); g.addColorStop(0, "#0b0c0e"); g.addColorStop(0.7, "rgba(11,12,14,0.85)"); g.addColorStop(1, "rgba(11,12,14,0)");
    x.fillStyle = g; x.fillRect(0, 0, 760, H);
    const p = data.profile;
    x.fillStyle = "#8f9298"; x.font = "400 20px 'Geist Mono', monospace";
    x.fillText((p.location || "").toUpperCase(), 80, 120);
    x.fillStyle = "#e8e6e1"; x.font = "300 92px Newsreader, Georgia, serif";
    const words = (p.name || "").split(" "); let line = "", y = 300;
    words.forEach((w) => { const t = line ? line + " " + w : w; if (x.measureText(t).width > 640 && line) { x.fillText(line, 76, y); line = w; y += 92; } else line = t; });
    x.fillText(line, 76, y);
    x.fillStyle = "#c9c7c1"; x.font = "400 28px Geist, sans-serif";
    x.fillText(p.role || "", 80, y + 70);
    x.fillStyle = "#ff6a3d"; x.fillRect(80, 540, 36, 3);
    x.fillStyle = "#8f9298"; x.font = "400 20px 'Geist Mono', monospace";
    x.fillText((data.meta.siteUrl || "").replace(/^https?:\/\//, ""), 132, 548);
  }

  /* ------------------------------------------------------------------ boot */
  (async () => {
    try {
      data = await api("/api/content");
    } catch (e) {
      document.body.innerHTML = `<div style="padding:40px;font-family:sans-serif"><h1>Studio isn't running</h1><p>Start it with <code>python tools/studio.py</code> (or double-click <b>Studio.cmd</b>), then open the address it prints.</p><p style="color:#c0392b">${e.message}</p></div>`;
      return;
    }
    data.meta = data.meta || {};
    LIST_KEYS.forEach((k) => (data[VIEWS[k].path] = data[VIEWS[k].path] || []));
    setSave("saved", "All changes saved");
    const initial = location.hash.slice(1);
    go(VIEWS[initial] || ["home", "inbox", "publish", "settings"].includes(initial) ? initial : "home");
  })();
})();
