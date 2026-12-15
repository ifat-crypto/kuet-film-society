import { put } from "@vercel/blob";
import { metric } from "@vercel/functions";
import { verifySessionRequest } from "./_auth.js";

const ALLOWED_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif"
]);
const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;

function sanitizeFilename(name) {
  const base = String(name || "image.jpg")
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, "-")
    .replace(/-+/g, "-");
  return base.slice(0, 80) || "upload.jpg";
}

export async function POST(request) {
  const startedAt = performance.now();
  try {
    if (!verifySessionRequest(request)) {
      metric("kfs.upload.completed", 1, { outcome: "unauthorized" });
      return Response.json({ error: "Authentication required." }, { status: 401 });
    }

    if (!process.env.BLOB_READ_WRITE_TOKEN) {
      metric("kfs.upload.completed", 1, { outcome: "no_blob" });
      return Response.json(
        { error: "Vercel Blob storage is not connected." },
        { status: 500 }
      );
    }

    const formData = await request.formData().catch(function () {
      return null;
    });
    const file = formData ? formData.get("file") : null;

    if (!file || typeof file.arrayBuffer !== "function") {
      metric("kfs.upload.completed", 1, { outcome: "missing_file" });
      return Response.json({ error: "No image file provided." }, { status: 400 });
    }

    const contentType = file.type || "image/jpeg";
    if (!ALLOWED_TYPES.has(contentType)) {
      metric("kfs.upload.completed", 1, { outcome: "invalid_type" });
      return Response.json(
        { error: "Unsupported image format. Use JPG, PNG, WebP, or AVIF." },
        { status: 400 }
      );
    }

    if (file.size > MAX_UPLOAD_BYTES) {
      metric("kfs.upload.completed", 1, { outcome: "too_large" });
      return Response.json(
        { error: "Image exceeds 4 MB upload limit." },
        { status: 413 }
      );
    }

    const folderRaw = String(formData.get("folder") || "general")
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, "");
    const folder = folderRaw || "general";
    const safeName = sanitizeFilename(file.name);
    const pathname = "kfs/uploads/" + folder + "/" + safeName;

    const blob = await put(pathname, await file.arrayBuffer(), {
      access: "public",
      addRandomSuffix: true,
      contentType
    });

    metric("kfs.upload.completed", 1, { outcome: "success" });
    return Response.json(
      {
        ok: true,
        url: blob.url,
        pathname: blob.pathname
      },
      { status: 200 }
    );
  } catch (err) {
    metric("kfs.upload.completed", 1, { outcome: "error" });
    return Response.json(
      { error: err && err.message ? err.message : "Upload failed." },
      { status: 500 }
    );
  } finally {
    metric("kfs.upload.duration_ms", performance.now() - startedAt);
  }
}
