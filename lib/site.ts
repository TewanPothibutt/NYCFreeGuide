export const SITE_NAME = "NYCFreeGuide";
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://nycfreeguide.com").replace(/\/$/, "");
export const CONTACT_EMAIL = process.env.NEXT_PUBLIC_CONTACT_EMAIL || "hello@nycfreeguide.com";
/** Kit (kit.com) signup form for the weekly email. Public ID, safe to commit. */
export const KIT_FORM_ID = "10173687";

/** Ko-fi "buy me a boba" page (price per item set on Ko-fi: $7). */
export const KOFI_URL = "https://ko-fi.com/buymebbtea";

export const BOROUGHS = [
  { name: "Manhattan", slug: "manhattan" },
  { name: "Brooklyn", slug: "brooklyn" },
  { name: "Queens", slug: "queens" },
  { name: "Bronx", slug: "bronx" },
  { name: "Staten Island", slug: "staten-island" },
] as const;

export const CATEGORIES = ["Museum", "Gallery", "Historic Site", "Library & Archive", "Garden & Park"] as const;

export const boroughSlug = (name: string) => BOROUGHS.find((b) => b.name === name)?.slug ?? name.toLowerCase().replace(/\s+/g, "-");

export const BOROUGH_INTROS: Record<string, string> = {
  Manhattan:
    "Manhattan has the most free and pay-what-you-wish museums in the city: Museum Mile giants like The Met, national memorials run by the Park Service, and dozens of small galleries from Harlem to the Battery.",
  Brooklyn:
    "Brooklyn's free museums run from the Brooklyn Museum on Eastern Parkway to artist-run spaces in Red Hook, a barge museum on the waterfront and the historic houses of Weeksville.",
  Queens:
    "Queens mixes big names like MoMA PS1 and the Queens Museum's Panorama with a working colonial farm, college museums and community galleries in Long Island City, Flushing and Jamaica.",
  Bronx:
    "The Bronx has an always-free contemporary art museum on the Grand Concourse, college and community galleries, and local history in one of the borough's oldest houses.",
  "Staten Island":
    "Most of Staten Island's free and pay-what-you-wish museums sit together on the Snug Harbor campus, a free ferry ride and a short bus trip from Manhattan.",
};
