"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function BottomNav() {
  const pathname = usePathname();

  return (
    <nav
      className="mobile-bottom-nav"
      style={{
        display: "none",
        position: "fixed",
        bottom: 0,
        left: 0,
        right: 0,
        background: "#ffffff",
        borderTop: "1px solid var(--color-border)",
        padding: "8px 16px",
        zIndex: 40,
        justifyContent: "space-around",
        alignItems: "center",
        boxShadow: "0 -2px 10px rgba(0,0,0,0.05)"
      }}
    >
      <Link
        href="/"
        style={{
          textDecoration: "none",
          color: pathname === "/" ? "var(--color-primary-teal)" : "var(--color-text-secondary)",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          fontSize: "11px",
          fontWeight: 600,
          gap: "2px"
        }}
      >
        <span style={{ fontSize: "18px" }}>🏠</span>
        <span>Home</span>
      </Link>

      <Link
        href="/workspace?service=Puncture+assistance"
        style={{
          textDecoration: "none",
          color: "var(--color-accent-amber)",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          fontSize: "11px",
          fontWeight: 600,
          gap: "2px"
        }}
      >
        <span style={{ fontSize: "18px" }}>🚨</span>
        <span>Emergency</span>
      </Link>

      <Link
        href="/workspace"
        style={{
          textDecoration: "none",
          color: pathname === "/workspace" ? "var(--color-primary-teal)" : "var(--color-text-secondary)",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          fontSize: "11px",
          fontWeight: 600,
          gap: "2px"
        }}
      >
        <span style={{ fontSize: "18px" }}>📋</span>
        <span>Workspace</span>
      </Link>
    </nav>
  );
}
