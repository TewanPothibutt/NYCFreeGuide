import Link from "next/link";

export default function NotFound() {
  return (
    <div className="page prose">
      <h1>Page not found</h1>
      <p>That page doesn&apos;t exist, or the museum is no longer listed.</p>
      <p><Link className="btn" href="/">See all free museums</Link></p>
    </div>
  );
}
