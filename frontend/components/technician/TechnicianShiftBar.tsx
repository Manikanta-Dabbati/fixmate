"use client";

import { useState } from "react";
import { Board } from "@/types";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { Award, Power, AlertTriangle, CheckCircle2 } from "lucide-react";

interface TechnicianShiftBarProps {
  board: Board;
  onSend: (path: string, body?: object, method?: string) => Promise<boolean>;
  busy?: boolean;
}

export function TechnicianShiftBar({ board, onSend, busy = false }: TechnicianShiftBarProps) {
  const [skillModalOpen, setSkillModalOpen] = useState(false);
  const [skillService, setSkillService] = useState(board.services[0] || "Puncture assistance");
  const [skillWheels, setSkillWheels] = useState(2);
  const [skillTube, setSkillTube] = useState(false);
  const [requestingSkill, setRequestingSkill] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [gpsLoading, setGpsLoading] = useState(false);

  const approvedSkills = board.skills?.filter(s => s.status === "APPROVED") || [];
  const pendingSkills = board.skills?.filter(s => s.status === "REQUESTED") || [];

  async function handleToggleOnline() {
    if (board.online) {
      setGpsError(null);
      const hasActiveWork = board.jobs.some(j =>
        ["ASSIGNED", "SCHEDULED", "ENROUTE"].includes(j.state)
      );
      if (
        hasActiveWork &&
        !window.confirm(
          "You have active assigned or en-route commitments. Going offline will not cancel your current jobs. Are you sure?"
        )
      ) {
        return;
      }
      await onSend("/availability", undefined, "DELETE");
    } else {
      setGpsError(null);
      if (!navigator.geolocation) {
        setGpsError(
          "GPS geolocation is not supported by your browser. Accurate device location is required to go on duty."
        );
        return;
      }
      setGpsLoading(true);
      navigator.geolocation.getCurrentPosition(
        async pos => {
          setGpsLoading(false);
          setGpsError(null);
          await onSend("/availability", {
            service: board.services[0] || "Puncture assistance",
            wheels: 2,
            lat: pos.coords.latitude,
            lon: pos.coords.longitude,
            tube: true
          }, "PUT");
        },
        err => {
          setGpsLoading(false);
          let msg = "Could not obtain GPS location.";
          if (err.code === 1) {
            msg = "Location permission denied. GPS access is required to receive nearby dispatches. Please enable location permissions.";
          } else if (err.code === 2) {
            msg = "Device location unavailable. Please check your GPS signal and network connectivity.";
          } else if (err.code === 3) {
            msg = "Location request timed out. Please retry with a clear view of the sky.";
          }
          setGpsError(msg);
        },
        { timeout: 12000, enableHighAccuracy: true }
      );
    }
  }

  async function handleSkillSubmit(e: React.FormEvent) {
    e.preventDefault();
    setRequestingSkill(true);
    try {
      const ok = await onSend("/skills", {
        service: skillService,
        wheels: skillWheels,
        tube: skillTube
      });
      if (ok) {
        setSkillModalOpen(false);
      }
    } finally {
      setRequestingSkill(false);
    }
  }

  return (
    <div
      style={{
        background: "var(--bg-card)",
        border: "1px solid var(--border-subtle)",
        borderRadius: "var(--radius-xl)",
        padding: "20px 24px",
        marginBottom: "24px",
        boxShadow: "var(--shadow-sm)",
        maxWidth: "100%",
        boxSizing: "border-box"
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "16px"
        }}
      >
        {/* Left: Duty Status */}
        <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
          <div
            style={{
              width: "16px",
              height: "16px",
              borderRadius: "50%",
              background: board.online ? "var(--status-success)" : "var(--ink-400)",
              boxShadow: board.online ? "0 0 12px var(--status-success)" : "none"
            }}
          />
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
              <strong style={{ fontSize: "17px", color: "var(--ink-900)" }}>
                {board.online ? "On Duty · Ready for Dispatch" : "Off Duty · Shift Paused"}
              </strong>
              <Badge variant={board.online ? "live" : "neutral"}>
                {board.online ? "ONLINE" : "OFFLINE"}
              </Badge>
            </div>
            <div style={{ fontSize: "12.5px", color: "var(--ink-600)", marginTop: "2px" }}>
              {board.online
                ? "Live GPS presence active · Internal dispatch matching across Hyderabad"
                : "Shift is inactive. Go online to receive emergency and scheduled customer jobs."}
            </div>
          </div>
        </div>

        {/* Right: Actions */}
        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setSkillModalOpen(true)}
            icon={<Award size={14} />}
          >
            Qualifications ({approvedSkills.length})
          </Button>

          <Button
            variant={board.online ? "danger" : "lime"}
            size="md"
            disabled={busy || gpsLoading}
            loading={gpsLoading}
            onClick={handleToggleOnline}
            icon={<Power size={16} />}
          >
            {gpsLoading ? "Acquiring GPS…" : board.online ? "End Shift (Go Offline)" : "Go Online Now"}
          </Button>
        </div>
      </div>

      {/* GPS Permission Alert */}
      {gpsError && (
        <div
          role="alert"
          style={{
            marginTop: "16px",
            padding: "12px 16px",
            background: "var(--status-danger-bg)",
            border: "1px solid var(--status-danger-border)",
            borderRadius: "var(--radius-sm)",
            color: "var(--status-danger)",
            fontSize: "13px",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "10px"
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <AlertTriangle size={16} />
            <span>{gpsError}</span>
          </div>
          <button
            type="button"
            onClick={() => setGpsError(null)}
            style={{
              background: "transparent",
              border: "none",
              color: "var(--status-danger)",
              cursor: "pointer",
              fontWeight: 700,
              fontSize: "14px"
            }}
            aria-label="Dismiss location alert"
          >
            ✕
          </button>
        </div>
      )}

      {/* Qualifications ribbon */}
      <div
        style={{
          marginTop: "16px",
          paddingTop: "14px",
          borderTop: "1px solid var(--border-subtle)",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "10px",
          fontSize: "12.5px"
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
          <span style={{ color: "var(--ink-500)", fontWeight: 600 }}>Endorsed Capabilities:</span>
          {approvedSkills.length === 0 ? (
            <span style={{ color: "var(--status-warning)", fontWeight: 600 }}>No approved qualifications yet</span>
          ) : (
            approvedSkills.map(s => (
              <span
                key={s.id}
                style={{
                  background: "var(--brand-blue-subtle)",
                  border: "1px solid var(--brand-blue-border)",
                  padding: "3px 9px",
                  borderRadius: "var(--radius-pill)",
                  color: "var(--brand-blue)",
                  fontWeight: 600
                }}
              >
                {s.service} ({s.wheels}W{s.tube ? ", Tube" : ""})
              </span>
            ))
          )}
          {pendingSkills.map(ps => (
            <span
              key={ps.id}
              style={{
                background: "var(--status-warning-bg)",
                border: "1px solid var(--status-warning-border)",
                padding: "3px 9px",
                borderRadius: "var(--radius-pill)",
                color: "#92400E",
                fontWeight: 600
              }}
            >
              {ps.service} (Review Pending)
            </span>
          ))}
        </div>

        <small style={{ color: "var(--ink-500)", fontWeight: 500 }}>
          Certified Field Specialist · {board.user.name}
        </small>
      </div>

      {/* Qualification Request Modal */}
      <Modal
        isOpen={skillModalOpen}
        onClose={() => setSkillModalOpen(false)}
        title="Technician Qualifications & Endorsements"
        subtitle="Manage your certified skills and request operations review"
      >
        <div>
          <h4 style={{ margin: "0 0 10px", fontSize: "14.5px", color: "var(--ink-900)" }}>Approved Endorsements</h4>
          {approvedSkills.length === 0 ? (
            <p style={{ fontSize: "13px", color: "var(--ink-500)" }}>
              No approved qualifications. Submit a request below to get verified by operations.
            </p>
          ) : (
            <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", marginBottom: "18px" }}>
              {approvedSkills.map(s => (
                <div
                  key={s.id}
                  style={{
                    background: "var(--status-success-bg)",
                    border: "1px solid var(--status-success-border)",
                    borderRadius: "var(--radius-sm)",
                    padding: "6px 12px",
                    fontSize: "12.5px",
                    color: "var(--status-success)",
                    fontWeight: 600,
                    display: "flex",
                    alignItems: "center",
                    gap: "6px"
                  }}
                >
                  <CheckCircle2 size={14} />
                  <span>{s.service} ({s.wheels}-wheeler{s.tube ? ", Tube-type" : ""})</span>
                </div>
              ))}
            </div>
          )}

          <hr style={{ margin: "16px 0", border: "none", borderTop: "1px solid var(--border-subtle)" }} />

          <h4 style={{ margin: "0 0 12px", fontSize: "14.5px", color: "var(--ink-900)" }}>
            Request Additional Qualification
          </h4>

          <form onSubmit={handleSkillSubmit} style={{ display: "grid", gap: "12px" }}>
            <div className="form-group">
              <label className="form-label">Service Category</label>
              <select
                className="select"
                value={skillService}
                onChange={e => setSkillService(e.target.value)}
              >
                {board.services.map(s => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            {(skillService === "Puncture assistance" || skillService === "Vehicle repair") && (
              <div className="form-group">
                <label className="form-label">Vehicle Type</label>
                <select
                  className="select"
                  value={skillWheels}
                  onChange={e => setSkillWheels(Number(e.target.value))}
                >
                  <option value={2}>Two-wheeler (Motorcycle / Scooter)</option>
                  <option value={3}>Three-wheeler (Auto Rickshaw)</option>
                  <option value={4}>Four-wheeler (Car / SUV)</option>
                </select>
              </div>
            )}

            {skillService === "Puncture assistance" && (
              <label
                style={{
                  fontSize: "13px",
                  display: "flex",
                  alignItems: "center",
                  gap: "8px",
                  cursor: "pointer",
                  color: "var(--ink-800)"
                }}
              >
                <input
                  type="checkbox"
                  checked={skillTube}
                  onChange={e => setSkillTube(e.target.checked)}
                />
                <span>Equipped for tube-type puncture patches and replacement tubes</span>
              </label>
            )}

            <div style={{ display: "flex", gap: "10px", justifyContent: "flex-end", marginTop: "12px" }}>
              <Button variant="secondary" onClick={() => setSkillModalOpen(false)}>
                Cancel
              </Button>
              <Button variant="primary" type="submit" loading={requestingSkill}>
                Submit For Review
              </Button>
            </div>
          </form>
        </div>
      </Modal>
    </div>
  );
}
