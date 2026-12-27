(() => {
  "use strict";

  const RELEASE_REPO = "ebdbdidnndbd/nexah-links";
  const DEFAULT_APK_URL = `https://github.com/${RELEASE_REPO}/releases/latest/download/nexaH.apk`;
  const EDGE_RELEASE_API = "/api/release";
  const GITHUB_RELEASE_API = `https://api.github.com/repos/${RELEASE_REPO}/releases/latest`;
  const ANDROID_PACKAGE = "com.mynotex.v2";
  const REEL_DURATION_MS = 4800;

  const isAndroid = /Android/i.test(navigator.userAgent || "");
  const prefersReducedMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let toastTimer = null;

  const CHAPTERS = [
    {
      title: "تمويه حقيقي يتغيّر حسب حاجتك",
      desc: "تبديل أيقونة واسم التطبيق مباشرة من النظام إلى الحاسبة أو مفكرة السادس أو المترجم أو مدير الملفات أو الطقس أو التقويم أو الساعة — مع إخفاء تلقائي بمجرد مغادرة الشاشة."
    },
    {
      title: "تشفير AES-GCM ومنع تصوير الشاشة",
      desc: "البيانات الحساسة تمر بتشفير AES-GCM، مع خيار منع لقطات وتسجيل الشاشة (FLAG_SECURE)، قفل بالبصمة، وتعطيل النسخ الاحتياطي التلقائي للنظام."
    },
    {
      title: "بطاقة هوية 3D QR جاهزة للمشاركة",
      desc: "تقدر تدور البطاقة وتختار بين 4 ثيمات وتصدّرها كصورة عالية الدقة؛ بمجرد مسحها يفتح حسابك مباشرة برابط موثّق على nexa-h.pages.dev."
    },
    {
      title: "روابط موثّقة تفتح التطبيق فوراً",
      desc: "روابط الحسابات والمساحات مربوطة بملف assetlinks.json وبصمة التوقيع، فتفتح مباشرة داخل nexaH من تيليجرام وواتساب وتمنع التطبيقات الأخرى من انتحالها."
    },
    {
      title: "مساعد ذكي محلي وتحديثات OTA",
      desc: "أدوات ذكية تعمل بمحرك مشفّر محلياً داخل التطبيق، مع تنبيه وتحديث مباشر من داخل nexaH أول ما ينزل إصدار جديد بدون عناء البحث عن APK."
    }
  ];

  function sanitizeToken(raw) {
    let s = String(raw || "");
    try { s = decodeURIComponent(s); } catch (_) {}
    return s.trim().replace(/^[/@]+/, "").replace(/[.#$[\]/\s<>"'`&]/g, "").slice(0, 48);
  }

  function parseRoute(pathname) {
    const segs = pathname.split("/").filter(Boolean);
    if (segs.length === 0) return { mode: "landing", value: "" };
    const first = segs[0];
    if (first.startsWith("@")) {
      const h = sanitizeToken(first);
      return h ? { mode: "profile", value: h } : { mode: "landing", value: "" };
    }
    if (first.toLowerCase() === "u" && segs.length >= 2) {
      const h = sanitizeToken(segs[1]);
      return h ? { mode: "profile", value: h } : { mode: "landing", value: "" };
    }
    if (first.toLowerCase() === "c" && segs.length >= 2) {
      const id = sanitizeToken(segs[1]);
      return id ? { mode: "space", value: id } : { mode: "landing", value: "" };
    }
    if (first.toLowerCase() === "invite" && segs.length >= 2) {
      const code = sanitizeToken(segs[1]);
      return code ? { mode: "invite", value: code } : { mode: "landing", value: "" };
    }
    return { mode: "landing", value: "" };
  }

  function buildIntentUrl(route) {
    const safePath = window.location.pathname || "/";
    const fallbackUrl = encodeURIComponent(`${window.location.origin}${safePath}?not_installed=1`);
    let target = "open";
    if (route.mode === "profile") target = `u/${encodeURIComponent(route.value)}`;
    else if (route.mode === "space") target = `c/${encodeURIComponent(route.value)}`;
    else if (route.mode === "invite") target = `invite/${encodeURIComponent(route.value)}`;
    return `intent://${target}#Intent;scheme=mynotex;package=${ANDROID_PACKAGE};S.browser_fallback_url=${fallbackUrl};end`;
  }

  function showToast(msg) {
    const bar = document.getElementById("toastBar");
    const txt = document.getElementById("toastText");
    if (!bar || !txt) return;
    txt.textContent = msg;
    bar.hidden = false;
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { bar.hidden = true; }, 2900);
  }

  async function copyText(val, okMsg) {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(val);
      } else {
        const ta = document.createElement("textarea");
        ta.value = val;
        ta.setAttribute("readonly", "");
        ta.className = "sr-copy-buffer";
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
      }
      showToast(okMsg);
      return true;
    } catch (_) {
      showToast("تعذر النسخ التلقائي — انسخ النص يدوياً.");
      return false;
    }
  }

  function bindThemeSwitcher(groupId, targetId) {
    const group = document.getElementById(groupId);
    const target = document.getElementById(targetId);
    if (!group || !target) return;
    const btns = group.querySelectorAll(".t-dot");
    btns.forEach((btn) => {
      btn.addEventListener("click", () => {
        const theme = btn.getAttribute("data-theme") || "cosmic";
        target.setAttribute("data-theme", theme);
        btns.forEach((b) => b.classList.toggle("is-active", b === btn));
      });
    });
  }

  function setupTilt(el, maxDeg) {
    if (!el || prefersReducedMotion || !window.matchMedia("(pointer: fine)").matches) return;
    let raf = null;
    let rx = 0, ry = 0, gx = 50, gy = 20;
    const flush = () => {
      el.style.setProperty("--rx", `${rx.toFixed(2)}deg`);
      el.style.setProperty("--ry", `${ry.toFixed(2)}deg`);
      el.style.setProperty("--gx", `${gx.toFixed(1)}%`);
      el.style.setProperty("--gy", `${gy.toFixed(1)}%`);
      raf = null;
    };
    el.addEventListener("pointermove", (e) => {
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const nx = (e.clientX - r.left) / r.width;
      const ny = (e.clientY - r.top) / r.height;
      ry = (nx - 0.5) * maxDeg * 2;
      rx = (0.5 - ny) * maxDeg * 2;
      gx = nx * 100;
      gy = ny * 100;
      if (!raf) raf = requestAnimationFrame(flush);
    });
    const reset = () => { rx = 0; ry = 0; gx = 50; gy = 20; if (!raf) raf = requestAnimationFrame(flush); };
    el.addEventListener("pointerleave", reset);
    el.addEventListener("pointercancel", reset);
  }

  function applyRouteUI(route) {
    const landing = document.getElementById("heroLanding");
    const pass = document.getElementById("heroPass");
    const sticky = document.getElementById("stickyBar");
    if (route.mode === "landing" || !landing || !pass) return false;

    landing.hidden = true;
    pass.hidden = false;
    if (sticky) sticky.hidden = true;

    const badge = document.getElementById("passTypeBadge");
    const avatar = document.getElementById("passAvatarLetter");
    const title = document.getElementById("passTitle");
    const handle = document.getElementById("passHandle");
    const desc = document.getElementById("passSubtitle");
    const openBtn = document.getElementById("openAppBtn");
    const copyBtn = document.getElementById("copyLinkBtn");
    const copyTxt = document.getElementById("copyLinkText");

    if (avatar) avatar.textContent = (route.value.charAt(0) || "n").toUpperCase();

    if (route.mode === "profile") {
      if (badge) badge.textContent = "ID PASS";
      if (title) title.textContent = "ملف شخصي على nexaH";
      if (handle) handle.textContent = `@${route.value}`;
      if (desc) desc.textContent = "افتح الحساب مباشرة داخل التطبيق، أو حمّل أحدث نسخة للأندرويد للانضمام.";
    } else if (route.mode === "space") {
      if (badge) badge.textContent = "SPACE PASS";
      if (title) title.textContent = "دعوة لمساحة على nexaH";
      if (handle) handle.textContent = `c/${route.value}`;
      if (desc) desc.textContent = "افتح المساحة مباشرة داخل التطبيق، أو حمّل أحدث نسخة للمشاركة فيها.";
    } else if (route.mode === "invite") {
      if (badge) badge.textContent = "INVITE PASS";
      if (title) title.textContent = "دعوة خاصة إلى nexaH";
      if (handle) handle.textContent = route.value;
      if (desc) desc.textContent = "افتح التطبيق لتفعيل رمز الدعوة أو حمّل nexaH أولاً ثم أعد فتح الرابط.";
    }

    if (openBtn) {
      if (isAndroid) {
        openBtn.setAttribute("href", buildIntentUrl(route));
      } else {
        openBtn.setAttribute("href", "/#install");
        openBtn.addEventListener("click", (e) => {
          e.preventDefault();
          showToast("تطبيق nexaH متاح حالياً لأجهزة أندرويد.");
        });
      }
    }

    if (copyBtn && copyTxt) {
      const shareUrl = `${window.location.origin}${window.location.pathname}`;
      copyBtn.addEventListener("click", async () => {
        const ok = await copyText(shareUrl, "تم نسخ الرابط بنجاح.");
        if (ok) {
          copyTxt.textContent = "تم النسخ";
          setTimeout(() => { copyTxt.textContent = "نسخ الرابط"; }, 1700);
        }
      });
    }

    bindThemeSwitcher("passThemeSwatches", "passCard");
    setupTilt(document.getElementById("passCard"), 8);
    return true;
  }

  function setupPhoneTabs() {
    const bar = document.getElementById("phoneTabs");
    if (bar) {
      const screens = {
        chat: document.getElementById("screenChat"),
        qr: document.getElementById("screenQr"),
        disguise: document.getElementById("screenDisguise"),
        spaces: document.getElementById("screenSpaces")
      };
      const buttons = bar.querySelectorAll(".phone-tab");
      buttons.forEach((btn) => {
        btn.addEventListener("click", () => {
          const key = btn.getAttribute("data-screen");
          buttons.forEach((b) => {
            const active = b === btn;
            b.classList.toggle("is-active", active);
            b.setAttribute("aria-selected", String(active));
          });
          Object.entries(screens).forEach(([k, node]) => {
            if (node) node.classList.toggle("is-active", k === key);
          });
        });
      });
    }

    const dGrid = document.getElementById("disguiseGrid");
    const dIcon = document.getElementById("disguiseLiveIcon");
    const dName = document.getElementById("disguiseLiveName");
    if (dGrid && dIcon && dName) {
      const tiles = dGrid.querySelectorAll(".disguise-tile");
      tiles.forEach((tile) => {
        tile.addEventListener("click", () => {
          const icon = tile.getAttribute("data-icon") || "÷";
          const name = tile.getAttribute("data-name") || "الحاسبة";
          const cls = tile.getAttribute("data-cls") || "d-calc";
          dIcon.textContent = icon;
          dIcon.className = `d-ico ${cls}`;
          dName.textContent = name;
          tiles.forEach((t) => t.classList.toggle("active", t === tile));
        });
      });
    }

    bindThemeSwitcher("qrThemeSwatches", "qrMockCard");
  }

  function setupBentoSpotlight() {
    if (prefersReducedMotion || !window.matchMedia("(pointer: fine)").matches) return;
    document.querySelectorAll(".bento-card").forEach((card) => {
      card.addEventListener("pointermove", (e) => {
        const r = card.getBoundingClientRect();
        card.style.setProperty("--mx", `${e.clientX - r.left}px`);
        card.style.setProperty("--my", `${e.clientY - r.top}px`);
      });
    });
  }

  function setupNavScroll() {
    const nav = document.getElementById("siteNav");
    if (!nav) return;
    const sync = () => nav.classList.toggle("is-scrolled", window.scrollY > 18);
    window.addEventListener("scroll", sync, { passive: true });
    sync();
  }

  function setupReel() {
    const player = document.getElementById("reelPlayer");
    const stage = document.getElementById("reelStage");
    if (!player) return;

    const slides = Array.from(player.querySelectorAll(".reel-slide"));
    const segs = Array.from(player.querySelectorAll(".reel-progress .seg"));
    const tabs = Array.from(player.querySelectorAll(".chapter-item"));
    const counter = document.getElementById("reelCounter");
    const chTitle = document.getElementById("reelChapterTitle");
    const chDesc = document.getElementById("reelChapterDesc");
    const playBtn = document.getElementById("reelPlayBtn");
    const playLbl = document.getElementById("reelPlayLabel");
    const prevBtn = document.getElementById("reelPrevBtn");
    const nextBtn = document.getElementById("reelNextBtn");

    player.style.setProperty("--reel-dur", `${REEL_DURATION_MS}ms`);

    let current = 0;
    let isPlaying = !prefersReducedMotion;
    let remainingMs = REEL_DURATION_MS;
    let startedAt = Date.now();
    let timer = null;

    const clearT = () => { if (timer) { clearTimeout(timer); timer = null; } };
    const schedule = (ms) => {
      clearT();
      if (!isPlaying) return;
      startedAt = Date.now();
      timer = setTimeout(() => goTo((current + 1) % slides.length, true), ms);
    };
    const syncPlay = () => {
      player.classList.toggle("is-paused", !isPlaying);
      if (playLbl) playLbl.textContent = isPlaying ? "إيقاف" : "تشغيل";
      if (playBtn) playBtn.setAttribute("aria-label", isPlaying ? "إيقاف مؤقت" : "تشغيل الجولة");
    };

    function goTo(index, restartAnim) {
      current = (index + slides.length) % slides.length;
      remainingMs = REEL_DURATION_MS;
      slides.forEach((s, i) => s.classList.toggle("is-active", i === current));
      tabs.forEach((t, i) => {
        const active = i === current;
        t.classList.toggle("is-active", active);
        t.setAttribute("aria-selected", String(active));
      });
      segs.forEach((seg, i) => {
        seg.classList.toggle("is-done", i < current);
        if (i === current && restartAnim) {
          seg.classList.remove("is-active");
          void seg.offsetWidth;
          seg.classList.add("is-active");
        } else {
          seg.classList.toggle("is-active", i === current);
        }
      });

      const meta = CHAPTERS[current];
      if (counter) counter.textContent = `المشهد ${current + 1} من ${slides.length}`;
      if (chTitle && meta) chTitle.textContent = meta.title;
      if (chDesc && meta) chDesc.textContent = meta.desc;

      syncPlay();
      if (isPlaying) schedule(REEL_DURATION_MS);
    }

    const togglePlay = () => {
      if (isPlaying) {
        isPlaying = false;
        remainingMs = Math.max(300, remainingMs - (Date.now() - startedAt));
        clearT();
      } else {
        isPlaying = true;
        schedule(remainingMs);
      }
      syncPlay();
    };

    tabs.forEach((tab) => {
      tab.addEventListener("click", () => {
        const idx = Number(tab.getAttribute("data-index"));
        if (!Number.isNaN(idx)) goTo(idx, true);
      });
    });

    if (playBtn) playBtn.addEventListener("click", togglePlay);
    if (prevBtn) prevBtn.addEventListener("click", () => goTo(current - 1, true));
    if (nextBtn) nextBtn.addEventListener("click", () => goTo(current + 1, true));

    if (stage) {
      let sx = 0, sy = 0;
      stage.addEventListener("pointerdown", (e) => { sx = e.clientX; sy = e.clientY; }, { passive: true });
      stage.addEventListener("pointerup", (e) => {
        const dx = e.clientX - sx, dy = e.clientY - sy;
        if (Math.abs(dx) > 46 && Math.abs(dx) > Math.abs(dy)) {
          if (dx < 0) goTo(current + 1, true);
          else goTo(current - 1, true);
        }
      }, { passive: true });
    }

    document.addEventListener("visibilitychange", () => {
      if (document.hidden) clearT();
      else if (isPlaying) schedule(remainingMs);
    });

    goTo(0, true);
  }

  function setupStickyBar(isPassMode) {
    const sticky = document.getElementById("stickyBar");
    const trigger = document.getElementById("heroCtaTrigger");
    if (isPassMode || !sticky || !trigger || !("IntersectionObserver" in window)) return;
    const obs = new IntersectionObserver((entries) => {
      sticky.hidden = Boolean(entries[0] && entries[0].isIntersecting);
    }, { threshold: 0.08 });
    obs.observe(trigger);
  }

  function setupDownloadLinks() {
    document.querySelectorAll("[data-download-link]").forEach((link) => {
      link.setAttribute("href", DEFAULT_APK_URL);
      link.addEventListener("click", () => {
        showToast("بدأ التحميل — إن ظهر تنبيه كروم اضغط «التنزيل على أي حال».");
      });
    });
  }

  function setupCopyButtons() {
    const bind = (btnId, valId, msg) => {
      const btn = document.getElementById(btnId);
      const val = document.getElementById(valId);
      if (!btn || !val) return;
      btn.addEventListener("click", async () => {
        const text = (val.textContent || "").trim();
        if (!text || text === "—") return;
        const ok = await copyText(text, msg);
        if (ok) {
          btn.textContent = "تم";
          setTimeout(() => { btn.textContent = "نسخ"; }, 1500);
        }
      });
    };
    bind("copyCertShaBtn", "certShaVal", "تم نسخ بصمة شهادة التوقيع الرسمية.");
    bind("copyApkShaBtn", "apkShaVal", "تم نسخ بصمة ملف APK.");
  }

  function applyReleaseData(info) {
    const ver = String(info.version || "v4.7.1");
    const size = String(info.sizeLabel || "6.5 MB");
    const apkUrl = String(info.apkUrl || DEFAULT_APK_URL);

    if (apkUrl.startsWith(`https://github.com/${RELEASE_REPO}/`)) {
      document.querySelectorAll("[data-download-link]").forEach((a) => a.setAttribute("href", apkUrl));
    }

    const liveEl = document.getElementById("liveVersionText");
    if (liveEl) liveEl.textContent = `الإصدار الرسمي ${ver} متاح الآن`;

    const setTxt = (id, v) => {
      const el = document.getElementById(id);
      if (el && v) el.textContent = v;
    };
    setTxt("releaseVersionVal", ver);
    setTxt("stickyVersion", ver);
    setTxt("heroDownloadMeta", size);
    setTxt("releaseSizeVal", size);
    setTxt("stickySize", size);

    if (info.publishedAt) {
      const dt = new Date(info.publishedAt);
      if (!Number.isNaN(dt.getTime())) {
        setTxt(
          "releaseDateVal",
          new Intl.DateTimeFormat("ar-IQ", { year: "numeric", month: "short", day: "numeric" }).format(dt)
        );
      }
    }

    if (info.apkSha256 && /^[A-Fa-f0-9]{64}$/.test(info.apkSha256)) {
      const row = document.getElementById("apkShaRow");
      const val = document.getElementById("apkShaVal");
      if (row && val) {
        val.textContent = info.apkSha256.toUpperCase();
        row.hidden = false;
      }
    }
  }

  async function fetchJsonTimed(url, headers, timeoutMs) {
    const ctrl = typeof AbortController === "function" ? new AbortController() : null;
    const t = ctrl ? setTimeout(() => ctrl.abort(), timeoutMs) : null;
    try {
      const res = await fetch(url, { headers, signal: ctrl ? ctrl.signal : undefined });
      if (!res.ok) return null;
      return await res.json();
    } catch (_) {
      return null;
    } finally {
      if (t) clearTimeout(t);
    }
  }

  async function hydrateLatestRelease() {
    const edgeData = await fetchJsonTimed(EDGE_RELEASE_API, { Accept: "application/json" }, 4500);
    if (edgeData && edgeData.version) {
      applyReleaseData(edgeData);
      if (!edgeData.fallback) return;
    }
    const gh = await fetchJsonTimed(GITHUB_RELEASE_API, { Accept: "application/vnd.github+json" }, 4500);
    if (!gh) return;
    const assets = Array.isArray(gh.assets) ? gh.assets : [];
    const apk = assets.find((a) => typeof a.name === "string" && a.name.toLowerCase().endsWith(".apk"));
    const body = String(gh.body || "");
    const shaMatch = body.match(/APK\s*\(SHA-256\)\s*[:*`\s]*([A-Fa-f0-9]{64})/i);
    applyReleaseData({
      version: String(gh.tag_name || "").replace(/-b\d+$/i, "").trim() || "v4.7.1",
      sizeLabel: apk && apk.size > 0 ? `${(apk.size / (1024 * 1024)).toFixed(1)} MB` : "6.5 MB",
      publishedAt: gh.published_at || "",
      apkUrl: apk && apk.browser_download_url ? apk.browser_download_url : DEFAULT_APK_URL,
      apkSha256: shaMatch && shaMatch[1] ? shaMatch[1] : ""
    });
  }

  const isPassMode = applyRouteUI(parseRoute(window.location.pathname || "/"));
  if (!isPassMode) {
    setupPhoneTabs();
    setupReel();
    setupStickyBar(false);
    setupTilt(document.getElementById("phoneMockup"), 7);
    setupBentoSpotlight();
  }
  setupNavScroll();
  setupDownloadLinks();
  setupCopyButtons();
  hydrateLatestRelease();

  if (window.location.search.includes("not_installed=1")) {
    showToast("التطبيق غير مثبّت بعد — اضغط «تحميل أحدث نسخة» للبدء.");
  }
})();
