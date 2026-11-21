"use client";

import { Job } from "@/types";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { AlertTriangle, Clock, RefreshCw, UserCheck, XCircle, CheckCircle2 } from "lucide-react";

interface AdminRecoveryQueueProps {
  jobs: Job[];
  onAction: (job: Job, action: string, extra?: Record<string, unknown>) => Promise<boolean>;
  onSend?: (path: string, body?: object, method?: string) => Promise<boolean>;
  busy?: boolean;
}

export function AdminRecoveryQueue({
  jobs,
  onAction,
  busy = false
}: AdminRecoveryQueueProps) {
  const delayedJobs = jobs.filter(j => j.delay_alerted);
  const unallocatedJobs = jobs.filter(j => j.state === "UNAVAILABLE" || j.state === "REQUESTED");

  if (delayedJobs.length === 0 && unallocatedJobs.length === 0) {
    return (
      <div
        style={{
          background: "var(--status-success-bg)",
          border: "1px solid var(--status-success-border)",
          borderRadius: "var(--radius-md)",
          padding: "24px",
          color: "var(--status-success)",
          fontSize: "14px",
          display: "flex",
          alignItems: "center",
          gap: "10px"
        }}
      >
        <CheckCircle2 size={20} />
        <span>All operational SLAs healthy. Zero active delay alerts or unallocated escalations across Hyderabad.</span>
      </div>
    );
  }

  return (
    <div style={{ display: "grid", gap: "20px", marginBottom: "24px" }}>
      {delayedJobs.length > 0 && (
        <div
          style={{
            background: "var(--status-danger-bg)",
            border: "1px solid var(--status-danger-border)",
            borderLeft: "5px solid var(--status-danger)",
            borderRadius: "var(--radius-md)",
            padding: "20px"
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: "12px"
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <AlertTriangle size={20} style={{ color: "var(--status-danger)" }} />
              <strong style={{ fontSize: "16px", color: "#991B1B" }}>
                Operational Delay & SLA Breach Queue ({delayedJobs.length})
              </strong>
            </div>
            <Badge variant="danger">URGENT ACTION</Badge>
          </div>

          <p style={{ fontSize: "13px", color: "#7F1D1D", margin: "0 0 16px" }}>
            The following bookings have exceeded expected dispatch or arrival thresholds. Execute reassignment or customer courtesy recovery.
          </p>

          <div style={{ display: "grid", gap: "10px" }}>
            {delayedJobs.map(j => (
              <div
                key={j.id}
                style={{
                  background: "#FFFFFF",
                  border: "1px solid var(--status-danger-border)",
                  borderRadius: "var(--radius-sm)",
                  padding: "14px",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: "10px"
                }}
              >
                <div>
                  <strong style={{ fontSize: "14.5px", color: "var(--ink-900)" }}>
                    {j.service}
                  </strong>{" "}
                  · <span style={{ fontFamily: "var(--font-mono)", color: "var(--ink-500)" }}>{j.id.slice(0, 8)}…</span>
                  <div style={{ fontSize: "12.5px", color: "var(--ink-600)", marginTop: "2px" }}>
                    Location: {j.address} · Assigned Specialist: <strong>{j.technician_name || "Unassigned"}</strong>
                  </div>
                </div>

                <div style={{ display: "flex", gap: "8px" }}>
                  <Button
                    variant="primary"
                    size="sm"
                    disabled={busy}
                    onClick={() => void onAction(j, "replace")}
                    icon={<UserCheck size={14} />}
                  >
                    Reassign Next Tech
                  </Button>
                  <Button
                    variant="danger"
                    size="sm"
                    disabled={busy}
                    onClick={() => {
                      const reason = window.prompt("Reason for administrative cancellation:", "Operations SLA recovery") || "SLA breach";
                      void onAction(j, "cancel", { reason });
                    }}
                    icon={<XCircle size={14} />}
                  >
                    Cancel Request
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
            background: "var(--status-warning-bg)",
            border: "1px solid var(--status-warning-border)",
            borderLeft: "5px solid #D97706",
            borderRadius: "var(--radius-md)",
            padding: "20px"
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: "12px"
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <Clock size={20} style={{ color: "#D97706" }} />
              <strong style={{ fontSize: "16px", color: "#92400E" }}>
                Unallocated Customer Requests ({unallocatedJobs.length})
              </strong>
            </div>
            <Badge variant="amber">PENDING ASSIGNMENT</Badge>
          </div>

          <div style={{ display: "grid", gap: "10px" }}>
            {unallocatedJobs.map(j => (
              <div
                key={j.id}
                style={{
                  background: "#FFFFFF",
                  border: "1px solid var(--status-warning-border)",
                  borderRadius: "var(--radius-sm)",
                  padding: "14px",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: "10px"
                }}
              >
                <div>
                  <strong style={{ fontSize: "14.5px", color: "var(--ink-900)" }}>
                    {j.service}
                  </strong>{" "}
                  · <span style={{ fontFamily: "var(--font-mono)", color: "var(--ink-500)" }}>{j.id.slice(0, 8)}…</span>
                  <div style={{ fontSize: "12.5px", color: "var(--ink-600)", marginTop: "2px" }}>
                    Location: {j.address} · Reported issue: {j.issue}
                  </div>
                </div>

                <div style={{ display: "flex", gap: "8px" }}>
                  <Button
                    variant="amber"
                    size="sm"
                    disabled={busy}
                    onClick={() => void onAction(j, "retry")}
                    icon={<RefreshCw size={14} />}
                  >
                    Retry Radius Dispatch
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
