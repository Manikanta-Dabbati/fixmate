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
  const [secondsRemaining, setSecondsRemaining] = useState(120);

  useEffect(() => {
    const timer = setInterval(() => {
      setSecondsRemaining(prev => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const progressPercent = Math.max(0, (secondsRemaining / 120) * 100);
  const isUrgent = secondsRemaining < 30;

  const estimatedPayout =
    job.quote ??
    (job.tyre === "Tube-type" ? job.tube_price : job.price) ??
    job.inspection_fee ??
    150;

  return (
    <div
      style={{
        background: "#ffffff",
        border: "2px solid var(--color-accent-amber)",
        borderRadius: "12px",
        padding: "20px",
        marginBottom: "20px",
        boxShadow: "0 4px 16px rgba(242, 163, 74, 0.2)",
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
          background: "#FEE2E2"
        }}
      >
        <div
          style={{
            height: "100%",
            width: `${progressPercent}%`,
            background: isUrgent ? "#DC2626" : "var(--color-accent-amber)",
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
            <span style={{ fontSize: "20px" }}>🚨</span>
            <strong style={{ fontSize: "18px", color: "var(--color-primary-navy)" }}>
              Incoming Job Dispatch Offer
            </strong>
          </div>
          <p style={{ margin: "2px 0 0", fontSize: "13px", color: "var(--color-text-secondary)" }}>
            A customer nearby requested immediate service
          </p>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "6px",
            background: isUrgent ? "#FEE2E2" : "#FEF3C7",
            padding: "4px 12px",
            borderRadius: "20px",
            color: isUrgent ? "#991B1B" : "#92400E",
            fontWeight: "bold",
            fontSize: "13px"
          }}
        >
          <span>⏱️</span>
          <span>
            {Math.floor(secondsRemaining / 60)}:
            {(secondsRemaining % 60).toString().padStart(2, "0")} remaining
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
            <strong style={{ color: "var(--color-text-secondary)" }}>Base Payout / Fee:</strong>
            <div style={{ fontWeight: 600, fontSize: "15px", color: "var(--color-primary-teal)" }}>
              ₹{estimatedPayout}
            </div>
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
          disabled={busy || secondsRemaining === 0}
          onClick={onDecline}
          style={{ padding: "12px" }}
        >
          Decline Offer
        </Button>
        <Button
          variant="primary"
          disabled={busy || secondsRemaining === 0}
          loading={busy}
          onClick={onAccept}
          style={{ padding: "12px", fontSize: "15px", fontWeight: "bold" }}
        >
          ✓ Accept Job Now
        </Button>
      </div>
    </div>
  );
}
