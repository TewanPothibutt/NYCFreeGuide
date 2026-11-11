import fs from "node:fs/promises";
import path from "node:path";
import type { Library, LibrarySystem } from "./types";

type Raw = {
  generatedAt: string;
  systems: Record<LibrarySystem, { name: string; url: string; closingsUrl?: string; alertsUrl?: string; boroughs: string[] }>;
  holidays: Partial<Record<LibrarySystem, { date: string; name: string }[]>>;
  libraries: Library[];
  staleSystems?: LibrarySystem[];
  systemsChecked?: Partial<Record<LibrarySystem, { at: string; by: string }>>;
};

export type SystemNotice = { system: LibrarySystem; title: string; text: string; url?: string };
type Overrides = {
  holidays?: Partial<Record<LibrarySystem, { date: string; name: string }[]>>;
  notices?: Partial<Record<LibrarySystem, Omit<SystemNotice, "system">>>;
};
type Data = Raw & { notices: SystemNotice[] };

let cache: Promise<Data> | null = null;

async function readOverrides(): Promise<Overrides> {
  try {
    return JSON.parse(await fs.readFile(path.join(process.cwd(), "data", "library_overrides.json"), "utf8"));
  } catch {
    return {};
  }
}

const longDate = (iso?: string) =>
  iso ? new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "America/New_York" }) : "an earlier check";

/** data/libraries.json is built by scripts/libraries.py from each library system's own website.
 *  data/library_overrides.json (hand-edited) adds holidays and outage notices the websites can't supply. */
function load(): Promise<Data> {
  cache ??= Promise.all([fs.readFile(path.join(process.cwd(), "data", "libraries.json"), "utf8"), readOverrides()]).then(([t, ov]) => {
    const raw = JSON.parse(t) as Raw;
    // Published system-wide holidays (plus hand-added ones) become dated closures on each branch.
    for (const l of raw.libraries) {
      for (const h of [...(raw.holidays[l.system] ?? []), ...(ov.holidays?.[l.system] ?? [])]) {
        if (!l.closures.some((c) => c.start <= h.date && h.date <= c.end)) l.closures.push({ start: h.date, end: h.date, note: `Closed for ${h.name}` });
      }
      l.closures.sort((a, b) => a.start.localeCompare(b.start));
    }
    raw.libraries.sort((a, b) => a.name.localeCompare(b.name));
    // Outage notices show only while that system's site couldn't be read (stale), so they retire themselves.
    const notices = Object.entries(ov.notices ?? {})
      .filter(([sys]) => raw.staleSystems?.includes(sys as LibrarySystem))
      .map(([sys, n]) => ({ ...n!, system: sys as LibrarySystem, text: n!.text.replace("{lastChecked}", longDate(raw.systemsChecked?.[sys as LibrarySystem]?.at)) }));
    return { ...raw, notices };
  });
  return cache;
}

export const getLibraries = async () => (await load()).libraries;
export const getLibraryData = load;
export const getSystemNotices = async (system?: LibrarySystem) => (await load()).notices.filter((n) => !system || n.system === system);
