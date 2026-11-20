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
        boxShadow: "0 2px 10px rgba(0,0,0,0.12)"
      }}
    >
      <div
        style={{
          maxWidth: "1200px",
          margin: "0 auto",
          padding: "12px 20px",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: "12px"
        }}
      >
        {/* Brand & City */}
        <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
          <Link
            href="/"
            style={{
              textDecoration: "none",
              color: "#ffffff",
              fontSize: "22px",
              fontWeight: 800,
              letterSpacing: "-0.5px",
              display: "flex",
              alignItems: "center",
              gap: "2px"
            }}
          >
            fixmate<span style={{ color: "var(--color-accent-amber)" }}>✳</span>
          </Link>

          <span
            style={{
              display: "none",
              color: "rgba(255,255,255,0.7)",
              fontSize: "12px",
              fontWeight: 500,
              paddingLeft: "10px",
              borderLeft: "1px solid rgba(255,255,255,0.2)"
            }}
            className="navbar-city-pill"
          >
            📍 Hyderabad
          </span>
        </div>

        {/* Navigation / Role / Profile */}
        <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
          {currentRole && (
            <Badge
              variant={
                currentRole === "TECHNICIAN"
                  ? "live"
                  : currentRole === "ADMIN"
                  ? "amber"
                  : "neutral"
              }
            >
              {currentRole}
            </Badge>
          )}

          {userName && (
            <span
              style={{
                fontSize: "13px",
                color: "rgba(255,255,255,0.9)",
                display: "none"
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
              fontWeight: 500,
              padding: "6px 12px",
              borderRadius: "6px",
              background: "rgba(255,255,255,0.1)"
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
              style={{ color: "rgba(255,255,255,0.8)", fontSize: "12px" }}
            >
              Sign out
            </Button>
          )}
        </div>
      </div>
    </header>
  );
}
