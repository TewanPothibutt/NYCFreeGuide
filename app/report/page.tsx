import type { Metadata } from "next";
import { Suspense } from "react";
import { getMuseums } from "@/lib/museums";
import ReportForm from "@/components/ReportForm";

export const metadata: Metadata = { title: "Report an error", robots: { index: false } };

export default async function Report() {
  const museums = (await getMuseums()).map((m) => ({ slug: m.slug, name: m.name }));
  return (
    <div className="page prose">
      <h1>Report an error</h1>
      <p>Wrong hours, a changed admission policy, a closed gallery? Tell us and we&apos;ll check and fix it within 48 hours.</p>
      <Suspense>
        <ReportForm museums={museums} />
      </Suspense>
    </div>
  );
}
