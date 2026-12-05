import crypto from "node:crypto";
import dns from "node:dns/promises";
import { Agent, request as httpsRequest } from "node:https";
import net from "node:net";
import { Readable } from "node:stream";

export class FeedSecurityError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = "FeedSecurityError";
    this.code = code;
  }
}

export type DnsLookupFn = (hostname: string) => Promise<Array<{ address: string; family: number }>>;

export interface ValidateFeedUrlOptions {
  lookup?: DnsLookupFn;
}

interface ResolvedFeedUrl {
  url: URL;
  address: string;
  family: number;
}

const DEFAULT_LOOKUP: DnsLookupFn = async (hostname) => {
  const results = await dns.lookup(hostname, { all: true, verbatim: true });
  return results.map((r) => ({ address: r.address, family: r.family }));
};

function ipv4ToInt(ip: string): number | null {
  const parts = ip.split(".");
  if (parts.length !== 4) return null;
  let value = 0;
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null;
    const n = Number(part);
    if (n < 0 || n > 255) return null;
    value = (value << 8) | n;
  }
  return value >>> 0;
}

function isPrivateOrReservedIpv4(ip: string): boolean {
  const num = ipv4ToInt(ip);
  if (num === null) return true;

  const first = (num >>> 24) & 0xff;
  const second = (num >>> 16) & 0xff;
  const third = (num >>> 8) & 0xff;

  // 0.0.0.0/8 (current network / unspecified)
  if (first === 0) return true;
  // 10.0.0.0/8 (RFC 1918)
  if (first === 10) return true;
  // 100.64.0.0/10 (CGNAT RFC 6598)
  if (first === 100 && second >= 64 && second <= 127) return true;
  // 127.0.0.0/8 (loopback)
  if (first === 127) return true;
  // 169.254.0.0/16 (link-local & cloud metadata 169.254.169.254)
  if (first === 169 && second === 254) return true;
  // 172.16.0.0/12 (RFC 1918)
  if (first === 172 && second >= 16 && second <= 31) return true;
  // 192.0.0.0/24 (IETF protocol assignments)
  if (first === 192 && second === 0 && third === 0) return true;
  // 192.0.2.0/24 (TEST-NET-1)
  if (first === 192 && second === 0 && third === 2) return true;
  // 192.168.0.0/16 (RFC 1918)
  if (first === 192 && second === 168) return true;
  // 198.18.0.0/15 (benchmarking)
  if (first === 198 && (second === 18 || second === 19)) return true;
  // 224.0.0.0/4 (multicast) & 240.0.0.0/4 (reserved / broadcast)
  if (first >= 224) return true;

  return false;
}

function expandIpv6(rawIp: string): number[] | null {
  // Strip zone index if present (e.g. fe80::1%eth0)
  const ip = rawIp.split("%")[0]!.toLowerCase();

  // Handle IPv4-mapped suffix (e.g. ::ffff:127.0.0.1)
  const lastColon = ip.lastIndexOf(":");
  let normalized = ip;
  if (lastColon !== -1 && ip.slice(lastColon + 1).includes(".")) {
    const v4Part = ip.slice(lastColon + 1);
    const v4Num = ipv4ToInt(v4Part);
    if (v4Num === null) return null;
    const hi = ((v4Num >>> 16) & 0xffff).toString(16);
    const lo = (v4Num & 0xffff).toString(16);
    normalized = `${ip.slice(0, lastColon)}:${hi}:${lo}`;
  }

  const doubleColonParts = normalized.split("::");
  if (doubleColonParts.length > 2) return null;

  const left = doubleColonParts[0] ? doubleColonParts[0].split(":").filter(Boolean) : [];
  const right =
    doubleColonParts.length === 2 && doubleColonParts[1]
      ? doubleColonParts[1].split(":").filter(Boolean)
      : [];

  const missing = 8 - (left.length + right.length);
  if (doubleColonParts.length === 1 && missing !== 0) return null;
  if (doubleColonParts.length === 2 && missing < 0) return null;

  const groups = [...left, ...Array.from({ length: Math.max(0, missing) }, () => "0"), ...right];
  if (groups.length !== 8) return null;

  const parsed: number[] = [];
  for (const g of groups) {
    if (!/^[0-9a-f]{1,4}$/.test(g)) return null;
    parsed.push(parseInt(g, 16));
  }
  return parsed;
}

