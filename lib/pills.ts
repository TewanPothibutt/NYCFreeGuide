import type { Museum } from "./types";

/** The info pills shown on listing cards, in display order. */
export const PILLS = ["No Ticket Needed", "NY ID Required", "Timed Entry", "Library Card Pass"] as const;
export type Pill = (typeof PILLS)[number];

const isPill = (s: string): s is Pill => (PILLS as readonly string[]).includes(s);

/** Parse the sheet's `pills` column: "Timed Entry; NY ID Required". Unknown words are ignored. */
export function parsePills(raw: string | undefined): Pill[] | null {
  const v = (raw ?? "").trim();
  if (!v) return null;
  if (v.toLowerCase() === "none") return [];
  const got = v.split(/[;,]/).map((s) => s.trim()).filter(isPill);
  return PILLS.filter((p) => got.includes(p));
}

/**
 * Pills worked out from the admission fields, used when a row's `pills` column is blank,
 * so a new listing gets pills without anyone remembering to fill them in.
 * Only says what the verified fields already say; anything unclear gets no pill.
 */
export function derivePills(m: Pick<Museum, "admissionType" | "whoQualifies" | "admissionNote">): Pill[] {
  const note = m.admissionNote.toLowerCase();
  const out: Pill[] = [];
  const residentsOnly = m.whoQualifies !== "Everyone";
  if (residentsOnly && /\bny\b|new york|nyc/i.test(m.whoQualifies)) out.push("NY ID Required");
  const timed = /timed|reserve a (free )?(timed )?ticket|book(ed)? .*ahead/.test(note);
  if (timed) out.push("Timed Entry");
  if (/culture pass|library card/.test(note)) out.push("Library Card Pass");
  // "No Ticket Needed" only for always-free, open-to-everyone places whose note doesn't mention
  // tickets, reservations, tours, ID or a fee: walk in and look around.
  const mentionsEntry = /ticket|reserv|tour|\bid\b|fee|charge|book/.test(note);
  if (m.admissionType === "Always Free" && !residentsOnly && !mentionsEntry) out.push("No Ticket Needed");
  if (/tickets are not required/.test(note) && !out.includes("No Ticket Needed")) out.push("No Ticket Needed");
  return PILLS.filter((p) => out.includes(p));
}

export const PILL_HELP: Record<Pill, string> = {
  "No Ticket Needed": "Walk in. No ticket or reservation needed.",
  "NY ID Required": "Bring ID showing you qualify (for example a NY State ID).",
  "Timed Entry": "Reserve a free timed ticket before you go.",
  "Library Card Pass": "Free entry with a library card pass (Culture Pass).",
};
