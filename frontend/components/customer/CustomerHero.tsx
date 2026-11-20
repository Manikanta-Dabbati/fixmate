import React from "react";
import { Button } from "../ui/Button";

interface CustomerHeroProps {
  onSelectService?: (service: string) => void;
  initialService?: string;
}

export const CustomerHero: React.FC<CustomerHeroProps> = ({ onSelectService }) => {
  return (
    <section style={{
      background: "linear-gradient(135deg, var(--navy-900) 0%, var(--navy-800) 60%, var(--teal-800) 100%)",
      color: "#ffffff",
      borderRadius: "var(--radius-lg)",
      padding: "clamp(20px, 4vw, 36px)",
      margin: "16px 0 24px",
      position: "relative",
      overflow: "hidden",
      boxShadow: "var(--shadow-md)",
      width: "100%",
      maxWidth: "100%",
      boxSizing: "border-box"
    }}>
      {/* Subtle background graphic */}
      <div
        aria-hidden="true"
        style={{
          position: "absolute",
          right: "-20px",
          top: "50%",
          transform: "translateY(-50%)",
          fontSize: "180px",
          color: "rgba(20, 125, 131, 0.15)",
          fontWeight: 900,
          pointerEvents: "none",
          lineHeight: 1
        }}
      >
        ✳
      </div>

      <div style={{ position: "relative", zIndex: 1, maxWidth: "100%", width: "100%", boxSizing: "border-box" }}>
        <div style={{ display: "inline-flex", alignItems: "center", gap: "6px", background: "rgba(255, 255, 255, 0.12)", padding: "4px 10px", borderRadius: "var(--radius-pill)", fontSize: "11px", fontWeight: 700, letterSpacing: "0.06em", marginBottom: "12px", textTransform: "uppercase" }}>
          <span style={{ width: "6px", height: "6px", borderRadius: "50%", background: "var(--amber-400)" }} />
          <span>Hyderabad · Roadside & Home Services</span>
        </div>

        <h1 style={{ color: "#ffffff", margin: "0 0 10px", fontSize: "clamp(24px, 5vw, 38px)", fontWeight: 800, letterSpacing: "-0.03em" }}>
          Reliable repairs, <br />
          <span style={{ color: "var(--teal-400)" }}>wherever you are.</span>
        </h1>

        <p style={{ color: "var(--slate-300)", fontSize: "14px", lineHeight: 1.5, margin: "0 0 20px" }}>
          Curated technician dispatch across Hyderabad. Transparent upfront pricing, live GPS tracking, and automatic diagnostic fee credits upon quote approval.
        </p>

        <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", alignItems: "center", width: "100%", maxWidth: "100%", boxSizing: "border-box" }}>
          <Button
            variant="amber"
            size="md"
            onClick={() => onSelectService?.("Puncture assistance")}
            icon={<span>⚡</span>}
            style={{ flex: "1 1 auto", minWidth: "150px" }}
          >
            Emergency Puncture Help
          </Button>

          <Button
            variant="outline"
            size="md"
            style={{ color: "#ffffff", borderColor: "rgba(255,255,255,0.3)", flex: "1 1 auto", minWidth: "150px" }}
            onClick={() => onSelectService?.("AC repair")}
          >
            Book Home Appliance Repair
          </Button>
        </div>

        {/* Guarantees Strip */}
        <div style={{
          display: "flex",
          gap: "16px",
          marginTop: "24px",
          paddingTop: "16px",
          borderTop: "1px solid rgba(255, 255, 255, 0.12)",
          flexWrap: "wrap",
          fontSize: "12px",
          color: "var(--slate-300)"
        }}>
          <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
            <span style={{ color: "var(--teal-400)" }}>✓</span>
            <span>Zero hidden charges</span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
            <span style={{ color: "var(--teal-400)" }}>✓</span>
            <span>Fee waived on approved repairs</span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
            <span style={{ color: "var(--teal-400)" }}>✓</span>
            <span>Live technician tracking</span>
          </div>
        </div>
      </div>
    </section>
  );
};
