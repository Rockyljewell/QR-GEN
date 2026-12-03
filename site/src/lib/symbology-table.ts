// The symbology table on the home page. Names, kinds and write support come from the SDK;
// native platform coverage is read from the "All symbologies" table in the docs, so the
// home page cannot drift from the documentation.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { SYMBOLOGIES, WRITABLE_SYMBOLOGIES } from "qrgen-sdk/node";

export interface SymbologyRow {
  id: string;
  name: string;
  kind: "2D" | "Linear";
  example: string;
  /** JavaScript SDK (web and Node.js). */
  read: boolean;
  write: boolean;
  /** Native scanners, as documented: "Yes", "No" or "Yes (note)". */
  ios: string;
  android: string;
}

function docsCoverage(): Map<string, { ios: string; android: string }> {
  const md = readFileSync(resolve(process.cwd(), "src/content/docs/symbologies.md"), "utf8");
  const out = new Map<string, { ios: string; android: string }>();
  for (const line of md.split("\n")) {
    const cells = line.split("|").map((c) => c.trim());
    // | `id` | Name | Type | Aliases | Read | Write | Apple Vision | ML Kit |
    const id = /^`([a-z0-9-]+)`$/.exec(cells[1] ?? "")?.[1];
    if (!id || cells.length < 10) continue;
    out.set(id, { ios: cells[7]!, android: cells[8]! });
  }
  return out;
}

export function symbologyRows(): SymbologyRow[] {
  const coverage = docsCoverage();
  return SYMBOLOGIES.map((s) => {
    const native = coverage.get(s.id);
    if (!native) throw new Error(`docs/symbologies.md has no row for "${s.id}"`);
    return {
      id: s.id,
      name: s.name,
      kind: s.kind === "matrix" ? "2D" : "Linear",
      example: s.example,
      read: true,
      write: WRITABLE_SYMBOLOGIES.includes(s.id),
      ios: native.ios,
      android: native.android,
    };
  });
}
