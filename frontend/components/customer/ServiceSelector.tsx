import React from "react";

export interface ServiceDefinition {
  name: string;
  category: "ROADSIDE" | "APPLIANCE" | "VEHICLE";
  tag: string;
  icon: string;
  iconColorClass: string;
  description: string;
  pricingNote: string;
}

export const SERVICES: ServiceDefinition[] = [
  {
    name: "Puncture assistance",
    category: "ROADSIDE",
    tag: "Roadside Emergency",
    icon: "🛞",
    iconColorClass: "icon-amber",
    description: "Rapid on-location puncture repair for 2-, 3-, and 4-wheelers anywhere in Hyderabad.",
    pricingNote: "From ₹150 flat · No inspection charges",
  },
  {
    name: "Vehicle repair",
    category: "VEHICLE",
    tag: "Doorstep Mechanic",
    icon: "🔧",
    iconColorClass: "icon-teal",
    description: "Battery jumpstart, brake check, engine diagnostics & minor repairs at your spot.",
    pricingNote: "Transparent diagnostics · Fee waived on quote approval",
  },
  {
    name: "AC repair",
    category: "APPLIANCE",
    tag: "Home Visit",
    icon: "❄️",
    iconColorClass: "icon-blue",
    description: "Split & window AC servicing, gas refill, cooling issues, and compressor repair.",
    pricingNote: "Certified technicians · Transparent itemized quote",
  },
  {
    name: "TV repair",
    category: "APPLIANCE",
    tag: "Home Visit",
    icon: "📺",
    iconColorClass: "icon-purple",
    description: "LED, OLED, LCD display faults, motherboards, sound and power restoration.",
    pricingNote: "Genuine parts · Upfront inspection credit",
  },
  {
    name: "Washing machine repair",
    category: "APPLIANCE",
    tag: "Home Visit",
    icon: "🧺",
    iconColorClass: "icon-slate",
    description: "Front & top load drum balancing, drainage pump replacement & motor overhauls.",
    pricingNote: "Thorough testing · Waived diagnostic fee on repair",
  },
];

interface ServiceSelectorProps {
  selectedService: string;
  onSelect: (service: string) => void;
}

export const ServiceSelector: React.FC<ServiceSelectorProps> = ({
  selectedService,
  onSelect,
}) => {
  return (
    <section style={{ margin: "20px 0" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", marginBottom: "14px" }}>
        <div>
          <span className="eyebrow">Our Services</span>
          <h2 style={{ fontSize: "20px", marginTop: "2px" }}>Choose a Repair Category</h2>
        </div>
        <span style={{ fontSize: "12px", color: "var(--slate-500)", fontWeight: 600 }}>Hyderabad Coverage</span>
      </div>

      <div style={{ display: "grid", gap: "10px" }}>
        {SERVICES.map((s) => {
          const isSelected = selectedService === s.name;
          return (
            <div
              key={s.name}
              className={`service-tile ${isSelected ? "card-highlight" : ""}`}
              onClick={() => onSelect(s.name)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") onSelect(s.name); }}
              style={{
                cursor: "pointer",
                borderColor: isSelected ? "var(--teal-600)" : undefined,
                background: isSelected ? "var(--teal-50)" : "#ffffff"
              }}
            >
              <div className={`service-tile-icon ${s.iconColorClass}`}>
                {s.icon}
              </div>

              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap", marginBottom: "2px" }}>
                  <strong style={{ fontSize: "15px", color: "var(--navy-800)" }}>{s.name}</strong>
                  <span style={{
                    fontSize: "10px",
                    fontWeight: 700,
                    padding: "2px 6px",
                    borderRadius: "4px",
                    background: s.category === "ROADSIDE" ? "var(--amber-100)" : "var(--slate-100)",
                    color: s.category === "ROADSIDE" ? "var(--amber-700)" : "var(--slate-700)"
                  }}>
                    {s.tag}
                  </span>
                </div>

                <p style={{ fontSize: "12px", color: "var(--slate-500)", margin: "0 0 4px", lineHeight: 1.4 }}>
                  {s.description}
                </p>

                <div style={{ fontSize: "11px", fontWeight: 600, color: "var(--teal-700)", display: "flex", alignItems: "center", gap: "4px" }}>
                  <span>🏷️</span>
                  <span>{s.pricingNote}</span>
                </div>
              </div>

              <div style={{ color: isSelected ? "var(--teal-600)" : "var(--slate-300)", fontSize: "18px", fontWeight: 700 }}>
                {isSelected ? "●" : "→"}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};
