import type { Museum } from "@/lib/types";

const PLACEHOLDERS: Record<string, string> = {
  Museum: "/img/placeholder-museum.svg",
  Gallery: "/img/placeholder-gallery.svg",
  "Historic Site": "/img/placeholder-historic.svg",
  "Library & Archive": "/img/placeholder-library.svg",
  "Garden & Park": "/img/placeholder-garden.svg",
};

export const photoFor = (m: Museum) => m.photoUrl || PLACEHOLDERS[m.category] || PLACEHOLDERS.Museum;

export const badgeClass = (m: Museum) => (m.admissionType === "Always Free" ? "free" : "pwyw");

/** The gray admission box: who gets in and on what terms, e.g. "NY State residents: pay what you wish". */
export function admissionLine(m: Museum) {
  const free = m.admissionType === "Always Free";
  const who =
    m.whoQualifies === "Everyone"
      ? free ? "Free for everyone" : "Pay what you wish, for everyone"
      : `${m.whoQualifies}: ${free ? "free" : "pay what you wish"}`;
  return m.admissionNote ? `${who}. ${m.admissionNote.replace(/\.$/, "")}.` : `${who}.`;
}

export const directionsUrl = (m: Museum) =>
  `https://www.google.com/maps/dir/?api=1&travelmode=transit&destination=${encodeURIComponent(`${m.name}, ${m.address}`)}`;

export const place = (m: Museum) => [m.neighborhood, m.borough].filter(Boolean).join(" · ");
