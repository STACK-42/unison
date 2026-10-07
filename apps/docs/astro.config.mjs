import { defineConfig } from "astro/config";
import starlight from "@astrojs/starlight";
import starlightLlmsTxt from "starlight-llms-txt";

const repo = "https://github.com/STACK-42/unison";

export default defineConfig({
  site: "https://docs.preunison.com",
  integrations: [
    starlight({
      title: "Unison Docs",
      description: "How Unison works and how to build on it: a Slack agent that gets a team to a decision without a meeting.",
      logo: { src: "./src/assets/nine.svg", alt: "Nine, the Unison octopus" },
      favicon: "/favicon.svg",
      customCss: ["./src/styles/brand.css"],
      head: [
        { tag: "link", attrs: { rel: "preconnect", href: "https://fonts.googleapis.com" } },
        { tag: "link", attrs: { rel: "preconnect", href: "https://fonts.gstatic.com", crossorigin: "" } },
        {
          tag: "link",
          attrs: {
            rel: "stylesheet",
            href: "https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,400;12..96,500;12..96,700;12..96,800&family=JetBrains+Mono:wght@400;500&display=swap",
          },
        },
      ],
      social: [{ icon: "github", label: "GitHub", href: repo }],
      editLink: { baseUrl: `${repo}/edit/main/apps/docs/` },
      sidebar: [
        { label: "Start here", items: [{ autogenerate: { directory: "start" } }] },
        { label: "Concepts", items: [{ autogenerate: { directory: "concepts" } }] },
        { label: "Architecture", items: [{ autogenerate: { directory: "architecture" } }] },
        { label: "Engine", items: [{ autogenerate: { directory: "engine" } }] },
        { label: "Slack app", items: [{ autogenerate: { directory: "slack" } }] },
        { label: "Reference", items: [{ autogenerate: { directory: "reference" } }] },
      ],
      plugins: [starlightLlmsTxt({ projectName: "Unison" })],
    }),
  ],
});
