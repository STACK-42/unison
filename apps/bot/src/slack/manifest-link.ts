// A link that opens Slack's "Create an app" dialog with manifest.json already
// filled in, so a self-hoster picks a workspace and clicks Create instead of
// copying JSON around. The README and the self-host docs carry this link; a
// test fails when they drift from manifest.json. Print it with `npm run slack:link`.

import { readFileSync } from "node:fs";

export const MANIFEST_PATH = new URL("../../manifest.json", import.meta.url);

export function manifestLink(manifest: unknown = JSON.parse(readFileSync(MANIFEST_PATH, "utf8"))): string {
  return `https://api.slack.com/apps?new_app=1&manifest_json=${encodeURIComponent(JSON.stringify(manifest))}`;
}

if (import.meta.main) console.log(manifestLink());
