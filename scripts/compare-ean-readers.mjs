// Copyright 2026 Rockyljewell
// SPDX-License-Identifier: Apache-2.0

// Experimental single-label EAN-13 cross-check. No SDK/default behavior changes.
import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { scanImage, ENGINE_VERSION } from "../packages/sdk/dist/node.js";

const require = createRequire(new URL("../packages/sdk/package.json", import.meta.url));
const { PNG } = require("pngjs");

// Deliberately fail closed: an empty or ambiguous read is not a verified label.
// This policy is only for images intended to contain one EAN-13 label.
export function consensus(...profiles) {
  const value = profiles[0]?.[0];
  if (!value || !profiles.every(results => results.length === 1 && results[0] === value)) return null;
  return value;
}

async function compare(path, alternate) {
  const bytes = await readFile(path);
  const png = PNG.sync.read(bytes);
  const image = { data: png.data, width: png.width, height: png.height };
  const options = { symbologies: ["ean13"], tryHarder: true, tryInvert: false };
  const qrgen = {};
  for (const maxResults of [1, 255]) {
    qrgen[maxResults] = (await scanImage(bytes, { ...options, maxResults })).map(hit => hit.data);
  }
  const barleader = {};
  const profiles = {
    defaults: {},
    ean13: { formats: ["EAN_13"] },
    aggressive: { mode: "aggressive", findAll: true, formats: ["EAN_13"] },
  };
  for (const [name, profile] of Object.entries(profiles)) {
    barleader[name] = (await alternate(image, profile)).filter(hit => hit.format === "EAN_13").map(hit => hit.text);
  }
  // Never select a winner if any profile misses, disagrees or has multiple hits.
  // This is not physical-symbol grouping or proof that agreed reads are true.
  const verified = consensus(...Object.values(qrgen), ...Object.values(barleader));
  return {
    path,
    sha256: createHash("sha256").update(bytes).digest("hex"),
    width: png.width, height: png.height,
    qrgen, barleader, verified,
  };
}

async function main() {
  const files = process.argv.slice(2);
  if (!files.length) throw new Error("Usage: node scripts/compare-ean-readers.mjs <image.png> [...]");
  const { read, default: fallback } = await import("barleader-wasm");
  const alternate = read ?? fallback;
  const version = require("barleader-wasm/package.json").version;
  if (version !== "0.6.1") throw new Error("Use the pinned barleader-wasm 0.6.1 for this experiment");
  const results = [];
  for (const path of files) results.push(await compare(path, alternate));
  console.log(JSON.stringify({ qrgenEngine: ENGINE_VERSION, barleaderVersion: version, results }, null, 2));
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  await main();
}
