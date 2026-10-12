"use client";
import Link from "next/link";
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
  return (
    <header className="header">
      <a className="skip" href="#main">Skip to content</a>
      <div className="header-inner">
        <Logo />
        <nav className="nav" aria-label="Main">
          <Link href="/" className="hide-sm">Museums</Link>
          <Link href="/libraries/">Libraries</Link>
          <Link href="/about/" className="hide-sm">About</Link>
          <Link href="/saved/" className="nav-saved">
            Saved {ids.length > 0 && <span className="count" aria-label={`${ids.length} saved`}>{ids.length}</span>}
          </Link>
        </nav>
      </div>
    </header>
  );
}
