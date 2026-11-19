import { getMuseums } from "@/lib/museums";
import { OG_SIZE, ogCard } from "@/lib/og";

export const dynamic = "force-static";
export const size = OG_SIZE;
export const contentType = "image/png";
export const alt = "NYCFreeGuide listing";

export async function generateStaticParams() {
  return (await getMuseums()).map((m) => ({ slug: m.slug }));
}

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const m = (await getMuseums()).find((x) => x.slug === slug)!;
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
