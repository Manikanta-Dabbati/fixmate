"use client";

import { Job } from "@/types";
import { Wallet } from "lucide-react";

interface TechnicianHandoverCardProps {
  jobs: Job[];
}

export function TechnicianHandoverCard({ jobs }: TechnicianHandoverCardProps) {
  // Find jobs completed or cash collected by technician pending company handover
  const pendingHandoverJobs = jobs.filter(
    j =>
      (j.payment_method === "CASH" || j.payment_status === "COLLECTED_BY_TECHNICIAN") &&
      j.company_handover_status !== "VERIFIED"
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
        background: "var(--bg-card)",
        border: "1.5px solid var(--brand-blue)",
        borderRadius: "var(--radius-lg)",
        padding: "20px",
        marginBottom: "24px",
        boxShadow: "var(--shadow-sm)"
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "12px"
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          <div
            style={{
              width: "40px",
              height: "40px",
              borderRadius: "10px",
              background: "var(--brand-blue-subtle)",
              color: "var(--brand-blue)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center"
            }}
          >
            <Wallet size={20} />
          </div>
          <div>
            <strong style={{ fontSize: "16px", color: "var(--ink-900)", display: "block" }}>
              Field Cash Accountability Ledger
            </strong>
            <small style={{ color: "var(--ink-500)" }}>
              Physical customer cash collected pending administrative reconciliation
            </small>
          </div>
        </div>
        <span
          style={{
            fontSize: "20px",
            fontWeight: 800,
            color: "var(--brand-blue)",
            fontFamily: "var(--font-display)",
            background: "var(--brand-blue-subtle)",
            padding: "4px 12px",
            borderRadius: "var(--radius-sm)"
          }}
        >
          ₹{totalCashInHand} in Hand
        </span>
      </div>

      <div style={{ marginTop: "14px", fontSize: "13px", color: "var(--ink-700)", lineHeight: "1.5" }}>
        Customer obligation has been acknowledged in full (customer balance is ₹0). Please deposit or hand over ₹{totalCashInHand} to Fixmate operations during shift-end reconciliation.
      </div>

      <div style={{ marginTop: "12px", display: "grid", gap: "8px" }}>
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
                alignItems: "center",
                background: "var(--bg-subtle)",
                border: "1px solid var(--border-subtle)",
                padding: "8px 12px",
                borderRadius: "var(--radius-sm)",
                fontSize: "13px"
              }}
            >
              <span style={{ color: "var(--ink-800)" }}>
                Booking <span style={{ fontFamily: "var(--font-mono)" }}>{j.id}</span> ({j.service})
              </span>
              <strong style={{ color: "var(--ink-900)" }}>₹{amt}</strong>
            </div>
          );
        })}
      </div>
    </div>
  );
}
