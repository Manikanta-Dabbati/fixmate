import React from "react";

export type BookingState =
  | "REQUESTED"
  | "OFFERED"
  | "ASSIGNED"
  | "ENROUTE"
  | "ARRIVED"
  | "QUOTED"
  | "WORKING"
  | "COMPLETED"
  | "CANCELLED"
  | "UNAVAILABLE";

const STEPS = [
  { key: "REQUESTED", label: "Requested" },
  { key: "ASSIGNED", label: "Assigned" },
  { key: "ENROUTE", label: "En Route" },
  { key: "ARRIVED", label: "Arrived" },
  { key: "WORKING", label: "In Service" },
  { key: "COMPLETED", label: "Completed" },
];

export const StatusStepper: React.FC<{ state?: string; currentState?: string }> = ({
  state: propState,
  currentState
}) => {
  const state = currentState || propState || "REQUESTED";
  if (state === "CANCELLED") {
    return (
      <div style={{ padding: "8px 12px", background: "#fee2e2", color: "#dc2626", borderRadius: "8px", fontSize: "13px", fontWeight: "600", display: "flex", alignItems: "center", gap: "6px" }}>
        <span>✕</span>
        <span>Booking Cancelled</span>
      </div>
    );
  }

  if (state === "UNAVAILABLE") {
    return (
      <div style={{ padding: "8px 12px", background: "#fef3c7", color: "#b45309", borderRadius: "8px", fontSize: "13px", fontWeight: "600", display: "flex", alignItems: "center", gap: "6px" }}>
        <span>⚠️</span>
        <span>No technician currently available — Operations reviewing</span>
      </div>
    );
  }

  const getStepIndex = (s: string) => {
    switch (s) {
      case "REQUESTED":
      case "OFFERED":
        return 0;
      case "SCHEDULED":
      case "ASSIGNED":
        return 1;
      case "ENROUTE":
        return 2;
      case "ARRIVED":
      case "QUOTED":
        return 3;
      case "WORKING":
        return 4;
      case "COMPLETED":
        return 5;
      default:
        return 0;
    }
  };

  const currentIndex = getStepIndex(state);

  return (
    <div style={{ width: "100%" }}>
      <div className="stepper" aria-label="Booking progress">
        {STEPS.map((step, idx) => {
          const isCompleted = idx < currentIndex;
          const isActive = idx === currentIndex;
          const stepClass = isCompleted ? "completed" : isActive ? "active" : "";

          return (
            <div key={step.key} className={`stepper-step ${stepClass}`}>
              <div className="step-circle">
                {isCompleted ? "✓" : idx + 1}
              </div>
              <span className="step-label">{step.label}</span>
            </div>
          );
        })}
      </div>
      <div className="stepper-mobile-current">
        <span>Step {currentIndex + 1} of {STEPS.length}</span>
        <strong>{STEPS[currentIndex]?.label || state}</strong>
      </div>
    </div>
  );
};
