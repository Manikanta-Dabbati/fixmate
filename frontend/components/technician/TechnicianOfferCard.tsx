"use client";

import { useEffect, useState } from "react";
import { Job } from "@/types";
import { Button } from "@/components/ui/Button";
import { Zap, MapPin, AlertCircle, Check, X, ShieldAlert } from "lucide-react";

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
      ? `₹${job.inspection_fee} diagnostic visit fee`
      : "Standard Fixmate catalog rate";

  return (
    <div
      style={{
        background: "#FFFFFF",
        border: isExpired ? "2px solid var(--border-subtle)" : "2px solid var(--brand-blue)",
        borderRadius: "var(--radius-xl)",
        padding: "clamp(16px, 3.5vw, 24px)",
        marginBottom: "24px",
        boxShadow: isExpired ? "none" : "var(--shadow-xl)",
        position: "relative",
        overflow: "hidden"
      }}
    >
      {/* Top Countdown Progress Bar */}
      <div
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          height: "6px",
          background: isExpired ? "var(--ink-200)" : "var(--brand-blue-subtle)"
        }}
      >
        <div
          suppressHydrationWarning
          style={{
            height: "100%",
            width: `${progressPercent}%`,
            background: isExpired ? "var(--ink-400)" : isUrgent ? "var(--status-danger)" : "var(--brand-blue)",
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
          gap: "14px",
          marginBottom: "18px"
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
          <div
            style={{
              width: "44px",
              height: "44px",
              borderRadius: "12px",
              background: isUrgentDispatch ? "var(--brand-lime)" : "var(--brand-blue-subtle)",
              color: isUrgentDispatch ? "var(--brand-lime-ink)" : "var(--brand-blue)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center"
            }}
          >
            <Zap size={22} />
          </div>
          <div>
            <span
              style={{
                fontSize: "11px",
                fontWeight: 800,
                color: isUrgentDispatch ? "#B45309" : "var(--brand-blue)",
                textTransform: "uppercase",
                letterSpacing: "0.05em"
              }}
            >
              {isUrgentDispatch ? "Emergency Roadside Dispatch Offer" : "Scheduled Visit Offer"}
            </span>
            <h3 style={{ margin: "2px 0 0", fontSize: "20px", fontWeight: 800, color: "var(--ink-900)" }}>
              {job.service}
            </h3>
          </div>
        </div>

        {/* Big Countdown Timer */}
        <div
          suppressHydrationWarning
          style={{
            background: isExpired ? "var(--ink-100)" : isUrgent ? "var(--status-danger-bg)" : "var(--brand-blue-subtle)",
            border: isExpired
              ? "1px solid var(--border-subtle)"
              : isUrgent
              ? "1px solid var(--status-danger-border)"
              : "1px solid var(--brand-blue-border)",
            borderRadius: "var(--radius-md)",
            padding: "8px 16px",
            textAlign: "center"
          }}
        >
          <div
            suppressHydrationWarning
            style={{
              fontSize: "11px",
              fontWeight: 700,
              color: isExpired ? "var(--ink-500)" : isUrgent ? "var(--status-danger)" : "var(--brand-blue)",
              textTransform: "uppercase"
            }}
          >
            {isExpired ? "Offer Expired" : "Acceptance Window"}
          </div>
          <div
            suppressHydrationWarning
            style={{
              fontSize: "24px",
              fontFamily: "var(--font-mono)",
              fontWeight: 800,
              color: isExpired ? "var(--ink-400)" : isUrgent ? "var(--status-danger)" : "var(--brand-blue)",
              lineHeight: 1.1
            }}
          >
            {Math.floor(secondsRemaining / 60)}:{String(secondsRemaining % 60).padStart(2, "0")}
          </div>
        </div>
      </div>

      {/* Customer Location & Problem Card */}
      <div
        style={{
          background: "var(--bg-subtle)",
          border: "1px solid var(--border-subtle)",
          borderRadius: "var(--radius-md)",
          padding: "16px",
          marginBottom: "18px",
          display: "grid",
          gap: "10px",
          fontSize: "13.5px"
        }}
      >
        <div style={{ display: "flex", alignItems: "flex-start", gap: "8px" }}>
          <MapPin size={18} style={{ color: "var(--brand-blue)", flexShrink: 0, marginTop: "2px" }} />
          <div>
            <strong style={{ color: "var(--ink-900)" }}>Customer Location:</strong>
            <div style={{ color: "var(--ink-700)", marginTop: "1px" }}>{job.address}</div>
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "flex-start", gap: "8px" }}>
          <AlertCircle size={18} style={{ color: "var(--ink-500)", flexShrink: 0, marginTop: "2px" }} />
          <div>
            <strong style={{ color: "var(--ink-900)" }}>Reported Problem:</strong>
            <div style={{ color: "var(--ink-700)", marginTop: "1px" }}>{job.issue}</div>
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", paddingTop: "8px", borderTop: "1px solid var(--border-subtle)" }}>
          <span style={{ color: "var(--ink-500)" }}>Customer Billing Rate:</span>
          <strong style={{ color: "var(--ink-900)" }}>{customerRateDisplay}</strong>
        </div>
      </div>

      {isExpired && (
        <div
          style={{
            background: "var(--status-danger-bg)",
            border: "1px solid var(--status-danger-border)",
            borderRadius: "var(--radius-sm)",
            padding: "12px",
            fontSize: "13px",
            color: "var(--status-danger)",
            marginBottom: "18px",
            display: "flex",
            alignItems: "center",
            gap: "8px"
          }}
        >
          <ShieldAlert size={16} />
          <span>This dispatch offer expired at its server deadline. Acceptance is disabled.</span>
        </div>
      )}

      {/* Accept & Decline Buttons */}
      <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", width: "100%" }}>
        <Button
          variant="primary"
          size="lg"
          disabled={busy || isExpired}
          loading={busy}
          onClick={onAccept}
          icon={<Check size={18} />}
          style={{ flex: "1 1 180px", width: "100%" }}
        >
          Accept Dispatch Offer
        </Button>

        <Button
          variant="outline"
          size="lg"
          disabled={busy}
          onClick={onDecline}
          icon={<X size={18} />}
          style={{ flex: "1 1 110px", color: "var(--status-danger)", borderColor: "var(--status-danger-border)" }}
        >
          Decline
        </Button>
      </div>
    </div>
  );
}
