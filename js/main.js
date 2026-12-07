/* Home page: renders data/content.js into the page. Sections with nothing to show are left out. */
(() => {
  const C = window.Core, S = C.S, P = S.profile;
  const { esc, isReal, safeUrl, ext, visible, ICON } = C;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const studio = /[?&]studio=1/.test(location.search);
  const pageFor = (p) => (p.body && p.body.trim() ? `project.html?p=${encodeURIComponent(C.projectSlug(p))}` : "");
  const firstLink = (links = {}) => ["website", "demo", "paper", "pdf", "arxiv", "code", "video"].map((k) => links[k]).find(isReal) || "";
  const ongoing = (e) => /^(now|present|current|ongoing)$/i.test(e || "");
  const jKey = (j) => (ongoing(j.end) ? 99999999 : C.dateKey(j.end || j.start));
  const byJourney = (a, b) => jKey(b) - jKey(a) || C.dateKey(b.start) - C.dateKey(a.start);
  const STATUS = {
    Live: "ok", Shipped: "ok", Complete: "ok", Accepted: "ok", Published: "ok", "To appear": "ok",
    "In build": "warn", Ongoing: "warn", "Under review": "warn", "In preparation": "warn",
  };
  const pill = (s) => (s ? `<span class="pill ${STATUS[s] || "mute"}">${esc(s)}</span>` : "");
  const links = (l) => C.linkList(l, "lnk");
  const title = (text, href, page) => (isReal(href) ? `<a href="${esc(safeUrl(href))}"${page ? "" : ext(href)}>${esc(text)}</a>` : esc(text));
  const projects = visible(S.projects);
  const profiles = visible(S.links);

  function section(id, body) {
    const el = document.getElementById(id);
    if (!el) return;
    if (!body) { el.hidden = true; el.innerHTML = ""; return; }
    el.hidden = false;
    const sub = el.dataset.sub || "";
    el.innerHTML = `<div class="wrap"><header class="sh rv"><span class="sh-n" aria-hidden="true"></span><h2>${esc(el.dataset.label)}</h2>${sub ? `<p>${esc(sub)}</p>` : ""}</header>${body}</div>`;
  }
  const subhead = (t) => `<h3 class="sub">${esc(t)}</h3>`;

  /* ------------------------------------------------------------ basics */
  $$("[data-name]").forEach((el) => (el.textContent = P.name || ""));
  $$("[data-year]").forEach((el) => (el.textContent = new Date().getFullYear()));
  if (S.meta.updated) {
    const d = new Date(S.meta.updated + "T12:00:00");
    $$("[data-updated]").forEach((el) => (el.textContent = "Last updated " + d.toLocaleDateString("en-GB", { month: "long", year: "numeric" })));
  }
  $("#nav-cv").href = C.cvUrl || "cv.html";
  if (C.cvUrl) $("#nav-cv").target = "_blank";

  /* ------------------------------------------------------------ intro */
  {
    const tag = $("[data-tagline]");
    P.tagline ? (tag.textContent = P.tagline) : tag.remove();
    $("[data-headline]").innerHTML = C.inline(P.headline || "");
    $("[data-bio]").innerHTML = C.paragraphs(P.about).map((p) => `<p>${C.inline(p)}</p>`).join("");

    const btns = [];
    if (P.email) btns.push(`<a class="btn primary" href="mailto:${esc(P.email)}">${ICON.mail}Email me</a>`);
    profiles.slice(0, 3).forEach((l) => btns.push(`<a class="btn" href="${esc(safeUrl(l.url))}"${ext(l.url)}>${ICON[l.icon] || ICON.link}${esc(l.label)}</a>`));
    btns.push(`<a class="btn" href="${esc(C.cvUrl || "cv.html")}"${C.cvUrl ? ' target="_blank" rel="noopener"' : ""}>${ICON.doc}CV</a>`);
    $("[data-intro-links]").innerHTML = btns.join("");

    const now = visible(S.now);
    const facts = [];
    if (P.location) facts.push({ label: "Based in", value: P.location });
    if (P.timezone) facts.push({ label: "Local time", value: "", clock: true });
    facts.push(...(P.facts || []).filter((f) => f.label && f.value));
    const side = [
      C.photoUrl ? `<div class="portrait"><img src="${esc(safeUrl(C.photoUrl))}" alt="Portrait of ${esc(P.name)}"></div>` : "",
      now.length ? `<div class="side-card"><h2><i class="live" aria-hidden="true"></i>Currently</h2><ul class="cur">${now.map((n) => {
        const inner = `<b>${esc(n.role)}</b>${n.org ? `<span>${esc(n.org)}</span>` : ""}`;
        return `<li>${isReal(n.url) ? `<a href="${esc(safeUrl(n.url))}"${ext(n.url)}>${inner}</a>` : inner}</li>`;
      }).join("")}</ul></div>` : "",
      facts.length ? `<dl class="side-facts">${facts.map((f) => `<div><dt>${esc(f.label)}</dt><dd${f.clock ? " data-clock" : ""}>${esc(f.value)}</dd></div>`).join("")}</dl>` : "",
    ].join("");
    side.trim() ? ($("[data-side]").innerHTML = side) : $("[data-side]").remove();

    const hl = (P.highlights || []).filter((h) => h.label && h.value);
    hl.length ? ($("[data-highlights]").innerHTML = hl.map((h) => `<div><dt>${esc(h.label)}</dt><dd>${esc(h.value)}</dd></div>`).join("")) : $("[data-highlights]").remove();

    if (P.timezone) {
      const tick = () => {
        try {
          const t = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: P.timezone, timeZoneName: "short" }).format(new Date());
          $$("[data-clock]").forEach((el) => (el.textContent = t));
        } catch { /* invalid time zone */ }
      };
      tick(); setInterval(tick, 30000);
    }
  }

  /* ------------------------------------------------------------ news */
  {
    // an item with only a year sorts to the top of that year
    const nk = (n) => C.dateKey(n.date) + (/^\d{4}$/.test(String(n.date || "").trim()) ? 13 : 0);
    const items = visible(S.news).filter((n) => n.text).sort((a, b) => nk(b) - nk(a));
    const LIMIT = 5;
    const body = items.length ? `<ol class="news rv">${items.map((n, i) => `<li${i >= LIMIT ? " hidden data-extra" : ""}>
        <time>${C.fmtMonth(n.date)}</time>
        <p>${C.inline(n.text)}${isReal(n.url) ? ` <a class="u" href="${esc(safeUrl(n.url))}"${ext(n.url)}>Read more</a>` : ""}</p></li>`).join("")}</ol>
      ${items.length > LIMIT ? `<button class="more-btn" type="button" data-more="news">Show ${items.length - LIMIT} older</button>` : ""}` : "";
    section("news", body);
  }

  /* ------------------------------------------------------------ research */
  {
    const interests = visible(S.research);
    const pubs = visible(S.publications).sort((a, b) => (+b.year || 0) - (+a.year || 0) || (b.selected ? 1 : 0) - (a.selected ? 1 : 0));
    const work = projects.filter((p) => p.kind === "research");
    let body = "";
    if (interests.length) body += `${subhead("Interests")}<ul class="interests rv">${interests.map((r, i) => `<li><span>${String(i + 1).padStart(2, "0")}</span><h3>${esc(r.title)}</h3>${r.blurb ? `<p>${esc(r.blurb)}</p>` : ""}</li>`).join("")}</ul>`;
    if (pubs.length) body += `${subhead(pubs.length === 1 ? "Paper" : "Papers")}<div class="rv">${pubs.map((p) => {
      const main = ["paper", "pdf", "arxiv", "project"].map((k) => p.links?.[k]).find(isReal);
      return `<article class="pub">
        <span class="yr">${esc(p.year || "")}</span>
        <div>
          <div class="pub-top">${pill(p.status)}${p.type ? `<span class="tag">${esc(p.type)}</span>` : ""}</div>
          <h3>${title(p.title, main)}</h3>
          <p class="authors">${C.markAuthors(p.authors)}</p>
          ${p.venue ? `<p class="venue">${esc(p.venue)}</p>` : ""}
          <div class="acts">${links(p.links)}${p.abstract ? `<button type="button" data-toggle="abs" aria-expanded="false">Abstract</button>` : ""}${p.bibtex ? `<button type="button" data-toggle="bib" aria-expanded="false">BibTeX</button>` : ""}</div>
          ${p.abstract ? `<div class="abs" data-abs hidden>${esc(p.abstract)}</div>` : ""}
          ${p.bibtex ? `<pre data-bib hidden>${esc(p.bibtex)}</pre>` : ""}
        </div>
      </article>`;
    }).join("")}</div>`;
    if (work.length) body += `${subhead("Research projects & benchmarks")}<div class="grid-2 rv">${work.map((p) => {
      const page = pageFor(p), href = page || firstLink(p.links);
      return `<article class="card">
        <div class="card-top"><span class="tag">${esc([p.domain, p.year].filter(Boolean).join(" · "))}</span>${pill(p.status)}</div>
        <h3>${title(p.title, href, page)}</h3>
        ${p.summary ? `<p>${esc(p.summary)}</p>` : ""}
        <div class="acts">${page ? `<a class="go" href="${esc(page)}">Read more →</a>` : ""}${links(p.links)}</div>
      </article>`;
    }).join("")}</div>`;
    section("research", body);
  }

  /* ------------------------------------------------------------ projects */
  {
    const products = projects.filter((p) => p.kind === "product").sort((a, b) => (b.featured ? 1 : 0) - (a.featured ? 1 : 0));
    const other = projects.filter((p) => !p.kind || p.kind === "other");
    const card = (p) => {
      const page = pageFor(p), href = page || firstLink(p.links);
      const img = p.image ? `<a class="card-img" href="${esc(safeUrl(href || "#"))}"${page ? "" : ext(href)} tabindex="-1" aria-hidden="true"><img src="${esc(safeUrl(p.image))}" alt="" loading="lazy"></a>` : "";
      return `<article class="card${p.featured ? " feature" : ""}">
        ${img}
        <div class="card-top"><span class="tag">${esc([p.domain, p.year].filter(Boolean).join(" · "))}</span>${pill(p.status)}</div>
        <h3>${title(p.title, href, page)}</h3>
        ${p.summary ? `<p>${esc(p.summary)}</p>` : ""}
        ${(p.stack || []).length ? `<p class="stack">${p.stack.map(esc).join(" · ")}</p>` : ""}
        <div class="acts">${page ? `<a class="go" href="${esc(page)}">Read more →</a>` : ""}${links(p.links)}</div>
      </article>`;
    };
    let body = products.length ? `<div class="grid-2 rv">${products.map(card).join("")}</div>` : "";
    if (other.length) body += `${subhead("Other projects & concepts")}<div class="rows rv">${other.map((p) => {
      const page = pageFor(p);
      return `<div>
        <span class="d">${esc(p.year || "")}</span>
        <div><h4>${title(p.title, page, true)}</h4>${p.summary ? `<p>${esc(p.summary)}</p>` : ""}</div>
        <div class="r">${pill(p.status)}${p.domain ? `<span class="tag">${esc(p.domain)}</span>` : ""}<div class="acts">${page ? `<a class="go" href="${esc(page)}">More →</a>` : ""}${links(p.links)}</div></div>
      </div>`;
    }).join("")}</div>`;
    section("projects", body);
  }

  /* ------------------------------------------------------------ community */
  {
    // Community and Experience keep the order set in the Studio (drag to reorder).
    const items = visible(S.journey).filter((j) => j.kind === "Community");
    const body = items.length ? `<div class="grid-2 rv">${items.map((j) => {
      const head = j.org || j.title, role = j.org ? j.title : "";
      const past = j.end && !ongoing(j.end);
      return `<article class="cc${past ? " past" : ""}">
        <div class="when"><span>${esc(C.period(j.start, j.end))}</span>${ongoing(j.end) ? `<span class="pill ok">Active</span>` : ""}</div>
        <h3>${title(head, j.url)}</h3>
        ${role ? `<p class="cc-role">${esc(role)}</p>` : ""}
        ${j.desc ? `<p>${esc(j.desc)}</p>` : ""}
        ${isReal(j.url) ? `<div class="acts"><a class="lnk" href="${esc(safeUrl(j.url))}"${ext(j.url)}>Website</a></div>` : ""}
      </article>`;
    }).join("")}</div>` : "";
    section("community", body);
  }

  /* ------------------------------------------------------------ experience */
  {
    const KINDS = [["Research", "Research"], ["Work", "Work"], ["Teaching", "Facilitation"]];
    const label = Object.fromEntries(KINDS);
    const items = visible(S.journey).filter((j) => label[j.kind]);
    const present = KINDS.filter(([k]) => items.some((j) => j.kind === k));
    const lens = present.length > 1 ? `<div class="lens rv" role="toolbar" aria-label="Filter experience"><button type="button" data-k="all" aria-pressed="true">All<sup>${items.length}</sup></button>${present.map(([k, l]) => `<button type="button" data-k="${k}" aria-pressed="false">${esc(l)}<sup>${items.filter((j) => j.kind === k).length}</sup></button>`).join("")}</div>` : "";
    const body = items.length ? `${lens}<ol class="tl rv">${items.map((j) => `
      <li data-k="${esc(j.kind)}"${ongoing(j.end) ? ' class="now"' : ""}>
        <span class="when">${esc(C.period(j.start, j.end))}</span>
        <div>
          <span class="k">${esc(label[j.kind])}</span>
          <h3>${title(j.title, j.url)}</h3>
          ${j.org || j.place ? `<p class="org">${esc([j.org, j.place].filter(Boolean).join(" · "))}</p>` : ""}
          ${j.desc ? `<p>${esc(j.desc)}</p>` : ""}
        </div>
      </li>`).join("")}</ol>` : "";
    section("experience", body);
    $("#experience .lens")?.addEventListener("click", (e) => {
      const b = e.target.closest("button"); if (!b) return;
      $$("#experience .lens button").forEach((x) => x.setAttribute("aria-pressed", x === b));
      $$("#experience .tl li").forEach((li) => li.classList.toggle("hide", b.dataset.k !== "all" && li.dataset.k !== b.dataset.k));
    });
  }

  /* ------------------------------------------------------------ volunteering */
  {
    const items = visible(S.journey).filter((j) => j.kind === "Volunteer").sort(byJourney);
    section("volunteering", items.length ? `<div class="rows rv">${items.map((j) => `<div>
        <span class="d">${esc(C.period(j.start, j.end))}</span>
        <div><h4>${esc(j.title)}${j.org ? `, ${title(j.org, j.url)}` : ""}</h4>${j.desc ? `<p>${esc(j.desc)}</p>` : ""}</div>
        <div class="r">${j.place ? `<span class="tag">${esc(j.place)}</span>` : ""}</div>
      </div>`).join("")}</div>` : "");
  }

  /* ------------------------------------------------------------ education */
  {
    const J = visible(S.journey);
    const degrees = J.filter((j) => j.kind === "Education").sort(byJourney);
    const dated = (a, b) => (C.dateKey(a.start || a.end) ? 0 : 1) - (C.dateKey(b.start || b.end) ? 0 : 1) || byJourney(a, b);
    const programs = J.filter((j) => j.kind === "Program").sort(dated);
    const awards = J.filter((j) => j.kind === "Award").sort(dated);
    const mini = (list) => `<ul class="mini">${list.map((j) => {
      const sub = [j.org, j.desc].filter(Boolean).join(" · ");
      return `<li><div><b>${title(j.title, j.url)}</b>${sub ? `<span>${esc(sub)}</span>` : ""}</div><span class="d">${esc(C.period(j.start, j.end))}</span></li>`;
    }).join("")}</ul>`;
    let body = degrees.map((j) => {
      const extra = [j.grade && `<span><i>Result</i>${esc(j.grade)}</span>`, j.thesis && `<span><i>Thesis</i>${esc(j.thesis)}</span>`, j.advisors && `<span><i>Supervised by</i>${esc(j.advisors)}</span>`].filter(Boolean);
      return `<article class="degree rv"><span class="d">${esc(C.period(j.start, j.end))}</span><div>
        <h3>${title(j.title, j.url)}</h3><p class="org">${esc([j.org, j.place].filter(Boolean).join(", "))}</p>
        ${extra.length ? `<div class="extra">${extra.join("")}</div>` : ""}${j.desc ? `<p>${esc(j.desc)}</p>` : ""}</div></article>`;
    }).join("");
    const cols = [programs.length && `<div>${subhead("Fellowships, programs & courses")}${mini(programs)}</div>`, awards.length && `<div>${subhead("Awards & funding")}${mini(awards)}</div>`].filter(Boolean);
    if (cols.length) body += `<div class="edu-cols rv"${degrees.length ? ' style="margin-top:56px"' : ""}>${cols.join("")}</div>`;
    section("education", body);
  }

  /* ------------------------------------------------------------ writing */
  {
    const items = visible(S.writing).sort(C.byDateDesc("date"));
    section("writing", items.length ? `<div class="rows rv">${items.map((w) => `<div><span class="d">${C.fmtMonth(w.date)}</span><div><h4>${title(w.title, w.url)}</h4>${w.blurb ? `<p>${esc(w.blurb)}</p>` : ""}</div><div class="r"><span class="tag">${esc(w.venue || "")}</span></div></div>`).join("")}</div>` : "");
  }

  /* ------------------------------------------------------------ talks & events */
  {
    const items = visible(S.events).sort(C.byDateDesc("date"));
    const lead = (r) => ["Talk", "Speaker", "Panel", "Poster", "Lecture", "Workshop", "Hosted", "Organised"].includes(r);
    section("talks", items.length ? `<div class="rows rv">${items.map((e) => `<div>
        <span class="d">${C.fmtMonth(e.date)}</span>
        <div><h4>${title(e.title, e.url)}</h4>${e.desc ? `<p>${esc(e.desc)}</p>` : ""}</div>
        <div class="r"><span class="role${lead(e.role) ? " talk" : ""}">${esc(e.role || "")}</span><span>${esc([e.org, e.place].filter(Boolean).join(" · "))}</span></div>
      </div>`).join("")}</div>` : "");
  }

  /* ------------------------------------------------------------ outside work */
  {
    const paras = C.paragraphs(P.personal);
    section("personal", paras.length ? `<div class="personal rv">${paras.map((p) => `<p>${C.inline(p)}</p>`).join("")}</div>` : "");
  }

  /* ------------------------------------------------------------ contact */
  {
    const body = `<div class="contact rv">
      <div>
        <p class="contact-lede">Email is the best way to reach me, whether it's about research, a project or the community.</p>
        ${P.email ? `<a class="contact-mail" href="mailto:${esc(P.email)}">${esc(P.email)}</a>` : ""}
        <div class="contact-acts">${P.email ? `<button class="btn" type="button" data-copy-email>${ICON.copy}Copy address</button>` : ""}<a class="btn" href="${esc(C.cvUrl || "cv.html")}"${C.cvUrl ? ' target="_blank" rel="noopener"' : ""}>${ICON.doc}${C.cvUrl ? "Download CV" : "View CV"}</a></div>
      </div>
      ${profiles.length ? `<div class="profiles">${profiles.map((l) => `<a href="${esc(safeUrl(l.url))}"${ext(l.url)}>${ICON[l.icon] || ICON.link}<span>${esc(l.label)}</span><small>${esc(l.url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, ""))}</small></a>`).join("")}</div>` : ""}
    </div>`;
    section("contact", body);
    $("[data-copy-email]")?.addEventListener("click", () => C.copy(P.email, "Email address copied"));
  }

  /* ------------------------------------------------------------ toggles */
  document.addEventListener("click", (e) => {
    const t = e.target.closest("[data-toggle]");
    if (t) {
      const el = t.closest(".pub").querySelector(t.dataset.toggle === "abs" ? "[data-abs]" : "[data-bib]");
      el.hidden = !el.hidden; t.setAttribute("aria-expanded", !el.hidden);
    }
    const m = e.target.closest("[data-more]");
    if (m) { $$(`#${m.dataset.more} [data-extra]`).forEach((r) => (r.hidden = false)); m.remove(); }
  });

  /* ------------------------------------------------------------ nav */
  const shown = $$("main > .sec").filter((s) => !s.hidden);
  shown.forEach((s, i) => { const n = $(".sh-n", s); if (n) n.textContent = String(i + 1).padStart(2, "0"); });
  const navLinks = $("#nav-links");
  navLinks.innerHTML = shown.filter((s) => !["personal", "volunteering"].includes(s.id)).map((s) => `<a href="#${s.id}">${esc(s.dataset.nav || s.dataset.label)}</a>`).join("");
  const nav = $("#nav");
  let lastY = scrollY;
  const onScroll = () => {
    const y = scrollY;
    nav.classList.toggle("solid", y > 12);
    const past = y > innerHeight * 0.8;
    nav.classList.toggle("tucked", past && y > lastY + 4 && !nav.classList.contains("open"));
    if (y < lastY - 4 || !past) nav.classList.remove("tucked");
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
  io.observe($("#top"));

  /* ------------------------------------------------------------ reveal */
  if (studio || matchMedia("(prefers-reduced-motion: reduce)").matches) $$(".rv").forEach((el) => el.classList.add("in"));
  else {
    const rio = new IntersectionObserver((entries) => entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); rio.unobserve(e.target); } }), { rootMargin: "0px 0px -5% 0px" });
    $$(".rv").forEach((el) => rio.observe(el));
  }

  $("#theme-toggle").addEventListener("click", C.toggleTheme);

  /* ------------------------------------------------------------ JSON-LD */
  const ld = document.createElement("script");
  ld.type = "application/ld+json";
  const edu = visible(S.journey).filter((j) => j.kind === "Education" && j.org).map((j) => ({ "@type": "CollegeOrUniversity", name: j.org }));
  ld.textContent = JSON.stringify({
    "@context": "https://schema.org", "@type": "Person", name: P.name, description: P.role,
    url: S.meta.siteUrl || undefined, email: P.email ? "mailto:" + P.email : undefined,
    address: P.location ? { "@type": "PostalAddress", addressLocality: P.location } : undefined,
    alumniOf: edu.length ? edu : undefined,
    sameAs: profiles.map((l) => l.url).filter((u) => /^https?:/.test(u)),
  });
  document.head.appendChild(ld);
  C.draftBadge();

  /* ------------------------------------------------------------ command palette */
  const pal = $("#palette"), input = $("#palette-input"), list = $("#palette-list");
  const go = (id) => () => document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
  const open = (u) => () => (/^https?:/.test(u) ? window.open(u, "_blank", "noopener") : (location.href = u));
  const cmds = [
    ...shown.map((s) => ({ label: s.dataset.label, grp: "Section", icon: "hash", run: go(s.id) })),
    ...projects.map((p) => {
      const page = pageFor(p), href = page || firstLink(p.links);
      return { label: p.title, grp: p.kind === "research" ? "Research" : "Project", icon: "doc", run: href ? open(href) : go(p.kind === "research" ? "research" : "projects") };
    }),
    ...visible(S.publications).map((p) => ({ label: p.title, grp: "Paper", icon: "doc", run: go("research") })),
    ...profiles.map((l) => ({ label: l.label, grp: "Profile", icon: l.icon, run: open(l.url) })),
    { label: C.cvUrl ? "Download CV" : "View CV", grp: "Action", icon: "doc", run: open(C.cvUrl || "cv.html") },
    ...(P.email ? [{ label: "Copy email address", grp: "Action", icon: "copy", run: () => C.copy(P.email, "Email address copied") }] : []),
    { label: "Switch light / dark", grp: "Action", icon: "sun", run: C.toggleTheme },
  ];
  let filtered = cmds, sel = 0;
  const draw = () => {
    list.innerHTML = filtered.length
      ? filtered.slice(0, 60).map((c, i) => `<li role="option" data-i="${i}" aria-selected="${i === sel}">${ICON[c.icon] || ICON.arrow}<span>${esc(c.label)}</span><span class="grp">${esc(c.grp)}</span></li>`).join("")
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

  if (location.hash.length > 1) { const t = document.getElementById(location.hash.slice(1)); if (t) setTimeout(() => t.scrollIntoView(), 0); }
})();
