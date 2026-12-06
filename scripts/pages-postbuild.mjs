/**
 * GitHub Pages post-build fix.
 *
 * Next 16's static export writes route payloads as
 *   out/<route>/__next.<route>/__PAGE__.txt
 * while the client prefetches
 *   out/<route>/__next.<route>.__PAGE__.txt
 * Copy the payload to the prefetched name so the live console stays clean.
 */
import { copyFileSync, existsSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const out = "out";
if (!existsSync(out)) {
  console.error("out/ not found — run the static build first.");
  process.exit(1);
}

let copied = 0;
for (const route of readdirSync(out)) {
  const routeDir = join(out, route);
  if (!statSync(routeDir).isDirectory()) continue;
  for (const entry of readdirSync(routeDir)) {
    if (!entry.startsWith("__next.") || !statSync(join(routeDir, entry)).isDirectory()) continue;
    const src = join(routeDir, entry, "__PAGE__.txt");
    if (!existsSync(src)) continue;
    const dest = join(routeDir, `${entry}.__PAGE__.txt`);
    copyFileSync(src, dest);
    copied += 1;
  }
}

console.log(`pages post-build: copied ${copied} RSC payload(s).`);
