// Boost X entry: validate POSTS.json and copy it canonically to the output dir.
// Node 22 standard library only; no network access.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const botDir = resolve(process.env.MAKEFUN_BOT_DIR ?? here);
const outputDir = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? join(botDir, "out"));

const POST_URL = /^https:\/\/(?:www\.|mobile\.)?(?:x\.com|twitter\.com)\/([A-Za-z0-9_]{1,15})\/status\/(\d+)(?:[?#].*)?$/;

function fail(message: string): never {
  console.error(`posts: ${message}`);
  process.exit(1);
}

const raw = readFileSync(join(botDir, "POSTS.json"), "utf8");
let parsed: unknown;
try {
  parsed = JSON.parse(raw);
} catch {
  fail("POSTS.json is not valid JSON");
}
if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
  fail("POSTS.json must be an object");
}
const posts = (parsed as { posts?: unknown }).posts;
if (!Array.isArray(posts) || posts.length < 1 || posts.length > 4) {
  fail("posts must be a list of 1 to 4 URLs");
}

const seenIds = new Set<string>();
let handle: string | null = null;
const canonical: string[] = [];
for (const entry of posts) {
  if (typeof entry !== "string") fail("every post must be a URL string");
  const match = POST_URL.exec(entry.trim());
  if (!match) fail(`not an X post URL: ${entry}`);
  const [, author, id] = match;
  if (id.length < 10 || id.startsWith("0")) fail(`implausible post id ${id}`);
  if (handle === null) handle = author.toLowerCase();
  if (author.toLowerCase() !== handle) fail("all posts must come from one X account");
  if (seenIds.has(id)) fail(`duplicate post id ${id}`);
  seenIds.add(id);
  canonical.push(`https://x.com/${author}/status/${id}`);
}

const payload = `${JSON.stringify({ posts: canonical }, null, 2)}\n`;
mkdirSync(outputDir, { recursive: true });
const target = join(outputDir, "POSTS.json");
writeFileSync(target, payload, "utf8");
const readBack = readFileSync(target, "utf8");
if (readBack !== payload) fail("output read-back does not match what was written");
console.log(`wrote ${canonical.length} post(s) for @${handle} to ${target}`);
