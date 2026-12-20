import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

async function media(request: NextRequest, context: { params: Promise<{ assetId: string }> }) {
  const { assetId } = await context.params;
  if (!/^[a-f0-9]{64}$/.test(assetId)) return new NextResponse(null, { status: 404 });
  const headers = new Headers();
  for (const name of ["cookie", "if-none-match"]) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }
  try {
    const upstream = await fetch(new URL(`/api/v1/media/${assetId}/`, process.env.API_INTERNAL_URL || "http://127.0.0.1:8000"), {
      method: request.method, headers, redirect: "manual", cache: "no-store", signal: AbortSignal.timeout(30000),
    });
    const responseHeaders = new Headers();
    for (const name of ["content-type", "content-length", "content-disposition", "cache-control", "etag", "x-content-type-options", "content-security-policy"]) {
      const value = upstream.headers.get(name);
      if (value) responseHeaders.set(name, value);
    }
    if (!upstream.ok && upstream.status !== 304) responseHeaders.set("Cache-Control", "private, no-store");
    return new NextResponse(request.method === "HEAD" || upstream.status === 304 ? null : upstream.body, { status: upstream.status, headers: responseHeaders });
  } catch {
    return new NextResponse(null, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}

export const GET = media;
export const HEAD = media;
