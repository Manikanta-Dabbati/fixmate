"use client";

import { Board } from "@/types";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";

interface AdminSkillReviewProps {
  board: Board;
  onSend: (path: string, body?: object, method?: string) => Promise<boolean>;
  busy?: boolean;
}

export function AdminSkillReview({ board, onSend, busy = false }: AdminSkillReviewProps) {
  const pending = board.pendingSkills || [];
  const nonAdminMembers = board.members.filter(m => m.role !== "ADMIN");

  return (
    <div style={{ display: "grid", gap: "20px", marginBottom: "20px" }}>
      {/* Pending Qualification Approvals */}
      <div
        style={{
          background: "#ffffff",
          border: "1px solid var(--color-border)",
          borderRadius: "10px",
          padding: "16px"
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
            <span style={{ fontSize: "18px" }}>🎓</span>
            <strong style={{ fontSize: "15px", color: "var(--color-primary-navy)" }}>
              Technician Qualification Review
            </strong>
          </div>
          <Badge variant={pending.length > 0 ? "pending" : "verified"}>
            {pending.length} Pending Approval
          </Badge>
        </div>

        {pending.length === 0 ? (
          <p style={{ fontSize: "13px", color: "var(--color-text-secondary)", margin: 0 }}>
            No pending qualification requests. All technician skill profiles are up to date.
          </p>
        ) : (
          <div style={{ display: "grid", gap: "10px" }}>
            {pending.map(ps => (
              <div
                key={ps.id}
                style={{
                  background: "var(--color-surface)",
                  border: "1px solid var(--color-border)",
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
                  <strong style={{ fontSize: "14px" }}>{ps.technician_name}</strong>
                  <div style={{ fontSize: "12px", color: "var(--color-text-secondary)", marginTop: "2px" }}>
                    Requested: <strong>{ps.service}</strong> · {ps.wheels}-Wheeler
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
                  >
                    ✓ Approve
                  </Button>
                  <Button
                    variant="danger"
                    size="sm"
                    disabled={busy}
                    onClick={() =>
                      void onSend(`/admin/skills/${ps.id}/review`, { action: "reject" })
                    }
                  >
                    ✕ Reject
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Staff & Technician Access Management */}
      <div
        style={{
          background: "#ffffff",
          border: "1px solid var(--color-border)",
          borderRadius: "10px",
          padding: "16px"
        }}
      >
        <div style={{ marginBottom: "12px" }}>
          <strong style={{ fontSize: "15px", color: "var(--color-primary-navy)" }}>
            Team Roles & Staff Permissions
          </strong>
          <p style={{ fontSize: "12px", color: "var(--color-text-secondary)", margin: "2px 0 0" }}>
            Promote registered users to active technicians or revoke field dispatch authority.
          </p>
        </div>

        <div style={{ display: "grid", gap: "8px" }}>
          {nonAdminMembers.map(m => (
            <div
              key={m.id}
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                background: "var(--color-surface)",
                padding: "10px 14px",
                borderRadius: "6px",
                fontSize: "13px"
              }}
            >
              <div>
                <strong>{m.name}</strong> <span style={{ color: "var(--color-text-secondary)" }}>#{m.id}</span>
                <div style={{ fontSize: "11px", color: "var(--color-text-secondary)" }}>
                  Role: <Badge variant={m.role === "TECHNICIAN" ? "live" : "neutral"}>{m.role}</Badge>
                </div>
              </div>

              <Button
                variant={m.role === "CUSTOMER" ? "outline" : "danger"}
                size="sm"
                disabled={busy}
                onClick={() =>
                  void onSend(`/technicians/${m.id}`, undefined, m.role === "CUSTOMER" ? "POST" : "DELETE")
                }
              >
                {m.role === "CUSTOMER" ? "+ Make Technician" : "Revoke Field Staff"}
              </Button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
