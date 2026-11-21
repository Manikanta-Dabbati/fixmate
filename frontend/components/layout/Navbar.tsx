"use client";

import Link from "next/link";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";

interface NavbarProps {
  currentRole?: string;
  userName?: string;
  onSignOut?: () => void;
  busy?: boolean;
}

export function Navbar({ currentRole, userName, onSignOut, busy = false }: NavbarProps) {
  return (
    <header
      style={{
        background: "var(--color-primary-navy, #10243a)",
        color: "#ffffff",
        position: "sticky",
        top: 0,
        zIndex: 50,
        boxShadow: "0 4px 14px rgba(0,0,0,0.15)",
        borderBottom: "1px solid rgba(255,255,255,0.12)"
      }}
    >
      <div
        style={{
          maxWidth: "1200px",
          margin: "0 auto",
          padding: "14px 20px",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: "12px"
        }}
      >
        {/* Brand & City */}
        <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
          <Link
            href="/"
            style={{
              textDecoration: "none",
              color: "#ffffff",
              fontSize: "23px",
              fontWeight: 800,
              letterSpacing: "-0.6px",
              display: "flex",
              alignItems: "center",
              gap: "2px"
            }}
          >
            fixmate<span style={{ color: "var(--color-accent-amber)", fontSize: "24px", lineHeight: 1 }}>✳</span>
          </Link>

          <span
            style={{
              color: "rgba(255,255,255,0.85)",
              fontSize: "12px",
              fontWeight: 600,
              padding: "3px 10px",
              background: "rgba(255,255,255,0.08)",
              border: "1px solid rgba(255,255,255,0.16)",
              borderRadius: "20px"
            }}
            className="navbar-city-pill"
          >
            📍 Hyderabad
          </span>
        </div>

        {/* Navigation / Role / Profile */}
        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          {currentRole && currentRole !== "GUEST" && (
            <Badge
              variant={
                currentRole === "TECHNICIAN"
                  ? "live"
                  : currentRole === "ADMIN"
                  ? "amber"
                  : "verified"
              }
              style={{ fontWeight: 700, fontSize: "11px", letterSpacing: "0.03em" }}
            >
              {currentRole === "TECHNICIAN" ? "🛵 TECHNICIAN" : currentRole === "ADMIN" ? "⚙️ OPERATIONS" : "👤 CUSTOMER"}
            </Badge>
          )}

          {userName && (
            <span
              style={{
                fontSize: "13px",
                fontWeight: 600,
                color: "#ffffff"
              }}
              className="navbar-user-name"
            >
              {userName}
            </span>
          )}

          <Link
            href="/workspace"
            style={{
              color: "#ffffff",
              textDecoration: "none",
              fontSize: "13px",
              fontWeight: 600,
              padding: "7px 14px",
              borderRadius: "8px",
              background: "rgba(255,255,255,0.14)",
              border: "1px solid rgba(255,255,255,0.22)",
              transition: "all 0.15s ease",
              boxShadow: "0 1px 3px rgba(0,0,0,0.1)"
            }}
          >
            Workspace
          </Link>

          {onSignOut && (
            <Button
              variant="ghost"
              size="sm"
              disabled={busy}
              onClick={onSignOut}
              style={{ color: "rgba(255,255,255,0.85)", fontSize: "12px", padding: "6px 10px" }}
            >
              Sign out
            </Button>
          )}
        </div>
      </div>
    </header>
  );
}
