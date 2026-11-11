import type { MetadataRoute } from "next";
import { getMuseums } from "@/lib/museums";
import { getLibraries } from "@/lib/libraries";
import { BOROUGHS, SITE_URL } from "@/lib/site";

export const dynamic = "force-static";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const museums = await getMuseums();
  const latest = museums.map((m) => m.lastVerified).sort().at(-1);
  const libraries = await getLibraries();
  const libChecked = libraries[0]?.lastChecked;
  return [
    { url: `${SITE_URL}/`, lastModified: latest, changeFrequency: "daily", priority: 1 },
    ...BOROUGHS.map((b) => ({ url: `${SITE_URL}/free-museums/${b.slug}/`, lastModified: latest, changeFrequency: "weekly" as const, priority: 0.9 })),
    ...museums.map((m) => ({ url: `${SITE_URL}/museums/${m.slug}/`, lastModified: m.lastVerified, changeFrequency: "monthly" as const, priority: 0.8 })),
    { url: `${SITE_URL}/libraries/`, lastModified: libChecked, changeFrequency: "daily", priority: 0.9 },
    ...BOROUGHS.map((b) => ({ url: `${SITE_URL}/free-libraries/${b.slug}/`, lastModified: libChecked, changeFrequency: "daily" as const, priority: 0.8 })),
    ...libraries.map((l) => ({ url: `${SITE_URL}/libraries/${l.slug}/`, lastModified: l.lastChecked, changeFrequency: "daily" as const, priority: 0.6 })),
    { url: `${SITE_URL}/shape-up-nyc/`, changeFrequency: "daily", priority: 0.9 },
    { url: `${SITE_URL}/this-weekend/`, changeFrequency: "daily", priority: 0.9 },
    { url: `${SITE_URL}/about/`, changeFrequency: "yearly", priority: 0.3 },
    { url: `${SITE_URL}/privacy/`, changeFrequency: "yearly", priority: 0.1 },
  ];
}
