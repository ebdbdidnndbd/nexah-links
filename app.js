(() => {
  "use strict";

  const RELEASE_REPO = "ebdbdidnndbd/nexah-links";
  const DEFAULT_APK_URL = `https://github.com/${RELEASE_REPO}/releases/latest/download/nexaH.apk`;
  const RELEASE_API_URL = `https://api.github.com/repos/${RELEASE_REPO}/releases/latest`;
  const ANDROID_PACKAGE = "com.mynotex.v2";

  const isAndroid = /Android/i.test(navigator.userAgent || "");
  const prefersReducedMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  let toastTimer = null;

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
    }, 3200);
  }

  async function copyText(value, successMsg) {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(value);
      } else {
        const ta = document.createElement("textarea");
        ta.value = value;
        ta.setAttribute("readonly", "");
        ta.style.position = "fixed";
        ta.style.opacity = "0";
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
    if (route.mode === "landing" || !heroLanding || !heroPass) return;

    heroLanding.hidden = true;
    heroPass.hidden = false;

    const badge = document.getElementById("passTypeBadge");
    const avatar = document.getElementById("passAvatarLetter");
    const title = document.getElementById("passTitle");
    const handle = document.getElementById("passHandle");
    const subtitle = document.getElementById("passSubtitle");
    const openBtn = document.getElementById("openAppBtn");
    const copyBtn = document.getElementById("copyLinkBtn");
    const copyTxt = document.getElementById("copyLinkText");

    const firstChar = (route.value.charAt(0) || "n").toUpperCase();
    if (avatar) avatar.textContent = firstChar;

    if (route.mode === "profile") {
      if (badge) badge.textContent = "ID PASS";
      if (title) title.textContent = "ملف شخصي على nexaH";
      if (handle) handle.textContent = `@${route.value}`;
      if (subtitle) subtitle.textContent = "افتح الحساب مباشرة داخل التطبيق، أو حمّل أحدث نسخة للأندرويد للانضمام.";
    } else if (route.mode === "space") {
      if (badge) badge.textContent = "SPACE PASS";
      if (title) title.textContent = "دعوة لمساحة على nexaH";
      if (handle) handle.textContent = `c/${route.value}`;
      if (subtitle) subtitle.textContent = "افتح المساحة مباشرة داخل التطبيق، أو حمّل أحدث نسخة للمشاركة فيها.";
    } else if (route.mode === "invite") {
      if (badge) badge.textContent = "INVITE PASS";
      if (title) title.textContent = "دعوة خاصة إلى nexaH";
      if (handle) handle.textContent = route.value;
      if (subtitle) subtitle.textContent = "افتح التطبيق لتفعيل رمز الدعوة أو حمّل nexaH أولاً ثم أعد فتح الرابط.";
    }

    if (openBtn) {
      if (isAndroid) {
        openBtn.setAttribute("href", buildIntentUrl(route));
      } else {
        openBtn.setAttribute("href", "#install");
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
          setTimeout(() => {
            copyTxt.textContent = "نسخ الرابط";
          }, 1800);
        }
      });
    }
  }

  function setupTilt(el, maxDeg) {
    if (!el || prefersReducedMotion) return;
    let rafId = null;
    let targetRx = 0;
    let targetRy = 0;
    let targetGx = 50;
    let targetGy = 20;

    function flush() {
      el.style.setProperty("--rx", `${targetRx.toFixed(2)}deg`);
      el.style.setProperty("--ry", `${targetRy.toFixed(2)}deg`);
      el.style.setProperty("--gx", `${targetGx.toFixed(1)}%`);
      el.style.setProperty("--gy", `${targetGy.toFixed(1)}%`);
      rafId = null;
    }

    el.addEventListener("pointermove", (e) => {
      const rect = el.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const nx = (e.clientX - rect.left) / rect.width;
      const ny = (e.clientY - rect.top) / rect.height;
      targetRy = (nx - 0.5) * maxDeg * 2;
      targetRx = (0.5 - ny) * maxDeg * 2;
      targetGx = nx * 100;
      targetGy = ny * 100;
      if (!rafId) rafId = requestAnimationFrame(flush);
    });

    const reset = () => {
      targetRx = 0;
      targetRy = 0;
      targetGx = 50;
      targetGy = 20;
      if (!rafId) rafId = requestAnimationFrame(flush);
    };
    el.addEventListener("pointerleave", reset);
    el.addEventListener("pointercancel", reset);
  }

  function setupPhoneTabs() {
    const bar = document.getElementById("phoneTabs");
    if (!bar) return;
    const screens = {
      chat: document.getElementById("screenChat"),
      qr: document.getElementById("screenQr"),
      disguise: document.getElementById("screenDisguise")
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

  function setupBentoSpotlight() {
    if (prefersReducedMotion) return;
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

  function setupReveal() {
    const items = document.querySelectorAll(".reveal");
    if (!("IntersectionObserver" in window) || prefersReducedMotion) {
      items.forEach((el) => el.classList.add("is-visible"));
      return;
    }
    const obs = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            obs.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.14 }
    );
    items.forEach((el) => obs.observe(el));
  }

  function setupParticles() {
    const canvas = document.getElementById("auroraCanvas");
    if (!canvas || prefersReducedMotion) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let w = 0;
    let h = 0;
    let rafId = null;
    const count = window.innerWidth < 640 ? 22 : 42;
    const pts = [];

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function init() {
      resize();
      pts.length = 0;
      for (let i = 0; i < count; i++) {
        pts.push({
          x: Math.random() * w,
          y: Math.random() * h,
          r: Math.random() * 1.5 + 0.6,
          vx: (Math.random() - 0.5) * 0.22,
          vy: (Math.random() - 0.5) * 0.22,
          a: Math.random() * 0.45 + 0.15,
          c: i % 2 === 0 ? "167,139,250" : "56,189,248"
        });
      }
    }

    function draw() {
      ctx.clearRect(0, 0, w, h);
      for (const p of pts) {
        p.x += p.vx;
        p.y += p.vy;
        if (p.x < -10) p.x = w + 10;
        if (p.x > w + 10) p.x = -10;
        if (p.y < -10) p.y = h + 10;
        if (p.y > h + 10) p.y = -10;
        ctx.beginPath();
        ctx.fillStyle = `rgba(${p.c},${p.a})`;
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      rafId = requestAnimationFrame(draw);
    }

    window.addEventListener("resize", resize, { passive: true });
    document.addEventListener("visibilitychange", () => {
      if (document.hidden && rafId) {
        cancelAnimationFrame(rafId);
        rafId = null;
      } else if (!document.hidden && !rafId) {
        draw();
      }
    });

    init();
    draw();
  }

  function setupDownloadLinks() {
    document.querySelectorAll("[data-download-link]").forEach((link) => {
      link.setAttribute("href", DEFAULT_APK_URL);
      link.addEventListener("click", () => {
        showToast("بدأ تحميل nexaH.apk — اتبع خطوات التثبيت بالأسفل عند الاكتمال.");
      });
    });
  }

  function setupHashCopy() {
    const bind = (btnId, valId, okMsg) => {
      const btn = document.getElementById(btnId);
      const val = document.getElementById(valId);
      if (!btn || !val) return;
      btn.addEventListener("click", async () => {
        const text = (val.textContent || "").trim();
        if (!text || text === "—") return;
        const ok = await copyText(text, okMsg);
        if (ok) {
          btn.textContent = "تم";
          setTimeout(() => {
            btn.textContent = "نسخ";
          }, 1600);
        }
      });
    };
    bind("copyCertShaBtn", "certShaVal", "تم نسخ بصمة شهادة التوقيع الرسمية.");
    bind("copyApkShaBtn", "apkShaVal", "تم نسخ بصمة ملف APK.");
  }

  async function hydrateLatestRelease() {
    try {
      const res = await fetch(RELEASE_API_URL, {
        headers: { Accept: "application/vnd.github+json" }
      });
      if (!res.ok) return;
      const data = await res.json();
      const assets = Array.isArray(data.assets) ? data.assets : [];
      const apkAsset = assets.find((a) => typeof a.name === "string" && a.name.toLowerCase().endsWith(".apk"));
      const tagRaw = String(data.tag_name || "").replace(/-b\d+$/i, "").trim();
      const verLabel = tagRaw || "v4.7.0";

      const liveVersion = document.getElementById("liveVersionText");
      if (liveVersion) liveVersion.textContent = `الإصدار الرسمي ${verLabel} متاح الآن`;

      const releaseVersion = document.getElementById("releaseVersionVal");
      if (releaseVersion) releaseVersion.textContent = verLabel;

      if (apkAsset) {
        if (typeof apkAsset.browser_download_url === "string" && apkAsset.browser_download_url.startsWith("https://github.com/")) {
          document.querySelectorAll("[data-download-link]").forEach((a) => {
            a.setAttribute("href", apkAsset.browser_download_url);
          });
        }
        if (typeof apkAsset.size === "number" && apkAsset.size > 0) {
          const mb = `${(apkAsset.size / (1024 * 1024)).toFixed(1)} MB`;
          const meta = document.getElementById("heroDownloadMeta");
          const sizeVal = document.getElementById("releaseSizeVal");
          if (meta) meta.textContent = mb;
          if (sizeVal) sizeVal.textContent = mb;
        }
      }

      if (data.published_at) {
        const dt = new Date(data.published_at);
        if (!Number.isNaN(dt.getTime())) {
          const dateVal = document.getElementById("releaseDateVal");
          if (dateVal) {
            dateVal.textContent = new Intl.DateTimeFormat("ar-IQ", {
              year: "numeric",
              month: "short",
              day: "numeric"
            }).format(dt);
          }
        }
      }

      const bodyText = String(data.body || "");
      const shaMatch = bodyText.match(/APK\s*\(SHA-256\):?\**\s*`?([A-Fa-f0-9]{64})`?/);
      if (shaMatch && shaMatch[1]) {
        const row = document.getElementById("apkShaRow");
        const val = document.getElementById("apkShaVal");
        if (row && val) {
          val.textContent = shaMatch[1].toUpperCase();
          row.hidden = false;
        }
      }
    } catch (_) {
      // يترك القيم الافتراضية دون تعطيل الصفحة
    }
  }

  const route = parseRoute(window.location.pathname || "/");
  applyRouteUI(route);
  setupDownloadLinks();
  setupHashCopy();
  setupPhoneTabs();
  setupBentoSpotlight();
  setupNavScroll();
  setupReveal();
  setupParticles();
  setupTilt(document.getElementById("passCard"), 9);
  setupTilt(document.getElementById("phoneMockup"), 7);
  hydrateLatestRelease();

  if (window.location.search.includes("not_installed=1")) {
    showToast("التطبيق غير مثبّت بعد — اضغط «تحميل أحدث نسخة» للبدء.");
  }
})();
