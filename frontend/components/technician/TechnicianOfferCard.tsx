"use client";

import { useEffect, useState } from "react";
import { Job } from "@/types";
import { Button } from "@/components/ui/Button";

interface TechnicianOfferCardProps {
  job: Job;
  onAccept: () => void;
  onDecline: () => void;
  busy?: boolean;
}

export function TechnicianOfferCard({
  job,
  onAccept,
  onDecline,
  busy = false
}: TechnicianOfferCardProps) {
  const isUrgentDispatch = job.service === "Puncture assistance";
  const defaultDuration = isUrgentDispatch ? 120 : 300;

  const calculateRemaining = (expires?: string | null): number => {
    if (!expires) return 0; // Fail closed if expiry timestamp is missing
    const expiresMs = new Date(expires).getTime();
    if (isNaN(expiresMs)) return 0; // Fail closed if timestamp is invalid
    return Math.max(0, Math.floor((expiresMs - Date.now()) / 1000));
  };

  const [secondsRemaining, setSecondsRemaining] = useState<number>(() => calculateRemaining(job.expires));

  useEffect(() => {
    let active = true;
    const calculate = () => {
      if (!active) return;
      setSecondsRemaining(calculateRemaining(job.expires));
    };

    const initialTimer = setTimeout(calculate, 0);
    const intervalTimer = setInterval(calculate, 1000);
    return () => {
      active = false;
      clearTimeout(initialTimer);
      clearInterval(intervalTimer);
    };
  }, [job.expires]);

  const progressPercent = Math.max(0, Math.min(100, (secondsRemaining / defaultDuration) * 100));
  const isUrgent = secondsRemaining > 0 && secondsRemaining < 30;
  const isExpired = secondsRemaining === 0;

  const customerRateDisplay =
    job.quote != null
      ? `₹${job.quote}`
      : job.price != null
      ? `₹${job.tyre === "Tube-type" ? (job.tube_price ?? job.price) : job.price}`
      : job.inspection_fee != null && job.inspection_fee > 0
      ? `₹${job.inspection_fee} inspection`
      : "Standard catalog rate";

  return (
    <div
      style={{
        background: "#ffffff",
        border: isExpired ? "2px solid #E2E8F0" : "2px solid var(--color-accent-amber)",
        borderRadius: "12px",
        padding: "20px",
        marginBottom: "20px",
        boxShadow: isExpired ? "none" : "0 4px 16px rgba(242, 163, 74, 0.2)",
        position: "relative",
        overflow: "hidden"
      }}
    >
      {/* Top Countdown Bar */}
      <div
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          height: "6px",
          background: isExpired ? "#E2E8F0" : "#FEE2E2"
        }}
      >
        <div
          style={{
            height: "100%",
            width: `${progressPercent}%`,
            background: isExpired ? "#94A3B8" : isUrgent ? "#DC2626" : "var(--color-accent-amber)",
            transition: "width 1s linear"
          }}
        />
      </div>

      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          flexWrap: "wrap",
          gap: "10px",
          marginTop: "4px",
          marginBottom: "12px"
        }}
      >
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <span style={{ fontSize: "20px" }}>{isExpired ? "⏱️" : "🚨"}</span>
            <strong style={{ fontSize: "18px", color: isExpired ? "var(--color-text-secondary)" : "var(--color-primary-navy)" }}>
              {isExpired ? "Dispatch Offer Expired" : "Incoming Job Dispatch Offer"}
            </strong>
          </div>
          <p style={{ margin: "2px 0 0", fontSize: "13px", color: "var(--color-text-secondary)" }}>
            {isExpired
              ? "Offer window closed. Booking will reallocate automatically to next technician."
              : isUrgentDispatch
              ? "Emergency roadside dispatch in Hyderabad · 120s acceptance window"
              : "Scheduled service request · 300s acceptance window"}
          </p>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "6px",
            background: isExpired ? "#F1F5F9" : isUrgent ? "#FEE2E2" : "#FEF3C7",
            padding: "4px 12px",
            borderRadius: "20px",
            color: isExpired ? "#64748B" : isUrgent ? "#991B1B" : "#92400E",
            fontWeight: "bold",
            fontSize: "13px"
          }}
        >
          <span>{isExpired ? "✕" : "⏱️"}</span>
          <span>
            {isExpired
              ? "Expired"
              : `${Math.floor(secondsRemaining / 60)}:${(secondsRemaining % 60).toString().padStart(2, "0")} remaining`}
          </span>
        </div>
      </div>

      <div
        style={{
          background: "var(--color-surface)",
          border: "1px solid var(--color-border)",
          borderRadius: "8px",
          padding: "14px",
          marginBottom: "16px"
        }}
      >
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px", fontSize: "13px" }}>
          <div>
            <strong style={{ color: "var(--color-text-secondary)" }}>Service:</strong>
            <div style={{ fontWeight: 600, fontSize: "15px", color: "var(--color-primary-navy)" }}>
              {job.service}
            </div>
          </div>
          <div>
            <strong style={{ color: "var(--color-text-secondary)" }}>Customer Standard Rate:</strong>
            <div style={{ fontWeight: 600, fontSize: "15px", color: "var(--color-primary-teal)" }}>
              {customerRateDisplay}
            </div>
            <small style={{ color: "var(--color-text-secondary)", fontSize: "11px", display: "block" }}>
              Payout per platform schedule
            </small>
          </div>
          <div style={{ gridColumn: "1 / -1" }}>
            <strong style={{ color: "var(--color-text-secondary)" }}>Location:</strong>
            <div>{job.address}</div>
          </div>
          <div style={{ gridColumn: "1 / -1" }}>
            <strong style={{ color: "var(--color-text-secondary)" }}>Reported Issue:</strong>
            <div style={{ color: "var(--color-text)" }}>{job.issue}</div>
          </div>
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
        <Button
          variant="secondary"
          disabled={busy || isExpired}
          onClick={onDecline}
          style={{ padding: "12px" }}
        >
          Decline Offer
        </Button>
        <Button
          variant="primary"
          disabled={busy || isExpired}
          loading={busy}
          onClick={onAccept}
          style={{ padding: "12px", fontSize: "15px", fontWeight: "bold" }}
        >
          {isExpired ? "Offer Closed" : "✓ Accept Job Now"}
        </Button>
      </div>
    </div>
  );
}