export function isPrivateOrReservedIp(rawIp: string): boolean {
  const ip = rawIp.trim().replace(/^\[|\]$/g, "");
  const version = net.isIP(ip.split("%")[0] ?? ip);

  if (version === 4) {
    return isPrivateOrReservedIpv4(ip);
  }

  if (version === 6) {
    const groups = expandIpv6(ip);
    if (!groups) return true;

    const isAllZero = groups.every((g) => g === 0);
    // :: unspecified
    if (isAllZero) return true;

    // ::1 loopback
    if (groups.slice(0, 7).every((g) => g === 0) && groups[7] === 1) {
      return true;
    }

    // IPv4-mapped IPv6 ::ffff:0:0/96
    if (groups.slice(0, 5).every((g) => g === 0) && groups[5] === 0xffff) {
      const hi = groups[6]!;
      const lo = groups[7]!;
      const v4 = `${(hi >>> 8) & 0xff}.${hi & 0xff}.${(lo >>> 8) & 0xff}.${lo & 0xff}`;
      return isPrivateOrReservedIpv4(v4);
    }

    const firstGroup = groups[0]!;
    // fc00::/7 Unique Local Addresses (fc00..fdff)
    if ((firstGroup & 0xfe00) === 0xfc00) return true;
    // fe80::/10 Link-local
    if ((firstGroup & 0xffc0) === 0xfe80) return true;
    // ff00::/8 Multicast
    if ((firstGroup & 0xff00) === 0xff00) return true;

    return false;
  }

  // Unrecognized IP format — fail closed
  return true;
}

const BLOCKED_HOSTNAMES = new Set([
  "localhost",
  "localhost.localdomain",
  "metadata.google.internal",
  "metadata",
]);

export function validateFeedUrlSyntax(urlString: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(urlString.trim());
  } catch {
    throw new FeedSecurityError("INVALID_URL", "Feed URL is not a valid URL.");
  }

  if (parsed.protocol !== "https:") {
    throw new FeedSecurityError(
      "HTTPS_REQUIRED",
      `Only HTTPS feed URLs are allowed (received "${parsed.protocol}").`,
    );
  }

  if (parsed.username || parsed.password) {
    throw new FeedSecurityError(
      "EMBEDDED_CREDENTIALS",
      "Feed URLs must not contain embedded username/password credentials.",
    );
  }

  const hostname = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (!hostname) {
    throw new FeedSecurityError("MISSING_HOST", "Feed URL must include a valid hostname.");
  }

  if (
    BLOCKED_HOSTNAMES.has(hostname) ||
    hostname.endsWith(".localhost") ||
    hostname.endsWith(".local") ||
    hostname.endsWith(".internal")
  ) {
    throw new FeedSecurityError(
      "SSRF_BLOCKED_HOST",
      `Hostname "${hostname}" is blocked by SSRF policy.`,
    );
  }

  if (net.isIP(hostname) !== 0 && isPrivateOrReservedIp(hostname)) {
    throw new FeedSecurityError(
      "SSRF_BLOCKED_IP",
      `IP address "${hostname}" is in a private or reserved range.`,
    );
  }

  return parsed;
}

/**
 * Validates that a feed URL uses HTTPS and does not resolve to any private,
 * loopback, link-local, metadata, or reserved IP address (SSRF guard).
 */
async function resolveFeedUrl(
  urlString: string,
  options?: ValidateFeedUrlOptions,
): Promise<ResolvedFeedUrl> {
  const parsed = validateFeedUrlSyntax(urlString);
  const hostname = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, "");

  if (net.isIP(hostname) !== 0) {
    // Already verified not private/reserved in validateFeedUrlSyntax
    return { url: parsed, address: hostname, family: net.isIP(hostname) };
  }

  const lookup = options?.lookup ?? DEFAULT_LOOKUP;
  let addresses: Array<{ address: string; family: number }>;
  try {
    addresses = await lookup(hostname);
  } catch {
    throw new FeedSecurityError(
      "DNS_RESOLUTION_FAILED",
      `Could not resolve feed hostname "${hostname}".`,
    );
  }

  if (addresses.length === 0) {
    throw new FeedSecurityError(
      "DNS_NO_RECORDS",
      `Hostname "${hostname}" returned no DNS records.`,
    );
  }

  for (const record of addresses) {
    if (isPrivateOrReservedIp(record.address)) {
      throw new FeedSecurityError(
        "SSRF_BLOCKED_RESOLVED_IP",
        `Hostname "${hostname}" resolved to blocked private/reserved IP "${record.address}".`,
      );
    }
  }

  const firstAddress = addresses[0];
  if (!firstAddress) {
    throw new FeedSecurityError(
      "DNS_NO_RECORDS",
      `Hostname "${hostname}" returned no DNS records.`,
    );
  }
  return { url: parsed, address: firstAddress.address, family: firstAddress.family };
}

