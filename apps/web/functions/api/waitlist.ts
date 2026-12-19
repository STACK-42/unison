// POST /api/waitlist: a Cloudflare Pages Function that stores a waitlist signup in KV.
// Accepts JSON (from the page's script) or a plain form post (no-JS fallback, redirects back).

interface Env {
  // Production only. Preview deploys have no binding (see wrangler.toml), so test signups
  // on branch URLs never reach the real list.
  WAITLIST?: KVNamespace;
  // Turnstile secret (`wrangler pages secret put TURNSTILE_SECRET`). When set, every signup
  // must carry a valid Turnstile token, which stops scripts from flooding the list.
  TURNSTILE_SECRET?: string;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SITEVERIFY = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const isJson = (request.headers.get("content-type") ?? "").includes("application/json");

  let fields: Record<string, string> = {};
  try {
    if (isJson) {
      fields = (await request.json()) as Record<string, string>;
    } else {
      const form = await request.formData();
      for (const [k, v] of form) if (typeof v === "string") fields[k] = v;
    }
  } catch {
    return reply(isJson, request, 400, "Could not read the form.");
  }

  // Honeypot: real people never see or fill this field. Pretend success to bots.
  if (fields.website) return reply(isJson, request, 200);

  const email = String(fields.email ?? "").trim().toLowerCase();
  if (!EMAIL_RE.test(email) || email.length > 254) {
    return reply(isJson, request, 400, "That email doesn't look right.");
  }

  if (!env.WAITLIST) {
    return reply(isJson, request, 503, "The waitlist only works on preunison.com.");
  }

  if (env.TURNSTILE_SECRET) {
    const token = String(fields["cf-turnstile-response"] ?? "");
    const ip = request.headers.get("CF-Connecting-IP") ?? undefined;
    if (!token || !(await verifyTurnstile(env.TURNSTILE_SECRET, token, ip))) {
      return reply(isJson, request, 403, "We couldn't check you're human. Please reload and try again.");
    }
  }

  const key = `signup:${email}`;
  // Re-submitting is fine; keep the original signup date.
  if (!(await env.WAITLIST.get(key))) {
    await env.WAITLIST.put(
      key,
      JSON.stringify({ email, createdAt: new Date().toISOString() }),
    );
  }
  return reply(isJson, request, 200);
};

async function verifyTurnstile(secret: string, token: string, ip?: string): Promise<boolean> {
  const body = new FormData();
  body.append("secret", secret);
  body.append("response", token);
  if (ip) body.append("remoteip", ip);
  try {
    const res = await fetch(SITEVERIFY, { method: "POST", body });
    const out = (await res.json()) as { success?: boolean };
    return out.success === true;
  } catch {
    return false;
  }
}

function reply(isJson: boolean, request: Request, status: number, error?: string): Response {
  if (isJson) {
    return Response.json(error ? { ok: false, error } : { ok: true }, { status });
  }
  const back = new URL("/", request.url);
  back.searchParams.set(error ? "waitlist_error" : "joined", "1");
  back.hash = "waitlist";
  return Response.redirect(back.toString(), 303);
}
