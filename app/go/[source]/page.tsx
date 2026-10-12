import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import GoRedirect from "@/components/GoRedirect";
import { SHARE_LINKS, utmUrl } from "@/lib/links";

type Params = { params: Promise<{ source: string }> };

export const dynamicParams = false;
export const generateStaticParams = () => Object.keys(SHARE_LINKS).map((source) => ({ source }));
export const metadata: Metadata = { title: "Opening NYCFreeGuide", robots: { index: false, follow: true } };

export default async function Go({ params }: Params) {
  const { source } = await params;
  if (!SHARE_LINKS[source]) notFound();
  const to = utmUrl(source);
  return (
    <div className="page" style={{ minHeight: "50vh" }}>
      <p className="muted">Opening NYCFreeGuide… <Link href={to}>Continue</Link></p>
      <GoRedirect to={to} />
    </div>
  );
}
