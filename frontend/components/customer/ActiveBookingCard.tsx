"use client";

import { useState, useEffect } from "react";
import { Job, TrackingData } from "@/types";
import { StatusStepper } from "@/components/ui/StatusStepper";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { LeafletMap } from "@/components/common/LeafletMap";
import { CustomerQuoteReview } from "./CustomerQuoteReview";
import { PaymentPanel } from "./PaymentPanel";
import { InBookingChatModal } from "./InBookingChatModal";
import { DigitalReceiptModal } from "./DigitalReceiptModal";

interface ActiveBookingCardProps {
  job: Job;
  csrf: string;
  currentUserName?: string;
  onAction: (job: Job, action: string, extra?: Record<string, unknown>) => Promise<boolean>;
  onReload: () => Promise<void>;
  busy?: boolean;
  apiPrefix?: string;
}

export function ActiveBookingCard({
  job,
  csrf,
  currentUserName,
  onAction,
  onReload,
  busy = false,
  apiPrefix = "/api/v1/work"
}: ActiveBookingCardProps) {
  const [chatOpen, setChatOpen] = useState(false);
  const [receiptOpen, setReceiptOpen] = useState(false);
  const [tracking, setTracking] = useState<TrackingData | null>(null);
  const [trackError, setTrackError] = useState("");
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [photoError, setPhotoError] = useState("");

  // Live GPS tracking polling when ENROUTE
  useEffect(() => {
    if (job.state !== "ENROUTE") return;
    let active = true;
    const fetchTracking = async () => {
      try {
        const res = await fetch(`${apiPrefix}/bookings/${job.id}/tracking`, { cache: "no-store" });
        if (!res.ok) throw new Error();
        const data: TrackingData = await res.json();
        if (active) {
          setTracking(data);
          setTrackError("");
        }
      } catch {
        if (active) setTrackError("Live tracking temporarily unavailable.");
      }
    };
    void fetchTracking();
    const interval = setInterval(fetchTracking, 8000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [job.id, job.state, apiPrefix]);

  async function handlePhotoUpload(e: React.FormEvent) {
    e.preventDefault();
    if (!photoFile) return;
    if (photoFile.size > 2097152) {
      setPhotoError("Photo exceeds 2 MB limit.");
      return;
    }
    setUploadingPhoto(true);
    setPhotoError("");
    try {
      const fd = new FormData();
      fd.append("file", photoFile);
      const res = await fetch(`${apiPrefix}/bookings/${job.id}/photo`, {
        method: "POST",
        headers: { "X-CSRF-TOKEN": csrf },
        body: fd
      });
      if (!res.ok) throw new Error("Photo upload failed.");
      setPhotoFile(null);
      await onReload();
    } catch (e) {
      setPhotoError(e instanceof Error ? e.message : "Upload failed.");
    } finally {
      setUploadingPhoto(false);
    }
  }

  const isEnRoute = job.state === "ENROUTE";
  const techLat = tracking?.technicianLocation?.lat ?? tracking?.lat ?? null;
  const techLon = tracking?.technicianLocation?.lon ?? tracking?.lon ?? null;
  const destLat = tracking?.destination?.lat ?? tracking?.customerLat ?? job.lat ?? 17.385;
  const destLon = tracking?.destination?.lon ?? tracking?.customerLon ?? job.lon ?? 78.4867;
  const isStale = tracking?.technicianLocation
    ? !tracking.technicianLocation.fresh
    : (tracking?.stale ?? false);
  const recordedAt = tracking?.technicianLocation?.recordedAt ?? tracking?.recordedAt ?? null;
  const distKm =
    tracking?.distanceKm != null
      ? tracking.distanceKm
      : tracking?.distanceMeters != null
      ? Number((tracking.distanceMeters / 1000).toFixed(1))
      : null;
  const techName = tracking?.technicianName || job.technician_name || "Assigned technician";

  return (
    <article
      className="active-booking-card"
      style={{
        background: "#ffffff",
        border: "1px solid var(--color-border)",
        borderRadius: "12px",
        padding: "20px",
        marginBottom: "20px",
        boxShadow: "0 2px 8px rgba(0,0,0,0.04)"
      }}
    >
      {/* Header with Title & Chat */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          flexWrap: "wrap",
          gap: "10px",
          marginBottom: "16px"
        }}
      >
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "4px" }}>
            <h3 style={{ margin: 0, fontSize: "18px", color: "var(--color-primary-navy)" }}>
              {job.service}
            </h3>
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
              {job.state.replace("_", " ")}
            </Badge>
          </div>
          <div style={{ fontSize: "12px", color: "var(--color-text-secondary)" }}>
            Booking ID: <span style={{ fontFamily: "monospace" }}>{job.id.slice(0, 8)}…</span>
          </div>
        </div>

        <div style={{ display: "flex", gap: "8px" }}>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setChatOpen(true)}
            style={{ display: "flex", alignItems: "center", gap: "6px" }}
          >
            <span>💬</span> Message
          </Button>
        </div>
      </div>

      {/* Visual Status Stepper */}
      <div style={{ margin: "14px 0 20px" }}>
        <StatusStepper currentState={job.state} />
      </div>

      {/* Delay Alert Banner */}
      {job.delay_alerted && (
        <div
          style={{
            background: "#FEF2F2",
            border: "1px solid #FECACA",
            borderLeft: "5px solid #EF4444",
            borderRadius: "8px",
            padding: "14px",
            marginBottom: "16px"
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "6px" }}>
            <span style={{ fontSize: "18px" }}>⚠️</span>
            <strong style={{ color: "#991B1B", fontSize: "14px" }}>
              Technician Running Behind Schedule
            </strong>
          </div>
          <p style={{ fontSize: "13px", color: "#7F1D1D", margin: "0 0 12px", lineHeight: "1.4" }}>
            Your service is taking longer than expected to begin. Choose how you would like to
            proceed:
          </p>
          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
            <Button
              variant="secondary"
              size="sm"
              disabled={busy}
              onClick={() => void onAction(job, "wait")}
            >
              Wait for technician
            </Button>
            <Button
              variant="primary"
              size="sm"
              disabled={busy}
              onClick={() => void onAction(job, "replace")}
            >
              Find another technician
            </Button>
            <Button
              variant="danger"
              size="sm"
              disabled={busy}
              onClick={() => {
                const reason =
                  window.prompt("Reason for cancellation:", "Technician delayed") ||
                  "Technician delayed";
                void onAction(job, "cancel", { reason });
              }}
            >
              Cancel booking (Free)
            </Button>
          </div>
        </div>
      )}

      {/* Live Map En Route */}
      {isEnRoute && (
        <div
          style={{
            background: "var(--color-surface)",
            border: "1px solid var(--color-border)",
            borderRadius: "10px",
            padding: "14px",
            marginBottom: "16px"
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
            <div>
              <strong style={{ fontSize: "14px", color: "var(--color-primary-navy)" }}>
                Live GPS Arrival Tracking
              </strong>
              <div style={{ fontSize: "12px", color: "var(--color-text-secondary)" }}>
                Technician: <strong>{techName}</strong>
              </div>
            </div>
            <Badge variant={isStale ? "stale" : "live"}>
              {isStale ? "Signal weak / location stale" : "● Live GPS"}
            </Badge>
          </div>

          {trackError ? (
            <p style={{ fontSize: "12px", color: "#DC2626" }}>{trackError}</p>
          ) : (
            <>
              <div style={{ display: "flex", gap: "16px", marginBottom: "10px", fontSize: "13px" }}>
                {distKm != null && (
                  <div>
                    <span style={{ color: "var(--color-text-secondary)" }}>Distance: </span>
                    <strong>~{distKm} km</strong>
                  </div>
                )}
                <div>
                  <span style={{ color: "var(--color-text-secondary)" }}>ETA: </span>
                  <strong>
                    {tracking?.etaMinutes != null && tracking.etaMinutes >= 0
                      ? `~${tracking.etaMinutes} mins`
                      : tracking?.eta || "En route"}
                  </strong>
                </div>
              </div>

              <LeafletMap
                customerLat={destLat}
                customerLon={destLon}
                technicianLat={techLat}
                technicianLon={techLon}
                technicianName={techName}
                stale={isStale}
              />

              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginTop: "6px",
                  fontSize: "11px",
                  color: "var(--color-text-secondary)"
                }}
              >
                <span>
                  {recordedAt
                    ? `Last GPS ping: ${new Date(recordedAt).toLocaleTimeString()}`
                    : "Connecting to GPS..."}
                </span>
                <span>
                  <span style={{ color: isStale ? "#F2A34A" : "#10243A", fontWeight: "bold" }}>
                    🛵 Technician
                  </span>{" "}
                  &nbsp;|&nbsp;{" "}
                  <span style={{ color: "var(--color-primary-teal)", fontWeight: "bold" }}>
                    ⚑ Destination
                  </span>
                </span>
              </div>
            </>
          )}
        </div>
      )}

      {/* Quotation Review Banner */}
      {job.state === "QUOTED" && (
        <CustomerQuoteReview
          job={job}
          onApprove={() =>
            void onAction(job, "approve", { amount: job.quote, note: job.quote_note })
          }
          onDecline={() => void onAction(job, "decline_quote")}
          busy={busy}
          apiPrefix={apiPrefix}
        />
      )}

      {/* Booking Details Grid */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
          gap: "10px",
          fontSize: "13px",
          background: "var(--color-surface)",
          padding: "12px",
          borderRadius: "8px",
          marginBottom: "14px"
        }}
      >
        <div>
          <strong style={{ color: "var(--color-text-secondary)" }}>Problem Description:</strong>
          <div style={{ marginTop: "2px" }}>{job.issue}</div>
        </div>
        <div>
          <strong style={{ color: "var(--color-text-secondary)" }}>Address & Landmark:</strong>
          <div style={{ marginTop: "2px" }}>{job.address}</div>
        </div>
        {job.technician_name && job.state !== "OFFERED" && (
          <div>
            <strong style={{ color: "var(--color-text-secondary)" }}>Assigned Technician:</strong>
            <div style={{ marginTop: "2px" }}>{job.technician_name}</div>
          </div>
        )}
        {job.preferred && (
          <div>
            <strong style={{ color: "var(--color-text-secondary)" }}>Preferred Visit:</strong>
            <div style={{ marginTop: "2px" }}>{new Date(job.preferred).toLocaleString()}</div>
          </div>
        )}
        {job.inspection_fee != null && (
          <div>
            <strong style={{ color: "var(--color-text-secondary)" }}>Diagnostic Inspection:</strong>
            <div style={{ marginTop: "2px" }}>
              ₹{job.inspection_fee}{" "}
              {job.inspection_fee_waived ? (
                <span style={{ color: "#166534", fontWeight: 600 }}>
                  (Waived on repair approval)
                </span>
              ) : null}
            </div>
          </div>
        )}
      </div>

      {/* Photos */}
      {job.has_photo && (
        <div style={{ marginBottom: "14px" }}>
          <a
            href={`${apiPrefix}/bookings/${job.id}/photo`}
            target="_blank"
            rel="noreferrer"
            style={{
              fontSize: "12px",
              color: "var(--color-primary-teal)",
              textDecoration: "underline",
              display: "inline-flex",
              alignItems: "center",
              gap: "4px"
            }}
          >
            📷 View attached issue photo
          </a>
        </div>
      )}

      {["REQUESTED", "OFFERED", "ASSIGNED", "SCHEDULED", "ARRIVED"].includes(job.state) && (
        <details style={{ marginBottom: "14px", fontSize: "12px" }}>
          <summary style={{ cursor: "pointer", color: "var(--color-primary-teal)" }}>
            {job.has_photo ? "Replace photo" : "+ Attach a photo"}
          </summary>
          <form onSubmit={handlePhotoUpload} style={{ display: "flex", gap: "8px", marginTop: "8px", alignItems: "center" }}>
            <input
              type="file"
              accept="image/jpeg,image/png"
              onChange={e => setPhotoFile(e.target.files?.[0] || null)}
              required
              style={{ fontSize: "12px" }}
            />
            <Button size="sm" variant="secondary" disabled={uploadingPhoto || !photoFile} loading={uploadingPhoto}>
              Upload
            </Button>
          </form>
          {photoError && <p style={{ color: "#DC2626", margin: "4px 0" }}>{photoError}</p>}
        </details>
      )}

      {/* Payment Settlement Panel */}
      {((job.state === "COMPLETED" && !job.paid) ||
        (["ARRIVED", "QUOTED"].includes(job.state) &&
          job.inspection_fee &&
          !job.inspection_fee_waived &&
          !job.paid)) && (
        <PaymentPanel
          job={job}
          csrf={csrf}
          role="CUSTOMER"
          onPaymentSuccess={() => void onReload()}
          apiPrefix={apiPrefix}
        />
      )}

      {/* Paid / Provisional Receipt Badge & Action */}
      {job.paid ? (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: "8px",
            background: "#F0FDF4",
            border: "1px solid #DCFCE7",
            padding: "10px 14px",
            borderRadius: "8px",
            margin: "12px 0"
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
            <span style={{ color: "#166534", fontWeight: "bold" }}>✓ Verified Paid</span>
            <span style={{ fontSize: "12px", color: "#166534" }}>({job.payment_method || "Recorded"})</span>
          </div>
          <Button variant="secondary" size="sm" onClick={() => setReceiptOpen(true)}>
            🧾 View Digital Receipt
          </Button>
        </div>
      ) : job.payment_method ? (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: "8px",
            background: "#FFFBEB",
            border: "1px solid #FDE68A",
            padding: "10px 14px",
            borderRadius: "8px",
            margin: "12px 0"
          }}
        >
          <div style={{ fontSize: "12px", color: "#92400E" }}>
            <strong>Payment Pending Verification:</strong>{" "}
            {job.payment_method === "COMPANY_UPI"
              ? "UPI Reference submitted (Awaiting bank reconciliation)"
              : "Cash collected at location (Awaiting operations handover)"}
          </div>
          <Button variant="secondary" size="sm" onClick={() => setReceiptOpen(true)}>
            🧾 View Provisional Receipt
          </Button>
        </div>
      ) : null}

      {/* Footer Actions: Cancel request & Rating */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "10px",
          marginTop: "16px",
          paddingTop: "12px",
          borderTop: "1px solid var(--color-border)"
        }}
      >
        <div>
          {["SCHEDULED", "REQUESTED", "OFFERED", "ASSIGNED", "ENROUTE", "ARRIVED", "QUOTED"].includes(
            job.state
          ) && (
            <Button
              variant="ghost"
              size="sm"
              disabled={busy}
              onClick={() => {
                const reason = window.prompt("Reason for cancellation (optional):", "") || "";
                void onAction(job, "cancel", reason ? { reason } : {});
              }}
              style={{ color: "#991B1B" }}
            >
              Cancel request
            </Button>
          )}
        </div>

        {job.state === "COMPLETED" && (
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <span style={{ fontSize: "13px", fontWeight: 600 }}>Rate service:</span>
            <select
              disabled={busy || job.rating !== null}
              value={job.rating ?? ""}
              onChange={e => void onAction(job, "rate", { amount: +e.target.value })}
              style={{
                padding: "6px 10px",
                borderRadius: "6px",
                border: "1px solid var(--color-border)",
                fontSize: "13px"
              }}
            >
              <option value="">{job.rating !== null ? `Rated ${job.rating} ⭐` : "Select rating"}</option>
              <option value="5">⭐⭐⭐⭐⭐ 5 - Excellent</option>
              <option value="4">⭐⭐⭐⭐ 4 - Good</option>
              <option value="3">⭐⭐⭐ 3 - Average</option>
              <option value="2">⭐⭐ 2 - Poor</option>
              <option value="1">⭐ 1 - Terrible</option>
            </select>
          </div>
        )}
      </div>

      {/* Modals */}
      <InBookingChatModal
        jobId={job.id}
        csrf={csrf}
        currentUserName={currentUserName}
        isOpen={chatOpen}
        onClose={() => setChatOpen(false)}
        apiPrefix={apiPrefix}
      />

      <DigitalReceiptModal
        jobId={job.id}
        isOpen={receiptOpen}
        onClose={() => setReceiptOpen(false)}
        apiPrefix={apiPrefix}
      />
    </article>
  );
}
