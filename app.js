(() => {
  "use strict";

  const RELEASE_REPO = "ebdbdidnndbd/nexah-links";
  const DEFAULT_APK_URL = `https://github.com/${RELEASE_REPO}/releases/latest/download/nexaH.apk`;
  const RELEASE_API_URL = `https://api.github.com/repos/${RELEASE_REPO}/releases/latest`;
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
    try {
      s = decodeURIComponent(s);
    } catch (_) {}
    return s
      .trim()
      .replace(/^[/@]+/, "")
      .replace(/[.#$[\]/\s<>"'`&]/g, "")
      .slice(0, 48);
  }

  function parseRoute(pathname) {
    const segs = pathname.split("/").filter(Boolean);
    if (segs.length === 0) return { mode: "landing", value: "" };

    const first = segs[0];
    if (first.startsWith("@")) {
      const handle = sanitizeToken(first);
      return handle ? { mode: "profile", value: handle } : { mode: "landing", value: "" };
    }
    if (first.toLowerCase() === "u" && segs.length >= 2) {
      const handle = sanitizeToken(segs[1]);
      return handle ? { mode: "profile", value: handle } : { mode: "landing", value: "" };
    }
    if (first.toLowerCase() === "c" && segs.length >= 2) {
      const spaceId = sanitizeToken(segs[1]);
      return spaceId ? { mode: "space", value: spaceId } : { mode: "landing", value: "" };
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

  function showToast(message) {
    const bar = document.getElementById("toastBar");
    const txt = document.getElementById("toastText");
    if (!bar || !txt) return;
    txt.textContent = message;
    bar.hidden = false;
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      bar.hidden = true;
    }, 2800);
  }

  async function copyText(value, successMsg) {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(value);
      } else {
        const ta = document.createElement("textarea");
        ta.value = value;
        ta.setAttribute("readonly", "");
        ta.className = "sr-copy-buffer";
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
      }
      showToast(successMsg);
      return true;
    } catch (_) {
      showToast("تعذر النسخ التلقائي — انسخ النص يدوياً.");
      return false;
    }
  }

  function applyRouteUI(route) {
    const heroLanding = document.getElementById("heroLanding");
    const heroPass = document.getElementById("heroPass");
    const stickyBar = document.getElementById("stickyBar");
    if (route.mode === "landing" || !heroLanding || !heroPass) return false;

    heroLanding.hidden = true;
    heroPass.hidden = false;
    if (stickyBar) stickyBar.hidden = true;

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
      if (desc) desc.textContent = "افتح الحساب مباشرة داخل التطبيق، أو حمّل آخر نسخة للأندرويد.";
    } else if (route.mode === "space") {
      if (badge) badge.textContent = "SPACE PASS";
      if (title) title.textContent = "مساحة على nexaH";
      if (handle) handle.textContent = `c/${route.value}`;
      if (desc) desc.textContent = "افتح المساحة مباشرة داخل التطبيق، أو حمّل آخر نسخة للانضمام.";
    } else if (route.mode === "invite") {
      if (badge) badge.textContent = "INVITE PASS";
      if (title) title.textContent = "دعوة إلى nexaH";
      if (handle) handle.textContent = route.value;
      if (desc) desc.textContent = "افتح التطبيق لتفعيل رمز الدعوة أو ثبّت nexaH أولاً.";
    }

    if (openBtn) {
      if (isAndroid) {
        openBtn.setAttribute("href", buildIntentUrl(route));
      } else {
        openBtn.setAttribute("href", "/#verify");
        openBtn.addEventListener("click", (e) => {
          e.preventDefault();
          showToast("التطبيق متاح حالياً لأجهزة أندرويد.");
        });
      }
    }

    if (copyBtn && copyTxt) {
      const shareUrl = `${window.location.origin}${window.location.pathname}`;
      copyBtn.addEventListener("click", async () => {
        const ok = await copyText(shareUrl, "تم نسخ الرابط.");
        if (ok) {
          copyTxt.textContent = "تم النسخ";
          setTimeout(() => {
            copyTxt.textContent = "نسخ الرابط";
          }, 1600);
        }
      });
    }
    return true;
  }

  function setupReel() {
    const player = document.getElementById("reelPlayer");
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
    let advanceTimer = null;

    function clearTimer() {
      if (advanceTimer) {
        clearTimeout(advanceTimer);
        advanceTimer = null;
      }
    }

    function scheduleNext(ms) {
      clearTimer();
      if (!isPlaying) return;
      startedAt = Date.now();
      advanceTimer = setTimeout(() => {
        goTo((current + 1) % slides.length, true);
      }, ms);
    }

    function syncPlayState() {
      player.classList.toggle("is-paused", !isPlaying);
      if (playLbl) playLbl.textContent = isPlaying ? "إيقاف" : "تشغيل";
      if (playBtn) playBtn.setAttribute("aria-label", isPlaying ? "إيقاف مؤقت" : "تشغيل العرض");
    }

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

      syncPlayState();
      if (isPlaying) scheduleNext(REEL_DURATION_MS);
    }

    function togglePlay() {
      if (isPlaying) {
        isPlaying = false;
        const elapsed = Date.now() - startedAt;
        remainingMs = Math.max(300, remainingMs - elapsed);
        clearTimer();
      } else {
        isPlaying = true;
        scheduleNext(remainingMs);
      }
      syncPlayState();
    }

    tabs.forEach((tab) => {
      tab.addEventListener("click", () => {
        const idx = Number(tab.getAttribute("data-index"));
        if (!Number.isNaN(idx)) goTo(idx, true);
      });
    });

    if (playBtn) playBtn.addEventListener("click", togglePlay);
    if (prevBtn) prevBtn.addEventListener("click", () => goTo(current - 1, true));
    if (nextBtn) nextBtn.addEventListener("click", () => goTo(current + 1, true));

    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        clearTimer();
      } else if (isPlaying) {
        scheduleNext(remainingMs);
      }
    });

    goTo(0, true);
  }

  function setupStickyBar(isPassMode) {
    const stickyBar = document.getElementById("stickyBar");
    const heroTrigger = document.getElementById("heroCtaTrigger");
    if (isPassMode || !stickyBar || !heroTrigger || !("IntersectionObserver" in window)) return;

    const obs = new IntersectionObserver(
      (entries) => {
        const heroVisible = entries[0] && entries[0].isIntersecting;
        stickyBar.hidden = heroVisible;
      },
      { threshold: 0.1 }
    );
    obs.observe(heroTrigger);
  }

  function setupDownloadLinks() {
    document.querySelectorAll("[data-download-link]").forEach((link) => {
      link.setAttribute("href", DEFAULT_APK_URL);
      link.addEventListener("click", () => {
        showToast("إذا ظهر تنبيه كروم اضغط «التنزيل على أي حال».");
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
          setTimeout(() => {
            btn.textContent = "نسخ";
          }, 1500);
        }
      });
    };
    bind("copyCertShaBtn", "certShaVal", "تم نسخ بصمة شهادة التوقيع.");
    bind("copyApkShaBtn", "apkShaVal", "تم نسخ بصمة ملف APK.");
  }

  async function hydrateLatestRelease() {
    const controller = typeof AbortController === "function" ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), 5000) : null;
    try {
      const res = await fetch(RELEASE_API_URL, {
        headers: { Accept: "application/vnd.github+json" },
        signal: controller ? controller.signal : undefined
      });
      if (!res.ok) return;
      const data = await res.json();
      const assets = Array.isArray(data.assets) ? data.assets : [];
      const apkAsset = assets.find((a) => typeof a.name === "string" && a.name.toLowerCase().endsWith(".apk"));
      const tagClean = String(data.tag_name || "").replace(/-b\d+$/i, "").trim();
      const verLabel = tagClean || "v4.7.1";

      const liveEl = document.getElementById("liveVersionText");
      if (liveEl) liveEl.textContent = `الإصدار ${verLabel} · بناء Native للأندرويد`;

      const verEl = document.getElementById("releaseVersionVal");
      if (verEl) verEl.textContent = verLabel;

      const stickyVer = document.getElementById("stickyVersion");
      if (stickyVer) stickyVer.textContent = verLabel;

      if (apkAsset) {
        if (typeof apkAsset.browser_download_url === "string" && apkAsset.browser_download_url.startsWith("https://github.com/")) {
          document.querySelectorAll("[data-download-link]").forEach((a) => {
            a.setAttribute("href", apkAsset.browser_download_url);
          });
        }
        if (typeof apkAsset.size === "number" && apkAsset.size > 0) {
          const mb = `${(apkAsset.size / (1024 * 1024)).toFixed(1)} MB`;
          const metaEl = document.getElementById("heroDownloadMeta");
          const sizeEl = document.getElementById("releaseSizeVal");
          const stickySize = document.getElementById("stickySize");
          if (metaEl) metaEl.textContent = mb;
          if (sizeEl) sizeEl.textContent = mb;
          if (stickySize) stickySize.textContent = mb;
        }
      }

      if (data.published_at) {
        const dt = new Date(data.published_at);
        if (!Number.isNaN(dt.getTime())) {
          const dateEl = document.getElementById("releaseDateVal");
          if (dateEl) {
            dateEl.textContent = new Intl.DateTimeFormat("ar-IQ", {
              year: "numeric",
              month: "short",
              day: "numeric"
            }).format(dt);
          }
        }
      }

      const body = String(data.body || "");
      const shaMatch = body.match(/APK\s*\(SHA-256\)\s*:?\**\s*`?([A-Fa-f0-9]{64})`?/);
      if (shaMatch && shaMatch[1]) {
        const row = document.getElementById("apkShaRow");
        const val = document.getElementById("apkShaVal");
        if (row && val) {
          val.textContent = shaMatch[1].toUpperCase();
          row.hidden = false;
        }
      }
    } catch (_) {
      // تبقى القيم الافتراضية دون تعطيل الصفحة
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  const isPassMode = applyRouteUI(parseRoute(window.location.pathname || "/"));
  if (!isPassMode) {
    setupReel();
    setupStickyBar(false);
  }
  setupDownloadLinks();
  setupCopyButtons();
  hydrateLatestRelease();

  if (window.location.search.includes("not_installed=1")) {
    showToast("التطبيق غير مثبّت بعد — اضغط تحميل للبدء.");
  }
})();
