import React from "react";

export interface TabItem {
  id: string;
  label: string;
  badge?: number | string;
}

interface TabsProps {
  items: TabItem[];
  activeId: string;
  onChange: (id: string) => void;
  variant?: "pill" | "underline";
}

export const Tabs: React.FC<TabsProps> = ({
  items,
  activeId,
  onChange,
  variant = "pill",
}) => {
  return (
    <div
      role="tablist"
      style={{
        display: "flex",
        gap: variant === "pill" ? "6px" : "16px",
        borderBottom: variant === "underline" ? "1px solid var(--border-light)" : "none",
        padding: variant === "pill" ? "4px" : "0",
        background: variant === "pill" ? "var(--slate-100)" : "transparent",
        borderRadius: variant === "pill" ? "var(--radius-pill)" : "0",
        overflowX: "auto",
        scrollbarWidth: "none",
      }}
    >
      {items.map((tab) => {
        const isActive = tab.id === activeId;
        return (
          <button
            key={tab.id}
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(tab.id)}
            style={{
              padding: variant === "pill" ? "6px 14px" : "10px 4px",
              fontSize: "13px",
              fontWeight: isActive ? 700 : 500,
              color: isActive ? (variant === "pill" ? "#ffffff" : "var(--teal-600)") : "var(--slate-600)",
              background: isActive && variant === "pill" ? "var(--teal-600)" : "transparent",
              borderRadius: variant === "pill" ? "var(--radius-pill)" : "0",
              borderBottom: variant === "underline" && isActive ? "2px solid var(--teal-600)" : "none",
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
              whiteSpace: "nowrap",
              transition: "all 0.15s ease",
            }}
          >
            <span>{tab.label}</span>
            {tab.badge !== undefined && (
              <span
                style={{
                  fontSize: "10px",
                  fontWeight: 800,
                  padding: "1px 6px",
                  borderRadius: "10px",
                  background: isActive ? "rgba(255,255,255,0.25)" : "var(--slate-200)",
                  color: isActive ? "#ffffff" : "var(--slate-700)",
                }}
              >
                {tab.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
};
