"use client";

import { Job } from "@/types";
import { Wallet } from "lucide-react";

interface TechnicianHandoverCardProps {
  jobs: Job[];
}

export function TechnicianHandoverCard({ jobs }: TechnicianHandoverCardProps) {
  // Cash in hand is calculated ONLY from confirmed cash-collection records
  // and actual collected amounts. Quoted prices, catalog rates, and unconfirmed
  // payment methods are strictly excluded to preserve backend accounting semantics.
  const confirmedCashHandoverJobs = jobs
    .map(j => {
      // Must be a confirmed cash collection by technician pending company handover
      const isConfirmedCashCollection =
        j.payment_status === "COLLECTED_BY_TECHNICIAN" &&
        j.company_handover_status !== "VERIFIED";

      // Actual collected amount from confirmed transaction record
      const actualCollectedAmount =
        j.amount_collected ??
        j.collected_amount ??
        null;

      return {
        job: j,
        isConfirmedCashCollection,
        actualCollectedAmount:
          typeof actualCollectedAmount === "number" && actualCollectedAmount > 0
            ? actualCollectedAmount
            : null
      };
    })
    .filter(
      (
        item
      ): item is {
        job: Job;
        isConfirmedCashCollection: boolean;
        actualCollectedAmount: number;
      } =>
        Boolean(
          item.isConfirmedCashCollection &&
            item.actualCollectedAmount &&
            item.actualCollectedAmount > 0
        )
    );

  const totalCashInHand = confirmedCashHandoverJobs.reduce(
    (sum, item) => sum + item.actualCollectedAmount,
    0
  );

  if (totalCashInHand <= 0 && confirmedCashHandoverJobs.length === 0) {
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
        {confirmedCashHandoverJobs.map(({ job: j, actualCollectedAmount }) => (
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
              Confirmed Cash Collection · Booking <span style={{ fontFamily: "var(--font-mono)" }}>{j.id}</span> ({j.service})
            </span>
            <strong style={{ color: "var(--ink-900)" }}>₹{actualCollectedAmount}</strong>
          </div>
        ))}
      </div>
    </div>
  );
}
