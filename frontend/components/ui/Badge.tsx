import React from "react";

export type BadgeVariant = "live" | "stale" | "pending" | "verified" | "danger" | "neutral" | "amber";

interface BadgeProps {
  variant?: BadgeVariant;
  children: React.ReactNode;
  icon?: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
}

export const Badge: React.FC<BadgeProps> = ({
  variant = "neutral",
  children,
  icon,
  className = "",
  style
}) => {
  return (
    <span className={`badge badge-${variant} ${className}`.trim()} style={style}>
      {icon && <span style={{ display: "inline-grid", placeItems: "center" }}>{icon}</span>}
      {children}
    </span>
  );
};