export async function validateFeedUrl(
  urlString: string,
  options?: ValidateFeedUrlOptions,
): Promise<URL> {
  return (await resolveFeedUrl(urlString, options)).url;
}

export interface FetchIcsOptions {
  timeoutMs?: number;
  maxBytes?: number;
  maxRedirects?: number;
  lookup?: DnsLookupFn;
  requestImpl?: (
    url: URL,
    address: string,
    family: number,
    signal: AbortSignal,
  ) => Promise<Response>;
}

function createPinnedAgent(address: string, family: number): Agent {
  return new Agent({
    lookup: (_hostname, options, callback) => {
      if (typeof options === "object" && options !== null && options.all) {
        (
          callback as (
            err: NodeJS.ErrnoException | null,
            addresses: Array<{ address: string; family: number }>,
          ) => void
        )(null, [{ address, family }]);
        return;
      }
      callback(null, address, family);
    },
  });
}

function requestPinned(
  url: URL,
  address: string,
  family: number,
  signal: AbortSignal,
): Promise<Response> {
  const agent = createPinnedAgent(address, family);
  return new Promise((resolve, reject) => {
    const request = httpsRequest(
      url,
      {
        method: "GET",
        agent,
        signal,
        headers: {
          Accept: "text/calendar, text/plain;q=0.9, */*;q=0.1",
          "User-Agent": "Opinto-Planner/1.2 (+https://useopinto.tech)",
        },
      },
      (incoming) => {
        const headers = new Headers();
        for (const [name, value] of Object.entries(incoming.headers)) {
          if (Array.isArray(value)) {
            for (const item of value) headers.append(name, item);
          } else if (value !== undefined) {
            headers.append(name, value);
          }
        }
        const status = incoming.statusCode ?? 502;
        const body =
          status === 204 || status === 304
            ? null
            : (Readable.toWeb(incoming) as ReadableStream<Uint8Array>);
        incoming.once("close", () => agent.destroy());
        resolve(
          new Response(body, {
            status,
            statusText: incoming.statusMessage,
            headers,
          }),
        );
      },
    );
    request.once("error", (error) => {
      agent.destroy();
      reject(error);
    });
    request.end();
  });
}

/**
 * Safely fetches an ICS feed over HTTPS with SSRF validation on every redirect,
 * strict timeout (default 10s), redirect limit (default 3), and body size cap (default 5 MB).
 */
export async function fetchIcsSafely(
  urlString: string,
  options?: FetchIcsOptions,
): Promise<string> {
  const timeoutMs = options?.timeoutMs ?? Number(process.env["FEED_FETCH_TIMEOUT_MS"] ?? 10_000);
  const maxBytes = options?.maxBytes ?? Number(process.env["FEED_MAX_BYTES"] ?? 5 * 1024 * 1024);
  const maxRedirects = options?.maxRedirects ?? 3;
  const requestImpl = options?.requestImpl ?? requestPinned;

  let currentUrl = urlString;

  for (let redirectCount = 0; redirectCount <= maxRedirects; redirectCount++) {
    const resolved = await resolveFeedUrl(currentUrl, { lookup: options?.lookup });

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    let response: Response;
    try {
      response = await requestImpl(
        resolved.url,
        resolved.address,
        resolved.family,
        controller.signal,
      );
    } catch (err) {
      clearTimeout(timer);
      if (err instanceof Error && err.name === "AbortError") {
        throw new FeedSecurityError("FETCH_TIMEOUT", `Feed fetch timed out after ${timeoutMs}ms.`);
      }
      throw err;
    }

    if (response.status >= 300 && response.status < 400) {
      clearTimeout(timer);
      const location = response.headers.get("location");
      if (!location) {
        await response.body?.cancel();
        throw new FeedSecurityError(
          "INVALID_REDIRECT",
          "Redirect response missing Location header.",
        );
      }
      if (redirectCount === maxRedirects) {
        await response.body?.cancel();
        throw new FeedSecurityError(
          "TOO_MANY_REDIRECTS",
          `Exceeded max redirects (${maxRedirects}).`,
        );
      }
      await response.body?.cancel();
      currentUrl = new URL(location, resolved.url).toString();
      continue;
    }

    if (!response.ok) {
      clearTimeout(timer);
      await response.body?.cancel();
      throw new FeedSecurityError(
        "FETCH_HTTP_ERROR",
        `Feed returned HTTP ${response.status} ${response.statusText}.`,
      );
    }

    const contentLengthHeader = response.headers.get("content-length");
    if (contentLengthHeader) {
      const declaredSize = Number(contentLengthHeader);
      if (Number.isFinite(declaredSize) && declaredSize > maxBytes) {
        clearTimeout(timer);
        await response.body?.cancel();
        throw new FeedSecurityError(
          "RESPONSE_TOO_LARGE",
          `Feed Content-Length (${declaredSize} bytes) exceeds limit (${maxBytes} bytes).`,
        );
      }
    }

    try {
      if (!response.body) {
        const text = await response.text();
        if (Buffer.byteLength(text, "utf8") > maxBytes) {
          throw new FeedSecurityError(
            "RESPONSE_TOO_LARGE",
            `Feed response exceeds limit (${maxBytes} bytes).`,
          );
        }
        return text;
      }

      const reader = response.body.getReader();
      const chunks: Uint8Array[] = [];
      let totalBytes = 0;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) {
          totalBytes += value.byteLength;
          if (totalBytes > maxBytes) {
            await reader.cancel();
            throw new FeedSecurityError(
              "RESPONSE_TOO_LARGE",
              `Feed response exceeded ${maxBytes} bytes.`,
            );
          }
          chunks.push(value);
        }
      }

      return Buffer.concat(chunks.map((c) => Buffer.from(c))).toString("utf8");
    } finally {
      clearTimeout(timer);
    }
  }

  throw new FeedSecurityError("TOO_MANY_REDIRECTS", `Exceeded max redirects (${maxRedirects}).`);
}

