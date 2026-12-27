(() => {
  "use strict";

  const RELEASE_REPO = "ebdbdidnndbd/nexah-links";
  const DEFAULT_APK_URL = `https://github.com/${RELEASE_REPO}/releases/latest/download/nexaH.apk`;
  const RELEASE_API_URL = `https://api.github.com/repos/${RELEASE_REPO}/releases/latest`;
  const ANDROID_PACKAGE = "com.mynotex.v2";

  const isAndroid = /Android/i.test(navigator.userAgent || "");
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
    if (route.mode === "landing" || !heroLanding || !heroPass) return;

    heroLanding.hidden = true;
    heroPass.hidden = false;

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
        openBtn.setAttribute("href", "#install");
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
  }

  function setupPreviewTabs() {
    const bar = document.getElementById("previewTabs");
    if (!bar) return;
    const panels = {
      chats: document.getElementById("panelChats"),
      card: document.getElementById("panelCard"),
      mask: document.getElementById("panelMask")
    };
    const buttons = bar.querySelectorAll(".p-tab");
    buttons.forEach((btn) => {
      btn.addEventListener("click", () => {
        const target = btn.getAttribute("data-panel");
        buttons.forEach((b) => {
          const active = b === btn;
          b.classList.toggle("is-active", active);
          b.setAttribute("aria-selected", String(active));
        });
        Object.entries(panels).forEach(([k, node]) => {
          if (node) node.classList.toggle("is-active", k === target);
        });
      });
    });
  }

  function setupDownloadLinks() {
    document.querySelectorAll("[data-download-link]").forEach((link) => {
      link.setAttribute("href", DEFAULT_APK_URL);
      link.addEventListener("click", () => {
        showToast("بدأ تنزيل nexaH.apk.");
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
      const verLabel = tagClean || "v4.7.0";

      const liveEl = document.getElementById("liveVersionText");
      if (liveEl) liveEl.textContent = `الإصدار ${verLabel} · أندرويد 8.0+ · تحميل مباشر`;

      const verEl = document.getElementById("releaseVersionVal");
      if (verEl) verEl.textContent = verLabel;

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
          if (metaEl) metaEl.textContent = mb;
          if (sizeEl) sizeEl.textContent = mb;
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
      const shaMatch = body.match(/APK\s*\(SHA-256\):?\**\s*`?([A-Fa-f0-9]{64})`?/);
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

  applyRouteUI(parseRoute(window.location.pathname || "/"));
  setupPreviewTabs();
  setupDownloadLinks();
  setupCopyButtons();
  hydrateLatestRelease();

  if (window.location.search.includes("not_installed=1")) {
    showToast("التطبيق غير مثبّت بعد — اضغط تحميل للبدء.");
  }
})();
