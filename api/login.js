import { metric } from "@vercel/functions";
import {
  buildSessionCookie,
  createSessionToken,
  verifyPassword,
  verifySessionRequest
} from "./_auth.js";

export async function GET(request) {
  const authenticated = verifySessionRequest(request);
  return Response.json(
    {
      authenticated,
      storageConfigured: Boolean(process.env.BLOB_READ_WRITE_TOKEN)
    },
    {
      headers: { "Cache-Control": "no-store" }
    }
  );
}

export async function POST(request) {
  const startedAt = performance.now();
  try {
    if (!process.env.ADMIN_PASSWORD || !process.env.AUTH_SECRET) {
      metric("kfs.admin.login", 1, { outcome: "misconfigured" });
      return Response.json(
        { error: "Server authentication environment variables are missing." },
        { status: 500 }
      );
    }

    const body = await request.json().catch(function () {
      return null;
    });
    const password = body && typeof body.password === "string" ? body.password : "";

    if (!verifyPassword(password)) {
      metric("kfs.admin.login", 1, { outcome: "denied" });
      return Response.json({ error: "Invalid admin password." }, { status: 401 });
    }

    const token = createSessionToken();
    const cookie = buildSessionCookie(request, token, 7 * 24 * 60 * 60);
    metric("kfs.admin.login", 1, { outcome: "success" });

    return Response.json(
      { ok: true, authenticated: true },
      {
        status: 200,
        headers: {
          "Set-Cookie": cookie,
          "Cache-Control": "no-store"
        }
      }
    );
  } catch (err) {
    metric("kfs.admin.login", 1, { outcome: "error" });
    return Response.json(
      { error: err && err.message ? err.message : "Login failed." },
      { status: 500 }
    );
  } finally {
    metric("kfs.admin.login_duration_ms", performance.now() - startedAt);
  }
}

export async function DELETE(request) {
  const cookie = buildSessionCookie(request, "", 0);
  return Response.json(
    { ok: true, authenticated: false },
    {
      status: 200,
      headers: {
        "Set-Cookie": cookie,
        "Cache-Control": "no-store"
      }
    }
  );
}
