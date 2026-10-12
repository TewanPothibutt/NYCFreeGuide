"use client";

/** Runs the "near me" search in the explorer below and scrolls to the results. */
export default function NearMeButton() {
  return (
    <button className="borough-btn near" onClick={() => window.dispatchEvent(new CustomEvent("nycfg:search", { detail: "open today near me" }))}>
      <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l7 19-7-4-7 4z" fill="currentColor" transform="rotate(45 12 12)" /></svg>
      Near me
    </button>
  );
}
