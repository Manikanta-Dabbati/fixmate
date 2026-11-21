import React from "react";
import { Zap, Car, Wind, Tv, WashingMachine, Check, ArrowRight, ShieldCheck } from "lucide-react";

export interface ServiceDefinition {
  name: string;
  category: "ROADSIDE" | "APPLIANCE" | "VEHICLE";
  tag: string;
  icon: React.ElementType;
  description: string;
  pricingNote: string;
}

export const SERVICES: ServiceDefinition[] = [
  {
    name: "Puncture assistance",
    category: "ROADSIDE",
    tag: "Emergency Roadside",
    icon: Zap,
    description: "Rapid on-location tyre puncture repair for 2, 3, and 4-wheelers anywhere in Hyderabad.",
    pricingNote: "From ₹150 flat · Direct GPS dispatch"
  },
  {
    name: "Vehicle repair",
    category: "VEHICLE",
    tag: "Doorstep Mechanic",
    icon: Car,
    description: "Battery jumpstarts, brake adjustments, coolant leaks & on-site mechanical diagnosis.",
    pricingNote: "Transparent diagnostics · Fee credited on quote approval"
  },
  {
    name: "AC repair",
    category: "APPLIANCE",
    tag: "Home Visit",
    icon: Wind,
    description: "Split & window AC servicing, refrigerant refill, cooling diagnostics, and compressor repair.",
    pricingNote: "Certified technicians · Diagnostic fee waived on repair"
  },
  {
    name: "TV repair",
    category: "APPLIANCE",
    tag: "Home Visit",
    icon: Tv,
    description: "LED, OLED, display panel faults, motherboard power restoration, and audio diagnosis.",
    pricingNote: "Genuine replacement parts · Diagnostic fee credited"
  },
  {
    name: "Washing machine repair",
    category: "APPLIANCE",
    tag: "Home Visit",
    icon: WashingMachine,
    description: "Front & top load drum balancing, drainage pump replacement & motor fault diagnostics.",
    pricingNote: "Thorough testing · Waived diagnostic fee on repair"
  }
];

interface ServiceSelectorProps {
  selectedService: string;
  onSelect: (service: string) => void;
}

export const ServiceSelector: React.FC<ServiceSelectorProps> = ({
  selectedService,
  onSelect
}) => {
  return (
    <section style={{ margin: "24px 0" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", marginBottom: "16px" }}>
        <div>
          <span style={{ fontSize: "11.5px", fontWeight: 700, textTransform: "uppercase", color: "var(--brand-blue)", letterSpacing: "0.04em" }}>
            Repair Catalog
          </span>
          <h2 style={{ fontSize: "20px", fontWeight: 700, color: "var(--ink-900)", marginTop: "2px" }}>
            Choose a Repair Category
          </h2>
        </div>
        <span style={{ fontSize: "12px", color: "var(--ink-500)", fontWeight: 600 }}>
          Hyderabad Coverage
        </span>
      </div>

      <div style={{ display: "grid", gap: "12px" }}>
        {SERVICES.map((s) => {
          const isSelected = selectedService === s.name;
          const IconComp = s.icon;
          return (
            <div
              key={s.name}
              onClick={() => onSelect(s.name)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") onSelect(s.name); }}
              style={{
                cursor: "pointer",
                padding: "16px 20px",
                borderRadius: "var(--radius-md)",
                background: isSelected ? "var(--brand-blue-subtle)" : "var(--bg-card)",
                border: isSelected ? "2px solid var(--brand-blue)" : "1px solid var(--border-subtle)",
                boxShadow: isSelected ? "var(--shadow-md)" : "var(--shadow-xs)",
                display: "flex",
                alignItems: "center",
                gap: "16px",
                transition: "all 0.15s ease"
              }}
            >
              <div
                style={{
                  width: "42px",
                  height: "42px",
                  borderRadius: "10px",
                  background: isSelected ? "var(--brand-blue)" : "var(--ink-100)",
                  color: isSelected ? "#FFFFFF" : "var(--ink-700)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0
                }}
              >
                <IconComp size={20} />
              </div>

              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap", marginBottom: "2px" }}>
                  <strong style={{ fontSize: "15px", color: "var(--ink-900)" }}>{s.name}</strong>
                  <span
                    style={{
                      fontSize: "10.5px",
                      fontWeight: 700,
                      padding: "2px 7px",
                      borderRadius: "var(--radius-pill)",
                      background: s.category === "ROADSIDE" ? "var(--brand-lime)" : "var(--ink-100)",
                      color: s.category === "ROADSIDE" ? "var(--brand-lime-ink)" : "var(--ink-700)"
                    }}
                  >
                    {s.tag}
                  </span>
                </div>

                <p style={{ fontSize: "13px", color: "var(--ink-600)", margin: "0 0 6px", lineHeight: "1.4" }}>
                  {s.description}
                </p>

                <div style={{ fontSize: "12px", fontWeight: 600, color: "var(--brand-blue)", display: "flex", alignItems: "center", gap: "5px" }}>
                  <ShieldCheck size={13} />
                  <span>{s.pricingNote}</span>
                </div>
              </div>

              <div
                style={{
                  width: "28px",
                  height: "28px",
                  borderRadius: "50%",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  background: isSelected ? "var(--brand-blue)" : "transparent",
                  color: isSelected ? "#FFFFFF" : "var(--ink-400)"
                }}
              >
                {isSelected ? <Check size={16} /> : <ArrowRight size={16} />}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};
