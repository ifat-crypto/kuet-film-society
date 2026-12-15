import { createHash, createHmac, timingSafeEqual } from "node:crypto";

const COOKIE_NAME = "kfs_admin_session";
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

function sha256(value) {
  return createHash("sha256").update(String(value || "")).digest();
}

function getSecret() {
  const secret = process.env.AUTH_SECRET;
  if (!secret) {
    throw new Error("AUTH_SECRET environment variable is not configured.");
  }
  return secret;
}

export function verifyPassword(submitted) {
  const expected = process.env.ADMIN_PASSWORD;
  if (!expected || typeof submitted !== "string") return false;
  return timingSafeEqual(sha256(submitted), sha256(expected));
}

function signPayload(encodedPayload) {
  return createHmac("sha256", getSecret()).update(encodedPayload).digest("base64url");
}

export function createSessionToken() {
  const payload = {
    role: "admin",
    iat: Date.now(),
    exp: Date.now() + SESSION_TTL_MS
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = signPayload(encoded);
  return encoded + "." + sig;
}

function parseCookies(cookieHeader) {
  const out = {};
  if (!cookieHeader) return out;
  cookieHeader.split(";").forEach(function (part) {
    const idx = part.indexOf("=");
    if (idx === -1) return;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) out[key] = decodeURIComponent(val);
  });
  return out;
}

export function verifySessionRequest(request) {
  try {
    if (!process.env.AUTH_SECRET) return false;
    const cookies = parseCookies(request.headers.get("cookie") || "");
    const token = cookies[COOKIE_NAME];
    if (!token || token.indexOf(".") === -1) return false;

    const parts = token.split(".");
    if (parts.length !== 2) return false;
    const encoded = parts[0];
    const sig = parts[1];

    const expectedSig = signPayload(encoded);
    const sigBuf = Buffer.from(sig, "utf8");
    const expectedBuf = Buffer.from(expectedSig, "utf8");
    if (sigBuf.length !== expectedBuf.length || !timingSafeEqual(sigBuf, expectedBuf)) {
      return false;
    }

    const payload = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"));
    if (!payload || payload.role !== "admin" || typeof payload.exp !== "number") {
      return false;
    }
    return payload.exp > Date.now();
  } catch {
    return false;
  }
}

export function buildSessionCookie(request, token, maxAgeSeconds) {
  const url = new URL(request.url);
  const isHttps =
    url.protocol === "https:" ||
    request.headers.get("x-forwarded-proto") === "https";
  const parts = [
    COOKIE_NAME + "=" + encodeURIComponent(token || ""),
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    "Max-Age=" + String(maxAgeSeconds)
  ];
  if (isHttps) parts.push("Secure");
  return parts.join("; ");
}
