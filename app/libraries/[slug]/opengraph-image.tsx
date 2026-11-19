import { getLibraries } from "@/lib/libraries";
import { OG_SIZE, ogCard } from "@/lib/og";

export const dynamic = "force-static";
export const size = OG_SIZE;
export const contentType = "image/png";
export const alt = "NYCFreeGuide listing";

export async function generateStaticParams() {
  return (await getLibraries()).map((l) => ({ slug: l.slug }));
}

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const l = (await getLibraries()).find((x) => x.slug === slug)!;
  const closed = l.status === "closed";
  return ogCard({
    kicker: "Free public libraries",
    title: l.name,
    badge: closed ? "Temporarily closed" : `Free entry · ${l.system}`,
    badgeTone: closed ? "closed" : "lib",
    place: [l.neighborhood, l.borough].filter(Boolean).join(", "),
    chips: closed ? [] : ["No Ticket Needed", ...l.amenities.slice(0, 2)],
  });
}
