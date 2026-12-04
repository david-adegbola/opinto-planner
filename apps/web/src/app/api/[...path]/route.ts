import { NextResponse, type NextRequest } from "next/server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function getApiBaseUrl(): string {
  return (process.env.API_INTERNAL_URL || "http://api:4000").replace(/\/+$/, "");
}

async function proxyToApi(
  req: NextRequest,
  context: { params: Promise<{ path: string[] }> },
): Promise<NextResponse> {
  const { path } = await context.params;
  const search = req.nextUrl.search;
  const targetUrl = `${getApiBaseUrl()}/api/${path.join("/")}${search}`;

  const forwardHeaders = new Headers();
  const passthroughHeaderNames = [
    "accept",
    "accept-language",
    "authorization",
    "content-type",
    "cookie",
    "user-agent",
    "x-forwarded-for",
    "x-forwarded-host",
    "x-forwarded-proto",
  ];
  for (const name of passthroughHeaderNames) {
    const val = req.headers.get(name);
    if (val) {
      forwardHeaders.set(name, val);
    }
  }

  const hasBody = req.method !== "GET" && req.method !== "HEAD";
  const body = hasBody ? await req.arrayBuffer() : undefined;

  let upstream: Response;
  try {
    upstream = await fetch(targetUrl, {
      method: req.method,
      headers: forwardHeaders,
      body: body && body.byteLength > 0 ? body : undefined,
      redirect: "manual",
      cache: "no-store",
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Upstream API unreachable";
    return NextResponse.json(
      { error: "BadGateway", message: `API proxy failed: ${message}` },
      { status: 502 },
    );
  }

  const responseHeaders = new Headers();
  const copyResponseHeaders = [
    "content-type",
    "content-disposition",
    "cache-control",
    "location",
    "x-request-id",
  ];
  for (const name of copyResponseHeaders) {
    const val = upstream.headers.get(name);
    if (val) {
      responseHeaders.set(name, val);
    }
  }

  // Forward every Set-Cookie header intact (critical for HttpOnly opinto_session)
  const setCookies =
    typeof upstream.headers.getSetCookie === "function"
      ? upstream.headers.getSetCookie()
      : [];
  for (const cookie of setCookies) {
    responseHeaders.append("set-cookie", cookie);
  }

  const responseBody = upstream.status === 204 ? null : await upstream.arrayBuffer();
  return new NextResponse(responseBody, {
    status: upstream.status,
    headers: responseHeaders,
  });
}

export const GET = proxyToApi;
export const POST = proxyToApi;
export const PUT = proxyToApi;
export const PATCH = proxyToApi;
export const DELETE = proxyToApi;
export const OPTIONS = proxyToApi;
