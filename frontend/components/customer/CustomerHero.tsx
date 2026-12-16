import React from "react";
import { Button } from "../ui/Button";
import { Zap, ShieldCheck, CheckCircle2, Clock, Sparkles } from "lucide-react";

interface CustomerHeroProps {
  onSelectService?: (service: string) => void;
  initialService?: string;
}

export const CustomerHero: React.FC<CustomerHeroProps> = ({ onSelectService }) => {
  return (
    <section
      style={{
        background: "var(--bg-card)",
        border: "1px solid var(--border-subtle)",
        borderRadius: "var(--radius-xl)",
        padding: "clamp(24px, 4vw, 36px)",
        margin: "12px 0 28px",
        boxShadow: "var(--shadow-sm)",
        position: "relative",
        overflow: "hidden"
      }}
    >
      <div style={{ position: "relative", zIndex: 1 }}>
        <div
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "6px",
            background: "var(--brand-lime)",
            color: "var(--brand-lime-ink)",
            padding: "4px 12px",
            borderRadius: "var(--radius-pill)",
            fontSize: "11.5px",
            fontWeight: 700,
            letterSpacing: "0.03em",
            marginBottom: "14px"
          }}
        >
          <Sparkles size={13} />
          <span>HYDERABAD ROADSIDE & HOME REPAIR WORKSPACE</span>
        </div>

        <h1
          style={{
            color: "var(--ink-900)",
            margin: "0 0 12px",
            fontSize: "clamp(22px, 4.5vw, 34px)",
            fontWeight: 800,
            letterSpacing: "-0.03em"
          }}
        >
          Reliable repairs, <span style={{ color: "var(--brand-blue)" }}>wherever you are.</span>
        </h1>

        <p
          style={{
            color: "var(--ink-600)",
            fontSize: "14.5px",
            lineHeight: "1.55",
            maxWidth: "600px",
            margin: "0 0 24px"
          }}
        >
          Curated technician dispatch across Hyderabad. Transparent upfront pricing, live GPS arrival tracking, and automatic diagnostic fee credits upon quote approval.
        </p>

        <div className="hero-cta-group" style={{ display: "flex", gap: "12px", flexWrap: "wrap", alignItems: "center" }}>
          <Button
            variant="primary"
            size="md"
            onClick={() => onSelectService?.("Puncture assistance")}
            icon={<Zap size={16} />}
          >
            Emergency Puncture Help
          </Button>

          <Button
            variant="outline"
            size="md"
            onClick={() => onSelectService?.("AC repair")}
          >
            Book Home Appliance Repair
          </Button>
        </div>

        {/* Transparent Guarantees Strip */}
        <div
          style={{
            display: "flex",
            gap: "20px",
            marginTop: "24px",
            paddingTop: "20px",
            borderTop: "1px solid var(--border-subtle)",
            flexWrap: "wrap",
            fontSize: "13px",
            color: "var(--ink-700)"
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
            <CheckCircle2 size={15} style={{ color: "var(--status-success)" }} />
            <span>Zero hidden charges</span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
            <ShieldCheck size={15} style={{ color: "var(--status-success)" }} />
            <span>Fee credited on approved quotes</span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
            <Clock size={15} style={{ color: "var(--brand-blue)" }} />
            <span>Live technician tracking</span>
          </div>
        </div>
      </div>
    </section>
  );
};
