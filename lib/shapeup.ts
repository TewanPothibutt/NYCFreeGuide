import fs from "node:fs/promises";
import path from "node:path";

import type { FitnessClass, ShapeUpData } from "./shapeup-types";

export * from "./shapeup-types";

type Raw = { generatedAt: string; source: string; classes: (Omit<FitnessClass, "d"> & { description: string; parkUrl: string })[] };

let cache: Promise<ShapeUpData> | null = null;

/** data/shapeup.json is built by scripts/shapeup.py from NYC Parks' Shape Up NYC event listings. */
export function getShapeUp(): Promise<ShapeUpData> {
  cache ??= fs.readFile(path.join(process.cwd(), "data", "shapeup.json"), "utf8").then((t) => {
    const raw = JSON.parse(t) as Raw;
    const descriptions: string[] = [];
    const idx = new Map<string, number>();
    const classes = raw.classes.map(({ description, parkUrl: _p, ...c }) => {
      if (!idx.has(description)) { idx.set(description, descriptions.length); descriptions.push(description); }
      return { ...c, d: idx.get(description)! };
    });
    return { generatedAt: raw.generatedAt, source: raw.source, descriptions, classes };
  });
  return cache;
}
