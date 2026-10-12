import type { Metadata } from "next";
import { Suspense } from "react";
import { getMuseums } from "@/lib/museums";
import { getLibraries } from "@/lib/libraries";
import ReportForm from "@/components/ReportForm";

export const metadata: Metadata = { title: "Report an error", robots: { index: false } };

export default async function Report() {
  const museums = [
    ...(await getMuseums()).map((m) => ({ slug: m.slug, name: m.name, path: `/museums/${m.slug}/` })),
    ...(await getLibraries()).map((l) => ({ slug: `lib-${l.slug}`, name: `${l.name} (${l.borough})`, path: `/libraries/${l.slug}/` })),
  ];
  return (
    <div className="page prose">
      <h1>Report an error</h1>
      <p>Wrong hours, a changed admission policy, a closed gallery or library? Tell us and we&apos;ll check and fix it within 48 hours.</p>
      <Suspense>
        <ReportForm museums={museums} />
      </Suspense>
    </div>
  );
}
