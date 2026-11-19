import { PILL_HELP, type Pill } from "@/lib/pills";

const CLS: Record<Pill, string> = {
  "No Ticket Needed": "pill-walkin",
  "NY ID Required": "pill-id",
  "Timed Entry": "pill-timed",
  "Library Card Pass": "pill-pass",
};

export default function Pills({ pills }: { pills: Pill[] }) {
  if (!pills.length) return null;
  return (
    <ul className="pills" aria-label="Before you go">
      {pills.map((p) => (
        <li key={p} className={`pill ${CLS[p]}`} title={PILL_HELP[p]}>{p}</li>
      ))}
    </ul>
  );
}
