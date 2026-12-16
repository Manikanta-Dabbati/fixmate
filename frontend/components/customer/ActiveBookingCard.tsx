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
import {
  MessageSquare,
  AlertTriangle,
  CheckCircle2,
  Camera,
  Receipt,
  XCircle
} from "lucide-react";

interface ActiveBookingCardProps {
  job: Job;
  csrf: string;
  currentUserName?: string;
  onAction: (job: Job, action: string, extra?: Record<string, unknown>) => Promise<boolean>;
  onReload: () => Promise<void>;
  busy?: boolean;
  apiPrefix?: string;
  initialReceiptOpen?: boolean;
}

export function ActiveBookingCard({
  job,
  csrf,
  currentUserName,
  onAction,
  onReload,
  busy = false,
  apiPrefix = "/api/v1/work",
  initialReceiptOpen = false
}: ActiveBookingCardProps) {
  const [chatOpen, setChatOpen] = useState(false);
  const [receiptOverride, setReceiptOverride] = useState<boolean | null>(null);
  const receiptOpen = receiptOverride !== null ? receiptOverride : Boolean(initialReceiptOpen);

  const isSyntheticDemo = job.id.startsWith("fm-demo");
  const [tracking, setTracking] = useState<TrackingData | null>(() => {
    if (job.state === "ENROUTE" && isSyntheticDemo) {
      return {
        state: "ENROUTE",
        trackingActive: true,
        destination: { lat: 17.4504, lon: 78.3808 },
        technicianLocation: { lat: 17.442, lon: 78.374, fresh: true, recordedAt: "2026-11-21T18:30:00Z" },
        distanceKm: 1.2,
        durationMinutes: 6,
        technicianName: job.technician_name || "Ramesh Kumar"
      };
    }
    return null;
  });
  const [trackError, setTrackError] = useState("");
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [photoError, setPhotoError] = useState("");

  // Live GPS tracking polling when ENROUTE
  useEffect(() => {
    if (job.state !== "ENROUTE" || isSyntheticDemo) return;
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
        if (active) setTrackError("Live tracking signal calibrating…");
      }
    };
    void fetchTracking();
    const interval = setInterval(fetchTracking, 8000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [job.id, job.state, apiPrefix, isSyntheticDemo]);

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
  const isCompleted = job.state === "COMPLETED";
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
      className="card"
      style={{
        padding: "24px",
        marginBottom: "24px",
        border: "1px solid var(--border-subtle)",
        borderRadius: "var(--radius-lg)"
      }}
    >
      {/* Header with Title & Chat */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          flexWrap: "wrap",
          gap: "12px",
          marginBottom: "18px"
        }}
      >
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "4px" }}>
            <h3 style={{ margin: 0, fontSize: "19px", fontWeight: 700, color: "var(--ink-900)" }}>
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
          <div style={{ fontSize: "12.5px", color: "var(--ink-500)" }}>
            Booking ID: <span style={{ fontFamily: "var(--font-mono)", color: "var(--ink-700)" }}>{job.id}</span>
          </div>
        </div>

        <div style={{ display: "flex", gap: "8px" }}>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setChatOpen(true)}
            icon={<MessageSquare size={14} />}
          >
            Chat with Specialist
          </Button>
        </div>
      </div>

      {/* Visual Status Stepper */}
      <div style={{ margin: "16px 0 24px" }}>
        <StatusStepper currentState={job.state} />
      </div>

      {/* Delay Alert Banner */}
      {job.delay_alerted && (
        <div
          style={{
            background: "var(--status-danger-bg)",
            border: "1px solid var(--status-danger-border)",
            borderLeft: "4px solid var(--status-danger)",
            borderRadius: "var(--radius-sm)",
            padding: "16px",
            marginBottom: "20px"
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "6px" }}>
            <AlertTriangle size={18} style={{ color: "var(--status-danger)" }} />
            <strong style={{ color: "#991B1B", fontSize: "14.5px" }}>
              Technician Running Behind Schedule
            </strong>
          </div>
          <p style={{ fontSize: "13.5px", color: "#7F1D1D", margin: "0 0 14px", lineHeight: "1.45" }}>
            Your service specialist is experiencing traffic delays in Hyderabad. You have full control over how you want to proceed:
          </p>
          <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
            <Button
              variant="secondary"
              size="sm"
              disabled={busy}
              onClick={() => void onAction(job, "wait")}
            >
              Wait for Specialist
            </Button>
            <Button
              variant="primary"
              size="sm"
              disabled={busy}
              onClick={() => void onAction(job, "replace")}
            >
              Reassign Nearest Specialist
            </Button>
            <Button
              variant="danger"
              size="sm"
              disabled={busy}
              onClick={() => {
                const reason = window.prompt("Reason for cancellation:", "Technician delayed") || "Technician delayed";
                void onAction(job, "cancel", { reason });
              }}
            >
              Cancel Free of Charge
            </Button>
          </div>
        </div>
      )}

      {/* Live Map En Route */}
      {isEnRoute && (
        <div
          style={{
            background: "var(--bg-subtle)",
            border: "1px solid var(--border-subtle)",
            borderRadius: "var(--radius-md)",
            padding: "16px",
            marginBottom: "20px"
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
            <div>
              <strong style={{ fontSize: "14.5px", color: "var(--ink-900)" }}>
                Live GPS Arrival Tracking
              </strong>
              <div style={{ fontSize: "12.5px", color: "var(--ink-600)" }}>
                Specialist: <strong>{techName}</strong>
              </div>
            </div>
            <Badge variant={isStale ? "stale" : "live"}>
              {isStale ? "Signal weak / location stale" : "Live GPS Active"}
            </Badge>
          </div>

          {trackError ? (
            <p style={{ fontSize: "12.5px", color: "var(--status-danger)" }}>{trackError}</p>
          ) : (
            <>
              <div style={{ display: "flex", gap: "20px", marginBottom: "12px", fontSize: "13.5px" }}>
                {distKm != null && (
                  <div>
                    <span style={{ color: "var(--ink-500)" }}>Distance: </span>
                    <strong style={{ color: "var(--ink-900)" }}>~{distKm} km</strong>
                  </div>
                )}
                <div>
                  <span style={{ color: "var(--ink-500)" }}>Estimated Arrival: </span>
                  <strong style={{ color: "var(--brand-blue)" }}>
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
                  marginTop: "8px",
                  fontSize: "11.5px",
                  color: "var(--ink-500)"
                }}
              >
                <span suppressHydrationWarning>
                  {recordedAt
                    ? `Last GPS ping: ${new Date(recordedAt).toLocaleTimeString()}`
                    : "Connecting to GPS..."}
                </span>
                <span>
                  <span style={{ color: "var(--brand-blue)", fontWeight: 700 }}>
                    ● Technician
                  </span>{" "}
                  &nbsp;|&nbsp;{" "}
                  <span style={{ color: "var(--ink-900)", fontWeight: 700 }}>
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
          gap: "14px",
          fontSize: "13.5px",
          background: "var(--bg-subtle)",
          padding: "16px",
          borderRadius: "var(--radius-md)",
          border: "1px solid var(--border-subtle)",
          marginBottom: "18px"
        }}
      >
        <div>
          <span style={{ color: "var(--ink-500)", display: "block", fontSize: "12px", marginBottom: "2px" }}>
            Problem Description
          </span>
          <div style={{ color: "var(--ink-900)", fontWeight: 500 }}>{job.issue}</div>
        </div>

        <div>
          <span style={{ color: "var(--ink-500)", display: "block", fontSize: "12px", marginBottom: "2px" }}>
            Service Address & Landmark
          </span>
          <div style={{ color: "var(--ink-900)", fontWeight: 500 }}>{job.address}</div>
        </div>

        {job.technician_name && job.state !== "OFFERED" && (
          <div>
            <span style={{ color: "var(--ink-500)", display: "block", fontSize: "12px", marginBottom: "2px" }}>
              Assigned Specialist
            </span>
            <div style={{ color: "var(--ink-900)", fontWeight: 600 }}>{job.technician_name}</div>
          </div>
        )}

        {job.preferred && (
          <div>
            <span style={{ color: "var(--ink-500)", display: "block", fontSize: "12px", marginBottom: "2px" }}>
              Preferred Appointment
            </span>
            <div suppressHydrationWarning style={{ color: "var(--ink-900)", fontWeight: 500 }}>{new Date(job.preferred).toLocaleString()}</div>
          </div>
        )}

        {job.inspection_fee != null && (
          <div>
            <span style={{ color: "var(--ink-500)", display: "block", fontSize: "12px", marginBottom: "2px" }}>
              Diagnostic Inspection Fee
            </span>
            <div style={{ color: "var(--ink-900)", fontWeight: 600 }}>
              ₹{job.inspection_fee}{" "}
              {job.inspection_fee_waived ? (
                <span style={{ color: "var(--status-success)", fontWeight: 600 }}>
                  (Credited toward repair bill)
                </span>
              ) : null}
            </div>
          </div>
        )}
      </div>

      {/* Issue Photo Attachment */}
      {job.has_photo && (
        <div style={{ marginBottom: "16px" }}>
          <a
            href={`${apiPrefix}/bookings/${job.id}/photo`}
            target="_blank"
            rel="noreferrer"
            style={{
              fontSize: "13px",
              color: "var(--brand-blue)",
              fontWeight: 600,
              display: "inline-flex",
              alignItems: "center",
              gap: "6px"
            }}
          >
            <Camera size={15} />
            <span>View Attached Diagnostic Photo</span>
          </a>
        </div>
      )}

      {["REQUESTED", "OFFERED", "ASSIGNED", "SCHEDULED", "ARRIVED"].includes(job.state) && (
        <details style={{ marginBottom: "18px", fontSize: "13px" }}>
          <summary style={{ cursor: "pointer", color: "var(--brand-blue)", fontWeight: 600 }}>
            {job.has_photo ? "Replace diagnostic photo" : "+ Attach an issue photo"}
          </summary>
          <form onSubmit={handlePhotoUpload} style={{ display: "flex", gap: "10px", marginTop: "10px", alignItems: "center", flexWrap: "wrap" }}>
            <input
              type="file"
              accept="image/jpeg,image/png"
              onChange={e => setPhotoFile(e.target.files?.[0] || null)}
              required
              style={{ fontSize: "12.5px" }}
            />
            <Button size="sm" variant="secondary" disabled={uploadingPhoto || !photoFile} loading={uploadingPhoto}>
              Upload Photo
            </Button>
          </form>
          {photoError && <p style={{ color: "var(--status-danger)", margin: "4px 0", fontSize: "12px" }}>{photoError}</p>}
        </details>
      )}

      {/* Payment Settlement Panel */}
      {((job.state === "COMPLETED" && !job.paid && job.payment_status !== "COLLECTED_BY_TECHNICIAN") ||
        (["ARRIVED", "QUOTED"].includes(job.state) &&
          job.inspection_fee &&
          !job.inspection_fee_waived &&
          !job.paid &&
          job.payment_status !== "COLLECTED_BY_TECHNICIAN")) && (
        <PaymentPanel
          job={job}
          csrf={csrf}
          role="CUSTOMER"
          onPaymentSuccess={() => void onReload()}
          apiPrefix={apiPrefix}
        />
      )}

      {/* Paid / Cash Collected / Provisional Receipt Badge & Action */}
      {isCompleted && (job.paid || job.payment_status === "COLLECTED_BY_TECHNICIAN") ? (() => {
        const isCashHandoverPending =
          (job.payment_method === "CASH" || job.payment_status === "COLLECTED_BY_TECHNICIAN") &&
          job.company_handover_status !== "VERIFIED";

        return (
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              flexWrap: "wrap",
              gap: "10px",
              background: "var(--status-success-bg)",
              border: "1px solid var(--status-success-border)",
              padding: "12px 16px",
              borderRadius: "var(--radius-sm)",
              margin: "16px 0"
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <CheckCircle2 size={18} style={{ color: "var(--status-success)" }} />
              <div>
                <strong style={{ color: "#166534" }}>
                  {isCashHandoverPending
                    ? "Customer Payment Received — Balance ₹0"
                    : "Payment Verified & Settled"}
                </strong>
                <div style={{ fontSize: "12px", color: "#166534" }}>
                  {isCashHandoverPending
                    ? "Cash handed to technician on site · Company deposit pending at shift end"
                    : `Method: ${job.payment_method || "Recorded"}`}
                </div>
              </div>
            </div>
            <Button variant="secondary" size="sm" onClick={() => setReceiptOverride(true)} icon={<Receipt size={14} />}>
              View Digital Receipt
            </Button>
          </div>
        );
      })() : isCompleted && job.payment_method ? (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: "10px",
            background: "var(--status-warning-bg)",
            border: "1px solid var(--status-warning-border)",
            padding: "12px 16px",
            borderRadius: "var(--radius-sm)",
            margin: "16px 0"
          }}
        >
          <div style={{ fontSize: "13px", color: "#92400E" }}>
            <strong>Payment Pending Operational Handover:</strong>{" "}
            {job.payment_method === "COMPANY_UPI"
              ? "UPI Reference submitted (Awaiting operations bank verification)"
              : "Cash handed to technician (Customer balance is ₹0; technician handover pending)"}
          </div>
          <Button variant="secondary" size="sm" onClick={() => setReceiptOverride(true)} icon={<Receipt size={14} />}>
            View Provisional Receipt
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
          gap: "12px",
          marginTop: "20px",
          paddingTop: "16px",
          borderTop: "1px solid var(--border-subtle)"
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
              style={{ color: "var(--status-danger)" }}
              icon={<XCircle size={14} />}
            >
              Cancel Service Request
            </Button>
          )}
        </div>

        {job.state === "COMPLETED" && (
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <span style={{ fontSize: "13px", fontWeight: 600, color: "var(--ink-800)" }}>Rate Service:</span>
            <select
              disabled={busy || job.rating !== null}
              value={job.rating ?? ""}
              onChange={e => void onAction(job, "rate", { amount: +e.target.value })}
              className="select"
              style={{ padding: "6px 12px", fontSize: "13px", minHeight: "36px" }}
            >
              <option value="">{job.rating !== null ? `Rated ${job.rating} / 5 Stars` : "Select rating score"}</option>
              <option value="5">5 - Excellent Service</option>
              <option value="4">4 - Very Good</option>
              <option value="3">3 - Satisfactory</option>
              <option value="2">2 - Below Expectations</option>
              <option value="1">1 - Unsatisfactory</option>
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
        onClose={() => setReceiptOverride(false)}
        apiPrefix={apiPrefix}
      />
    </article>
  );
}
