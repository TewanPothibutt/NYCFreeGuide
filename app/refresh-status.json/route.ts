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
      closed: libs.filter((l) => l.status === "closed").map((l) => ({ name: l.name, system: l.system, slug: l.slug, note: l.statusNote.slice(0, 160) })),
      changeLog: (lib.changeLog ?? []).slice(0, 60),
    },
    shapeUp: shape && { generatedAt: shape.generatedAt, classes: shape.classes?.length ?? 0 },
    macRun: mac,
  };
  return Response.json(body);
}
