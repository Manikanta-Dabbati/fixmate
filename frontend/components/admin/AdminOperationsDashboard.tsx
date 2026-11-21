"use client";

import { useState } from "react";
import { Board, Job } from "@/types";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { AdminRecoveryQueue } from "./AdminRecoveryQueue";
import { AdminSkillReview } from "./AdminSkillReview";
import { AdminReconciliationView } from "./AdminReconciliationView";
import {
  Activity,
  AlertTriangle,
  Users,
  DollarSign
} from "lucide-react";

interface AdminOperationsDashboardProps {
  board: Board;
  onAction: (job: Job, action: string, extra?: Record<string, unknown>) => Promise<boolean>;
  onSend: (path: string, body?: object, method?: string) => Promise<boolean>;
  busy?: boolean;
  initialTab?: "ACTIVE" | "RECOVERY" | "STAFF" | "FINANCE";
}

export function AdminOperationsDashboard({
  board,
  onAction,
  onSend,
  busy = false,
  initialTab
}: AdminOperationsDashboardProps) {
  const [activeTab, setActiveTab] = useState<"ACTIVE" | "RECOVERY" | "STAFF" | "FINANCE">(() => {
    if (initialTab) return initialTab;
    if (typeof window !== "undefined") {
      const sp = new URLSearchParams(window.location.search);
      const tabParam = sp.get("tab")?.toUpperCase();
      if (tabParam === "RECOVERY" || tabParam === "STAFF" || tabParam === "FINANCE" || tabParam === "ACTIVE") {
        return tabParam as "ACTIVE" | "RECOVERY" | "STAFF" | "FINANCE";
      }
    }
    return "ACTIVE";
  });
  const [serviceFilter, setServiceFilter] = useState<string>("ALL");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");

  const technicians = board.members.filter(m => m.role === "TECHNICIAN");
  const delayedCount = board.delaysCount ?? board.jobs.filter(j => j.delay_alerted).length;
  const escalationsCount = board.escalationsCount ?? 0;
  const unverifiedCount = board.unverifiedPaymentsCount ?? 0;
  const pendingSkillsCount = board.pendingSkills?.length ?? 0;

  const filteredJobs = board.jobs.filter(j => {
    if (serviceFilter !== "ALL" && j.service !== serviceFilter) return false;
    if (statusFilter !== "ALL" && j.state !== statusFilter) return false;
    return true;
  });

  return (
    <div style={{ paddingBottom: "40px" }}>
      {/* KPI Header Bar */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
          gap: "14px",
          marginBottom: "24px"
        }}
      >
        <div
          className="card"
          style={{ padding: "18px 20px" }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ color: "var(--ink-500)", fontSize: "12px", fontWeight: 600, textTransform: "uppercase" }}>
              Active Jobs
            </span>
            <Activity size={16} style={{ color: "var(--brand-blue)" }} />
          </div>
          <div style={{ fontSize: "26px", fontWeight: 800, color: "var(--ink-900)", marginTop: "6px" }}>
            {board.jobs.filter(j => !["COMPLETED", "CANCELLED"].includes(j.state)).length}
          </div>
          <div style={{ fontSize: "12px", color: "var(--ink-500)", marginTop: "4px" }}>
            Total in system: {board.jobs.length}
          </div>
        </div>

        <div
          className="card"
          style={{
            padding: "18px 20px",
            borderColor: delayedCount > 0 ? "var(--status-danger-border)" : undefined,
            background: delayedCount > 0 ? "var(--status-danger-bg)" : "#FFFFFF"
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ color: delayedCount > 0 ? "var(--status-danger)" : "var(--ink-500)", fontSize: "12px", fontWeight: 600, textTransform: "uppercase" }}>
              Delay Alerts
            </span>
            <AlertTriangle size={16} style={{ color: delayedCount > 0 ? "var(--status-danger)" : "var(--ink-400)" }} />
          </div>
          <div style={{ fontSize: "26px", fontWeight: 800, color: delayedCount > 0 ? "var(--status-danger)" : "var(--ink-900)", marginTop: "6px" }}>
            {delayedCount}
          </div>
          <div style={{ fontSize: "12px", color: delayedCount > 0 ? "var(--status-danger)" : "var(--ink-500)", marginTop: "4px" }}>
            Exceeded SLA thresholds
          </div>
        </div>

        <div
          className="card"
          style={{
            padding: "18px 20px",
            borderColor: escalationsCount > 0 ? "var(--status-warning-border)" : undefined,
            background: escalationsCount > 0 ? "var(--status-warning-bg)" : "#FFFFFF"
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ color: escalationsCount > 0 ? "#92400E" : "var(--ink-500)", fontSize: "12px", fontWeight: 600, textTransform: "uppercase" }}>
              Unallocated Escalations
            </span>
            <AlertTriangle size={16} style={{ color: escalationsCount > 0 ? "#D97706" : "var(--ink-400)" }} />
          </div>
          <div style={{ fontSize: "26px", fontWeight: 800, color: escalationsCount > 0 ? "#D97706" : "var(--ink-900)", marginTop: "6px" }}>
            {escalationsCount}
          </div>
          <div style={{ fontSize: "12px", color: escalationsCount > 0 ? "#92400E" : "var(--ink-500)", marginTop: "4px" }}>
            No technician available
          </div>
        </div>

        <div
          className="card"
          style={{
            padding: "18px 20px",
            borderColor: unverifiedCount > 0 ? "var(--brand-blue-border)" : undefined,
            background: unverifiedCount > 0 ? "var(--brand-blue-subtle)" : "#FFFFFF"
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ color: unverifiedCount > 0 ? "var(--brand-blue)" : "var(--ink-500)", fontSize: "12px", fontWeight: 600, textTransform: "uppercase" }}>
              Pending Reconciliations
            </span>
            <DollarSign size={16} style={{ color: unverifiedCount > 0 ? "var(--brand-blue)" : "var(--ink-400)" }} />
          </div>
          <div style={{ fontSize: "26px", fontWeight: 800, color: unverifiedCount > 0 ? "var(--brand-blue)" : "var(--ink-900)", marginTop: "6px" }}>
            {unverifiedCount}
          </div>
          <div style={{ fontSize: "12px", color: unverifiedCount > 0 ? "var(--brand-blue)" : "var(--ink-500)", marginTop: "4px" }}>
            Awaiting bank/cash check
          </div>
        </div>
      </div>

      {/* Operations Console Tab Navigation */}
      <div
        role="tablist"
        aria-label="Operations Navigation"
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
          gap: "8px",
          background: "var(--ink-100)",
          padding: "6px",
          borderRadius: "var(--radius-md)",
          border: "1px solid var(--border-subtle)",
          marginBottom: "24px"
        }}
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "ACTIVE"}
          onClick={() => setActiveTab("ACTIVE")}
          style={{
            padding: "10px 16px",
            borderRadius: "var(--radius-sm)",
            border: activeTab === "ACTIVE" ? "1px solid var(--border-subtle)" : "1px solid transparent",
            background: activeTab === "ACTIVE" ? "#FFFFFF" : "transparent",
            color: activeTab === "ACTIVE" ? "var(--ink-900)" : "var(--ink-600)",
            fontWeight: 700,
            fontSize: "13.5px",
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: "8px",
            boxShadow: activeTab === "ACTIVE" ? "var(--shadow-xs)" : "none",
            transition: "all 0.15s ease"
          }}
        >
          <Activity size={16} style={{ color: activeTab === "ACTIVE" ? "var(--brand-blue)" : "inherit" }} />
          <span>Active Bookings ({board.jobs.length})</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "RECOVERY"}
          onClick={() => setActiveTab("RECOVERY")}
          style={{
            padding: "10px 16px",
            borderRadius: "var(--radius-sm)",
            border: activeTab === "RECOVERY" ? "1px solid var(--border-subtle)" : "1px solid transparent",
            background: activeTab === "RECOVERY" ? "#FFFFFF" : "transparent",
            color: activeTab === "RECOVERY" ? "var(--ink-900)" : "var(--ink-600)",
            fontWeight: 700,
            fontSize: "13.5px",
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: "8px",
            boxShadow: activeTab === "RECOVERY" ? "var(--shadow-xs)" : "none",
            transition: "all 0.15s ease"
          }}
        >
          <AlertTriangle size={16} style={{ color: delayedCount > 0 ? "var(--status-danger)" : "inherit" }} />
          <span>Recovery Queue ({delayedCount})</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "STAFF"}
          onClick={() => setActiveTab("STAFF")}
          style={{
            padding: "10px 16px",
            borderRadius: "var(--radius-sm)",
            border: activeTab === "STAFF" ? "1px solid var(--border-subtle)" : "1px solid transparent",
            background: activeTab === "STAFF" ? "#FFFFFF" : "transparent",
            color: activeTab === "STAFF" ? "var(--ink-900)" : "var(--ink-600)",
            fontWeight: 700,
            fontSize: "13.5px",
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: "8px",
            boxShadow: activeTab === "STAFF" ? "var(--shadow-xs)" : "none",
            transition: "all 0.15s ease"
          }}
        >
          <Users size={16} style={{ color: pendingSkillsCount > 0 ? "#D97706" : "inherit" }} />
          <span>Technicians ({technicians.length})</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "FINANCE"}
          onClick={() => setActiveTab("FINANCE")}
          style={{
            padding: "10px 16px",
            borderRadius: "var(--radius-sm)",
            border: activeTab === "FINANCE" ? "1px solid var(--border-subtle)" : "1px solid transparent",
            background: activeTab === "FINANCE" ? "#FFFFFF" : "transparent",
            color: activeTab === "FINANCE" ? "var(--ink-900)" : "var(--ink-600)",
            fontWeight: 700,
            fontSize: "13.5px",
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: "8px",
            boxShadow: activeTab === "FINANCE" ? "var(--shadow-xs)" : "none",
            transition: "all 0.15s ease"
          }}
        >
          <DollarSign size={16} style={{ color: unverifiedCount > 0 ? "var(--brand-blue)" : "inherit" }} />
          <span>Reconciliation ({unverifiedCount})</span>
        </button>
      </div>

      {/* TAB 1: ACTIVE OPERATIONS */}
      {activeTab === "ACTIVE" && (
        <div>
          {/* Filters Bar */}
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: "12px",
              marginBottom: "16px"
            }}
          >
            <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", alignItems: "center" }}>
              <select
                className="select"
                value={serviceFilter}
                onChange={e => setServiceFilter(e.target.value)}
                style={{ minHeight: "38px", padding: "6px 12px", fontSize: "13px" }}
              >
                <option value="ALL">All Service Categories</option>
                {board.services.map(s => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>

              <select
                className="select"
                value={statusFilter}
                onChange={e => setStatusFilter(e.target.value)}
                style={{ minHeight: "38px", padding: "6px 12px", fontSize: "13px" }}
              >
                <option value="ALL">All Statuses</option>
                <option value="ENROUTE">En Route</option>
                <option value="ARRIVED">Arrived</option>
                <option value="QUOTED">Quoted</option>
                <option value="WORKING">Working</option>
                <option value="COMPLETED">Completed</option>
                <option value="SCHEDULED">Scheduled</option>
                <option value="UNAVAILABLE">Unavailable</option>
              </select>
            </div>

            <span style={{ fontSize: "13px", color: "var(--ink-500)" }}>
              Showing {filteredJobs.length} of {board.jobs.length} records
            </span>
          </div>

          {/* Bookings List / Cards */}
          <div style={{ display: "grid", gap: "12px" }}>
            {filteredJobs.length === 0 ? (
              <div
                style={{
                  background: "var(--bg-subtle)",
                  border: "1px solid var(--border-subtle)",
                  borderRadius: "var(--radius-md)",
                  padding: "36px 20px",
                  textAlign: "center",
                  color: "var(--ink-500)",
                  fontSize: "13.5px"
                }}
              >
                No bookings match the selected filters.
              </div>
            ) : (
              filteredJobs.map(job => (
                <div
                  key={job.id}
                  style={{
                    background: "#FFFFFF",
                    border: job.delay_alerted ? "1.5px solid var(--status-danger-border)" : "1px solid var(--border-subtle)",
                    borderRadius: "var(--radius-md)",
                    padding: "16px 20px",
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    flexWrap: "wrap",
                    gap: "14px",
                    boxShadow: "var(--shadow-xs)"
                  }}
                >
                  <div>
                    <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "4px" }}>
                      <strong style={{ fontSize: "15px", color: "var(--ink-900)" }}>
                        {job.service}
                      </strong>
                      <span style={{ fontFamily: "var(--font-mono)", fontSize: "12px", color: "var(--ink-500)" }}>
                        #{job.id.slice(0, 10)}
                      </span>
                      <Badge
                        variant={
                          job.state === "COMPLETED"
                            ? "verified"
                            : job.state === "ENROUTE"
                            ? "live"
                            : job.state === "CANCELLED" || job.state === "UNAVAILABLE"
                            ? "danger"
                            : "pending"
                        }
                      >
                        {job.state}
                      </Badge>
                      {job.delay_alerted && (
                        <Badge variant="danger">DELAY BREACH</Badge>
                      )}
                    </div>

                    <div style={{ fontSize: "12.5px", color: "var(--ink-600)" }}>
                      {job.address} · Assigned: <strong>{job.technician_name || "Unassigned"}</strong>
                    </div>

                    <div style={{ fontSize: "12px", color: "var(--ink-500)", marginTop: "2px" }}>
                      Issue: {job.issue}
                    </div>
                  </div>

                  <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                    {job.quote != null ? (
                      <div style={{ textAlign: "right" }}>
                        <div style={{ fontSize: "14.5px", fontWeight: 800, color: "var(--ink-900)" }}>
                          ₹{job.quote}
                        </div>
                        <small style={{ color: "var(--ink-500)" }}>Quotation</small>
                      </div>
                    ) : job.price != null ? (
                      <div style={{ textAlign: "right" }}>
                        <div style={{ fontSize: "14.5px", fontWeight: 800, color: "var(--ink-900)" }}>
                          ₹{job.price}
                        </div>
                        <small style={{ color: "var(--ink-500)" }}>Roadside Rate</small>
                      </div>
                    ) : null}

                    {/* Contextual Reassign / Actions */}
                    {job.state === "UNAVAILABLE" && (
                      <Button
                        variant="amber"
                        size="sm"
                        disabled={busy}
                        onClick={() => void onAction(job, "retry")}
                      >
                        Retry Dispatch
                      </Button>
                    )}

                    {job.delay_alerted && (
                      <Button
                        variant="danger"
                        size="sm"
                        disabled={busy}
                        onClick={() => void onAction(job, "replace")}
                      >
                        Reassign Tech
                      </Button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 2: RECOVERY QUEUE */}
      {activeTab === "RECOVERY" && (
        <AdminRecoveryQueue
          jobs={board.jobs}
          onAction={onAction}
          onSend={onSend}
          busy={busy}
        />
      )}

      {/* TAB 3: STAFF & QUALIFICATIONS */}
      {activeTab === "STAFF" && (
        <AdminSkillReview
          board={board}
          onSend={onSend}
          busy={busy}
        />
      )}

      {/* TAB 4: RECONCILIATION */}
      {activeTab === "FINANCE" && (
        <AdminReconciliationView
          csrf={board.csrf}
        />
      )}
    </div>
  );
}
