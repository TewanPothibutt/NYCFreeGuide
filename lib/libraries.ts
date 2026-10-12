import fs from "node:fs/promises";
import path from "node:path";
import type { Library, LibrarySystem } from "./types";

type Raw = {
  generatedAt: string;
  systems: Record<LibrarySystem, { name: string; url: string; closingsUrl?: string; alertsUrl?: string; boroughs: string[] }>;
  holidays: Partial<Record<LibrarySystem, { date: string; name: string }[]>>;
  libraries: Library[];
};

let cache: Promise<Raw> | null = null;

/** data/libraries.json is built by scripts/libraries.py from each library system's own website. */
function load(): Promise<Raw> {
  cache ??= fs.readFile(path.join(process.cwd(), "data", "libraries.json"), "utf8").then((t) => {
    const raw = JSON.parse(t) as Raw;
    // Published system-wide holidays become dated closures on each branch.
    for (const l of raw.libraries) {
      for (const h of raw.holidays[l.system] ?? []) {
        if (!l.closures.some((c) => c.start <= h.date && h.date <= c.end)) l.closures.push({ start: h.date, end: h.date, note: `Closed for ${h.name}` });
      }
      l.closures.sort((a, b) => a.start.localeCompare(b.start));
    }
    raw.libraries.sort((a, b) => a.name.localeCompare(b.name));
    return raw;
  });
  return cache;
}

export const getLibraries = async () => (await load()).libraries;
export const getLibraryData = load;