function parseAes256Key(keyHex: string): Buffer {
  const trimmed = keyHex.trim();
  if (!/^[0-9a-fA-F]{64}$/.test(trimmed)) {
    throw new FeedSecurityError(
      "INVALID_ENCRYPTION_KEY",
      "AES-256-GCM key must be a 64-character hex string (32 bytes).",
    );
  }
  return Buffer.from(trimmed, "hex");
}

/**
 * Encrypts a plaintext feed URL using AES-256-GCM.
 * Output format: `v1:<ivHex>:<authTagHex>:<ciphertextHex>`
 */
export function encryptFeedUrl(plain: string, keyHex: string): string {
  const key = parseAes256Key(keyHex);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `v1:${iv.toString("hex")}:${authTag.toString("hex")}:${encrypted.toString("hex")}`;
}

/**
 * Decrypts a feed URL encrypted by `encryptFeedUrl`.
 */
export function decryptFeedUrl(cipherText: string, keyHex: string): string {
  const key = parseAes256Key(keyHex);
  const parts = cipherText.split(":");
  if (parts.length !== 4 || parts[0] !== "v1") {
    throw new FeedSecurityError("INVALID_CIPHERTEXT", "Encrypted feed URL has invalid format.");
  }

  const iv = Buffer.from(parts[1]!, "hex");
  const authTag = Buffer.from(parts[2]!, "hex");
  const encrypted = Buffer.from(parts[3]!, "hex");

  if (iv.length !== 12 || authTag.length !== 16) {
    throw new FeedSecurityError("INVALID_CIPHERTEXT", "Encrypted feed URL has invalid IV or tag.");
  }

  const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(authTag);
  const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]);
  return decrypted.toString("utf8");
}

/**
 * Masks a personal ICS feed URL so unauthenticated bearer tokens in path or query
 * parameters are never returned in API responses or logs.
 * Example: `https://lukkarit.uef.fi/ical/secret-token-a9f2` -> `https://lukkarit.uef.fi/ical/••••a9f2`
 */
export function maskFeedUrl(urlString: string): string {
  try {
    const parsed = new URL(urlString);
    const origin = `${parsed.protocol}//${parsed.host}`;
    const segments = parsed.pathname.split("/").filter(Boolean);

    const hasQuery = parsed.search.length > 1;
    const rawSecretTail = hasQuery
      ? parsed.search.slice(1)
      : segments.length > 0
        ? segments[segments.length - 1]!
        : "";
    const tail = rawSecretTail.length >= 4 ? rawSecretTail.slice(-4) : "";

    if (segments.length <= 1 && !hasQuery) {
      return `${origin}/••••${tail}`;
    }

    const firstSegment = segments[0] ?? "";
    const safePrefix = firstSegment.length <= 16 ? `/${firstSegment}` : "";
    return `${origin}${safePrefix}/••••${tail}`;
  } catch {
    return "https://••••";
  }
}
