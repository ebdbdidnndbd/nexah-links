const STATIC_EXT_RE = /\.(css|js|json|png|jpg|jpeg|svg|webp|ico|txt|xml|woff2?)$/i;

function sanitizeToken(raw) {
  try { raw = decodeURIComponent(raw || ""); } catch (_) {}
  return String(raw).trim().replace(/^[/@]+/, "").replace(/[.#$[\]/\s<>"'`&]/g, "").slice(0, 48);
}

function getMetaForPath(pathname) {
  const segs = pathname.split("/").filter(Boolean);
  if (segs.length === 0) return null;
  const first = segs[0];
  if (first.startsWith("@")) {
    const h = sanitizeToken(first);
    return h ? { title: `@${h} — nexaH`, desc: `افتح حساب @${h} مباشرة داخل تطبيق nexaH أو حمّل أحدث نسخة للأندرويد.` } : null;
  }
  if (first.toLowerCase() === "u" && segs.length >= 2) {
    const h = sanitizeToken(segs[1]);
    return h ? { title: `@${h} — nexaH`, desc: `افتح حساب @${h} مباشرة داخل تطبيق nexaH أو حمّل أحدث نسخة للأندرويد.` } : null;
  }
  if (first.toLowerCase() === "c" && segs.length >= 2) {
    const id = sanitizeToken(segs[1]);
    return id ? { title: `مساحة على nexaH`, desc: `افتح مساحة ${id} مباشرة داخل تطبيق nexaH أو حمّل التطبيق للأندرويد.` } : null;
  }
  if (first.toLowerCase() === "invite" && segs.length >= 2) {
    const code = sanitizeToken(segs[1]);
    return code ? { title: `دعوة خاصة إلى nexaH`, desc: `استخدم رمز الدعوة ${code} بعد تثبيت تطبيق nexaH للأندرويد.` } : null;
  }
  return null;
}

class TextSetter {
  constructor(value) { this.value = value; }
  element(el) { el.setInnerContent(this.value, { html: false }); }
}

class AttrSetter {
  constructor(attr, value) { this.attr = attr; this.value = value; }
  element(el) { el.setAttribute(this.attr, this.value); }
}

export async function onRequest(context) {
  const url = new URL(context.request.url);
  const p = url.pathname;
  if (p.startsWith("/api/") || p.startsWith("/.well-known/") || STATIC_EXT_RE.test(p)) {
    return context.next();
  }
  const meta = getMetaForPath(p);
  if (!meta) return context.next();

  const assetRes = await context.env.ASSETS.fetch(
    new Request(new URL("/", url.origin).toString(), { method: "GET" })
  );
  if (!assetRes.ok) return context.next();

  const canonicalUrl = `${url.origin}${p}`;
  const ogImageUrl = `${url.origin}/og.png`;
  const rewritten = new HTMLRewriter()
    .on("title", new TextSetter(meta.title))
    .on('meta[name="description"]', new AttrSetter("content", meta.desc))
    .on('meta[property="og:title"]', new AttrSetter("content", meta.title))
    .on('meta[property="og:description"]', new AttrSetter("content", meta.desc))
    .on('meta[property="og:url"]', new AttrSetter("content", canonicalUrl))
    .on('meta[property="og:image"]', new AttrSetter("content", ogImageUrl))
    .on('meta[name="twitter:title"]', new AttrSetter("content", meta.title))
    .on('meta[name="twitter:description"]', new AttrSetter("content", meta.desc))
    .on('meta[name="twitter:image"]', new AttrSetter("content", ogImageUrl))
    .transform(assetRes);

  const headers = new Headers(rewritten.headers);
  headers.delete("content-length");
  headers.set("Content-Type", "text/html; charset=utf-8");
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("X-Frame-Options", "DENY");
  headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=(), payment=()");
  headers.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  headers.set(
    "Content-Security-Policy",
    "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: https:; media-src 'self'; connect-src 'self' https://api.github.com; frame-ancestors 'none'; base-uri 'self'; form-action 'self'"
  );

  return new Response(rewritten.body, { status: 200, headers });
}
