import { getMuseums } from "@/lib/museums";
import { ogCard } from "@/lib/og";

// Served at /og/museums/<slug>.png: a real .png address, so every browser and
// link-preview app treats it as an image (no special headers, no redirect).
export const dynamic = "force-static";

export async function generateStaticParams() {
  return (await getMuseums()).map((m) => ({ file: `${m.slug}.png` }));
}

export async function GET(_req: Request, { params }: { params: Promise<{ file: string }> }) {
  const slug = (await params).file.replace(/\.png$/, "");
  const m = (await getMuseums()).find((x) => x.slug === slug);
  if (!m) return new Response("Not found", { status: 404 });
  const who = m.whoQualifies === "Everyone" ? "" : ` · ${m.whoQualifies}`;
  return ogCard({
    kicker: "Free museums",
    title: m.name,
    badge: `${m.admissionType}${who}`,
    badgeTone: m.admissionType === "Always Free" ? "free" : "pwyw",
    place: [m.neighborhood, m.borough].filter(Boolean).join(", "),
    chips: m.pills.length ? m.pills : [m.category],
  });
}
