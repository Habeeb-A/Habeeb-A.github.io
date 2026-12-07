/* Home page: renders data/content.js into the page. Sections with no entries are left out. */
(() => {
  const C = window.Core, S = C.S, P = S.profile;
  const { esc, isReal, safeUrl, ext, visible, ICON, TAGS } = C;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const studio = /[?&]studio=1/.test(location.search);
  const plural = (n, one, many = one + "s") => `${n} ${n === 1 ? one : many}`;
  const pageFor = (p) => (p.body && p.body.trim() ? `project.html?p=${encodeURIComponent(C.projectSlug(p))}` : "");
  const firstLink = (links = {}) => ["demo", "website", "code", "paper", "pdf", "arxiv", "video"].map((k) => links[k]).find(isReal) || "";

  function section(id, body, count = "", extraHead = "") {
    const el = document.getElementById(id);
    if (!body) { el.innerHTML = ""; return; }
    el.innerHTML = `<div class="wrap"><div class="sec-grid">
      <header class="sec-head"><h2>${esc(el.dataset.label)}</h2>${count ? `<span class="count mono">${count}</span>` : ""}${extraHead}</header>
      <div class="sec-body">${body}</div></div></div>`;
  }

  /* ------------------------------------------------------------ basics */
  $$("[data-name]").forEach((el) => (el.textContent = P.name || ""));
  $$("[data-year]").forEach((el) => (el.textContent = new Date().getFullYear()));
  if (S.meta.updated) {
    const d = new Date(S.meta.updated + "T12:00:00");
    $$("[data-updated]").forEach((el) => (el.textContent = "Updated " + d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })));
  }

  /* ------------------------------------------------------------ hero */
  const status = $("[data-status]");
  P.status ? (status.textContent = P.status) : status.remove();
  $("[data-headline]").innerHTML = C.inline(P.headline || "");
  const projects = visible(S.projects);
  const links = visible(S.links);
  const heroLinks = [];
  heroLinks.push(`<li><a class="down" href="#${projects.length ? "projects" : "research"}">Selected work ${ICON.down}</a></li>`);
  if (C.cvUrl) heroLinks.push(`<li><a href="${esc(C.cvUrl)}" target="_blank" rel="noopener">CV ${ICON.arrow}</a></li>`);
  if (P.email) heroLinks.push(`<li><a href="mailto:${esc(P.email)}">Email ${ICON.arrow}</a></li>`);
  const top3 = links.slice(0, 3);
  if (top3.length) heroLinks.push(`<li class="sep" aria-hidden="true"></li>` + top3.map((l) => `<li><a class="muted" href="${esc(safeUrl(l.url))}"${ext(l.url)}>${esc(l.label)}</a></li>`).join(""));
  $("[data-hero-links]").innerHTML = heroLinks.join("");

  /* ------------------------------------------------------------ about */
  {
    const paras = C.paragraphs(P.about);
    const facts = [...(P.facts || []).filter((f) => f.label && f.value)];
    if (P.location) facts.unshift({ label: "Based in", value: P.location });
    const tz = P.timezone;
    if (tz) facts.splice(1, 0, { label: "Local time", value: "", clock: true });
    const now = visible(S.now);
    const portrait = C.photoUrl ? `<div class="portrait"><img src="${esc(safeUrl(C.photoUrl))}" alt="Portrait of ${esc(P.name)}" loading="lazy"></div>` : "";
    const body = (paras.length ? `<p class="about-lede rv">${C.inline(paras[0])}</p>
      <div class="about-cols rv"><div class="prose">${paras.slice(1).map((p) => `<p>${C.inline(p)}</p>`).join("")}</div>
      ${facts.length ? `<dl class="facts">${facts.map((f) => `<div><dt>${esc(f.label)}</dt><dd${f.clock ? " data-clock" : ""}>${esc(f.value)}</dd></div>`).join("")}</dl>` : ""}</div>` : "")
      + (now.length ? `<div class="now rv"><h3 class="sub">Currently</h3><div class="now-list">${now.map((n) => {
        const what = `${esc(n.role)}${n.org ? ` <span>· ${esc(n.org)}</span>` : ""}`;
        return `<div class="now-item"><span class="when mono">${esc(n.period || "")}</span><span class="what">${isReal(n.url) ? `<a class="u" href="${esc(safeUrl(n.url))}"${ext(n.url)}>${what}</a>` : what}</span><span class="desc">${esc(n.desc || "")}</span></div>`;
      }).join("")}</div></div>` : "");
    section("about", body.trim() ? body : "", "", portrait);
    if (tz) {
      const tick = () => {
        try {
          const t = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: tz, timeZoneName: "short" }).format(new Date());
          $$("[data-clock]").forEach((el) => (el.textContent = t));
        } catch { /* invalid tz */ }
      };
      tick(); setInterval(tick, 30000);
    }
  }

  /* ------------------------------------------------------------ news */
  {
    const items = visible(S.news).filter((n) => n.text).sort(C.byDateDesc("date"));
    const LIMIT = 6;
    const rows = items.map((n, i) => `<li class="news-item${i >= LIMIT ? " extra" : ""}"${i >= LIMIT ? " hidden" : ""}>
        <span class="d mono">${C.fmtMonth(n.date)}</span>
        <p>${C.inline(n.text)}${isReal(n.url) ? ` <a class="u more" href="${esc(safeUrl(n.url))}"${ext(n.url)}>More ↗</a>` : ""}</p></li>`).join("");
    const body = items.length ? `<ol class="news rv">${rows}</ol>${items.length > LIMIT ? `<button class="lnk ev-more" type="button" data-news-more>Older news (${items.length - LIMIT})</button>` : ""}` : "";
    section("news", body, items.length ? `Latest ${C.fmtMonth(items[0].date)}` : "");
    $("[data-news-more]")?.addEventListener("click", (e) => { $$("#news .extra").forEach((r) => (r.hidden = false)); e.currentTarget.remove(); });
  }

  /* ------------------------------------------------------------ research */
  {
    const items = visible(S.research);
    const CAP = {
      ml: "Momentum gradient descent on a non-convex loss surface; three runs from random starts.",
      robo: "A two-link arm solving inverse kinematics in closed form. Hover to give it a target.",
      neuro: "Spike raster of 22 simulated units locked to a ~1 Hz rhythm, with the population rate below.",
    };
    const body = items.map((r, i) => `
      <article class="field rv" style="--c: var(--${esc(r.key)})">
        <div>
          <span class="field-num">${String(i + 1).padStart(2, "0")}</span>
          <h3>${esc(r.title)}</h3>
          <p>${esc(r.blurb)}</p>
          ${(r.keywords || []).length ? `<p class="kw">${r.keywords.map(esc).join(" / ")}</p>` : ""}
        </div>
        <figure>
          <div class="fig-frame"><canvas data-viz="${esc(r.key)}" role="img" aria-label="${esc(CAP[r.key] || r.title)}"></canvas></div>
          <figcaption><b>Fig. 2${"abcdefgh"[i] || ""}</b>${esc(CAP[r.key] || "")}</figcaption>
        </figure>
      </article>`).join("");
    section("research", body, items.length ? plural(items.length, "field") : "");
    $$("[data-viz]").forEach((c) => TAGS[c.dataset.viz] && window.Viz.mount(c, c.dataset.viz));
  }

  /* ------------------------------------------------------------ projects */
  {
    let featured = projects.filter((p) => p.featured);
    if (!featured.length) featured = projects.slice(0, Math.min(3, projects.length));
    const rest = projects.filter((p) => !featured.includes(p));
    const tagsOf = (p) => (p.tags || []).filter((t) => TAGS[t]);
    const tagHtml = (p) => tagsOf(p).map((t) => `<span><i class="tagdot t-${t}"></i>${esc(TAGS[t].label)}</span>`).join("");
    const work = featured.map((p) => {
      const page = pageFor(p), href = page || firstLink(p.links);
      const media = p.image ? `<img src="${esc(safeUrl(p.image))}" alt="" loading="lazy">` : window.Viz.thumb(p);
      const mediaEl = href ? `<a class="work-media" href="${esc(safeUrl(href))}"${page ? "" : ext(href)} tabindex="-1" aria-hidden="true">${media}</a>` : `<div class="work-media">${media}</div>`;
      return `<article class="work rv" data-tags="${esc(tagsOf(p).join(" "))}">
        ${mediaEl}
        <div class="work-text">
          <div class="work-meta mono"><span>${esc(p.year || "")}</span>${tagHtml(p)}</div>
          <h3>${href ? `<a href="${esc(safeUrl(href))}"${page ? "" : ext(href)}>${esc(p.title)}</a>` : esc(p.title)}</h3>
          ${p.summary ? `<p>${esc(p.summary)}</p>` : ""}
          <div class="lnk-row">${page ? `<a class="more" href="${esc(page)}">Read the case study →</a>` : ""}${C.linkList(p.links)}</div>
        </div>
      </article>`;
    }).join("");
    const archive = rest.length ? `<div class="archive rv"><h3 class="sub">${featured.length ? "More projects" : "Projects"}</h3>
      <div class="arch-row head"><span>Year</span><span>Project</span><span>Field</span><span>Links</span></div>
      ${rest.map((p) => {
        const page = pageFor(p);
        return `<div class="arch-row" data-tags="${esc(tagsOf(p).join(" "))}">
          <span class="yr mono">${esc(p.year || "")}</span>
          <span class="ttl">${page ? `<a class="u" href="${esc(page)}">${esc(p.title)}</a>` : esc(p.title)}${p.summary ? `<small>${esc(p.summary)}</small>` : ""}</span>
          <span class="fld">${tagsOf(p).map((t) => `<i class="tagdot t-${t}"></i>${esc(TAGS[t].short)}`).join("&ensp;")}</span>
          <span class="lnk-row">${C.linkList(p.links)}</span>
        </div>`;
      }).join("")}</div>` : "";
    const used = Object.keys(TAGS).filter((t) => projects.some((p) => tagsOf(p).includes(t)));
    const filters = projects.length > 4 && used.length > 1
      ? `<div class="filters" role="toolbar" aria-label="Filter projects" data-filter="projects"><button class="filter" type="button" data-v="all" aria-pressed="true">All<sup>${projects.length}</sup></button>${used.map((t) => `<button class="filter" type="button" data-v="${t}" aria-pressed="false">${esc(TAGS[t].label)}<sup>${projects.filter((p) => tagsOf(p).includes(t)).length}</sup></button>`).join("")}</div>`
      : "";
    section("projects", projects.length ? filters + work + archive : "", projects.length ? plural(projects.length, "project") : "");
    $('[data-filter="projects"]')?.addEventListener("click", (e) => {
      const b = e.target.closest(".filter"); if (!b) return;
      $$('[data-filter="projects"] .filter').forEach((x) => x.setAttribute("aria-pressed", x === b));
      $$("#projects [data-tags]").forEach((el) => el.classList.toggle("hide", b.dataset.v !== "all" && !el.dataset.tags.split(" ").includes(b.dataset.v)));
    });
  }

  /* ------------------------------------------------------------ publications */
  {
    const pubs = visible(S.publications);
    const years = [...new Set(pubs.map((p) => +p.year || 0))].sort((a, b) => b - a);
    const types = [...new Set(pubs.map((p) => p.type).filter(Boolean))];
    const scholar = visible(S.links).find((l) => l.icon === "scholar");
    const filters = types.length > 1 ? `<div class="filters" role="toolbar" aria-label="Filter publications" data-filter="pubs"><button class="filter" type="button" data-v="all" aria-pressed="true">All<sup>${pubs.length}</sup></button>${types.map((t) => `<button class="filter" type="button" data-v="${esc(t)}" aria-pressed="false">${esc(t)}<sup>${pubs.filter((p) => p.type === t).length}</sup></button>`).join("")}</div>` : "";
    const body = years.map((y) => `<div class="pub-group rv"><span class="yr mono">${y || "—"}</span><div>${
      pubs.filter((p) => (+p.year || 0) === y).sort((a, b) => (b.selected ? 1 : 0) - (a.selected ? 1 : 0)).map((p) => {
        const main = ["pdf", "paper", "arxiv", "project"].map((k) => p.links?.[k]).find(isReal);
        return `<article class="pub" data-type="${esc(p.type || "")}">
          <h3>${main ? `<a href="${esc(safeUrl(main))}"${ext(main)}>${esc(p.title)}</a>` : esc(p.title)}${p.selected ? `<span class="star" title="Selected">★</span>` : ""}${p.status ? `<span class="pub-status mono">${esc(p.status)}</span>` : ""}</h3>
          <div class="authors">${C.markAuthors(p.authors)}</div>
          <div class="venue">${esc(p.venue || "")}${p.type ? `<span class="type">${esc(p.type)}</span>` : ""}</div>
          <div class="lnk-row">${C.linkList(p.links)}${p.bibtex ? `<button class="lnk" type="button" data-bib>BibTeX</button>` : ""}</div>
          ${p.bibtex ? `<div class="bib"><pre>${esc(p.bibtex)}</pre><button class="lnk" type="button" data-copy>Copy</button></div>` : ""}
        </article>`;
      }).join("")}</div></div>`).join("");
    section("publications", pubs.length ? filters + body + (scholar ? `<p class="mono" style="margin-top:20px"><a class="u" href="${esc(safeUrl(scholar.url))}"${ext(scholar.url)}>Full list on Google Scholar ↗</a></p>` : "") : "", pubs.length ? plural(pubs.length, "paper") : "");
    $("#publications")?.addEventListener("click", (e) => {
      const b = e.target.closest("[data-bib]"); if (b) b.closest(".pub").querySelector(".bib").classList.toggle("open");
      const c = e.target.closest("[data-copy]"); if (c) C.copy(c.closest(".bib").querySelector("pre").textContent, "BibTeX copied");
      const f = e.target.closest('[data-filter="pubs"] .filter');
      if (f) {
        $$('[data-filter="pubs"] .filter').forEach((x) => x.setAttribute("aria-pressed", x === f));
        $$("#publications .pub").forEach((el) => el.classList.toggle("hide", f.dataset.v !== "all" && el.dataset.type !== f.dataset.v));
        $$("#publications .pub-group").forEach((g) => (g.style.display = $$(".pub:not(.hide)", g).length ? "" : "none"));
      }
    });
  }

  /* ------------------------------------------------------------ writing */
  {
    const items = visible(S.writing).sort(C.byDateDesc("date"));
    const body = items.length ? `<div class="list">${items.map((w) => {
      const inner = `<span class="d mono">${C.fmtMonth(w.date)}</span><div><h3>${esc(w.title)}</h3>${w.blurb ? `<p>${esc(w.blurb)}</p>` : ""}</div><span class="v mono">${esc(w.venue || "")}${isReal(w.url) ? " ↗" : ""}</span>`;
      return isReal(w.url) ? `<a class="w-row rv" href="${esc(safeUrl(w.url))}"${ext(w.url)}>${inner}</a>` : `<div class="w-row rv">${inner}</div>`;
    }).join("")}</div>` : "";
    section("writing", body, items.length ? plural(items.length, "piece") : "");
  }

  /* ------------------------------------------------------------ experience */
  {
    const GROUPS = [["Research", "Research"], ["Community", "Community & leadership"], ["Work", "Work"], ["Education", "Education"], ["Teaching", "Teaching & facilitation"], ["Program", "Programs, schools & fellowships"], ["Award", "Awards & honours"]];
    const extras = (j) => [
      j.grade && `<span class="hl">${esc(j.grade)}</span>`,
      j.thesis && `<span><i>Thesis</i> ${esc(j.thesis)}</span>`,
      j.advisors && `<span><i>Supervised by</i> ${esc(j.advisors)}</span>`,
    ].filter(Boolean);
    const items = visible(S.journey);
    const key = (j) => (/^(now|present|current|ongoing)$/i.test(j.end || "") ? 99999999 : C.dateKey(j.end || j.start));
    const known = GROUPS.map((g) => g[0]);
    const groups = [...GROUPS, ...[...new Set(items.map((j) => j.kind).filter((k) => k && !known.includes(k)))].map((k) => [k, k])];
    const body = groups.map(([k, label]) => {
      const list = items.filter((j) => (j.kind || "Program") === k).sort((a, b) => key(b) - key(a) || C.dateKey(b.start) - C.dateKey(a.start));
      if (!list.length) return "";
      return `<div class="cv-group rv"><h3 class="sub">${esc(label)}</h3>${list.map((j) => `
        <div class="cv-row"><span class="when mono">${C.period(j.start, j.end) || esc(j.period || "")}</span>
          <div><h3>${isReal(j.url) ? `<a href="${esc(safeUrl(j.url))}"${ext(j.url)}>${esc(j.title)} ↗</a>` : esc(j.title)}</h3>
          <div class="org">${esc(j.org || "")}${j.place ? ` <span>· ${esc(j.place)}</span>` : ""}</div>
          ${extras(j).length ? `<div class="cv-extra">${extras(j).join("")}</div>` : ""}
          ${j.desc ? `<p>${esc(j.desc)}</p>` : ""}</div></div>`).join("")}</div>`;
    }).join("");
    section("journey", body, "");
  }

  /* ------------------------------------------------------------ events */
  {
    const items = visible(S.events).sort(C.byDateDesc("date"));
    const n = (roles) => items.filter((e) => roles.includes(e.role)).length;
    const parts0 = items.some((e) => !["Participant", "Attended"].includes(e.role));
    const parts = [
      [n(["Hosted", "Organised", "Organized"]), (k) => `hosted or organised <em>${plural(k, "event")}</em>`],
      [n(["Workshop"]), (k) => `led <em>${plural(k, "workshop")}</em>`],
      [n(["Lecture"]), (k) => `taught <em>${plural(k, "guest lecture")}</em>`],
      [n(["Talk", "Speaker", "Panel"]), (k) => `given <em>${plural(k, "talk")}</em>`],
      [n(["Poster"]), (k) => `presented <em>${plural(k, "paper")}</em>`],
      [n(["Mentor", "Judge"]), (k) => `mentored or judged at <em>${plural(k, "event")}</em>`],
      [n(["Participant", "Attended"]), (k) => `taken part in <em>${k} ${parts0 ? "more" : plural(k, "event").replace(/^\d+ /, "")}</em>`],
    ].filter(([k]) => k > 0).map(([k, f]) => f(k));
    const since = Math.min(...items.map((e) => Math.floor(C.dateKey(e.date) / 100)).filter(Boolean));
    const sentence = parts.length ? `${Number.isFinite(since) ? `Since ${since}, I've ` : "I've "}${parts.length > 1 ? parts.slice(0, -1).join(", ") + " and " + parts.at(-1) : parts[0]}.` : "";
    const cls = (r) => (["Hosted", "Organised", "Organized"].includes(r) ? "k-host" : ["Workshop", "Lecture"].includes(r) ? "k-teach" : ["Talk", "Speaker", "Panel", "Poster"].includes(r) ? "k-talk" : "");
    const LIMIT = 10;
    const rows = items.map((e, i) => {
      const inner = `<span class="d mono">${C.fmtMonth(e.date)}</span><span class="t">${esc(e.title)}${e.desc ? `<small>${esc(e.desc)}</small>` : ""}</span><span class="r mono ${cls(e.role)}">${esc(e.role || "")}</span><span class="w">${esc([e.org, e.place].filter(Boolean).join(" · "))}</span>`;
      const hiddenCls = i >= LIMIT ? " extra" : "";
      return isReal(e.url) ? `<a class="ev-row${hiddenCls}" href="${esc(safeUrl(e.url))}"${ext(e.url)}${i >= LIMIT ? " hidden" : ""}>${inner}</a>` : `<div class="ev-row${hiddenCls}"${i >= LIMIT ? " hidden" : ""}>${inner}</div>`;
    }).join("");
    const body = items.length ? `${sentence ? `<p class="ev-summary rv">${sentence}</p>` : ""}<div class="list rv">${rows}</div>${items.length > LIMIT ? `<button class="lnk ev-more" type="button" data-more>Show all ${items.length}</button>` : ""}` : "";
    section("events", body, items.length ? plural(items.length, "entry", "entries") : "");
    $("[data-more]")?.addEventListener("click", (e) => { $$("#events .extra").forEach((r) => (r.hidden = false)); e.currentTarget.remove(); });
  }

  /* ------------------------------------------------------------ outside work */
  {
    const paras = C.paragraphs(P.personal);
    section("personal", paras.length ? `<div class="personal prose rv">${paras.map((p) => `<p>${C.inline(p)}</p>`).join("")}</div>` : "");
  }

  /* ------------------------------------------------------------ contact */
  {
    const openTo = (P.facts || []).find((f) => /open to/i.test(f.label || ""));
    const body = `${P.email ? `<a class="contact-mail" href="mailto:${esc(P.email)}">${esc(P.email)}</a>` : ""}
      <p class="contact-note">Email is the best way to reach me.${openTo && openTo.value ? ` I'm open to ${esc(openTo.value.charAt(0).toLowerCase() + openTo.value.slice(1))}.` : ""}</p>
      <div class="contact-actions">${P.email ? `<button type="button" data-copy-email>Copy address</button>` : ""}${C.cvUrl ? `<a href="${esc(C.cvUrl)}" target="_blank" rel="noopener">Download CV (PDF) ↗</a>` : ""}<a href="cv.html">Printable CV ↗</a></div>
      ${links.length ? `<div class="profiles">${links.map((l) => `<a href="${esc(safeUrl(l.url))}"${ext(l.url)}>${ICON[l.icon] || ICON.link}<span>${esc(l.label)}</span><span class="arr">↗</span></a>`).join("")}</div>` : ""}`;
    section("contact", body);
    $("[data-copy-email]")?.addEventListener("click", () => C.copy(P.email, "Email address copied"));
  }

  /* ------------------------------------------------------------ nav */
  const navLinks = $("#nav-links");
  const shown = $$("main > .sec").filter((s) => s.innerHTML.trim());
  navLinks.innerHTML = shown.map((s) => `<a href="#${s.id}">${esc(s.dataset.nav || s.dataset.label)}</a>`).join("");
  const cvBtn = $("#nav-cv");
  if (cvBtn) cvBtn.href = C.cvUrl || "cv.html";
  const nav = $("#nav");
  let lastY = scrollY;
  const onScroll = () => {
    const y = scrollY;
    nav.classList.toggle("solid", y > 24);
    const pastHero = y > innerHeight * 0.9;
    nav.classList.toggle("tucked", pastHero && y > lastY + 4 && !nav.classList.contains("open"));
    if (y < lastY - 4 || !pastHero) nav.classList.remove("tucked");
    lastY = y;
  };
  addEventListener("scroll", onScroll, { passive: true }); onScroll();
  const menu = $("#menu-toggle");
  menu.addEventListener("click", () => { const o = nav.classList.toggle("open"); menu.setAttribute("aria-expanded", o); });
  navLinks.addEventListener("click", (e) => { if (e.target.closest("a")) { nav.classList.remove("open"); menu.setAttribute("aria-expanded", false); } });

  const linkMap = new Map($$("a", navLinks).map((a) => [a.getAttribute("href").slice(1), a]));
  const io = new IntersectionObserver((entries) => entries.forEach((e) => {
    if (e.isIntersecting) { linkMap.forEach((a) => a.classList.remove("active")); linkMap.get(e.target.id)?.classList.add("active"); }
  }), { rootMargin: "-40% 0px -55% 0px" });
  shown.forEach((s) => io.observe(s));
  new IntersectionObserver(([e]) => { if (e.isIntersecting) linkMap.forEach((a) => a.classList.remove("active")); }, { rootMargin: "-40% 0px -55% 0px" }).observe($("#top"));

  /* ------------------------------------------------------------ reveal */
  if (studio || matchMedia("(prefers-reduced-motion: reduce)").matches) $$(".rv").forEach((el) => el.classList.add("in"));
  else {
    const rio = new IntersectionObserver((entries) => entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); rio.unobserve(e.target); } }), { rootMargin: "0px 0px -6% 0px" });
    $$(".rv").forEach((el) => rio.observe(el));
  }

  /* ------------------------------------------------------------ theme */
  $("#theme-toggle").addEventListener("click", C.toggleTheme);

  /* ------------------------------------------------------------ JSON-LD */
  const ld = document.createElement("script");
  ld.type = "application/ld+json";
  ld.textContent = JSON.stringify({ "@context": "https://schema.org", "@type": "Person", name: P.name, description: P.role, email: P.email ? "mailto:" + P.email : undefined, sameAs: links.map((l) => l.url).filter((u) => /^https?:/.test(u)) });
  document.head.appendChild(ld);

  C.draftBadge();

  /* ------------------------------------------------------------ command palette */
  const pal = $("#palette"), input = $("#palette-input"), list = $("#palette-list");
  const go = (id) => () => document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
  const open = (u) => () => (/^https?:/.test(u) ? window.open(u, "_blank", "noopener") : (location.href = u));
  const cmds = [
    ...shown.map((s) => ({ label: s.dataset.label, grp: "Section", icon: "hash", run: go(s.id) })),
    ...projects.map((p) => ({ label: p.title, grp: "Project", icon: "doc", run: pageFor(p) ? open(pageFor(p)) : go("projects") })),
    ...visible(S.publications).map((p) => ({ label: p.title, grp: "Paper", icon: "doc", run: go("publications") })),
    ...visible(S.writing).map((w) => ({ label: w.title, grp: "Writing", icon: "doc", run: isReal(w.url) ? open(w.url) : go("writing") })),
    ...links.map((l) => ({ label: l.label, grp: "Profile", icon: l.icon, run: open(l.url) })),
    ...(C.cvUrl ? [{ label: "Download CV", grp: "Action", icon: "doc", run: open(C.cvUrl) }] : []),
    { label: "Printable CV", grp: "Action", icon: "doc", run: open("cv.html") },
    ...(P.email ? [{ label: "Copy email address", grp: "Action", icon: "copy", run: () => C.copy(P.email, "Email address copied") }] : []),
    { label: "Switch light / dark", grp: "Action", icon: "sun", run: C.toggleTheme },
  ];
  let filtered = cmds, sel = 0;
  const draw = () => {
    list.innerHTML = filtered.length
      ? filtered.slice(0, 60).map((c, i) => `<li role="option" data-i="${i}" aria-selected="${i === sel}">${ICON[c.icon] || ICON.arrow}<span class="lbl">${esc(c.label)}</span><span class="grp">${esc(c.grp)}</span></li>`).join("")
      : `<li class="empty">Nothing found</li>`;
    list.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: "nearest" });
  };
  const openPal = () => { pal.hidden = false; input.value = ""; filtered = cmds; sel = 0; draw(); setTimeout(() => input.focus(), 10); };
  const closePal = () => { pal.hidden = true; };
  const run = () => { const c = filtered[sel]; if (c) { closePal(); c.run(); } };
  input.addEventListener("input", () => { const q = input.value.toLowerCase().trim(); filtered = cmds.filter((c) => (c.label + " " + c.grp).toLowerCase().includes(q)); sel = 0; draw(); });
  input.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown") { sel = Math.min(filtered.length - 1, sel + 1); draw(); e.preventDefault(); }
    else if (e.key === "ArrowUp") { sel = Math.max(0, sel - 1); draw(); e.preventDefault(); }
    else if (e.key === "Enter") run();
  });
  list.addEventListener("click", (e) => { const li = e.target.closest("[data-i]"); if (li) { sel = +li.dataset.i; run(); } });
  list.addEventListener("mousemove", (e) => { const li = e.target.closest("[data-i]"); if (li && +li.dataset.i !== sel) { sel = +li.dataset.i; draw(); } });
  pal.addEventListener("click", (e) => { if (e.target.closest("[data-close]")) closePal(); });
  $("#open-palette").addEventListener("click", openPal);
  addEventListener("keydown", (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); pal.hidden ? openPal() : closePal(); }
    else if (e.key === "Escape" && !pal.hidden) closePal();
    else if (e.key === "/" && pal.hidden && !/input|textarea|select/i.test(document.activeElement.tagName)) { e.preventDefault(); openPal(); }
  });

  // Jump to the hash after rendering (sections didn't exist at load time)
  if (location.hash && location.hash.length > 1) { const t = document.getElementById(location.hash.slice(1)); if (t) setTimeout(() => t.scrollIntoView(), 0); }
})();
