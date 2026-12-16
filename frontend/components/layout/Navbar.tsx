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
        <div style={{ display: "flex", alignItems: "center", gap: "10px", minWidth: 0 }}>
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
        <div className="navbar-actions">
          {isDev && (
            <Link
              href="/workspace?devPreview=true"
              className="navbar-demo-pill"
              title="Open the interactive design preview and role testing harness"
            >
              <Sparkles size={13} style={{ color: "#4D7C0F" }} />
              <span className="navbar-demo-text">Demo Mode</span>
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
                  <Wrench size={11} />
                ) : currentRole === "ADMIN" ? (
                  <ShieldCheck size={11} />
                ) : (
                  <User size={11} />
                )
              }
            >
              {currentRole}
            </Badge>
          )}

          {userName && (
            <span className="navbar-user-name">
              {userName}
            </span>
          )}

          <Link
            href="/workspace"
            className="navbar-workspace-btn"
            title="Open Workspace"
          >
            <Briefcase size={14} style={{ color: "var(--brand-blue)" }} />
            <span className="navbar-workspace-text">Workspace</span>
          </Link>

          {onSignOut && (
            <Button
              variant="ghost"
              size="sm"
              disabled={busy}
              onClick={onSignOut}
              icon={<LogOut size={14} />}
              style={{ fontSize: "12px", padding: "6px 8px" }}
              aria-label="Sign out"
            >
              <span className="desktop-only">Sign out</span>
            </Button>
          )}
        </div>
      </div>
    </header>
  );
}
