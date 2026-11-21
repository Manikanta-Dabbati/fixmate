"use client";

import Link from "next/link";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { MapPin, User, ShieldCheck, Wrench, Sparkles, LogOut, Briefcase } from "lucide-react";

interface NavbarProps {
  currentRole?: string;
  userName?: string;
  onSignOut?: () => void;
  busy?: boolean;
}

export function Navbar({ currentRole, userName, onSignOut, busy = false }: NavbarProps) {
  const isDev = process.env.NODE_ENV !== "production";

  return (
    <header className="navbar-container">
      <div className="navbar-inner">
        {/* Brand & City Identification */}
        <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
          <Link href="/" className="brand-logo" aria-label="Fixmate Home">
            <span>fixmate</span>
            <span className="brand-dot" />
          </Link>

          <div className="city-pill navbar-city-pill" title="Current operational zone: Hyderabad">
            <MapPin size={13} style={{ color: "var(--brand-blue)" }} />
            <span>Hyderabad</span>
          </div>
        </div>

        {/* Action & Role Area */}
        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          {isDev && (
            <Link
              href="/workspace?devPreview=true"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "5px",
                fontSize: "12.5px",
                fontWeight: 600,
                color: "var(--ink-700)",
                background: "var(--brand-lime-subtle)",
                border: "1px solid var(--brand-lime)",
                padding: "6px 12px",
                borderRadius: "var(--radius-pill)",
                transition: "all 0.15s ease"
              }}
              title="Open the interactive design preview and role testing harness"
            >
              <Sparkles size={14} style={{ color: "#4D7C0F" }} />
              <span style={{ color: "#365314" }}>Demo Mode</span>
            </Link>
          )}

          {currentRole && currentRole !== "GUEST" && (
            <Badge
              variant={
                currentRole === "TECHNICIAN"
                  ? "live"
                  : currentRole === "ADMIN"
                  ? "amber"
                  : "verified"
              }
              icon={
                currentRole === "TECHNICIAN" ? (
                  <Wrench size={12} />
                ) : currentRole === "ADMIN" ? (
                  <ShieldCheck size={12} />
                ) : (
                  <User size={12} />
                )
              }
            >
              {currentRole}
            </Badge>
          )}

          {userName && (
            <span
              style={{
                fontSize: "13.5px",
                fontWeight: 600,
                color: "var(--ink-800)"
              }}
              className="navbar-user-name"
            >
              {userName}
            </span>
          )}

          <Link
            href="/workspace"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
              color: "var(--ink-900)",
              fontSize: "13.5px",
              fontWeight: 600,
              padding: "8px 16px",
              borderRadius: "var(--radius-sm)",
              background: "var(--ink-100)",
              border: "1px solid var(--border-subtle)",
              transition: "background 0.15s ease"
            }}
          >
            <Briefcase size={14} style={{ color: "var(--brand-blue)" }} />
            <span>Workspace</span>
          </Link>

          {onSignOut && (
            <Button
              variant="ghost"
              size="sm"
              disabled={busy}
              onClick={onSignOut}
              icon={<LogOut size={14} />}
              style={{ fontSize: "13px", padding: "6px 10px" }}
            >
              Sign out
            </Button>
          )}
        </div>
      </div>
    </header>
  );
}
