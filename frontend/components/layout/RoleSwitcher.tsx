"use client";

import { User, Wrench, ShieldCheck, Activity, Sparkles } from "lucide-react";

interface RoleSwitcherProps {
  currentRole: string;
  onSwitch: (role: "CUSTOMER" | "TECHNICIAN" | "ADMIN" | "LIVE") => void;
  isLiveAvailable?: boolean;
}

export function RoleSwitcher({ currentRole, onSwitch, isLiveAvailable = false }: RoleSwitcherProps) {
  return (
    <aside
      aria-label="Development Role Switcher"
      style={{
        background: "var(--ink-900)",
        borderBottom: "1px solid var(--border-subtle)",
        padding: "10px 20px",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        flexWrap: "wrap",
        gap: "12px",
        fontSize: "12.5px",
        color: "#FFFFFF",
        maxWidth: "100%",
        boxSizing: "border-box"
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
        <span
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "5px",
            background: "var(--brand-lime)",
            color: "var(--brand-lime-ink)",
            fontWeight: 700,
            fontSize: "11px",
            padding: "2px 8px",
            borderRadius: "4px",
            letterSpacing: "0.03em"
          }}
        >
          <Sparkles size={12} />
          DESIGN DEMO HARNESS
        </span>
        <span style={{ color: "var(--ink-300)" }}>
          Switch role view to evaluate customer, technician & operations interfaces
        </span>
      </div>

      <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", alignItems: "center" }}>
        <button
          type="button"
          onClick={() => onSwitch("CUSTOMER")}
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "5px",
            padding: "5px 12px",
            borderRadius: "6px",
            fontSize: "12px",
            fontWeight: 600,
            cursor: "pointer",
            background: currentRole === "CUSTOMER" ? "var(--brand-blue)" : "rgba(255,255,255,0.12)",
            color: "#FFFFFF",
            border: currentRole === "CUSTOMER" ? "1px solid var(--brand-blue)" : "1px solid rgba(255,255,255,0.18)",
            transition: "all 0.15s ease"
          }}
        >
          <User size={13} />
          <span>Customer</span>
        </button>

        <button
          type="button"
          onClick={() => onSwitch("TECHNICIAN")}
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "5px",
            padding: "5px 12px",
            borderRadius: "6px",
            fontSize: "12px",
            fontWeight: 600,
            cursor: "pointer",
            background: currentRole === "TECHNICIAN" ? "var(--brand-blue)" : "rgba(255,255,255,0.12)",
            color: "#FFFFFF",
            border: currentRole === "TECHNICIAN" ? "1px solid var(--brand-blue)" : "1px solid rgba(255,255,255,0.18)",
            transition: "all 0.15s ease"
          }}
        >
          <Wrench size={13} />
          <span>Technician</span>
        </button>

        <button
          type="button"
          onClick={() => onSwitch("ADMIN")}
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "5px",
            padding: "5px 12px",
            borderRadius: "6px",
            fontSize: "12px",
            fontWeight: 600,
            cursor: "pointer",
            background: currentRole === "ADMIN" ? "var(--brand-blue)" : "rgba(255,255,255,0.12)",
            color: "#FFFFFF",
            border: currentRole === "ADMIN" ? "1px solid var(--brand-blue)" : "1px solid rgba(255,255,255,0.18)",
            transition: "all 0.15s ease"
          }}
        >
          <ShieldCheck size={13} />
          <span>Operations Admin</span>
        </button>

        {isLiveAvailable && (
          <button
            type="button"
            onClick={() => onSwitch("LIVE")}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "5px",
              padding: "5px 12px",
              borderRadius: "6px",
              fontSize: "12px",
              fontWeight: 600,
              cursor: "pointer",
              background: currentRole === "LIVE" ? "var(--status-success)" : "rgba(255,255,255,0.12)",
              color: "#FFFFFF",
              border: "1px solid rgba(255,255,255,0.2)"
            }}
          >
            <Activity size={13} />
            <span>Live Server API</span>
          </button>
        )}
      </div>
    </aside>
  );
}
