"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, Zap, Briefcase } from "lucide-react";

export function BottomNav() {
  const pathname = usePathname();

  return (
    <nav className="mobile-bottom-nav" aria-label="Mobile Navigation">
      <Link
        href="/"
        className={`bottom-nav-item ${pathname === "/" ? "active" : ""}`}
      >
        <Home size={20} />
        <span>Home</span>
      </Link>

      <Link
        href="/workspace?service=Puncture+assistance"
        className={`bottom-nav-item ${pathname?.includes("Puncture") ? "active" : ""}`}
        style={{ color: "#D97706" }}
      >
        <Zap size={20} style={{ color: "#D97706" }} />
        <span>Puncture</span>
      </Link>

      <Link
        href="/workspace"
        className={`bottom-nav-item ${pathname === "/workspace" ? "active" : ""}`}
      >
        <Briefcase size={20} />
        <span>Workspace</span>
      </Link>
    </nav>
  );
}
