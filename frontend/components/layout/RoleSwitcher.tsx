"use client";

interface RoleSwitcherProps {
  currentRole: string;
  onSwitch: (role: "CUSTOMER" | "TECHNICIAN" | "ADMIN" | "LIVE") => void;
  isLiveAvailable?: boolean;
}

export function RoleSwitcher({ currentRole, onSwitch, isLiveAvailable = false }: RoleSwitcherProps) {
  return (
    <div
      style={{
        background: "var(--color-primary-navy, #10243a)",
        borderBottom: "1px solid rgba(255,255,255,0.15)",
        padding: "8px 16px",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        flexWrap: "wrap",
        gap: "8px",
        fontSize: "12px",
        color: "#ffffff",
        maxWidth: "100%",
        boxSizing: "border-box"
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
        <span style={{ color: "var(--color-accent-amber, #f2a34a)", fontWeight: "bold" }}>🧪 DEV QA FIXTURES:</span>
        <span style={{ color: "rgba(255,255,255,0.8)" }}>
          Inspect role layouts & visual design states (isolated fixtures)
        </span>
      </div>

      <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
        <button
          type="button"
          onClick={() => onSwitch("CUSTOMER")}
          style={{
            padding: "3px 10px",
            borderRadius: "4px",
            border: "none",
            fontSize: "11px",
            fontWeight: 600,
            cursor: "pointer",
            background: currentRole === "CUSTOMER" ? "var(--color-primary-teal)" : "rgba(255,255,255,0.15)",
            color: "#ffffff"
          }}
        >
          👤 Customer
        </button>

        <button
          type="button"
          onClick={() => onSwitch("TECHNICIAN")}
          style={{
            padding: "3px 10px",
            borderRadius: "4px",
            border: "none",
            fontSize: "11px",
            fontWeight: 600,
            cursor: "pointer",
            background: currentRole === "TECHNICIAN" ? "var(--color-primary-teal)" : "rgba(255,255,255,0.15)",
            color: "#ffffff"
          }}
        >
          🛵 Technician
        </button>

        <button
          type="button"
          onClick={() => onSwitch("ADMIN")}
          style={{
            padding: "3px 10px",
            borderRadius: "4px",
            border: "none",
            fontSize: "11px",
            fontWeight: 600,
            cursor: "pointer",
            background: currentRole === "ADMIN" ? "var(--color-primary-teal)" : "rgba(255,255,255,0.15)",
            color: "#ffffff"
          }}
        >
          ⚙️ Operations Admin
        </button>

        {isLiveAvailable && (
          <button
            type="button"
            onClick={() => onSwitch("LIVE")}
            style={{
              padding: "3px 10px",
              borderRadius: "4px",
              border: "none",
              fontSize: "11px",
              fontWeight: 600,
              cursor: "pointer",
              background: currentRole === "LIVE" ? "#22C55E" : "rgba(255,255,255,0.15)",
              color: "#ffffff"
            }}
          >
            ● Live API
          </button>
        )}
      </div>
    </div>
  );
}
