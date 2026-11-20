"use client";

import { Job } from "@/types";

interface TechnicianHandoverCardProps {
  jobs: Job[];
}

export function TechnicianHandoverCard({ jobs }: TechnicianHandoverCardProps) {
  // Find jobs completed or cash collected by technician pending company handover
  const pendingHandoverJobs = jobs.filter(
    j => j.payment_method === "CASH" && !j.paid
  );

  const totalCashInHand = pendingHandoverJobs.reduce((sum, j) => {
    const amount =
      j.quote ??
      (j.tyre === "Tube-type" ? j.tube_price : j.price) ??
      j.inspection_fee ??
      0;
    return sum + amount;
  }, 0);

  if (totalCashInHand <= 0 && pendingHandoverJobs.length === 0) {
    return null;
  }

  return (
    <div
      style={{
        background: "#EFF6FF",
        border: "1px solid #BFDBFE",
        borderLeft: "5px solid #2563EB",
        borderRadius: "10px",
        padding: "16px",
        marginBottom: "20px"
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "8px"
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <span style={{ fontSize: "20px" }}>💵</span>
          <div>
            <strong style={{ fontSize: "15px", color: "#1E40AF", display: "block" }}>
              Field Cash Handover Ledger
            </strong>
            <small style={{ color: "#3B82F6" }}>
              Cash collected from customers pending administrative handover
            </small>
          </div>
        </div>
        <span
          style={{
            fontSize: "18px",
            fontWeight: "bold",
            color: "#1E40AF",
            background: "#DBEAFE",
            padding: "4px 12px",
            borderRadius: "6px"
          }}
        >
          ₹{totalCashInHand} in hand
        </span>
      </div>

      <div style={{ marginTop: "12px", fontSize: "12px", color: "#1E3A8A", lineHeight: "1.4" }}>
        Customer receipts have acknowledged payment in full (customer balance is ₹0). Please deposit
        or hand over ₹{totalCashInHand} to Fixmate office finance during daily reconciliation.
      </div>

      <div style={{ marginTop: "10px", display: "grid", gap: "6px" }}>
        {pendingHandoverJobs.map(j => {
          const amt =
            j.quote ??
            (j.tyre === "Tube-type" ? j.tube_price : j.price) ??
            j.inspection_fee ??
            0;
          return (
            <div
              key={j.id}
              style={{
                display: "flex",
                justifyContent: "space-between",
                background: "#ffffff",
                padding: "6px 10px",
                borderRadius: "6px",
                fontSize: "12px"
              }}
            >
              <span>
                Booking {j.id.slice(0, 8)}… ({j.service})
              </span>
              <strong>₹{amt}</strong>
            </div>
          );
        })}
      </div>
    </div>
  );
}
