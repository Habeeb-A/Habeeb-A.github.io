/* Shared helpers for every page: data access, formatting, a tiny markdown renderer, icons, theme. */
window.Core = (() => {
  const S = window.SITE || {};
  S.profile = S.profile || {};
  S.meta = S.meta || {};

  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const isReal = (u) => !!u && String(u).trim() !== "#" && String(u).trim() !== "";
  const safeUrl = (u) => {
    u = String(u || "").trim();
    return /^\s*(javascript|data|vbscript):/i.test(u) ? "#" : u;
  };
  const ext = (u) => (isReal(u) && /^https?:/i.test(u) ? ' target="_blank" rel="noopener"' : "");
  const visible = (arr) => (Array.isArray(arr) ? arr.filter((x) => x && !x.hidden) : []);
  const slugify = (s) => String(s || "").toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);
  const projectSlug = (p) => p.slug || slugify(p.title);
  const cvUrl = isReal(S.profile.cv) && S.meta.cvAvailable !== false ? S.profile.cv : "";
  const photoUrl = isReal(S.profile.photo) && S.meta.photoAvailable !== false ? S.profile.photo : "";

  const TAGS = {
    ml: { label: "Machine learning", short: "ML" },
    robo: { label: "Robotics", short: "Robotics" },
    neuro: { label: "Computational neuroscience", short: "Neuroscience" },
  };

  /* dates: "2025", "2025-03", "2025-03-14" */
  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const dateKey = (s) => {
    const m = /^(\d{4})(?:-(\d{1,2}))?/.exec(String(s || ""));
    return m ? +m[1] * 100 + (m[2] ? +m[2] : 0) : 0;
  };
  const fmtMonth = (s) => {
    const m = /^(\d{4})(?:-(\d{1,2}))?/.exec(String(s || ""));
    if (!m) return esc(s || "");
    return m[2] ? `${MONTHS[+m[2] - 1]} ${m[1]}` : m[1];
  };
  const period = (start, end) => {
    const ongoing = /^(now|present|current|ongoing)$/i.test(end || "");
    if (!start) {
      if (ongoing) return "Current";
      if (!end) return "";
      const d = new Date();
      return (dateKey(end) > d.getFullYear() * 100 + d.getMonth() + 1 ? "Expected " : "") + fmtMonth(end);
    }
    if (!end) return fmtMonth(start);
    if (/^(now|present|current|ongoing)$/i.test(end)) return `${fmtMonth(start)} – now`;
    return `${fmtMonth(start)} – ${fmtMonth(end)}`;
  };
  const byDateDesc = (key) => (a, b) => dateKey(b[key]) - dateKey(a[key]);

  /* markdown-lite: escapes everything first, then applies a small set of rules */
  const inline = (s) =>
    esc(s)
      .replace(/`([^`]+)`/g, "<code>$1</code>")
      .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
      .replace(/(^|[^*])\*([^*\s][^*]*)\*/g, "$1<em>$2</em>")
      .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, t, u) => {
        const url = safeUrl(u.replace(/&amp;/g, "&"));
        return `<a href="${esc(url)}"${ext(url)}>${t}</a>`;
      });
  const md = (src) => {
    const blocks = String(src || "").replace(/\r/g, "").split(/\n{2,}/);
    return blocks.map((b) => {
      b = b.trim();
      if (!b) return "";
      let m;
      if ((m = /^(#{2,4})\s+(.*)$/.exec(b))) { const l = Math.min(4, m[1].length + 0); return `<h${l}>${inline(m[2])}</h${l}>`; }
      if ((m = /^!\[([^\]]*)\]\(([^)\s]+)\)$/.exec(b))) return `<figure><img src="${esc(safeUrl(m[2]))}" alt="${esc(m[1])}" loading="lazy">${m[1] ? `<figcaption>${inline(m[1])}</figcaption>` : ""}</figure>`;
      if (/^[-*] /.test(b)) return "<ul>" + b.split(/\n/).map((l) => `<li>${inline(l.replace(/^[-*]\s+/, ""))}</li>`).join("") + "</ul>";
      if (/^\d+\. /.test(b)) return "<ol>" + b.split(/\n/).map((l) => `<li>${inline(l.replace(/^\d+\.\s+/, ""))}</li>`).join("") + "</ol>";
      if (/^> /.test(b)) return `<blockquote>${inline(b.replace(/^> ?/gm, ""))}</blockquote>`;
      return `<p>${inline(b).replace(/\n/g, "<br>")}</p>`;
    }).join("\n");
  };
  const paragraphs = (src) => String(src || "").split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);

  /* highlight the site owner in an author list, matched by surname */
  const markAuthors = (authors) => {
    const name = (S.profile.authorName || S.profile.name || "").trim();
    const surname = name.split(/[\s.]+/).filter(Boolean).pop();
    return String(authors || "").split(/,\s*|\s+and\s+/).map((a) => {
      const e = esc(a.trim());
      return surname && new RegExp(`\\b${surname.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i").test(a) ? `<span class="me">${e}</span>` : e;
    }).join(", ");
  };

  const ICON = {
    github: '<svg class="fill" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 .3a12 12 0 0 0-3.8 23.4c.6.1.8-.3.8-.6v-2c-3.3.7-4-1.6-4-1.6-.6-1.4-1.4-1.8-1.4-1.8-1-.7.1-.7.1-.7 1.2.1 1.8 1.2 1.8 1.2 1 1.8 2.8 1.3 3.5 1 0-.8.4-1.3.7-1.6-2.7-.3-5.5-1.3-5.5-5.9 0-1.3.5-2.4 1.2-3.2 0-.3-.5-1.5.1-3.2 0 0 1-.3 3.3 1.2a11.5 11.5 0 0 1 6 0C17.3 4.7 18.3 5 18.3 5c.7 1.7.2 2.9.1 3.2.8.8 1.2 1.9 1.2 3.2 0 4.6-2.8 5.6-5.5 5.9.4.4.8 1.1.8 2.2v3.3c0 .3.2.7.8.6A12 12 0 0 0 12 .3"/></svg>',
    linkedin: '<svg class="fill" viewBox="0 0 24 24" aria-hidden="true"><path d="M20.45 20.45h-3.56v-5.57c0-1.33-.02-3.04-1.85-3.04-1.85 0-2.14 1.45-2.14 2.94v5.67H9.35V9h3.41v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28zM5.34 7.43a2.06 2.06 0 1 1 0-4.13 2.06 2.06 0 0 1 0 4.13zM7.12 20.45H3.56V9h3.56v11.45zM22.22 0H1.77C.79 0 0 .77 0 1.73v20.54C0 23.23.79 24 1.77 24h20.45c.98 0 1.78-.77 1.78-1.73V1.73C24 .77 23.2 0 22.22 0z"/></svg>',
    scholar: '<svg class="fill" viewBox="0 0 24 24" aria-hidden="true"><path d="M5.24 13.77 0 9.5 12 0l12 9.5-5.24 4.27A7.5 7.5 0 0 0 12 9.5a7.5 7.5 0 0 0-6.76 4.27zM12 10a7 7 0 1 0 0 14 7 7 0 0 0 0-14z"/></svg>',
    orcid: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M8.5 10v7M8.5 7v.01M12 17v-7h2.2a3.5 3.5 0 0 1 0 7H12z"/></svg>',
    x: '<svg class="fill" viewBox="0 0 24 24" aria-hidden="true"><path d="M18.9 1.15h3.68l-8.04 9.19L24 22.85h-7.4l-5.8-7.58-6.64 7.58H.47l8.6-9.83L0 1.15h7.59l5.24 6.93zM17.6 20.64h2.04L6.48 3.24H4.3z"/></svg>',
    researchgate: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M8 16V8h3a2 2 0 0 1 0 4H8m3 0 3 4"/></svg>',
    medium: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5h14v14H5zM9 9h6M9 12h6M9 15h4"/></svg>',
    youtube: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2.5" y="5" width="19" height="14" rx="4"/><path d="m10 9 5 3-5 3z"/></svg>',
    mail: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg>',
    link: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 14a4 4 0 0 0 5.66 0l3-3a4 4 0 0 0-5.66-5.66l-1 1M14 10a4 4 0 0 0-5.66 0l-3 3a4 4 0 0 0 5.66 5.66l1-1"/></svg>',
    arrow: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 17 7M8 7h9v9"/></svg>',
    down: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M6 13l6 6 6-6"/></svg>',
    search: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4 4"/></svg>',
    hash: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 9h14M5 15h14M10 4 8 20M16 4l-2 16"/></svg>',
    doc: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8z"/><path d="M14 3v5h5"/></svg>',
    copy: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/></svg>',
    sun: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2"/></svg>',
  };
  const LINK_LABEL = { code: "Code", demo: "Demo", paper: "Paper", pdf: "PDF", arxiv: "arXiv", video: "Video", slides: "Slides", poster: "Poster", website: "Website", project: "Project page", data: "Data" };
  const linkList = (links = {}, cls = "lnk") =>
    Object.entries(links || {}).filter(([, u]) => isReal(u)).map(([k, u]) => `<a class="${cls}" href="${esc(safeUrl(u))}"${ext(u)}>${esc(LINK_LABEL[k] || k)}</a>`).join("");

  /* theme */
  const setTheme = (t) => {
    document.documentElement.setAttribute("data-theme", t);
    try { localStorage.setItem("theme", t); } catch { /* private mode */ }
    const m = document.querySelector('meta[name="theme-color"]');
    if (m) m.content = t === "dark" ? "#0b0c0e" : "#f3f1ec";
    document.dispatchEvent(new Event("themechange"));
  };
  const toggleTheme = () => setTheme(document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark");

  /* toast + clipboard */
  const toast = (msg) => {
    let t = document.getElementById("toast");
    if (!t) { t = document.createElement("div"); t.id = "toast"; t.className = "toast"; t.setAttribute("role", "status"); document.body.appendChild(t); }
    t.textContent = msg; t.classList.add("show");
    clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove("show"), 1800);
  };
  const copy = (text, msg) => navigator.clipboard?.writeText(text).then(() => toast(msg), () => toast("Couldn't copy"));

  const draftBadge = () => {
    if (!S.meta.draft || /[?&]studio=1/.test(location.search)) return;
    try { if (sessionStorage.getItem("hideDraft")) return; } catch { /* ignore */ }
    const d = document.createElement("div");
    d.className = "draft-pill";
    d.innerHTML = `<span>Draft · sample content</span><button type="button" aria-label="Dismiss">×</button>`;
    d.querySelector("button").onclick = () => { d.remove(); try { sessionStorage.setItem("hideDraft", 1); } catch { /* ignore */ } };
    document.body.appendChild(d);
  };

  return { S, cvUrl, photoUrl, esc, isReal, safeUrl, ext, visible, slugify, projectSlug, TAGS, dateKey, fmtMonth, period, byDateDesc, inline, md, paragraphs, markAuthors, ICON, LINK_LABEL, linkList, setTheme, toggleTheme, toast, copy, draftBadge };
})();
