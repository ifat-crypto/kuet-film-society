import { get, put } from "@vercel/blob";
import { metric } from "@vercel/functions";
import { verifySessionRequest } from "./_auth.js";

const CONTENT_PATHNAME = "kfs/content.json";

function validateContentPayload(data) {
  if (!data || typeof data !== "object") return "Payload must be an object.";
  const requiredArrays = [
    "marqueeRow1",
    "marqueeRow2",
    "events",
    "timeline",
    "archivePhotos",
    "committee"
  ];
  for (const key of requiredArrays) {
    if (!Array.isArray(data[key])) {
      return "Missing or invalid array: " + key;
    }
  }
  if (!data.siteInfo || typeof data.siteInfo !== "object") {
    return "Missing or invalid siteInfo object.";
  }
  return null;
}

export async function GET() {
  const startedAt = performance.now();
  try {
    if (!process.env.BLOB_READ_WRITE_TOKEN) {
      metric("kfs.content.read", 1, { outcome: "no_blob" });
      return Response.json(
        { source: "default", content: null },
        { status: 200, headers: { "Cache-Control": "no-store" } }
      );
    }

    const result = await get(CONTENT_PATHNAME, {
      access: "public",
      useCache: false
    });

    if (!result || result.statusCode !== 200 || !result.stream) {
      metric("kfs.content.read", 1, { outcome: "empty" });
      return Response.json(
        { source: "default", content: null },
        { status: 200, headers: { "Cache-Control": "no-store" } }
      );
    }

    const text = await new Response(result.stream).text();
    const parsed = JSON.parse(text);
    metric("kfs.content.read", 1, { outcome: "blob" });

    return Response.json(
      {
        source: "blob",
        updatedAt: result.blob && result.blob.uploadedAt ? result.blob.uploadedAt : null,
        content: parsed
      },
      {
        status: 200,
        headers: { "Cache-Control": "no-store" }
      }
    );
  } catch (err) {
    metric("kfs.content.read", 1, { outcome: "error" });
    return Response.json(
      {
        source: "default",
        content: null,
        warning: err && err.message ? err.message : "Could not load live content."
      },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } finally {
    metric("kfs.content.read_duration_ms", performance.now() - startedAt);
  }
}

export async function POST(request) {
  const startedAt = performance.now();
  try {
    if (!verifySessionRequest(request)) {
      metric("kfs.content.save", 1, { outcome: "unauthorized" });
      return Response.json({ error: "Authentication required." }, { status: 401 });
    }

    if (!process.env.BLOB_READ_WRITE_TOKEN) {
      metric("kfs.content.save", 1, { outcome: "no_blob" });
      return Response.json(
        { error: "Vercel Blob storage is not connected." },
        { status: 500 }
      );
    }

    const body = await request.json().catch(function () {
      return null;
    });
    const content = body && body.content ? body.content : body;
    const validationError = validateContentPayload(content);
    if (validationError) {
      metric("kfs.content.save", 1, { outcome: "invalid" });
      return Response.json({ error: validationError }, { status: 400 });
    }

    const enriched = Object.assign({}, content, {
      updatedAt: new Date().toISOString()
    });

    const blob = await put(CONTENT_PATHNAME, JSON.stringify(enriched), {
      access: "public",
      allowOverwrite: true,
      addRandomSuffix: false,
      contentType: "application/json",
      cacheControlMaxAge: 60
    });

    metric("kfs.content.save", 1, { outcome: "success" });
    return Response.json(
      {
        ok: true,
        url: blob.url,
        updatedAt: enriched.updatedAt
      },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    metric("kfs.content.save", 1, { outcome: "error" });
    return Response.json(
      { error: err && err.message ? err.message : "Failed to save content." },
      { status: 500 }
    );
  } finally {
    metric("kfs.content.save_duration_ms", performance.now() - startedAt);
  }
}
