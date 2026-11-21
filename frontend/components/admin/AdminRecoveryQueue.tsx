"use client";

import { Job } from "@/types";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";

interface AdminRecoveryQueueProps {
  jobs: Job[];
  onAction: (job: Job, action: string, extra?: Record<string, unknown>) => Promise<boolean>;
  onSend: (path: string, body?: object, method?: string) => Promise<boolean>;
  busy?: boolean;
}

export function AdminRecoveryQueue({
  jobs,
  onAction,
  onSend,
  busy = false
}: AdminRecoveryQueueProps) {
  const delayedJobs = jobs.filter(j => j.delay_alerted);
  const unallocatedJobs = jobs.filter(j => j.state === "UNAVAILABLE" || j.state === "REQUESTED");

  if (delayedJobs.length === 0 && unallocatedJobs.length === 0) {
    return (
      <div
        style={{
          background: "#F0FDF4",
          border: "1px solid #DCFCE7",
          borderRadius: "8px",
          padding: "16px",
          color: "#166534",
          fontSize: "13px",
          display: "flex",
          alignItems: "center",
          gap: "8px"
        }}
      >
        <span>✓</span> All operational SLAs healthy. No active delay alerts or unallocated escalations.
      </div>
    );
  }

  return (
    <div style={{ display: "grid", gap: "16px", marginBottom: "20px" }}>
      {delayedJobs.length > 0 && (
        <div
          style={{
            background: "#FEF2F2",
            border: "1px solid #FECACA",
            borderLeft: "5px solid #DC2626",
            borderRadius: "10px",
            padding: "16px"
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: "10px"
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <span style={{ fontSize: "18px" }}>🚨</span>
              <strong style={{ fontSize: "15px", color: "#991B1B" }}>
                Operational Delay & SLA Breach Queue ({delayedJobs.length})
              </strong>
            </div>
            <Badge variant="danger">URGENT</Badge>
          </div>

          <p style={{ fontSize: "12px", color: "#7F1D1D", margin: "0 0 12px" }}>
            The following bookings have exceeded expected dispatch or arrival thresholds. Take
            corrective recovery action.
          </p>

          <div style={{ display: "grid", gap: "10px" }}>
            {delayedJobs.map(j => (
              <div
                key={j.id}
                style={{
                  background: "#ffffff",
                  border: "1px solid #FECACA",
                  borderRadius: "8px",
                  padding: "12px",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: "10px"
                }}
              >
                <div>
                  <strong style={{ fontSize: "14px", color: "var(--color-primary-navy)" }}>
                    {j.service}
                  </strong>{" "}
                  · <span style={{ fontFamily: "monospace" }}>{j.id.slice(0, 8)}…</span>
                  <div style={{ fontSize: "12px", color: "var(--color-text-secondary)", marginTop: "2px" }}>
                    Location: {j.address} · Technician: {j.technician_name || "Unassigned"}
                  </div>
                </div>

                <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={busy}
                    onClick={() => void onSend(`/admin/bookings/${j.id}/resolve-delay`)}
                  >
                    Clear Alert
                  </Button>
                  <Button
                    variant="amber"
                    size="sm"
                    disabled={busy}
                    onClick={() => void onAction(j, "replace")}
                  >
                    Reassign Tech
                  </Button>
                  <Button
                    variant="danger"
                    size="sm"
                    disabled={busy}
                    onClick={() => {
                      const reason =
                        window.prompt("Reason for administrative cancellation:", "Operations timeout") ||
                        "Admin cancelled due to delay";
                      void onAction(j, "cancel", { reason });
                    }}
                  >
                    Cancel Booking
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {unallocatedJobs.length > 0 && (
        <div
          style={{
            background: "#FFFBEB",
            border: "1px solid #FDE68A",
            borderLeft: "5px solid var(--color-accent-amber)",
            borderRadius: "10px",
            padding: "16px"
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: "10px"
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <span style={{ fontSize: "18px" }}>⚠️</span>
              <strong style={{ fontSize: "15px", color: "#92400E" }}>
                Unallocated / Unavailable Dispatches ({unallocatedJobs.length})
              </strong>
            </div>
            <Badge variant="pending">NEEDS DISPATCH</Badge>
          </div>

          <div style={{ display: "grid", gap: "10px" }}>
            {unallocatedJobs.map(j => (
              <div
                key={j.id}
                style={{
                  background: "#ffffff",
                  border: "1px solid #FDE68A",
                  borderRadius: "8px",
                  padding: "12px",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: "10px"
                }}
              >
                <div>
                  <strong style={{ fontSize: "14px" }}>{j.service}</strong> ·{" "}
                  <Badge variant="neutral">{j.state}</Badge>
                  <div style={{ fontSize: "12px", color: "var(--color-text-secondary)", marginTop: "2px" }}>
                    {j.address} · {j.issue}
                  </div>
                </div>

                <div style={{ display: "flex", gap: "8px" }}>
                  {j.state === "UNAVAILABLE" && (
                    <Button
                      variant="primary"
                      size="sm"
                      disabled={busy}
                      onClick={() => void onSend(`/admin/bookings/${j.id}/redispatch`)}
                    >
                      🔄 Retry Auto-Dispatch
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
