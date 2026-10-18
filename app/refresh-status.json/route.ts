// Public status file for the daily "auto refresh" email (apps-script/refresh-report.gs reads it each morning).
// Built at every publish from the data files the refresh jobs commit. Nothing private is in here.
import fs from "node:fs/promises";
import path from "node:path";

export const dynamic = "force-static";

const read = async (f: string) => {
  try {
    return JSON.parse(await fs.readFile(path.join(process.cwd(), "data", f), "utf8"));
  } catch {
    return null;
  }
};

/** First sentence (or two short ones), ended at a word with "…" if still too long. */
function shortNote(s: string, max = 170) {
  const parts = s.replace(/\s+/g, " ").trim().split(/(?<=[.!?])\s+/);
  let out = parts[0] ?? "";
  if (parts[1] && (out + " " + parts[1]).length <= max) out += " " + parts[1];
  if (out.length <= max) return out;
  return out.slice(0, max).replace(/\s+\S*$/, "").replace(/[,;:]$/, "") + "…";
}

export async function GET() {
  const [lib, shape, mac] = await Promise.all([read("libraries.json"), read("shapeup.json"), read("mac-run.json")]);
  const libs: { system: string; status: string; name: string; slug: string; statusNote: string }[] = lib?.libraries ?? [];
  const count = (s: string) => libs.filter((l) => l.system === s).length;
  const body = {
    publishedAt: new Date().toISOString(),
    libraries: lib && {
      generatedAt: lib.generatedAt,
      lastRun: lib.lastRun ?? null,
      systemsChecked: lib.systemsChecked ?? {},
      staleSystems: lib.staleSystems ?? [],
      counts: { NYPL: count("NYPL"), BPL: count("BPL"), QPL: count("QPL") },
      closed: libs.filter((l) => l.status === "closed").map((l) => ({ name: l.name, system: l.system, slug: l.slug, note: shortNote(l.statusNote) })),
      changeLog: (lib.changeLog ?? []).slice(0, 60),
    },
    shapeUp: shape && { generatedAt: shape.generatedAt, classes: shape.classes?.length ?? 0 },
    macRun: mac,
  };
  return Response.json(body);
}
