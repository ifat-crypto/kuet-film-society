// KUET Film Society Interactive Application

(function () {
  let data = window.KFS_DATA;
  if (!data) return;

  const SUBSECTIONS = [
    { key: "screenings", title: "Film Screenings (Chitroporbo)" },
    { key: "festivals", title: "Festivals & Showcases (Chitrobilash)" },
    { key: "workshops", title: "Workshops & Craft" },
    { key: "collaborations", title: "Inter-University Collaborations" },
    { key: "campus", title: "Campus Culture & Milestones" }
  ];

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function getQueryParam(name) {
    try {
      return new URLSearchParams(window.location.search).get(name);
    } catch (e) {
      return null;
    }
  }

  // Desktop Dropdown Click & Escape Support
  const navItems = Array.from(document.querySelectorAll(".nav-item"));
  navItems.forEach(function (item) {
    const trigger = item.querySelector(".nav-trigger");
    if (!trigger) return;
    trigger.addEventListener("click", function (e) {
      e.stopPropagation();
      const willOpen = !item.classList.contains("open");
      navItems.forEach(function (other) {
        other.classList.remove("open");
        const t = other.querySelector(".nav-trigger");
        if (t) t.setAttribute("aria-expanded", "false");
      });
      if (willOpen) {
        item.classList.add("open");
        trigger.setAttribute("aria-expanded", "true");
      }
    });
  });

  document.addEventListener("click", function (e) {
    if (!e.target.closest(".nav-item")) {
      navItems.forEach(function (item) {
        item.classList.remove("open");
        const t = item.querySelector(".nav-trigger");
        if (t) t.setAttribute("aria-expanded", "false");
      });
    }
  });

  // Lightbox State & Controls
  const lightbox = document.getElementById("lightbox");
  const lightboxImg = document.getElementById("lightbox-img");
  const lightboxTitle = document.getElementById("lightbox-title");
  const lightboxCounter = document.getElementById("lightbox-counter");
  const lightboxCaption = document.getElementById("lightbox-caption");
  const lightboxClose = document.getElementById("lightbox-close");
  const lightboxPrev = document.getElementById("lightbox-prev");
  const lightboxNext = document.getElementById("lightbox-next");

  let lbPhotos = [];
  let lbIndex = 0;
  let lbTitle = "";

  function openLightbox(photos, startIndex, title) {
    if (!lightbox || !photos || !photos.length) return;
    lbPhotos = photos;
    lbIndex = Math.max(0, Math.min(startIndex || 0, photos.length - 1));
    lbTitle = title || "KUET Film Society";
    renderLightboxFrame();
    lightbox.classList.add("open");
    lightbox.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
  }

  function closeLightbox() {
    if (!lightbox) return;
    lightbox.classList.remove("open");
    lightbox.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
  }

  function renderLightboxFrame() {
    if (!lightboxImg) return;
    const current = lbPhotos[lbIndex];
    if (!current) return;
    lightboxImg.src = current.src;
    lightboxImg.alt = current.caption || lbTitle;
    lightboxTitle.textContent = lbTitle;
    lightboxCounter.textContent =
      String(lbIndex + 1).padStart(2, "0") + " / " + String(lbPhotos.length).padStart(2, "0");
    lightboxCaption.textContent = current.caption || "";
    const showNav = lbPhotos.length > 1;
    lightboxPrev.style.display = showNav ? "block" : "none";
    lightboxNext.style.display = showNav ? "block" : "none";
  }

  function stepLightbox(delta) {
    if (lbPhotos.length <= 1) return;
    lbIndex = (lbIndex + delta + lbPhotos.length) % lbPhotos.length;
    renderLightboxFrame();
  }

  if (lightbox) {
    lightboxClose.addEventListener("click", closeLightbox);
    lightboxPrev.addEventListener("click", function () {
      stepLightbox(-1);
    });
    lightboxNext.addEventListener("click", function () {
      stepLightbox(1);
    });
    lightbox.addEventListener("click", function (e) {
      if (e.target === lightbox) closeLightbox();
    });
  }

  // Apply Site Info (Hero, President, Contact, Links)
  function applySiteInfo() {
    const info = data.siteInfo;
    if (!info) return;

    const heroDesc = document.querySelector(".hero-desc");
    if (heroDesc && info.heroDesc) {
      heroDesc.textContent = info.heroDesc;
    }

    if (Array.isArray(info.stats) && info.stats.length) {
      const cells = document.querySelectorAll(".hero-stats .stat-cell");
      cells.forEach(function (cell, idx) {
        const st = info.stats[idx];
        if (!st) return;
        const num = cell.querySelector(".stat-num");
        const lbl = cell.querySelector(".stat-label");
        if (num) num.textContent = st.value || "";
        if (lbl) lbl.textContent = st.label || "";
      });
    }

    if (info.president) {
      const p = info.president;
      const pImg = document.querySelector(".portrait-frame img");
      if (pImg && p.image) pImg.src = p.image;
      const pRole = document.querySelector(".president-plate .plate-role");
      if (pRole && p.role) pRole.textContent = p.role;
      const pName = document.querySelector(".president-plate .plate-name");
      if (pName && p.name) pName.textContent = p.name;
      const pOrg = document.querySelector(".president-plate .plate-org");
      if (pOrg && p.org) pOrg.textContent = p.org;
      const pQuote = document.querySelector(".president-quote");
      if (pQuote && p.quote) pQuote.textContent = '"' + p.quote.replace(/^"+|"+$/g, "") + '"';
      const pBody = document.querySelector(".president-body");
      if (pBody && Array.isArray(p.paragraphs)) {
        pBody.innerHTML = p.paragraphs
          .filter(Boolean)
          .map(function (para) {
            return "<p>" + escapeHtml(para) + "</p>";
          })
          .join("");
      }
      const pSignName = document.querySelector(".president-sign .sign-name");
      if (pSignName && p.name) pSignName.textContent = p.name;
      const pSignMeta = document.querySelector(".president-sign .sign-meta");
      if (pSignMeta && p.signMeta) pSignMeta.textContent = p.signMeta;
    }

    if (info.contact) {
      const c = info.contact;
      document.querySelectorAll('a[href*="forms.gle"]').forEach(function (a) {
        if (c.joinFormUrl) a.href = c.joinFormUrl;
      });
      document.querySelectorAll('a[href^="mailto:"]').forEach(function (a) {
        if (c.email) {
          a.href = "mailto:" + c.email;
          a.textContent = c.email;
        }
      });
      document.querySelectorAll('a[href^="tel:"]').forEach(function (a) {
        if (c.phone) {
          a.href = "tel:" + c.phone.replace(/[^0-9+]/g, "");
          a.textContent = c.phone;
        }
      });
      document.querySelectorAll('a[href*="maps.app.goo.gl"]').forEach(function (a) {
        if (c.mapUrl) a.href = c.mapUrl;
      });
      document.querySelectorAll('a[href*="facebook.com/kuetfilmsociety"]').forEach(function (a) {
        if (c.facebook) a.href = c.facebook;
      });
      document.querySelectorAll('a[href*="instagram.com/kuetfilmsociety"]').forEach(function (a) {
        if (c.instagram) a.href = c.instagram;
      });
      document.querySelectorAll('a[href*="youtube.com/kuetfilmsociety"]').forEach(function (a) {
        if (c.youtube) a.href = c.youtube;
      });
    }
  }

  // Homepage Dual-Direction Marquees
  const track1 = document.getElementById("marquee-track-1");
  const track2 = document.getElementById("marquee-track-2");

  function fillMarqueeTrack(track, items) {
    if (!track || !Array.isArray(items)) return;
    const doubled = items.concat(items);
    track.innerHTML = doubled
      .map(function (item, idx) {
        const realIdx = idx % items.length;
        return (
          '<button type="button" class="marquee-item" data-idx="' +
          realIdx +
          '" aria-label="' +
          escapeHtml(item.caption) +
          '">' +
          '<img src="' +
          escapeHtml(item.src) +
          '" alt="' +
          escapeHtml(item.caption) +
          '" loading="lazy" />' +
          '<span class="marquee-caption">' +
          escapeHtml(item.caption) +
          "</span>" +
          "</button>"
        );
      })
      .join("");
  }

  if (track1) {
    track1.addEventListener("click", function (e) {
      const btn = e.target.closest(".marquee-item");
      if (!btn) return;
      const idx = parseInt(btn.getAttribute("data-idx"), 10) || 0;
      openLightbox(data.marqueeRow1 || [], idx, "Moments On & Off Screen");
    });
  }

  if (track2) {
    track2.addEventListener("click", function (e) {
      const btn = e.target.closest(".marquee-item");
      if (!btn) return;
      const idx = parseInt(btn.getAttribute("data-idx"), 10) || 0;
      openLightbox(data.marqueeRow2 || [], idx, "Workshops, Collaborations & Archive");
    });
  }

  // Homepage Featured Events Preview (6 Highlights)
  const homeEventsGrid = document.getElementById("home-events-grid");

  function renderHomeEvents() {
    if (!homeEventsGrid) return;
    const featured = (data.events || []).slice(0, 6);

    homeEventsGrid.innerHTML = featured
      .map(function (ev) {
        const photos = Array.isArray(ev.photos) ? ev.photos : [];
        const lead = photos[0] || { src: "assets/logo.jpg", caption: ev.title };
        const countLabel = photos.length + (photos.length === 1 ? " Photo" : " Photos");
        return (
          '<article class="preview-card">' +
          '<button type="button" class="preview-img-btn" data-home-ev="' +
          escapeHtml(ev.id) +
          '" aria-label="View photos of ' +
          escapeHtml(ev.title) +
          '">' +
          '<img src="' +
          escapeHtml(lead.src) +
          '" alt="' +
          escapeHtml(ev.title) +
          '" loading="lazy" />' +
          '<span class="photo-count-badge">' +
          countLabel +
          "</span>" +
          "</button>" +
          '<div class="preview-body">' +
          '<div class="preview-meta">' +
          "<span>" +
          escapeHtml(ev.categoryLabel) +
          "</span>" +
          '<span class="preview-date">' +
          escapeHtml(ev.date) +
          "</span>" +
          "</div>" +
          '<h3 class="preview-title">' +
          escapeHtml(ev.title) +
          "</h3>" +
          '<p class="preview-desc">' +
          escapeHtml(ev.summary) +
          "</p>" +
          '<div class="preview-foot">' +
          '<a href="events.html?category=' +
          escapeHtml(ev.category) +
          '" class="preview-link">View in Events</a>' +
          '<a href="' +
          escapeHtml(ev.fbUrl || "#") +
          '" target="_blank" rel="noopener noreferrer">Facebook Post</a>' +
          "</div>" +
          "</div>" +
          "</article>"
        );
      })
      .join("");
  }

  if (homeEventsGrid) {
    homeEventsGrid.addEventListener("click", function (e) {
      const btn = e.target.closest("[data-home-ev]");
      if (!btn) return;
      const evId = btn.getAttribute("data-home-ev");
      const ev = (data.events || []).find(function (item) {
        return item.id === evId;
      });
      if (ev) openLightbox(ev.photos || [], 0, ev.title);
    });
  }

  // Events Page: Full Event-Type Subsections & Filters
  const eventsContainer = document.getElementById("events-container");
  const eventFilterBar = document.getElementById("event-filter-bar");
  const validCats = SUBSECTIONS.map(function (s) {
    return s.key;
  });
  const paramCat = getQueryParam("category");
  let activeEventCat = validCats.indexOf(paramCat) !== -1 ? paramCat : "all";

  function syncEventTabs() {
    if (!eventFilterBar) return;
    const labelMap = {
      all: "All Events",
      screenings: "Film Screenings",
      festivals: "Festivals & Showcases",
      workshops: "Workshops",
      collaborations: "Collaborations",
      campus: "Campus & Milestones"
    };
    const events = data.events || [];
    eventFilterBar.querySelectorAll(".filter-btn").forEach(function (b) {
      const cat = b.getAttribute("data-category");
      b.classList.toggle("active", cat === activeEventCat);
      if (labelMap[cat]) {
        const count =
          cat === "all"
            ? events.length
            : events.filter(function (ev) {
                return ev.category === cat;
              }).length;
        b.textContent = labelMap[cat] + " (" + count + ")";
      }
    });
  }

  function buildEventCard(ev) {
    const photos = Array.isArray(ev.photos) ? ev.photos : [];
    const lead = photos[0] || { src: "assets/logo.jpg", caption: ev.title };
    const highlightsHtml = (ev.highlights || [])
      .map(function (h) {
        return '<span class="highlight-chip">' + escapeHtml(h) + "</span>";
      })
      .join("");

    const thumbsHtml = photos
      .map(function (p, i) {
        return (
          '<button type="button" class="event-thumb-btn" data-ev="' +
          escapeHtml(ev.id) +
          '" data-idx="' +
          i +
          '" aria-label="View photo ' +
          (i + 1) +
          " of " +
          escapeHtml(ev.title) +
          '">' +
          '<img src="' +
          escapeHtml(p.src) +
          '" alt="' +
          escapeHtml(p.caption) +
          '" loading="lazy" />' +
          "</button>"
        );
      })
      .join("");

    const photoCountLabel = photos.length + (photos.length === 1 ? " Photo" : " Photos");

    return (
      '<article class="event-card">' +
      '<button type="button" class="event-cover-btn" data-ev="' +
      escapeHtml(ev.id) +
      '" data-idx="0" aria-label="Open gallery for ' +
      escapeHtml(ev.title) +
      '">' +
      '<img src="' +
      escapeHtml(lead.src) +
      '" alt="' +
      escapeHtml(ev.title) +
      '" loading="lazy" />' +
      '<span class="photo-count-badge">' +
      photoCountLabel +
      "</span>" +
      "</button>" +
      '<div class="event-body">' +
      '<div class="event-meta-top">' +
      '<span class="event-cat-tag">' +
      escapeHtml(ev.categoryLabel) +
      "</span>" +
      '<span class="event-date">' +
      escapeHtml(ev.date) +
      "</span>" +
      "</div>" +
      '<h3 class="event-title">' +
      escapeHtml(ev.title) +
      "</h3>" +
      (ev.bengaliTitle ? '<p class="event-bn">' + escapeHtml(ev.bengaliTitle) + "</p>" : "") +
      '<p class="event-summary">' +
      escapeHtml(ev.summary) +
      "</p>" +
      '<div class="event-highlights">' +
      highlightsHtml +
      "</div>" +
      '<div class="event-thumbs-label">Featured Photos (' +
      photos.length +
      ")</div>" +
      '<div class="event-thumb-strip">' +
      thumbsHtml +
      "</div>" +
      '<div class="event-actions">' +
      '<button type="button" class="btn btn-crimson open-ev-gallery" data-ev="' +
      escapeHtml(ev.id) +
      '">View Gallery (' +
      photos.length +
      ")</button>" +
      '<a href="' +
      escapeHtml(ev.fbUrl || "#") +
      '" target="_blank" rel="noopener noreferrer" class="btn btn-outline-light">Facebook Post</a>' +
      "</div>" +
      "</div>" +
      "</article>"
    );
  }

  function renderEvents() {
    if (!eventsContainer) return;
    const groupsToRender =
      activeEventCat === "all"
        ? SUBSECTIONS
        : SUBSECTIONS.filter(function (s) {
            return s.key === activeEventCat;
          });

    eventsContainer.innerHTML = groupsToRender
      .map(function (sub) {
        const list = (data.events || []).filter(function (ev) {
          return ev.category === sub.key;
        });
        if (!list.length) return "";
        const cardsHtml = list.map(buildEventCard).join("");
        const countWord = list.length === 1 ? "1 Event" : list.length + " Events";
        return (
          '<div class="event-subsection">' +
          '<div class="subsection-header">' +
          '<h2 class="subsection-title">' +
          escapeHtml(sub.title) +
          "</h2>" +
          '<span class="subsection-count">' +
          countWord +
          "</span>" +
          "</div>" +
          '<div class="events-grid">' +
          cardsHtml +
          "</div>" +
          "</div>"
        );
      })
      .join("");
  }

  if (eventsContainer && eventFilterBar) {
    eventFilterBar.addEventListener("click", function (e) {
      const btn = e.target.closest(".filter-btn");
      if (!btn) return;
      activeEventCat = btn.getAttribute("data-category") || "all";
      syncEventTabs();
      renderEvents();
    });

    eventsContainer.addEventListener("click", function (e) {
      const trigger = e.target.closest("[data-ev]");
      if (!trigger) return;
      const evId = trigger.getAttribute("data-ev");
      const idx = parseInt(trigger.getAttribute("data-idx"), 10) || 0;
      const ev = (data.events || []).find(function (item) {
        return item.id === evId;
      });
      if (ev) openLightbox(ev.photos || [], idx, ev.title);
    });
  }

  // About Page: Timeline & Chaplin Fest Archive
  const timelineGrid = document.getElementById("timeline-grid");
  const archiveStrip = document.getElementById("archive-strip");

  function renderAboutSections() {
    if (timelineGrid) {
      timelineGrid.innerHTML = (data.timeline || [])
        .map(function (t) {
          return (
            '<article class="timeline-card">' +
            '<span class="timeline-year">' +
            escapeHtml(t.year) +
            "</span>" +
            "<h3>" +
            escapeHtml(t.title) +
            "</h3>" +
            "<p>" +
            escapeHtml(t.text) +
            "</p>" +
            "</article>"
          );
        })
        .join("");
    }

    if (archiveStrip) {
      archiveStrip.innerHTML = (data.archivePhotos || [])
        .map(function (p, idx) {
          return (
            '<button type="button" class="archive-item" data-arch-idx="' +
            idx +
            '">' +
            '<img src="' +
            escapeHtml(p.src) +
            '" alt="' +
            escapeHtml(p.caption) +
            '" loading="lazy" />' +
            '<div class="archive-cap">' +
            escapeHtml(p.caption) +
            "</div>" +
            "</button>"
          );
        })
        .join("");
    }
  }

  if (archiveStrip) {
    archiveStrip.addEventListener("click", function (e) {
      const btn = e.target.closest(".archive-item");
      if (!btn) return;
      const idx = parseInt(btn.getAttribute("data-arch-idx"), 10) || 0;
      openLightbox(data.archivePhotos || [], idx, "KUET Film Society Archive (2007 to 2011)");
    });
  }

  // Committee Page: Executive Committee 2026-27 Directory
  const committeeGrid = document.getElementById("committee-grid");
  const committeeStatus = document.getElementById("committee-status");
  const committeeFilterBar = document.getElementById("committee-filter-bar");
  const committeeSearch = document.getElementById("committee-search");

  const validGroups = ["all", "leadership", "secretaries", "assistant", "junior"];
  const paramGroup = getQueryParam("group");
  let activeCommitteeGroup = validGroups.indexOf(paramGroup) !== -1 ? paramGroup : "all";
  let searchQuery = "";
  let currentFilteredCommittee = [];

  function syncCommitteeTabs() {
    if (!committeeFilterBar) return;
    const labelMap = {
      all: "All Members",
      leadership: "Leadership",
      secretaries: "Secretaries",
      assistant: "Assistant Secretaries",
      junior: "Junior Executives"
    };
    const members = data.committee || [];
    committeeFilterBar.querySelectorAll(".filter-btn").forEach(function (b) {
      const grp = b.getAttribute("data-group");
      b.classList.toggle("active", grp === activeCommitteeGroup);
      if (labelMap[grp]) {
        const count =
          grp === "all"
            ? members.length
            : members.filter(function (m) {
                return m.group === grp;
              }).length;
        b.textContent = labelMap[grp] + " (" + count + ")";
      }
    });
  }

  function renderCommittee() {
    if (!committeeGrid || !committeeStatus) return;
    const members = data.committee || [];
    const q = searchQuery.trim().toLowerCase();
    currentFilteredCommittee = members.filter(function (m) {
      const matchesGroup = activeCommitteeGroup === "all" || m.group === activeCommitteeGroup;
      const matchesQuery =
        !q ||
        m.name.toLowerCase().indexOf(q) !== -1 ||
        m.designation.toLowerCase().indexOf(q) !== -1;
      return matchesGroup && matchesQuery;
    });

    committeeStatus.textContent =
      "Showing " + currentFilteredCommittee.length + " of " + members.length + " members";

    if (!currentFilteredCommittee.length) {
      committeeGrid.innerHTML =
        '<div class="empty-state" style="grid-column: 1 / -1;">No committee members match your filter or search query.</div>';
      return;
    }

    committeeGrid.innerHTML = currentFilteredCommittee
      .map(function (m, idx) {
        return (
          '<article class="member-card">' +
          '<button type="button" class="member-photo-btn" data-member-idx="' +
          idx +
          '" aria-label="View ' +
          escapeHtml(m.name) +
          ", " +
          escapeHtml(m.designation) +
          '">' +
          '<img src="' +
          escapeHtml(m.image) +
          '" alt="' +
          escapeHtml(m.name) +
          " - " +
          escapeHtml(m.designation) +
          '" loading="lazy" />' +
          "</button>" +
          '<div class="member-info">' +
          '<span class="member-role">' +
          escapeHtml(m.designation) +
          "</span>" +
          '<h3 class="member-name">' +
          escapeHtml(m.name) +
          "</h3>" +
          "</div>" +
          "</article>"
        );
      })
      .join("");
  }

  if (committeeGrid && committeeFilterBar && committeeSearch) {
    committeeFilterBar.addEventListener("click", function (e) {
      const btn = e.target.closest(".filter-btn");
      if (!btn) return;
      activeCommitteeGroup = btn.getAttribute("data-group") || "all";
      syncCommitteeTabs();
      renderCommittee();
    });

    committeeSearch.addEventListener("input", function () {
      searchQuery = committeeSearch.value;
      renderCommittee();
    });

    committeeGrid.addEventListener("click", function (e) {
      const btn = e.target.closest(".member-photo-btn");
      if (!btn) return;
      const idx = parseInt(btn.getAttribute("data-member-idx"), 10) || 0;
      const photos = currentFilteredCommittee.map(function (m) {
        return {
          src: m.image,
          caption: m.name + " | " + m.designation + " (Executive Committee 2026-27)"
        };
      });
      openLightbox(photos, idx, "Executive Committee 2026-27");
    });
  }

  function renderAllSections() {
    applySiteInfo();
    fillMarqueeTrack(track1, data.marqueeRow1 || []);
    fillMarqueeTrack(track2, data.marqueeRow2 || []);
    renderHomeEvents();
    syncEventTabs();
    renderEvents();
    renderAboutSections();
    syncCommitteeTabs();
    renderCommittee();
  }

  // Initial synchronous render from static js/data.js
  renderAllSections();

  // Hydrate live saved edits from Vercel Blob via /api/content
  if (window.location.protocol === "http:" || window.location.protocol === "https:") {
    fetch("/api/content", { cache: "no-store" })
      .then(function (res) {
        if (!res.ok) return null;
        return res.json();
      })
      .then(function (payload) {
        if (payload && payload.content && typeof payload.content === "object") {
          data = Object.assign({}, data, payload.content);
          window.KFS_DATA = data;
          renderAllSections();
        }
      })
      .catch(function () {
        // Keep static fallback silently if API is unavailable locally
      });
  }

  // Mobile Drawer & Accordion Submenus
  const menuToggle = document.getElementById("menu-toggle");
  const mobileDrawer = document.getElementById("mobile-drawer");
  const drawerClose = document.getElementById("drawer-close");

  function setDrawer(open) {
    if (!mobileDrawer || !menuToggle) return;
    mobileDrawer.classList.toggle("open", open);
    mobileDrawer.setAttribute("aria-hidden", open ? "false" : "true");
    menuToggle.setAttribute("aria-expanded", open ? "true" : "false");
    document.body.style.overflow = open ? "hidden" : "";
  }

  if (menuToggle && mobileDrawer && drawerClose) {
    menuToggle.addEventListener("click", function () {
      setDrawer(true);
    });
    drawerClose.addEventListener("click", function () {
      setDrawer(false);
    });
    mobileDrawer.querySelectorAll("a").forEach(function (link) {
      link.addEventListener("click", function () {
        setDrawer(false);
      });
    });
    mobileDrawer.querySelectorAll(".mobile-group-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const group = btn.closest(".mobile-group");
        if (group) group.classList.toggle("open");
      });
    });
  }

  // Keyboard Navigation
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") {
      navItems.forEach(function (item) {
        item.classList.remove("open");
        const t = item.querySelector(".nav-trigger");
        if (t) t.setAttribute("aria-expanded", "false");
      });
      if (lightbox && lightbox.classList.contains("open")) {
        closeLightbox();
      } else if (mobileDrawer && mobileDrawer.classList.contains("open")) {
        setDrawer(false);
      }
    } else if (lightbox && lightbox.classList.contains("open")) {
      if (e.key === "ArrowLeft") stepLightbox(-1);
      if (e.key === "ArrowRight") stepLightbox(1);
    }
  });

  // Smart Auto-Hide Header: hides on scroll down, reappears on decisive scroll up
  const siteHeader = document.getElementById("site-header");
  if (siteHeader) {
    let lastY = window.scrollY || 0;
    let upAccum = 0;
    let downAccum = 0;
    let ticking = false;

    function updateHeaderOnScroll() {
      ticking = false;
      const currentY = Math.max(0, window.scrollY || 0);
      const delta = currentY - lastY;
      lastY = currentY;

      if (currentY <= 80) {
        siteHeader.classList.remove("header-hidden");
        upAccum = 0;
        downAccum = 0;
        return;
      }

      if (delta > 0) {
        upAccum = 0;
        downAccum += delta;
        const hasOpenDropdown = navItems.some(function (item) {
          return item.classList.contains("open");
        });
        const isDrawerOpen = mobileDrawer && mobileDrawer.classList.contains("open");
        if (currentY > 100 && downAccum >= 20 && !hasOpenDropdown && !isDrawerOpen) {
          siteHeader.classList.add("header-hidden");
        }
      } else if (delta < 0) {
        downAccum = 0;
        upAccum += -delta;
        if (upAccum >= 45) {
          siteHeader.classList.remove("header-hidden");
        }
      }
    }

    window.addEventListener(
      "scroll",
      function () {
        if (!ticking) {
          ticking = true;
          window.requestAnimationFrame(updateHeaderOnScroll);
        }
      },
      { passive: true }
    );
  }
})();
