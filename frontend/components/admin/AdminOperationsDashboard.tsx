"use client";

import { useState } from "react";
import { Board, Job } from "@/types";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { AdminRecoveryQueue } from "./AdminRecoveryQueue";
import { AdminSkillReview } from "./AdminSkillReview";
import { AdminReconciliationView } from "./AdminReconciliationView";

interface AdminOperationsDashboardProps {
  board: Board;
  onAction: (job: Job, action: string, extra?: Record<string, unknown>) => Promise<boolean>;
  onSend: (path: string, body?: object, method?: string) => Promise<boolean>;
  busy?: boolean;
}

export function AdminOperationsDashboard({
  board,
  onAction,
  onSend,
  busy = false
}: AdminOperationsDashboardProps) {
  const [activeTab, setActiveTab] = useState<"ACTIVE" | "RECOVERY" | "STAFF" | "FINANCE">("ACTIVE");

  const technicians = board.members.filter(m => m.role === "TECHNICIAN");
  const delayedCount = board.delaysCount ?? board.jobs.filter(j => j.delay_alerted).length;
  const escalationsCount = board.escalationsCount ?? 0;
  const unverifiedCount = board.unverifiedPaymentsCount ?? 0;
  const pendingSkillsCount = board.pendingSkills?.length ?? 0;

  return (
    <div>
      {/* KPI Header Bar */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
          gap: "12px",
          marginBottom: "20px"
        }}
      >
        <div
          style={{
            background: "#ffffff",
            padding: "14px",
            borderRadius: "10px",
            border: "1px solid var(--color-border)",
            boxShadow: "0 2px 4px rgba(0,0,0,0.02)"
          }}
        >
          <small style={{ color: "var(--color-text-secondary)", fontSize: "11px" }}>
            Active Dispatches
          </small>
          <div style={{ fontSize: "20px", fontWeight: "bold", color: "var(--color-primary-navy)", marginTop: "2px" }}>
            {board.jobs.filter(j => !["COMPLETED", "CANCELLED"].includes(j.state)).length}
          </div>
        </div>

        <div
          style={{
            background: delayedCount > 0 ? "#FEF2F2" : "#ffffff",
            padding: "14px",
            borderRadius: "10px",
            border: delayedCount > 0 ? "1px solid #FECACA" : "1px solid var(--color-border)",
            boxShadow: "0 2px 4px rgba(0,0,0,0.02)"
          }}
        >
          <small style={{ color: delayedCount > 0 ? "#991B1B" : "var(--color-text-secondary)", fontSize: "11px" }}>
            Delay Alerts
          </small>
          <div style={{ fontSize: "20px", fontWeight: "bold", color: delayedCount > 0 ? "#DC2626" : "var(--color-primary-navy)", marginTop: "2px" }}>
            {delayedCount}
          </div>
        </div>

        <div
          style={{
            background: escalationsCount > 0 ? "#FFFBEB" : "#ffffff",
            padding: "14px",
            borderRadius: "10px",
            border: escalationsCount > 0 ? "1px solid #FDE68A" : "1px solid var(--color-border)",
            boxShadow: "0 2px 4px rgba(0,0,0,0.02)"
          }}
        >
          <small style={{ color: escalationsCount > 0 ? "#92400E" : "var(--color-text-secondary)", fontSize: "11px" }}>
            Unallocated Escalations
          </small>
          <div style={{ fontSize: "20px", fontWeight: "bold", color: escalationsCount > 0 ? "#D97706" : "var(--color-primary-navy)", marginTop: "2px" }}>
            {escalationsCount}
          </div>
        </div>

        <div
          style={{
            background: unverifiedCount > 0 ? "#FFFBEB" : "#ffffff",
            padding: "14px",
            borderRadius: "10px",
            border: unverifiedCount > 0 ? "1px solid #FDE68A" : "1px solid var(--color-border)",
            boxShadow: "0 2px 4px rgba(0,0,0,0.02)"
          }}
        >
          <small style={{ color: unverifiedCount > 0 ? "#92400E" : "var(--color-text-secondary)", fontSize: "11px" }}>
            Pending Reconciliations
          </small>
          <div style={{ fontSize: "20px", fontWeight: "bold", color: unverifiedCount > 0 ? "#D97706" : "var(--color-primary-navy)", marginTop: "2px" }}>
            {unverifiedCount}
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div
        style={{
          display: "flex",
          gap: "8px",
          borderBottom: "1px solid var(--color-border)",
          paddingBottom: "10px",
          marginBottom: "20px",
          overflowX: "auto"
        }}
      >
        <button
          type="button"
          onClick={() => setActiveTab("ACTIVE")}
          style={{
            padding: "8px 14px",
            borderRadius: "8px",
            border: activeTab === "ACTIVE" ? "none" : "1px solid var(--border-light, #e2e8f0)",
            background: activeTab === "ACTIVE" ? "#10243a" : "var(--bg-card, #ffffff)",
            color: activeTab === "ACTIVE" ? "#ffffff" : "#0f172a",
            fontWeight: 600,
            fontSize: "13px",
            cursor: "pointer",
            whiteSpace: "nowrap"
          }}
        >
          Active Operations ({board.jobs.length})
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("RECOVERY")}
          style={{
            padding: "8px 14px",
            borderRadius: "8px",
            border: activeTab === "RECOVERY" ? "none" : "1px solid var(--border-light, #e2e8f0)",
            background: activeTab === "RECOVERY" ? "#10243a" : "var(--bg-card, #ffffff)",
            color: activeTab === "RECOVERY" ? "#ffffff" : "#0f172a",
            fontWeight: 600,
            fontSize: "13px",
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            gap: "6px",
            whiteSpace: "nowrap"
          }}
        >
          Delay Recovery
          {delayedCount > 0 && (
            <span
              style={{
                background: "#DC2626",
                color: "white",
                padding: "1px 6px",
                borderRadius: "10px",
                fontSize: "10px"
              }}
            >
              {delayedCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("STAFF")}
          style={{
            padding: "8px 14px",
            borderRadius: "8px",
            border: activeTab === "STAFF" ? "none" : "1px solid var(--border-light, #e2e8f0)",
            background: activeTab === "STAFF" ? "#10243a" : "var(--bg-card, #ffffff)",
            color: activeTab === "STAFF" ? "#ffffff" : "#0f172a",
            fontWeight: 600,
            fontSize: "13px",
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            gap: "6px",
            whiteSpace: "nowrap"
          }}
        >
          Qualifications & Staff
          {pendingSkillsCount > 0 && (
            <span
              style={{
                background: "var(--color-accent-amber)",
                color: "var(--color-primary-navy)",
                padding: "1px 6px",
                borderRadius: "10px",
                fontSize: "10px"
              }}
            >
              {pendingSkillsCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("FINANCE")}
          style={{
            padding: "8px 14px",
            borderRadius: "8px",
            border: activeTab === "FINANCE" ? "none" : "1px solid var(--border-light, #e2e8f0)",
            background: activeTab === "FINANCE" ? "#10243a" : "var(--bg-card, #ffffff)",
            color: activeTab === "FINANCE" ? "#ffffff" : "#0f172a",
            fontWeight: 600,
            fontSize: "13px",
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            gap: "6px",
            whiteSpace: "nowrap"
          }}
        >
          Financial Reconciliation
          {unverifiedCount > 0 && (
            <span
              style={{
                background: "#D97706",
                color: "white",
                padding: "1px 6px",
                borderRadius: "10px",
                fontSize: "10px"
              }}
            >
              {unverifiedCount}
            </span>
          )}
        </button>
      </div>

      {/* Tab Panels */}
      {activeTab === "RECOVERY" && (
        <AdminRecoveryQueue
          jobs={board.jobs}
          onAction={onAction}
          onSend={onSend}
          busy={busy}
        />
      )}

      {activeTab === "STAFF" && (
        <AdminSkillReview board={board} onSend={onSend} busy={busy} />
      )}

      {activeTab === "FINANCE" && (
        <AdminReconciliationView csrf={board.csrf} />
      )}

      {activeTab === "ACTIVE" && (
        <div>
          {board.jobs.length === 0 ? (
            <div
              style={{
                background: "#ffffff",
                border: "1px solid var(--color-border)",
                borderRadius: "10px",
                padding: "30px",
                textAlign: "center",
                color: "var(--color-text-secondary)"
              }}
            >
              No active bookings found in the operational system.
            </div>
          ) : (
            <div style={{ display: "grid", gap: "14px" }}>
              {board.jobs.map(j => (
                <article
                  key={j.id}
                  style={{
                    background: "#ffffff",
                    border: "1px solid var(--color-border)",
                    borderRadius: "10px",
                    padding: "16px",
                    boxShadow: "0 2px 4px rgba(0,0,0,0.02)"
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "flex-start",
                      flexWrap: "wrap",
                      gap: "8px",
                      marginBottom: "10px"
                    }}
                  >
                    <div>
                      <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                        <strong style={{ fontSize: "16px", color: "var(--color-primary-navy)" }}>
                          {j.service}
                        </strong>
                        <Badge
                          variant={
                            j.state === "COMPLETED"
                              ? "verified"
                              : j.state === "ENROUTE"
                              ? "live"
                              : j.state === "CANCELLED"
                              ? "danger"
                              : "pending"
                          }
                        >
                          {j.state}
                        </Badge>
                      </div>
                      <div style={{ fontSize: "12px", color: "var(--color-text-secondary)", marginTop: "2px" }}>
                        ID: <span style={{ fontFamily: "monospace" }}>{j.id}</span> · Location: {j.address}
                      </div>
                    </div>

                    <div style={{ textAlign: "right", fontSize: "13px" }}>
                      <span style={{ color: "var(--color-text-secondary)" }}>Tech: </span>
                      <strong>{j.technician_name || "Unassigned"}</strong>
                    </div>
                  </div>

                  <p style={{ fontSize: "13px", color: "var(--color-text)", margin: "0 0 10px" }}>
                    {j.issue}
                  </p>

                  {/* Manual Assignment Form if REQUESTED */}
                  {j.state === "REQUESTED" && (
                    <form
                      onSubmit={e => {
                        e.preventDefault();
                        const techId = Number(new FormData(e.currentTarget).get("tech"));
                        void onAction(j, "assign", { technician: techId });
                      }}
                      style={{
                        background: "var(--color-surface)",
                        padding: "10px 12px",
                        borderRadius: "8px",
                        display: "flex",
                        alignItems: "center",
                        gap: "10px",
                        flexWrap: "wrap",
                        marginTop: "10px"
                      }}
                    >
                      <label style={{ fontSize: "12px", fontWeight: 600 }}>Manual Dispatch:</label>
                      <select
                        required
                        name="tech"
                        defaultValue=""
                        style={{
                          padding: "6px 10px",
                          borderRadius: "6px",
                          border: "1px solid var(--color-border)",
                          fontSize: "12px",
                          flex: 1,
                          minWidth: "160px"
                        }}
                      >
                        <option value="">Select available technician</option>
                        {technicians.map(t => (
                          <option key={t.id} value={t.id}>
                            {t.name} (#{t.id})
                          </option>
                        ))}
                      </select>
                      <Button variant="primary" size="sm" type="submit" disabled={busy}>
                        Assign Now
                      </Button>
                    </form>
                  )}

                  {j.state === "UNAVAILABLE" && (
                    <div style={{ marginTop: "10px" }}>
                      <Button
                        variant="primary"
                        size="sm"
                        disabled={busy}
                        onClick={() => void onSend(`/admin/bookings/${j.id}/redispatch`)}
                      >
                        🔄 Retry Auto-Dispatch
                      </Button>
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
