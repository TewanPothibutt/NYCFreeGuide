import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

export const dynamic = "force-static";

export default function robots(): MetadataRoute.Robots {
  return { rules: [{ userAgent: "*", allow: "/", disallow: ["/saved/", "/report/", "/go/", "/subscribed/", "/this-weekend/email.html", "/this-weekend/email/"] }], sitemap: `${SITE_URL}/sitemap.xml` };
}
