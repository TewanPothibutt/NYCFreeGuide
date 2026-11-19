import type { Pill } from "./pills";

export type AdmissionType = "Always Free" | "Pay What You Wish";

export type Museum = {
  id: string;
  slug: string;
  name: string;
  borough: string;
  neighborhood: string;
  admissionType: AdmissionType;
  whoQualifies: string;
  admissionNote: string;
  category: string;
  website: string;
  address: string;
  lat: number;
  lng: number;
  subwayLines: string[];
  hours: string;
  description: string;
  photoUrl: string;
  photoCredit: string;
  featured: boolean;
  lastVerified: string;
  /** Info pills: from the sheet's `pills` column, or worked out from the admission fields when blank (lib/pills.ts). */
  pills: Pill[];
};

export type LibrarySystem = "NYPL" | "BPL" | "QPL";

export type DatedNote = { start: string; end: string; note: string };

export type Library = {
  id: string;
  slug: string;
  system: LibrarySystem;
  name: string;
  borough: string;
  neighborhood: string;
  address: string;
  crossStreet: string;
  lat: number;
  lng: number;
  phone: string;
  website: string;
  type: string;
  accessibility: string;
  /** Same format as museum hours (lib/hours.ts). */
  hours: string;
  /** "closed" = temporarily closed (renovation, repairs); see statusNote. */
  status: "open" | "closed";
  statusNote: string;
  /** Reopening date (YYYY-MM-DD) when the library has announced one. */
  closedUntil: string;
  /** Dated closures (holidays, one-off closings). */
  closures: DatedNote[];
  /** Dated notices that aren't closures (e.g. a late opening). */
  notices: DatedNote[];
  /** Weekdays ("Mon") whose regular hours couldn't be confirmed this week (holiday week on the library's site). */
  unconfirmedDays: string[];
  subwayLines: string[];
  /** One or two sentences from the library's own page ("" when it has none). */
  description: string;
  /** Short amenity labels, most useful first (e.g. "Laptop loans", "Free Wi-Fi"). */
  amenities: string[];
  lastChecked: string;
};
