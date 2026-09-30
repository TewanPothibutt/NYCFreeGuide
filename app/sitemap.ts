import type { MetadataRoute } from "next";
import { getMuseums } from "@/lib/museums";
import { BOROUGHS, SITE_URL } from "@/lib/site";

export const dynamic = "force-static";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const museums = await getMuseums();
  const latest = museums.map((m) => m.lastVerified).sort().at(-1);
  return [
    { url: `${SITE_URL}/`, lastModified: latest, changeFrequency: "daily", priority: 1 },
    ...BOROUGHS.map((b) => ({ url: `${SITE_URL}/free-museums/${b.slug}/`, lastModified: latest, changeFrequency: "weekly" as const, priority: 0.9 })),
    ...museums.map((m) => ({ url: `${SITE_URL}/museums/${m.slug}/`, lastModified: m.lastVerified, changeFrequency: "monthly" as const, priority: 0.8 })),
    { url: `${SITE_URL}/about/`, changeFrequency: "yearly", priority: 0.3 },
    { url: `${SITE_URL}/privacy/`, changeFrequency: "yearly", priority: 0.1 },
  ];
}
