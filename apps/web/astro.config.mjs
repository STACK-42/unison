import { defineConfig } from "astro/config";

// Static site. Cloudflare Pages serves dist/ and runs functions/ for /api/*.
export default defineConfig({
  site: "https://preunison.com",
  // privacy.html instead of privacy/index.html, so /privacy is served without a redirect.
  build: { format: "file" },
});
