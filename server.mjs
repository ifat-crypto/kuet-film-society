import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 8080);

// Load .env.local if present
const envPath = path.join(__dirname, ".env.local");
if (fs.existsSync(envPath)) {
  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let val = trimmed.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) process.env[key] = val;
  }
}

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon"
};

const LOCAL_CMS_DIR = path.join(__dirname, ".local-cms");
const LOCAL_CONTENT_FILE = path.join(LOCAL_CMS_DIR, "content.json");

function readBody(req) {
  return new Promise(function (resolve, reject) {
    const chunks = [];
    req.on("data", function (c) {
      chunks.push(c);
    });
    req.on("end", function () {
      resolve(Buffer.concat(chunks));
    });
    req.on("error", reject);
  });
}

async function handleApi(req, res, urlPath) {
  const routeMap = {
    "/api/login": "./api/login.js",
    "/api/content": "./api/content.js",
    "/api/upload": "./api/upload.js"
  };
  const modPath = routeMap[urlPath];
  if (!modPath) {
    res.writeHead(404, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ error: "API route not found." }));
    return;
  }

  const mod = await import(modPath);
  const method = (req.method || "GET").toUpperCase();
  const handler = mod[method];
  if (typeof handler !== "function") {
    res.writeHead(405, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ error: "Method not allowed." }));
    return;
  }

  const bodyBuf = method === "GET" || method === "HEAD" ? null : await readBody(req);
  const headers = new Headers();
  for (const [k, v] of Object.entries(req.headers)) {
    if (v !== undefined) headers.set(k, Array.isArray(v) ? v.join(", ") : String(v));
  }

  const webReq = new Request("http://localhost:" + PORT + req.url, {
    method,
    headers,
    body: bodyBuf && bodyBuf.length ? bodyBuf : undefined
  });

  // Check if local fallback is needed when offline from Vercel Blob
  const webRes = await handler(webReq);
  if (urlPath === "/api/content" && method === "GET") {
    const txt = await webRes.text();
    let parsed = null;
    try {
      parsed = JSON.parse(txt);
    } catch {
      parsed = null;
    }
    if ((!parsed || !parsed.content) && fs.existsSync(LOCAL_CONTENT_FILE)) {
      const localData = JSON.parse(fs.readFileSync(LOCAL_CONTENT_FILE, "utf8"));
      res.writeHead(200, { "Content-Type": "application/json", "Cache-Control": "no-store" });
      res.end(JSON.stringify({ source: "blob", updatedAt: localData.updatedAt || null, content: localData }));
      return;
    }
    res.writeHead(webRes.status, Object.fromEntries(webRes.headers.entries()));
    res.end(txt);
    return;
  }

  if (urlPath === "/api/content" && method === "POST" && !webRes.ok) {
    // Only fall back locally if session was authenticated (not 401) and network/blob failed
    if (webRes.status === 500) {
      const { verifySessionRequest } = await import("./api/_auth.js");
      if (verifySessionRequest(webReq)) {
        const raw = bodyBuf ? JSON.parse(bodyBuf.toString("utf8")) : {};
        const content = raw && raw.content ? raw.content : raw;
        content.updatedAt = new Date().toISOString();
        fs.mkdirSync(LOCAL_CMS_DIR, { recursive: true });
        fs.writeFileSync(LOCAL_CONTENT_FILE, JSON.stringify(content, null, 2), "utf8");
        res.writeHead(200, { "Content-Type": "application/json", "Cache-Control": "no-store" });
        res.end(JSON.stringify({ ok: true, localFallback: true, updatedAt: content.updatedAt }));
        return;
      }
    }
  }

  const outHeaders = {};
  webRes.headers.forEach(function (val, key) {
    if (key.toLowerCase() === "set-cookie") return;
    outHeaders[key] = val;
  });
  const setCookie = webRes.headers.get("set-cookie");
  if (setCookie) {
    outHeaders["Set-Cookie"] = setCookie;
  }
  const outBuf = Buffer.from(await webRes.arrayBuffer());
  res.writeHead(webRes.status, outHeaders);
  res.end(outBuf);
}

const server = http.createServer(async function (req, res) {
  try {
    const parsedUrl = new URL(req.url, "http://localhost:" + PORT);
    const pathname = decodeURIComponent(parsedUrl.pathname);

    if (pathname.startsWith("/api/")) {
      await handleApi(req, res, pathname);
      return;
    }

    let relPath = pathname === "/" ? "index.html" : pathname.replace(/^\/+/, "");
    const safePath = path.normalize(path.join(__dirname, relPath));
    if (!safePath.startsWith(__dirname)) {
      res.writeHead(403);
      res.end("Forbidden");
      return;
    }

    let filePath = safePath;
    if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
      filePath = path.join(filePath, "index.html");
    }

    if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("404 Not Found");
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, { "Content-Type": MIME[ext] || "application/octet-stream" });
    fs.createReadStream(filePath).pipe(res);
  } catch (err) {
    res.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Server Error: " + (err && err.message ? err.message : "Unknown"));
  }
});

server.listen(PORT, function () {
  console.log("KUET Film Society local server running at http://localhost:" + PORT);
});
