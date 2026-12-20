import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { manifestLink } from "./manifest-link.ts";

const repoFile = (path: string) => readFileSync(new URL(`../../../../${path}`, import.meta.url), "utf8");

describe("manifest link", () => {
  it("carries the whole manifest and decodes back to it", () => {
    const manifest = { display_information: { name: "Unison & co" }, settings: { socket_mode_enabled: true } };
    const url = new URL(manifestLink(manifest));
    assert.equal(url.origin + url.pathname, "https://api.slack.com/apps");
    assert.equal(url.searchParams.get("new_app"), "1");
    assert.deepEqual(JSON.parse(url.searchParams.get("manifest_json")!), manifest);
  });

  it("matches the link in the README and the self-host docs (run `npm run slack:link` after editing manifest.json)", () => {
    const link = manifestLink();
    for (const path of ["README.md", "apps/docs/src/content/docs/start/self-host.mdx"]) {
      assert.ok(repoFile(path).includes(link), `${path} has a stale "Create the Slack app" link`);
    }
  });
});
