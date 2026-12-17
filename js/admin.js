// KUET Film Society Admin Dashboard Application

(function () {
  const CATEGORY_LABELS = {
    screenings: "Film Screenings (Chitroporbo)",
    festivals: "Festivals & Showcases (Chitrobilash)",
    workshops: "Workshops & Craft",
    collaborations: "Inter-University Collaborations",
    campus: "Campus Culture & Milestones"
  };

  const GROUP_LABELS = {
    leadership: "Leadership",
    secretaries: "Secretaries",
    assistant: "Assistant Secretaries",
    junior: "Junior Executives"
  };

  function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function slugify(str) {
    return (
      String(str || "event")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "") || "event-" + Date.now()
    );
  }

  const defaultData = deepClone(window.KFS_DATA || {});
  let draft = deepClone(defaultData);
  let isDirty = false;
  let storageConfigured = false;
  let lastUpdatedAt = null;
  let activeTab = "overview";

  // Elements
  const loginView = document.getElementById("login-view");
  const dashboardView = document.getElementById("dashboard-view");
  const loginForm = document.getElementById("login-form");
  const adminPasswordInput = document.getElementById("admin-password");
  const togglePwBtn = document.getElementById("toggle-pw-btn");
  const loginError = document.getElementById("login-error");
  const loginSubmit = document.getElementById("login-submit");

  const adminSidebar = document.getElementById("admin-sidebar");
  const sidebarToggle = document.getElementById("sidebar-toggle");
  const tabHeading = document.getElementById("tab-heading");
  const syncStatus = document.getElementById("sync-status");
  const dirtyBadge = document.getElementById("dirty-badge");
  const refreshBtn = document.getElementById("refresh-btn");
  const publishBtn = document.getElementById("publish-btn");
  const logoutBtn = document.getElementById("logout-btn");
  const toastEl = document.getElementById("toast");

  const editorModal = document.getElementById("editor-modal");
  const modalTitle = document.getElementById("modal-title");
  const modalBody = document.getElementById("modal-body");
  const modalClose = document.getElementById("modal-close");

  let toastTimer = null;
  function showToast(msg, isError) {
    toastEl.textContent = msg;
    toastEl.classList.toggle("toast-error", Boolean(isError));
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      toastEl.hidden = true;
    }, 4000);
  }

  function setDirty(flag) {
    isDirty = flag;
    dirtyBadge.hidden = !flag;
  }

  function updateSyncLabel(source) {
    if (!storageConfigured) {
      syncStatus.textContent = "Local preview mode (connect Vercel Blob for cloud save)";
      return;
    }
    if (source === "blob" && lastUpdatedAt) {
      syncStatus.textContent = "Live on Vercel Blob | Updated " + new Date(lastUpdatedAt).toLocaleString();
    } else if (source === "blob") {
      syncStatus.textContent = "Live on Vercel Blob";
    } else {
      syncStatus.textContent = "Vercel Blob ready (serving built-in defaults until first publish)";
    }
  }

  async function uploadImageFile(file, folder) {
    const fd = new FormData();
    fd.append("file", file);
    fd.append("folder", folder || "general");
    const res = await fetch("/api/upload", { method: "POST", body: fd });
    const payload = await res.json().catch(function () {
      return {};
    });
    if (!res.ok) {
      throw new Error(payload.error || "Image upload failed.");
    }
    return payload.url;
  }

  // Modal Helpers
  function openModal(title, html) {
    modalTitle.textContent = title;
    modalBody.innerHTML = html;
    editorModal.hidden = false;
  }

  function closeModal() {
    editorModal.hidden = true;
    modalBody.innerHTML = "";
  }

  modalClose.addEventListener("click", closeModal);
  editorModal.addEventListener("click", function (e) {
    if (e.target === editorModal) closeModal();
  });

  // Tab Switching
  const tabTitles = {
    overview: "Dashboard Overview",
    events: "Events & Galleries",
    committee: "Executive Committee 2026-27",
    site: "President & Site Info",
    media: "Sliding Marquee & History",
    backup: "Backup & Export"
  };

  function switchTab(tab) {
    activeTab = tab;
    tabHeading.textContent = tabTitles[tab] || "Dashboard";
    document.querySelectorAll(".side-link").forEach(function (btn) {
      btn.classList.toggle("active", btn.getAttribute("data-tab") === tab);
    });
    document.querySelectorAll(".tab-panel").forEach(function (panel) {
      panel.hidden = panel.id !== "tab-" + tab;
    });
    adminSidebar.classList.remove("open");
  }

  document.querySelectorAll(".side-link").forEach(function (btn) {
    btn.addEventListener("click", function () {
      switchTab(btn.getAttribute("data-tab"));
    });
  });

  document.addEventListener("click", function (e) {
    const jumpBtn = e.target.closest("[data-jump]");
    if (jumpBtn) {
      switchTab(jumpBtn.getAttribute("data-jump"));
    }
  });

  sidebarToggle.addEventListener("click", function () {
    adminSidebar.classList.toggle("open");
  });

  // Render Overview
  function renderOverview() {
    const events = draft.events || [];
    const committee = draft.committee || [];
    const totalEventPhotos = events.reduce(function (sum, ev) {
      return sum + (Array.isArray(ev.photos) ? ev.photos.length : 0);
    }, 0);
    const totalMarquee = (draft.marqueeRow1 || []).length + (draft.marqueeRow2 || []).length;

    document.getElementById("kpi-grid").innerHTML =
      '<div class="kpi-card"><span class="kpi-label">Total Events</span><span class="kpi-value">' +
      events.length +
      '</span><span class="kpi-sub">Across 5 event categories</span></div>' +
      '<div class="kpi-card"><span class="kpi-label">Event &amp; Archive Photos</span><span class="kpi-value">' +
      (totalEventPhotos + (draft.archivePhotos || []).length) +
      '</span><span class="kpi-sub">Featured in galleries &amp; lightbox</span></div>' +
      '<div class="kpi-card"><span class="kpi-label">Executive Committee</span><span class="kpi-value">' +
      committee.length +
      '</span><span class="kpi-sub">Active EC 2026-27 roster</span></div>' +
      '<div class="kpi-card"><span class="kpi-label">Marquee Frames</span><span class="kpi-value">' +
      totalMarquee +
      '</span><span class="kpi-sub">Dual-direction sliding rows</span></div>';

    const evMax = Math.max(1, events.length);
    document.getElementById("events-breakdown").innerHTML = Object.keys(CATEGORY_LABELS)
      .map(function (key) {
        const count = events.filter(function (ev) {
          return ev.category === key;
        }).length;
        const pct = Math.round((count / evMax) * 100);
        return (
          '<div><div class="breakdown-row-head"><span>' +
          escapeHtml(CATEGORY_LABELS[key]) +
          "</span><span>" +
          count +
          '</span></div><div class="bar-track"><div class="bar-fill" style="width:' +
          pct +
          '%"></div></div></div>'
        );
      })
      .join("");

    const ecMax = Math.max(1, committee.length);
    document.getElementById("committee-breakdown").innerHTML = Object.keys(GROUP_LABELS)
      .map(function (key) {
        const count = committee.filter(function (m) {
          return m.group === key;
        }).length;
        const pct = Math.round((count / ecMax) * 100);
        return (
          '<div><div class="breakdown-row-head"><span>' +
          escapeHtml(GROUP_LABELS[key]) +
          "</span><span>" +
          count +
          '</span></div><div class="bar-track"><div class="bar-fill" style="width:' +
          pct +
          '%"></div></div></div>'
        );
      })
      .join("");
  }

  // Render Events List
  const adminEvSearch = document.getElementById("admin-ev-search");
  const adminEvCatFilter = document.getElementById("admin-ev-cat-filter");
  const adminEventsList = document.getElementById("admin-events-list");

  function renderAdminEvents() {
    const q = adminEvSearch.value.trim().toLowerCase();
    const cat = adminEvCatFilter.value;
    const filtered = (draft.events || []).filter(function (ev) {
      const okCat = cat === "all" || ev.category === cat;
      const okQ =
        !q ||
        (ev.title || "").toLowerCase().indexOf(q) !== -1 ||
        (ev.date || "").toLowerCase().indexOf(q) !== -1;
      return okCat && okQ;
    });

    if (!filtered.length) {
      adminEventsList.innerHTML = '<div class="panel-box">No events match your filter.</div>';
      return;
    }

    adminEventsList.innerHTML = filtered
      .map(function (ev) {
        const photos = Array.isArray(ev.photos) ? ev.photos : [];
        const lead = photos[0] ? photos[0].src : "assets/logo.jpg";
        return (
          '<article class="item-row-card">' +
          '<img class="item-thumb" src="' +
          escapeHtml(lead) +
          '" alt="' +
          escapeHtml(ev.title) +
          '" />' +
          '<div><div class="item-meta"><span>' +
          escapeHtml(ev.categoryLabel || CATEGORY_LABELS[ev.category] || ev.category) +
          '</span><span class="item-date">' +
          escapeHtml(ev.date) +
          " | " +
          photos.length +
          ' photos</span></div><h3 class="item-title">' +
          escapeHtml(ev.title) +
          '</h3><p class="item-desc">' +
          escapeHtml(ev.summary) +
          '</p></div><div class="item-actions">' +
          '<button type="button" class="btn btn-outline-dark btn-xs" data-edit-ev="' +
          escapeHtml(ev.id) +
          '">Edit</button>' +
          '<button type="button" class="btn btn-outline-dark btn-xs" data-del-ev="' +
          escapeHtml(ev.id) +
          '">Delete</button>' +
          "</div></article>"
        );
      })
      .join("");
  }

  function openEventEditor(existingId) {
    const isNew = !existingId;
    const found = isNew
      ? null
      : (draft.events || []).find(function (ev) {
          return ev.id === existingId;
        });
    const ev = found
      ? deepClone(found)
      : {
          id: "",
          title: "",
          bengaliTitle: "",
          category: "screenings",
          categoryLabel: CATEGORY_LABELS.screenings,
          date: "",
          summary: "",
          caption: "",
          highlights: [],
          fbUrl: "https://www.facebook.com/kuetfilmsociety/",
          photos: []
        };

    const catOptions = Object.keys(CATEGORY_LABELS)
      .map(function (k) {
        return (
          '<option value="' +
          k +
          '"' +
          (ev.category === k ? " selected" : "") +
          ">" +
          escapeHtml(CATEGORY_LABELS[k]) +
          "</option>"
        );
      })
      .join("");

    openModal(
      isNew ? "Add New Event" : "Edit Event",
      '<form id="modal-ev-form">' +
        '<div class="field"><label>Event Title</label><input type="text" id="mev-title" required value="' +
        escapeHtml(ev.title) +
        '" /></div>' +
        '<div class="field-pair">' +
        '<div class="field"><label>Bengali Subtitle (Optional)</label><input type="text" id="mev-bn" value="' +
        escapeHtml(ev.bengaliTitle) +
        '" /></div>' +
        '<div class="field"><label>Date</label><input type="text" id="mev-date" required value="' +
        escapeHtml(ev.date) +
        '" placeholder="10 September 2026" /></div>' +
        "</div>" +
        '<div class="field-pair">' +
        '<div class="field"><label>Category</label><select id="mev-cat">' +
        catOptions +
        "</select></div>" +
        '<div class="field"><label>Facebook Post URL</label><input type="url" id="mev-fb" value="' +
        escapeHtml(ev.fbUrl) +
        '" /></div>' +
        "</div>" +
        '<div class="field"><label>Summary</label><textarea id="mev-summary" rows="3" required>' +
        escapeHtml(ev.summary) +
        "</textarea></div>" +
        '<div class="field"><label>Highlights (comma-separated)</label><input type="text" id="mev-hl" value="' +
        escapeHtml((ev.highlights || []).join(", ")) +
        '" placeholder="Full Auditorium, Open Mic, Chitroporbo" /></div>' +
        '<div class="field"><label>Event Photos (' +
        ev.photos.length +
        ')</label><div class="upload-row" style="margin-bottom:8px;">' +
        '<input type="text" id="mev-new-photo-url" placeholder="Paste image URL or upload file ->" />' +
        '<button type="button" id="mev-add-url-btn" class="btn btn-outline-dark btn-xs">Add URL</button>' +
        '<label class="btn btn-crimson btn-xs upload-lbl">Upload Photo<input type="file" id="mev-upload-photo" accept="image/*" multiple hidden /></label>' +
        '</div><div id="mev-photos-list" class="modal-photos-list"></div></div>' +
        '<button type="submit" class="btn btn-crimson btn-full">Save Event to Draft</button>' +
        "</form>"
    );

    const photosListEl = document.getElementById("mev-photos-list");

    function renderModalPhotos() {
      if (!ev.photos.length) {
        photosListEl.innerHTML = '<p class="muted-text">No photos added yet.</p>';
        return;
      }
      photosListEl.innerHTML = ev.photos
        .map(function (p, i) {
          return (
            '<div class="modal-photo-row">' +
            '<img src="' +
            escapeHtml(p.src) +
            '" alt="" />' +
            '<input type="text" value="' +
            escapeHtml(p.src) +
            '" data-p-src="' +
            i +
            '" placeholder="Image path/URL" />' +
            '<input type="text" value="' +
            escapeHtml(p.caption) +
            '" data-p-cap="' +
            i +
            '" placeholder="Caption" />' +
            '<button type="button" class="btn btn-outline-dark btn-xs" data-p-del="' +
            i +
            '">Remove</button>' +
            "</div>"
          );
        })
        .join("");
    }

    renderModalPhotos();

    photosListEl.addEventListener("input", function (e) {
      const sIdx = e.target.getAttribute("data-p-src");
      const cIdx = e.target.getAttribute("data-p-cap");
      if (sIdx !== null) ev.photos[parseInt(sIdx, 10)].src = e.target.value;
      if (cIdx !== null) ev.photos[parseInt(cIdx, 10)].caption = e.target.value;
    });

    photosListEl.addEventListener("click", function (e) {
      const delBtn = e.target.closest("[data-p-del]");
      if (!delBtn) return;
      ev.photos.splice(parseInt(delBtn.getAttribute("data-p-del"), 10), 1);
      renderModalPhotos();
    });

    document.getElementById("mev-add-url-btn").addEventListener("click", function () {
      const inp = document.getElementById("mev-new-photo-url");
      const url = inp.value.trim();
      if (!url) return;
      ev.photos.push({ src: url, caption: document.getElementById("mev-title").value.trim() || "Event Photo" });
      inp.value = "";
      renderModalPhotos();
    });

    document.getElementById("mev-upload-photo").addEventListener("change", async function (e) {
      const files = Array.from(e.target.files || []);
      for (const file of files) {
        try {
          showToast("Uploading " + file.name + "...");
          const url = await uploadImageFile(file, "events");
          ev.photos.push({ src: url, caption: file.name.replace(/\.[^.]+$/, "") });
          renderModalPhotos();
          showToast("Uploaded " + file.name);
        } catch (err) {
          showToast(err.message, true);
        }
      }
      e.target.value = "";
    });

    document.getElementById("modal-ev-form").addEventListener("submit", function (e) {
      e.preventDefault();
      const title = document.getElementById("mev-title").value.trim();
      const cat = document.getElementById("mev-cat").value;
      ev.title = title;
      ev.bengaliTitle = document.getElementById("mev-bn").value.trim();
      ev.date = document.getElementById("mev-date").value.trim();
      ev.category = cat;
      ev.categoryLabel = CATEGORY_LABELS[cat] || cat;
      ev.fbUrl = document.getElementById("mev-fb").value.trim();
      ev.summary = document.getElementById("mev-summary").value.trim();
      ev.caption = ev.summary;
      ev.highlights = document
        .getElementById("mev-hl")
        .value.split(",")
        .map(function (s) {
          return s.trim();
        })
        .filter(Boolean);

      if (isNew) {
        ev.id = slugify(title) + "-" + String(Date.now()).slice(-4);
        draft.events.unshift(ev);
      } else {
        const idx = draft.events.findIndex(function (item) {
          return item.id === existingId;
        });
        if (idx !== -1) draft.events[idx] = ev;
      }
      setDirty(true);
      closeModal();
      renderAllAdmin();
      showToast("Event saved to draft. Click Save & Publish Live to update website.");
    });
  }

  adminEvSearch.addEventListener("input", renderAdminEvents);
  adminEvCatFilter.addEventListener("change", renderAdminEvents);
  document.getElementById("add-event-btn").addEventListener("click", function () {
    openEventEditor(null);
  });
  document.getElementById("qa-add-event").addEventListener("click", function () {
    switchTab("events");
    openEventEditor(null);
  });

  adminEventsList.addEventListener("click", function (e) {
    const editBtn = e.target.closest("[data-edit-ev]");
    if (editBtn) {
      openEventEditor(editBtn.getAttribute("data-edit-ev"));
      return;
    }
    const delBtn = e.target.closest("[data-del-ev]");
    if (delBtn) {
      const id = delBtn.getAttribute("data-del-ev");
      if (!confirm("Delete this event from the draft?")) return;
      draft.events = (draft.events || []).filter(function (ev) {
        return ev.id !== id;
      });
      setDirty(true);
      renderAllAdmin();
      showToast("Event removed from draft.");
    }
  });

  // Render Executive Committee List
  const adminEcSearch = document.getElementById("admin-ec-search");
  const adminEcGroupFilter = document.getElementById("admin-ec-group-filter");
  const adminCommitteeList = document.getElementById("admin-committee-list");

  function renderAdminCommittee() {
    const q = adminEcSearch.value.trim().toLowerCase();
    const grp = adminEcGroupFilter.value;
    const filtered = (draft.committee || []).filter(function (m) {
      const okGrp = grp === "all" || m.group === grp;
      const okQ =
        !q ||
        (m.name || "").toLowerCase().indexOf(q) !== -1 ||
        (m.designation || "").toLowerCase().indexOf(q) !== -1;
      return okGrp && okQ;
    });

    if (!filtered.length) {
      adminCommitteeList.innerHTML = '<div class="panel-box" style="grid-column:1/-1;">No members found.</div>';
      return;
    }

    adminCommitteeList.innerHTML = filtered
      .map(function (m) {
        return (
          '<article class="admin-ec-card">' +
          '<img src="' +
          escapeHtml(m.image || "assets/logo.jpg") +
          '" alt="' +
          escapeHtml(m.name) +
          '" loading="lazy" />' +
          '<div class="admin-ec-body">' +
          '<span class="admin-ec-role">' +
          escapeHtml(m.designation) +
          "</span>" +
          '<h3 class="admin-ec-name">' +
          escapeHtml(m.name) +
          "</h3>" +
          '<div class="admin-ec-actions">' +
          '<button type="button" class="btn btn-outline-dark btn-xs" data-edit-ec="' +
          m.id +
          '">Edit</button>' +
          '<button type="button" class="btn btn-outline-dark btn-xs" data-del-ec="' +
          m.id +
          '">Delete</button>' +
          "</div></div></article>"
        );
      })
      .join("");
  }

  function openMemberEditor(memberId) {
    const isNew = memberId === null || memberId === undefined;
    const found = isNew
      ? null
      : (draft.committee || []).find(function (m) {
          return String(m.id) === String(memberId);
        });
    const m = found
      ? deepClone(found)
      : {
          id: Date.now(),
          name: "",
          designation: "",
          group: "junior",
          image: "assets/logo.jpg",
          fbPhotoUrl: ""
        };

    const groupOpts = Object.keys(GROUP_LABELS)
      .map(function (k) {
        return (
          '<option value="' +
          k +
          '"' +
          (m.group === k ? " selected" : "") +
          ">" +
          escapeHtml(GROUP_LABELS[k]) +
          "</option>"
        );
      })
      .join("");

    openModal(
      isNew ? "Add Committee Member" : "Edit Committee Member",
      '<form id="modal-ec-form">' +
        '<div class="field"><label>Full Name</label><input type="text" id="mec-name" required value="' +
        escapeHtml(m.name) +
        '" /></div>' +
        '<div class="field-pair">' +
        '<div class="field"><label>Designation</label><input type="text" id="mec-desig" required value="' +
        escapeHtml(m.designation) +
        '" placeholder="Junior Executive" /></div>' +
        '<div class="field"><label>Role Group</label><select id="mec-group">' +
        groupOpts +
        "</select></div>" +
        "</div>" +
        '<div class="field"><label>Member Photo URL or Path</label><div class="upload-row">' +
        '<input type="text" id="mec-image" required value="' +
        escapeHtml(m.image) +
        '" />' +
        '<label class="btn btn-crimson btn-xs upload-lbl">Upload<input type="file" id="mec-upload" accept="image/*" hidden /></label>' +
        "</div></div>" +
        '<button type="submit" class="btn btn-crimson btn-full">Save Member to Draft</button>' +
        "</form>"
    );

    document.getElementById("mec-upload").addEventListener("change", async function (e) {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      try {
        showToast("Uploading portrait...");
        const url = await uploadImageFile(file, "committee");
        document.getElementById("mec-image").value = url;
        showToast("Portrait uploaded.");
      } catch (err) {
        showToast(err.message, true);
      }
      e.target.value = "";
    });

    document.getElementById("modal-ec-form").addEventListener("submit", function (e) {
      e.preventDefault();
      m.name = document.getElementById("mec-name").value.trim();
      m.designation = document.getElementById("mec-desig").value.trim();
      m.group = document.getElementById("mec-group").value;
      m.image = document.getElementById("mec-image").value.trim();

      if (isNew) {
        const maxId = (draft.committee || []).reduce(function (mx, item) {
          return Math.max(mx, Number(item.id) || 0);
        }, 0);
        m.id = maxId + 1;
        draft.committee.push(m);
      } else {
        const idx = draft.committee.findIndex(function (item) {
          return String(item.id) === String(memberId);
        });
        if (idx !== -1) draft.committee[idx] = m;
      }
      setDirty(true);
      closeModal();
      renderAllAdmin();
      showToast("Committee member saved to draft.");
    });
  }

  adminEcSearch.addEventListener("input", renderAdminCommittee);
  adminEcGroupFilter.addEventListener("change", renderAdminCommittee);
  document.getElementById("add-member-btn").addEventListener("click", function () {
    openMemberEditor(null);
  });
  document.getElementById("qa-add-member").addEventListener("click", function () {
    switchTab("committee");
    openMemberEditor(null);
  });

  adminCommitteeList.addEventListener("click", function (e) {
    const editBtn = e.target.closest("[data-edit-ec]");
    if (editBtn) {
      openMemberEditor(editBtn.getAttribute("data-edit-ec"));
      return;
    }
    const delBtn = e.target.closest("[data-del-ec]");
    if (delBtn) {
      const id = delBtn.getAttribute("data-del-ec");
      if (!confirm("Remove this member from the draft?")) return;
      draft.committee = (draft.committee || []).filter(function (m) {
        return String(m.id) !== String(id);
      });
      setDirty(true);
      renderAllAdmin();
      showToast("Member removed from draft.");
    }
  });

  // Render & Apply President & Site Info
  function renderSiteForm() {
    const info = draft.siteInfo || (defaultData.siteInfo ? deepClone(defaultData.siteInfo) : {});
    draft.siteInfo = info;
    const p = info.president || {};
    const c = info.contact || {};

    document.getElementById("pres-name").value = p.name || "";
    document.getElementById("pres-role").value = p.role || "";
    document.getElementById("pres-sign-meta").value = p.signMeta || "";
    document.getElementById("pres-image").value = p.image || "assets/president.jpg";
    document.getElementById("pres-quote").value = p.quote || "";
    document.getElementById("pres-p1").value = (p.paragraphs && p.paragraphs[0]) || "";
    document.getElementById("pres-p2").value = (p.paragraphs && p.paragraphs[1]) || "";

    document.getElementById("hero-desc-input").value = info.heroDesc || "";
    const stats = info.stats || [];
    document.getElementById("stats-edit-grid").innerHTML = [0, 1, 2, 3]
      .map(function (i) {
        const st = stats[i] || { value: "", label: "" };
        return (
          '<div class="field" style="margin-bottom:0"><label>Stat #' +
          (i + 1) +
          ' Value</label><input type="text" data-stat-val="' +
          i +
          '" value="' +
          escapeHtml(st.value) +
          '" /></div>' +
          '<div class="field" style="margin-bottom:0"><label>Stat #' +
          (i + 1) +
          ' Label</label><input type="text" data-stat-lbl="' +
          i +
          '" value="' +
          escapeHtml(st.label) +
          '" /></div>'
        );
      })
      .join("");

    document.getElementById("contact-address").value = c.address || "";
    document.getElementById("contact-map").value = c.mapUrl || "";
    document.getElementById("contact-phone").value = c.phone || "";
    document.getElementById("contact-email").value = c.email || "";
    document.getElementById("contact-fb").value = c.facebook || "";
    document.getElementById("contact-ig").value = c.instagram || "";
    document.getElementById("contact-yt").value = c.youtube || "";
    document.getElementById("contact-form-url").value = c.joinFormUrl || "";
  }

  document.getElementById("pres-upload").addEventListener("change", async function (e) {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    try {
      showToast("Uploading President portrait...");
      const url = await uploadImageFile(file, "president");
      document.getElementById("pres-image").value = url;
      showToast("Portrait uploaded. Click Apply Site & President Changes.");
    } catch (err) {
      showToast(err.message, true);
    }
    e.target.value = "";
  });

  document.getElementById("apply-site-btn").addEventListener("click", function () {
    const stats = [0, 1, 2, 3].map(function (i) {
      return {
        value: document.querySelector('[data-stat-val="' + i + '"]').value.trim(),
        label: document.querySelector('[data-stat-lbl="' + i + '"]').value.trim()
      };
    });

    draft.siteInfo = {
      heroDesc: document.getElementById("hero-desc-input").value.trim(),
      stats: stats,
      president: {
        name: document.getElementById("pres-name").value.trim(),
        role: document.getElementById("pres-role").value.trim(),
        org: "KUET Film Society",
        image: document.getElementById("pres-image").value.trim(),
        quote: document.getElementById("pres-quote").value.trim(),
        paragraphs: [
          document.getElementById("pres-p1").value.trim(),
          document.getElementById("pres-p2").value.trim()
        ].filter(Boolean),
        signMeta: document.getElementById("pres-sign-meta").value.trim()
      },
      contact: {
        address: document.getElementById("contact-address").value.trim(),
        mapUrl: document.getElementById("contact-map").value.trim(),
        phone: document.getElementById("contact-phone").value.trim(),
        email: document.getElementById("contact-email").value.trim(),
        facebook: document.getElementById("contact-fb").value.trim(),
        instagram: document.getElementById("contact-ig").value.trim(),
        youtube: document.getElementById("contact-yt").value.trim(),
        joinFormUrl: document.getElementById("contact-form-url").value.trim()
      }
    };
    setDirty(true);
    showToast("Site & President info updated in draft. Click Save & Publish Live to go live.");
  });

  // Render Marquee & History
  function renderMediaGrid(containerId, listKey) {
    const el = document.getElementById(containerId);
    const items = draft[listKey] || [];
    el.innerHTML = items
      .map(function (item, idx) {
        return (
          '<article class="media-admin-card">' +
          '<img src="' +
          escapeHtml(item.src) +
          '" alt="' +
          escapeHtml(item.caption) +
          '" loading="lazy" />' +
          '<div class="media-admin-body"><p>' +
          escapeHtml(item.caption) +
          '</p><div class="admin-ec-actions">' +
          '<button type="button" class="btn btn-outline-dark btn-xs" data-media-del="' +
          listKey +
          ":" +
          idx +
          '">Delete</button>' +
          "</div></div></article>"
        );
      })
      .join("");
  }

  function openSlideModal(listKey, title) {
    openModal(
      title,
      '<form id="modal-slide-form">' +
        '<div class="field"><label>Image URL or Path</label><div class="upload-row">' +
        '<input type="text" id="ms-src" required placeholder="https://... or assets/..." />' +
        '<label class="btn btn-crimson btn-xs upload-lbl">Upload<input type="file" id="ms-upload" accept="image/*" hidden /></label>' +
        "</div></div>" +
        '<div class="field"><label>Caption</label><input type="text" id="ms-cap" required placeholder="Moment description" /></div>' +
        '<button type="submit" class="btn btn-crimson btn-full">Add to Draft</button>' +
        "</form>"
    );

    document.getElementById("ms-upload").addEventListener("change", async function (e) {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      try {
        showToast("Uploading image...");
        const url = await uploadImageFile(file, listKey);
        document.getElementById("ms-src").value = url;
        showToast("Uploaded.");
      } catch (err) {
        showToast(err.message, true);
      }
      e.target.value = "";
    });

    document.getElementById("modal-slide-form").addEventListener("submit", function (e) {
      e.preventDefault();
      draft[listKey].unshift({
        src: document.getElementById("ms-src").value.trim(),
        caption: document.getElementById("ms-cap").value.trim()
      });
      setDirty(true);
      closeModal();
      renderAllAdmin();
      showToast("Photo added to draft.");
    });
  }

  function renderTimelineAdmin() {
    const el = document.getElementById("admin-timeline-list");
    el.innerHTML = (draft.timeline || [])
      .map(function (t, idx) {
        return (
          '<article class="panel-box" style="display:flex;justify-content:space-between;gap:16px;align-items:center;">' +
          '<div><div class="item-meta"><span>' +
          escapeHtml(t.year) +
          '</span></div><h3 class="item-title">' +
          escapeHtml(t.title) +
          '</h3><p class="item-desc">' +
          escapeHtml(t.text) +
          '</p></div><button type="button" class="btn btn-outline-dark btn-xs" data-tl-del="' +
          idx +
          '">Delete</button></article>'
        );
      })
      .join("");
  }

  document.getElementById("add-m1-btn").addEventListener("click", function () {
    openSlideModal("marqueeRow1", "Add Photo to Marquee Row 1");
  });
  document.getElementById("add-m2-btn").addEventListener("click", function () {
    openSlideModal("marqueeRow2", "Add Photo to Marquee Row 2");
  });
  document.getElementById("add-archive-btn").addEventListener("click", function () {
    openSlideModal("archivePhotos", "Add Photo to Chaplin Fest Archive");
  });

  document.getElementById("add-timeline-btn").addEventListener("click", function () {
    openModal(
      "Add History Milestone",
      '<form id="modal-tl-form">' +
        '<div class="field-pair">' +
        '<div class="field"><label>Year</label><input type="text" id="mtl-year" required placeholder="2026" /></div>' +
        '<div class="field"><label>Milestone Title</label><input type="text" id="mtl-title" required /></div>' +
        "</div>" +
        '<div class="field"><label>Description</label><textarea id="mtl-text" rows="3" required></textarea></div>' +
        '<button type="submit" class="btn btn-crimson btn-full">Add Milestone</button>' +
        "</form>"
    );
    document.getElementById("modal-tl-form").addEventListener("submit", function (e) {
      e.preventDefault();
      draft.timeline.push({
        year: document.getElementById("mtl-year").value.trim(),
        title: document.getElementById("mtl-title").value.trim(),
        text: document.getElementById("mtl-text").value.trim()
      });
      setDirty(true);
      closeModal();
      renderAllAdmin();
      showToast("Milestone added to draft.");
    });
  });

  document.getElementById("tab-media").addEventListener("click", function (e) {
    const delMedia = e.target.closest("[data-media-del]");
    if (delMedia) {
      const parts = delMedia.getAttribute("data-media-del").split(":");
      const key = parts[0];
      const idx = parseInt(parts[1], 10);
      if (confirm("Remove this photo from draft?")) {
        draft[key].splice(idx, 1);
        setDirty(true);
        renderAllAdmin();
      }
      return;
    }
    const delTl = e.target.closest("[data-tl-del]");
    if (delTl) {
      const idx = parseInt(delTl.getAttribute("data-tl-del"), 10);
      if (confirm("Remove this timeline milestone from draft?")) {
        draft.timeline.splice(idx, 1);
        setDirty(true);
        renderAllAdmin();
      }
    }
  });

  // Backup & Export
  function downloadText(filename, text, mime) {
    const blob = new Blob([text], { type: mime });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  document.getElementById("export-json-btn").addEventListener("click", function () {
    downloadText("kfs-content.json", JSON.stringify(draft, null, 2), "application/json");
  });

  document.getElementById("export-datajs-btn").addEventListener("click", function () {
    const code =
      "// KUET Film Society Structured Data\nwindow.KFS_DATA = " +
      JSON.stringify(draft, null, 2) +
      ";\n";
    downloadText("data.js", code, "application/javascript");
  });

  document.getElementById("reset-defaults-btn").addEventListener("click", function () {
    if (!confirm("Reset draft to built-in static defaults? You can still choose whether to publish.")) return;
    draft = deepClone(defaultData);
    setDirty(true);
    renderAllAdmin();
    showToast("Draft reset to built-in defaults.");
  });

  function renderAllAdmin() {
    renderOverview();
    renderAdminEvents();
    renderAdminCommittee();
    renderSiteForm();
    renderMediaGrid("m1-list", "marqueeRow1");
    renderMediaGrid("m2-list", "marqueeRow2");
    renderTimelineAdmin();
    renderMediaGrid("admin-archive-list", "archivePhotos");
  }

  async function loadLiveContent() {
    try {
      const res = await fetch("/api/content", { cache: "no-store" });
      if (!res.ok) {
        updateSyncLabel("default");
        return;
      }
      const payload = await res.json();
      if (payload && payload.content) {
        draft = Object.assign(deepClone(defaultData), payload.content);
        lastUpdatedAt = payload.updatedAt || payload.content.updatedAt || null;
        updateSyncLabel("blob");
      } else {
        updateSyncLabel("default");
      }
      setDirty(false);
      renderAllAdmin();
    } catch {
      updateSyncLabel("default");
    }
  }

  refreshBtn.addEventListener("click", function () {
    if (isDirty && !confirm("Discard unsaved draft changes and reload live data?")) return;
    loadLiveContent();
  });

  publishBtn.addEventListener("click", async function () {
    publishBtn.disabled = true;
    publishBtn.textContent = "Publishing...";
    try {
      const res = await fetch("/api/content", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: draft })
      });
      const payload = await res.json().catch(function () {
        return {};
      });
      if (!res.ok) {
        throw new Error(payload.error || "Failed to publish.");
      }
      lastUpdatedAt = payload.updatedAt || new Date().toISOString();
      setDirty(false);
      updateSyncLabel("blob");
      showToast("Published live! Public website pages now reflect your changes.");
    } catch (err) {
      showToast(err.message, true);
    } finally {
      publishBtn.disabled = false;
      publishBtn.textContent = "Save & Publish Live";
    }
  });

  // Authentication Flow
  togglePwBtn.addEventListener("click", function () {
    const isPw = adminPasswordInput.type === "password";
    adminPasswordInput.type = isPw ? "text" : "password";
    togglePwBtn.textContent = isPw ? "Hide" : "Show";
  });

  loginForm.addEventListener("submit", async function (e) {
    e.preventDefault();
    loginError.hidden = true;
    loginSubmit.disabled = true;
    loginSubmit.textContent = "Signing In...";
    try {
      const res = await fetch("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: adminPasswordInput.value })
      });
      const contentType = res.headers.get("content-type") || "";
      const isJson = contentType.indexOf("application/json") !== -1;
      const payload = isJson
        ? await res.json().catch(function () {
            return {};
          })
        : {};
      if (!res.ok) {
        if (!isJson && (res.status === 404 || res.status === 501 || res.status === 405)) {
          throw new Error("Admin API is unavailable on a static server. Start local server.mjs or use the live Vercel URL.");
        }
        throw new Error(payload.error || "Invalid credentials.");
      }
      adminPasswordInput.value = "";
      loginView.hidden = true;
      dashboardView.hidden = false;
      renderAllAdmin();
      await loadLiveContent();
    } catch (err) {
      loginError.textContent = err.message;
      loginError.hidden = false;
    } finally {
      loginSubmit.disabled = false;
      loginSubmit.textContent = "Sign In to Dashboard";
    }
  });

  logoutBtn.addEventListener("click", async function () {
    await fetch("/api/login", { method: "DELETE" }).catch(function () {});
    dashboardView.hidden = true;
    loginView.hidden = false;
  });

  async function init() {
    try {
      const res = await fetch("/api/login", { cache: "no-store" });
      if (res.ok) {
        const info = await res.json();
        storageConfigured = Boolean(info.storageConfigured);
        if (info.authenticated) {
          loginView.hidden = true;
          dashboardView.hidden = false;
          renderAllAdmin();
          await loadLiveContent();
          return;
        }
      }
    } catch {
      // Fall back to showing login view
    }
    loginView.hidden = false;
    dashboardView.hidden = true;
  }

  init();
})();
