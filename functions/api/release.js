const RELEASE_REPO = "ebdbdidnndbd/nexah-links";
const RELEASE_API_URL = `https://api.github.com/repos/${RELEASE_REPO}/releases/latest`;
const DEFAULT_APK_URL = `https://github.com/${RELEASE_REPO}/releases/latest/download/nexaH.apk`;
const CERT_SHA256 = "96:58:D6:06:A4:FE:3F:F9:B0:7F:F7:92:F9:6A:B1:1A:4F:0D:24:27:CA:81:12:DF:27:AF:F8:7C:83:DB:0E:63";

function fallbackPayload() {
  return {
    fallback: true,
    version: "v4.7.1",
    sizeBytes: 0,
    sizeLabel: "6.5 MB",
    publishedAt: "",
    apkUrl: DEFAULT_APK_URL,
    apkSha256: "",
    certSha256: CERT_SHA256
  };
}

function jsonResponse(payload, cacheControl) {
  return new Response(JSON.stringify(payload), {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": cacheControl,
      "X-Content-Type-Options": "nosniff"
    }
  });
}

export async function onRequestGet(context) {
  const cacheKey = new Request(new URL("/api/release", context.request.url).toString(), { method: "GET" });
  try {
    if (typeof caches !== "undefined" && caches.default) {
      const hit = await caches.default.match(cacheKey);
      if (hit) return hit;
    }
  } catch (_) {}

  try {
    const res = await fetch(RELEASE_API_URL, {
      headers: {
        Accept: "application/vnd.github+json",
        "User-Agent": "nexaH-Links-Edge/1.0"
      },
      cf: { cacheTtl: 600, cacheEverything: true }
    });

    if (!res.ok) {
      return jsonResponse(fallbackPayload(), "public, max-age=60");
    }

    const data = await res.json();
    const assets = Array.isArray(data.assets) ? data.assets : [];
    const apkAsset = assets.find((a) => typeof a.name === "string" && a.name.toLowerCase().endsWith(".apk"));
    const tagClean = String(data.tag_name || "").replace(/-b\d+$/i, "").trim();
    const version = tagClean || "v4.7.1";

    let apkUrl = DEFAULT_APK_URL;
    let sizeBytes = 0;
    let sizeLabel = "APK";
    if (apkAsset) {
      if (
        typeof apkAsset.browser_download_url === "string" &&
        apkAsset.browser_download_url.startsWith(`https://github.com/${RELEASE_REPO}/`)
      ) {
        apkUrl = apkAsset.browser_download_url;
      }
      if (typeof apkAsset.size === "number" && apkAsset.size > 0) {
        sizeBytes = apkAsset.size;
        sizeLabel = `${(apkAsset.size / (1024 * 1024)).toFixed(1)} MB`;
      }
    }

    const body = String(data.body || "");
    const shaMatch = body.match(/APK\s*\(SHA-256\)\s*[:*`\s]*([A-Fa-f0-9]{64})/i);
    const apkSha256 = shaMatch && shaMatch[1] ? shaMatch[1].toUpperCase() : "";

    const response = jsonResponse(
      {
        fallback: false,
        version,
        sizeBytes,
        sizeLabel,
        publishedAt: typeof data.published_at === "string" ? data.published_at : "",
        apkUrl,
        apkSha256,
        certSha256: CERT_SHA256
      },
      "public, max-age=300, s-maxage=600"
    );

    try {
      if (typeof caches !== "undefined" && caches.default) {
        context.waitUntil(caches.default.put(cacheKey, response.clone()));
      }
    } catch (_) {}

    return response;
  } catch (_) {
    return jsonResponse(fallbackPayload(), "public, max-age=60");
  }
}
