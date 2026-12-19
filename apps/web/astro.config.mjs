import { defineConfig } from "astro/config";

// Static site. Cloudflare Pages serves dist/ and runs functions/ for /api/*.
export default defineConfig({
  site: "https://preunison.com",
  // privacy.html instead of privacy/index.html, so /privacy is served without a redirect.
  build: { format: "file" },
  // Content-Security-Policy as a <meta> tag on every page. Astro hashes each inline script
  // and style, so only our own code runs. Inline style="" attributes stay allowed (low risk,
  // used throughout). Turnstile (waitlist bot check) loads from challenges.cloudflare.com.
  // frame-ancestors can't go in a <meta> tag; X-Frame-Options in public/_headers covers it.
  security: {
    csp: {
      directives: [
        "default-src 'self'",
        "font-src 'self' https://fonts.gstatic.com",
        "img-src 'self' data:",
        "connect-src 'self'",
        "frame-src https://challenges.cloudflare.com",
        "object-src 'none'",
        "base-uri 'self'",
        "form-action 'self'",
      ],
      scriptDirective: {
        resources: ["'self'", "https://challenges.cloudflare.com"],
      },
      styleDirective: {
        resources: [
          "'self'",
          "https://fonts.googleapis.com",
          { resource: "'unsafe-inline'", kind: "attribute" },
        ],
      },
    },
  },
});
