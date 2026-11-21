import React from "react";

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: "default" | "hover" | "urgent" | "highlight";
  children: React.ReactNode;
}

export const Card: React.FC<CardProps> = ({
  variant = "default",
  children,
  className = "",
  ...props
}) => {
  const variantClass = variant === "urgent" ? "card-urgent" : variant === "highlight" ? "card-highlight" : variant === "hover" ? "card-hover" : "";

  return (
    <div className={`card ${variantClass} ${className}`.trim()} {...props}>
      {children}
    </div>
  );
};
