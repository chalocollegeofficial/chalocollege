import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

async function proxy(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> },
) {
  const { path } = await context.params;
  if (path.some((segment) => !/^[a-zA-Z0-9_-]+$/.test(segment)))
    return NextResponse.json({ detail: "Invalid API path" }, { status: 400 });
  if (!["GET", "HEAD", "OPTIONS"].includes(request.method)) {
    const origin = request.headers.get("origin");
    if (origin && !URL.canParse(origin))
      return NextResponse.json(
        { detail: "Invalid request origin" },
        { status: 403 },
      );
    const source = origin ? new URL(origin) : null;
    const validProtocol =
      !source ||
      source.protocol === "https:" ||
      (process.env.NODE_ENV !== "production" && source.protocol === "http:");
    if (
      source &&
      (source.host !== request.headers.get("host") || !validProtocol)
    )
      return NextResponse.json(
        { detail: "Cross-origin request rejected" },
        { status: 403 },
      );
  }
  const target = new URL(
    `/api/v1/${path.join("/")}/`,
    process.env.API_INTERNAL_URL || "http://127.0.0.1:8000",
  );
  target.search = request.nextUrl.search;
  const headers = new Headers();
  for (const key of [
    "content-type",
    "accept",
    "cookie",
    "x-csrftoken",
    "origin",
  ]) {
    const value = request.headers.get(key);
    if (value) headers.set(key, value);
  }
  headers.set("x-forwarded-proto", process.env.NODE_ENV === 'production' ? 'https' : request.nextUrl.protocol.slice(0, -1));
  const clientAddress = request.headers.get('x-forwarded-for');
  if (clientAddress && /^[a-fA-F0-9:., ]+$/.test(clientAddress)) headers.set('x-forwarded-for', clientAddress);
  const body = ["GET", "HEAD"].includes(request.method)
    ? undefined
    : await request.arrayBuffer();
  if (body && body.byteLength > 1024 * 1024)
    return NextResponse.json(
      { detail: "Request is too large" },
      { status: 413 },
    );
  try {
    const upstream = await fetch(target, {
      method: request.method,
      headers,
      body,
      redirect: "manual",
      signal: AbortSignal.timeout(30000),
      cache: "no-store",
    });
    const responseHeaders = new Headers({ "Cache-Control": "no-store" });
    for (const key of ["content-type", "content-disposition", "retry-after"]) {
      const value = upstream.headers.get(key);
      if (value) responseHeaders.set(key, value);
    }
    for (const cookie of upstream.headers.getSetCookie())
      responseHeaders.append("Set-Cookie", cookie);
    return new NextResponse(upstream.body, {
      status: upstream.status,
      headers: responseHeaders,
    });
  } catch {
    return NextResponse.json(
      {
        detail: "The service is temporarily unavailable. Please retry shortly.",
      },
      { status: 503 },
    );
  }
}

export const GET = proxy;
export const POST = proxy;
export const PATCH = proxy;
export const PUT = proxy;
export const DELETE = proxy;
