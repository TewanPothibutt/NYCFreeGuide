/** Shape Up NYC types and helpers that are safe to import in client components. */
export type ClassCategory = "Yoga" | "Dance fitness" | "Strength & cardio";

export type FitnessClass = {
  id: string;
  title: string;
  url: string;
  /** ISO with New York offset, e.g. 2026-10-30T18:00:00-04:00 */
  start: string;
  end: string;
  room: string;
  park: string;
  address: string;
  borough: string;
  category: ClassCategory;
  accessible: boolean;
  canceled: boolean;
  lat: number | null;
  lng: number | null;
  /** Index into ShapeUpData.descriptions (descriptions repeat a lot, so they're stored once). */
  d: number;
};

export type ShapeUpData = { generatedAt: string; source: string; descriptions: string[]; classes: FitnessClass[] };

export const classFavKey = (id: string) => `class:${id}`;
