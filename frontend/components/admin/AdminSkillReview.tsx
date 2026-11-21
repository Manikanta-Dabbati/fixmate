"use client";

import { Board } from "@/types";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Award, CheckCircle2, XCircle, Users } from "lucide-react";

interface AdminSkillReviewProps {
  board: Board;
  onSend: (path: string, body?: object, method?: string) => Promise<boolean>;
  busy?: boolean;
}

export function AdminSkillReview({ board, onSend, busy = false }: AdminSkillReviewProps) {
  const pending = board.pendingSkills || [];
  const nonAdminMembers = board.members.filter(m => m.role !== "ADMIN");

  return (
    <div style={{ display: "grid", gap: "20px", marginBottom: "24px" }}>
      {/* Pending Qualification Approvals */}
      <div
        className="card"
        style={{ padding: "20px" }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: "16px"
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <Award size={20} style={{ color: "var(--brand-blue)" }} />
            <strong style={{ fontSize: "16px", color: "var(--ink-900)" }}>
              Technician Qualification Reviews
            </strong>
          </div>
          <Badge variant={pending.length > 0 ? "pending" : "verified"}>
            {pending.length} Pending Approval
          </Badge>
        </div>

        {pending.length === 0 ? (
          <p style={{ fontSize: "13.5px", color: "var(--ink-500)", margin: 0 }}>
            No pending qualification requests. All technician capability profiles are verified and active.
          </p>
        ) : (
          <div style={{ display: "grid", gap: "12px" }}>
            {pending.map(ps => (
              <div
                key={ps.id}
                style={{
                  background: "var(--bg-subtle)",
                  border: "1px solid var(--border-subtle)",
                  borderRadius: "var(--radius-sm)",
                  padding: "14px 16px",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: "12px"
                }}
              >
                <div>
                  <strong style={{ fontSize: "15px", color: "var(--ink-900)" }}>{ps.technician_name}</strong>
                  <div style={{ fontSize: "13px", color: "var(--ink-600)", marginTop: "2px" }}>
                    Requested Capability: <strong>{ps.service}</strong> · {ps.wheels}-Wheeler
                    {ps.tube ? " (Tube-type equipped)" : ""}
                  </div>
                </div>

                <div style={{ display: "flex", gap: "8px" }}>
                  <Button
                    variant="primary"
                    size="sm"
                    disabled={busy}
                    onClick={() =>
                      void onSend(`/admin/skills/${ps.id}/review`, { action: "approve" })
                    }
                    icon={<CheckCircle2 size={14} />}
                  >
                    Approve Endorsement
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={busy}
                    onClick={() =>
                      void onSend(`/admin/skills/${ps.id}/review`, { action: "reject" })
                    }
                    style={{ color: "var(--status-danger)", borderColor: "var(--status-danger-border)" }}
                    icon={<XCircle size={14} />}
                  >
                    Reject
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Technicians & Staff Directory */}
      <div
        className="card"
        style={{ padding: "20px" }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: "16px"
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <Users size={20} style={{ color: "var(--brand-blue)" }} />
            <strong style={{ fontSize: "16px", color: "var(--ink-900)" }}>
              Registered Platform Personnel ({nonAdminMembers.length})
            </strong>
          </div>
        </div>

        <div style={{ display: "grid", gap: "10px" }}>
          {nonAdminMembers.map(m => (
            <div
              key={m.id}
              style={{
                background: "var(--bg-subtle)",
                border: "1px solid var(--border-subtle)",
                borderRadius: "var(--radius-sm)",
                padding: "12px 16px",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: "10px"
              }}
            >
              <div>
                <strong style={{ fontSize: "14px", color: "var(--ink-900)" }}>{m.name}</strong>
                <div style={{ fontSize: "12px", color: "var(--ink-500)" }}>
                  Subject ID: {m.subject || "internal"}
                </div>
              </div>
              <Badge variant={m.role === "TECHNICIAN" ? "live" : "neutral"}>
                {m.role}
              </Badge>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
