"use client";

import { useState } from "react";
import { Board } from "@/types";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";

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
          "You have active assigned or en-route bookings. Going offline will not cancel your current commitments. Are you sure?"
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
            msg = "Location permission denied. GPS access is required to receive nearby dispatches. Please enable location permissions in your browser.";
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
        background: "var(--color-primary-navy, #10243a)",
        color: "#ffffff",
        borderRadius: "12px",
        padding: "16px 20px",
        marginBottom: "20px",
        boxShadow: "0 4px 12px rgba(16, 36, 58, 0.15)",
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
          gap: "12px"
        }}
      >
        {/* Left: Duty Status */}
        <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
          <div
            style={{
              width: "14px",
              height: "14px",
              borderRadius: "50%",
              background: board.online ? "#22C55E" : "#94A3B8",
              boxShadow: board.online ? "0 0 10px #22C55E" : "none"
            }}
          />
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <strong style={{ fontSize: "16px" }}>
                {board.online ? "On Duty · Ready for Dispatch" : "Off Duty · Shift Paused"}
              </strong>
              <Badge variant={board.online ? "live" : "neutral"}>
                {board.online ? "ONLINE" : "OFFLINE"}
              </Badge>
            </div>
            <div style={{ fontSize: "12px", color: "#94A3B8", marginTop: "2px" }}>
              {board.online
                ? "Live GPS heartbeat active · Receiving requests within Hyderabad operational zone"
                : "Shift is inactive. Go online to receive customer job dispatches."}
            </div>
          </div>
        </div>

        {/* Right: Actions */}
        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setSkillModalOpen(true)}
            style={{
              borderColor: "rgba(255,255,255,0.3)",
              color: "#ffffff"
            }}
          >
            🎓 Qualifications ({approvedSkills.length})
          </Button>

          <Button
            variant={board.online ? "danger" : "amber"}
            size="sm"
            disabled={busy || gpsLoading}
            loading={gpsLoading}
            onClick={handleToggleOnline}
          >
            {gpsLoading ? "Detecting GPS…" : board.online ? "Go Offline" : "Go Online Now"}
          </Button>
        </div>
      </div>

      {/* GPS Permission / Geolocation Error Alert */}
      {gpsError && (
        <div
          role="alert"
          style={{
            marginTop: "12px",
            padding: "10px 14px",
            background: "rgba(220, 38, 38, 0.2)",
            border: "1px solid #DC2626",
            borderRadius: "8px",
            color: "#FEE2E2",
            fontSize: "12px",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "10px"
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <span style={{ fontSize: "16px" }}>⚠️</span>
            <span>{gpsError}</span>
          </div>
          <button
            type="button"
            onClick={() => setGpsError(null)}
            style={{
              background: "transparent",
              border: "none",
              color: "#FCA5A5",
              cursor: "pointer",
              fontWeight: "bold",
              fontSize: "14px",
              padding: "2px 6px"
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
          marginTop: "14px",
          paddingTop: "12px",
          borderTop: "1px solid rgba(255,255,255,0.12)",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "8px",
          fontSize: "12px"
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
          <span style={{ color: "#94A3B8" }}>Approved Skills:</span>
          {approvedSkills.length === 0 ? (
            <span style={{ color: "#F2A34A" }}>No approved qualifications yet</span>
          ) : (
            approvedSkills.map(s => (
              <span
                key={s.id}
                style={{
                  background: "rgba(20, 125, 131, 0.4)",
                  padding: "2px 8px",
                  borderRadius: "4px",
                  color: "#5EEAD4"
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
                background: "rgba(242, 163, 74, 0.2)",
                padding: "2px 8px",
                borderRadius: "4px",
                color: "#FDE68A"
              }}
            >
              ⏳ {ps.service} (Under review)
            </span>
          ))}
        </div>

        <small style={{ color: "#94A3B8" }}>
          Fixmate Certified Field Specialist · {board.user.name}
        </small>
      </div>

      {/* Qualification Request Modal */}
      <Modal
        isOpen={skillModalOpen}
        onClose={() => setSkillModalOpen(false)}
        title="Technician Qualifications"
        subtitle="Manage your skill endorsements and request new service capabilities"
      >
        <div>
          <h4 style={{ margin: "0 0 8px", fontSize: "14px" }}>Approved Qualifications</h4>
          {approvedSkills.length === 0 ? (
            <p style={{ fontSize: "13px", color: "var(--color-text-secondary)" }}>
              No approved qualifications. Submit a request below to get verified by operations.
            </p>
          ) : (
            <div style={{ display: "flex", gap: "6px", flexWrap: "wrap", marginBottom: "16px" }}>
              {approvedSkills.map(s => (
                <div
                  key={s.id}
                  style={{
                    background: "#F0FDF4",
                    border: "1px solid #DCFCE7",
                    borderRadius: "6px",
                    padding: "6px 10px",
                    fontSize: "12px",
                    color: "#166534"
                  }}
                >
                  ✓ {s.service} ({s.wheels}-wheeler{s.tube ? ", Tube-type" : ""})
                </div>
              ))}
            </div>
          )}

          <hr style={{ margin: "16px 0", border: "none", borderTop: "1px solid var(--color-border)" }} />

          <h4 style={{ margin: "0 0 10px", fontSize: "14px" }}>Request Additional Qualification</h4>
          <form onSubmit={handleSkillSubmit} style={{ display: "grid", gap: "10px" }}>
            <label style={{ fontSize: "13px" }}>
              Service Category
              <select
                value={skillService}
                onChange={e => setSkillService(e.target.value)}
                style={{
                  width: "100%",
                  padding: "8px",
                  borderRadius: "6px",
                  border: "1px solid var(--color-border)",
                  marginTop: "4px"
                }}
              >
                {board.services.map(s => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </label>

            {(skillService === "Puncture assistance" || skillService === "Vehicle repair") && (
              <label style={{ fontSize: "13px" }}>
                Vehicle Type
                <select
                  value={skillWheels}
                  onChange={e => setSkillWheels(Number(e.target.value))}
                  style={{
                    width: "100%",
                    padding: "8px",
                    borderRadius: "6px",
                    border: "1px solid var(--color-border)",
                    marginTop: "4px"
                  }}
                >
                  <option value={2}>Two-wheeler (Motorcycle/Scooter)</option>
                  <option value={3}>Three-wheeler (Auto Rickshaw)</option>
                  <option value={4}>Four-wheeler (Car/SUV)</option>
                </select>
              </label>
            )}

            {skillService === "Puncture assistance" && (
              <label
                style={{
                  fontSize: "13px",
                  display: "flex",
                  alignItems: "center",
                  gap: "6px",
                  cursor: "pointer"
                }}
              >
                <input
                  type="checkbox"
                  checked={skillTube}
                  onChange={e => setSkillTube(e.target.checked)}
                />
                Equipped for tube-type repairs and replacement tubes
              </label>
            )}

            <div style={{ display: "flex", gap: "10px", justifyContent: "flex-end", marginTop: "10px" }}>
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
