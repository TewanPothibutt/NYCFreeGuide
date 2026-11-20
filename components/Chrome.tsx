"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { SupportPill } from "./Support";
import { useFavorites } from "./useFavorites";

export function Logo() {
  return (
    <Link href="/" className="logo" aria-label="NYCFreeGuide home">
      <span className="logo-mark" aria-hidden="true" />
      <span>NYC<span className="dim">FreeGuide</span></span>
    </Link>
  );
}

export function Header() {
  const { ids } = useFavorites();
  // On phones there's room for two section links, so show the sections you're NOT in.
  const path = usePathname() || "";
  const inLibraries = /^\/(libraries|free-libraries)\//.test(path);
  const inShapeUp = path.startsWith("/shape-up-nyc/");
  const inMuseums = !inLibraries && !inShapeUp;
  return (
    <header className="header">
      <a className="skip" href="#main">Skip to content</a>
      <div className="header-inner">
        <Logo />
        <nav className="nav" aria-label="Main">
          <Link href="/" className={inMuseums ? "hide-sm" : undefined} aria-current={inMuseums ? "page" : undefined}>Museums</Link>
          <Link href="/libraries/" className={inLibraries ? "hide-sm" : undefined} aria-current={inLibraries ? "page" : undefined}>Libraries</Link>
          <Link href="/shape-up-nyc/" className={inShapeUp ? "hide-sm" : undefined} aria-current={inShapeUp ? "page" : undefined}>
            <span className="hide-sm">Shape Up NYC</span><span className="show-sm">Fitness</span>
          </Link>
          <Link href="/about/" className="hide-sm">About</Link>
          <SupportPill />
          <Link href="/saved/" className="nav-saved" aria-label="Saved">
            <svg className="show-sm" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M12 21s-7.5-4.6-9.6-9.2C.9 8.4 3 4.5 6.8 4.5c2.1 0 3.6 1.2 5.2 3 1.6-1.8 3.1-3 5.2-3 3.8 0 5.9 3.9 4.4 7.3C19.5 16.4 12 21 12 21z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" /></svg>
            <span className="hide-sm">Saved</span> {ids.length > 0 && <span className="count" aria-label={`${ids.length} saved`}>{ids.length}</span>}
          </Link>
        </nav>
      </div>
    </header>
  );
}
