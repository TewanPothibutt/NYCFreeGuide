import fs from "node:fs/promises";
import path from "node:path";
import Papa from "papaparse";
import { derivePills, parsePills } from "./pills";
import type { AdmissionType, Museum } from "./types";

type Row = Record<string, string>;

let cache: Promise<Museum[]> | null = null;

async function readCsv(): Promise<string> {
  const url = process.env.SHEET_CSV_URL;
  if (url) {
    const res = await fetch(url, { cache: "no-store" });
    if (!res.ok) throw new Error(`Could not fetch SHEET_CSV_URL (${res.status})`);
    return res.text();
  }
  return fs.readFile(path.join(process.cwd(), "data", "museums.csv"), "utf8");
}

function toMuseum(r: Row): Museum | null {
  const lat = parseFloat(r.latitude);
  const lng = parseFloat(r.longitude);
  if (!r.slug || Number.isNaN(lat) || Number.isNaN(lng)) return null;
  const admissionType: AdmissionType = r.admission_type === "Pay What You Wish" ? "Pay What You Wish" : "Always Free";
  const m: Omit<Museum, "pills"> = {
    id: r.id,
    slug: r.slug.trim(),
    name: r.name.trim(),
    borough: r.borough.trim(),
    neighborhood: r.neighborhood.trim(),
    admissionType,
    whoQualifies: r.who_qualifies.trim() || "Everyone",
    admissionNote: r.admission_note.trim(),
    category: r.category.trim(),
    website: r.website.trim(),
    address: r.address.trim(),
    lat,
    lng,
    subwayLines: r.subway_lines.split(",").map((s) => s.trim().toUpperCase()).filter(Boolean),
    hours: r.hours.trim(),
    description: r.description.trim(),
    photoUrl: r.photo_url.trim(),
    photoCredit: r.photo_credit.trim(),
    featured: r.featured.trim().toLowerCase() === "yes",
    lastVerified: r.last_verified.trim(),
  };
  return { ...m, pills: parsePills(r.pills) ?? derivePills(m) };
}

/** Rows shown on the site: show_on_site = Yes AND last_verified filled (PRD verification rule). */
export function getMuseums(): Promise<Museum[]> {
  cache ??= readCsv().then((text) => {
    const { data } = Papa.parse<Row>(text, { header: true, skipEmptyLines: true });
    return data
      .filter((r) => (r.show_on_site || "").trim().toLowerCase() === "yes" && (r.last_verified || "").trim())
      .map(toMuseum)
      .filter((m): m is Museum => m !== null)
      .sort(defaultSort);
  });
  return cache;
}

/** Default order: Featured first, then A–Z (ignoring a leading "The"). */
export function defaultSort(a: Museum, b: Museum) {
  if (a.featured !== b.featured) return a.featured ? -1 : 1;
  return sortName(a.name).localeCompare(sortName(b.name));
}
const sortName = (n: string) => n.replace(/^the\s+/i, "");
