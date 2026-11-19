import { getLibraries } from "@/lib/libraries";
import { ogCard } from "@/lib/og";

// Served at /og/libraries/<slug>.png (see app/og/museums/[file]/route.tsx).
export const dynamic = "force-static";

export async function generateStaticParams() {
  return (await getLibraries()).map((l) => ({ file: `${l.slug}.png` }));
}

export async function GET(_req: Request, { params }: { params: Promise<{ file: string }> }) {
  const slug = (await params).file.replace(/\.png$/, "");
  const l = (await getLibraries()).find((x) => x.slug === slug);
  if (!l) return new Response("Not found", { status: 404 });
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
