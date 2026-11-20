"use client";

import { useState } from "react";
import { Job } from "@/types";
import { StatusStepper } from "@/components/ui/StatusStepper";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { ItemizedQuoteBuilder } from "./ItemizedQuoteBuilder";
import { TechnicianOfferCard } from "./TechnicianOfferCard";
import { InBookingChatModal } from "@/components/customer/InBookingChatModal";
import { DigitalReceiptModal } from "@/components/customer/DigitalReceiptModal";
import { PaymentPanel } from "@/components/customer/PaymentPanel";

interface TechnicianActiveJobProps {
  job: Job;
  csrf: string;
  currentUserName?: string;
  onAction: (job: Job, action: string, extra?: Record<string, unknown>) => Promise<boolean>;
  onReload: () => Promise<void>;
  busy?: boolean;
  apiPrefix?: string;
}

export function TechnicianActiveJob({
  job,
  csrf,
  currentUserName,
  onAction,
  onReload,
  busy = false,
  apiPrefix = "/api/v1/work"
}: TechnicianActiveJobProps) {
  const [chatOpen, setChatOpen] = useState(false);
  const [receiptOpen, setReceiptOpen] = useState(false);
  const [showQuoteBuilder, setShowQuoteBuilder] = useState(false);

  if (job.state === "OFFERED") {
    return (
      <TechnicianOfferCard
        job={job}
        onAccept={() => void onAction(job, "accept")}
        onDecline={() => void onAction(job, "decline")}
        busy={busy}
      />
    );
  }

  const isEnRoute = job.state === "ENROUTE";
  const isArrived = job.state === "ARRIVED";
  const isWorking = job.state === "WORKING";
  const isQuoted = job.state === "QUOTED";
  const isCompleted = job.state === "COMPLETED";

  return (
    <article
      style={{
        background: "#ffffff",
        border: "1px solid var(--color-border)",
        borderRadius: "12px",
        padding: "20px",
        marginBottom: "20px",
        boxShadow: "0 2px 8px rgba(0,0,0,0.04)"
      }}
    >
      {/* Header */}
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
                isCompleted
                  ? "verified"
                  : isEnRoute
                  ? "live"
                  : job.state === "CANCELLED"
                  ? "danger"
                  : "pending"
              }
            >
              {job.state.replace("_", " ")}
            </Badge>
          </div>
          <div style={{ fontSize: "12px", color: "var(--color-text-secondary)" }}>
            Job ID: <span style={{ fontFamily: "monospace" }}>{job.id.slice(0, 8)}…</span>
          </div>
        </div>

        <div style={{ display: "flex", gap: "8px" }}>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setChatOpen(true)}
            style={{ display: "flex", alignItems: "center", gap: "6px" }}
          >
            <span>💬</span> Chat with Customer
          </Button>
        </div>
      </div>

      {/* Status Stepper */}
      <div style={{ margin: "14px 0 20px" }}>
        <StatusStepper currentState={job.state} />
      </div>

      {/* Customer Location & Problem Box */}
      <div
        style={{
          background: "var(--color-surface)",
          border: "1px solid var(--color-border)",
          borderRadius: "8px",
          padding: "14px",
          marginBottom: "16px",
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
          gap: "12px",
          fontSize: "13px"
        }}
      >
        <div>
          <strong style={{ color: "var(--color-text-secondary)" }}>Customer Destination:</strong>
          <div style={{ marginTop: "2px", fontWeight: 500 }}>{job.address}</div>
          <small style={{ color: "var(--color-text-secondary)" }}>
            Coordinates: {job.lat.toFixed(4)}, {job.lon.toFixed(4)}
          </small>
        </div>

        <div>
          <strong style={{ color: "var(--color-text-secondary)" }}>Issue Details:</strong>
          <div style={{ marginTop: "2px" }}>{job.issue}</div>
        </div>

        {job.inspection_fee != null && (
          <div>
            <strong style={{ color: "var(--color-text-secondary)" }}>Inspection Fee:</strong>
            <div style={{ marginTop: "2px", fontWeight: 600, color: "var(--color-primary-teal)" }}>
              ₹{job.inspection_fee}{" "}
              {job.inspection_fee_waived ? "(Credit applied if quote approved)" : ""}
            </div>
          </div>
        )}

        {job.has_photo && (
          <div>
            <strong style={{ color: "var(--color-text-secondary)" }}>Customer Photo:</strong>
            <div style={{ marginTop: "2px" }}>
              <a
                href={`${apiPrefix}/bookings/${job.id}/photo`}
                target="_blank"
                rel="noreferrer"
                style={{ color: "var(--color-primary-teal)", textDecoration: "underline" }}
              >
                📷 View attached photo
              </a>
            </div>
          </div>
        )}
      </div>

      {/* Stage Actions */}
      <div
        style={{
          background: "#F8FAFC",
          border: "1px solid #E2E8F0",
          borderRadius: "10px",
          padding: "14px",
          marginBottom: "16px"
        }}
      >
        <div style={{ fontSize: "12px", color: "var(--color-text-secondary)", marginBottom: "8px" }}>
          <strong>Field Operations Action Required:</strong>
        </div>

        <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
          {["SCHEDULED", "ASSIGNED"].includes(job.state) && (
            <>
              <Button
                variant="primary"
                disabled={busy}
                loading={busy}
                onClick={() => void onAction(job, "enroute")}
                style={{ flex: 1, minWidth: "150px" }}
              >
                🛵 Start Journey (On the Way)
              </Button>
              <Button
                variant="secondary"
                disabled={busy}
                onClick={() => void onAction(job, "arrive")}
                style={{ flex: 1, minWidth: "150px" }}
              >
                Arrive at Location
              </Button>
            </>
          )}

          {isEnRoute && (
            <>
              <div
                style={{
                  width: "100%",
                  background: "#E6F4F5",
                  border: "1px solid #B2E3E5",
                  padding: "8px 12px",
                  borderRadius: "6px",
                  fontSize: "12px",
                  color: "var(--color-primary-teal)",
                  display: "flex",
                  alignItems: "center",
                  gap: "6px",
                  marginBottom: "8px"
                }}
              >
                <span>📡</span> Live high-accuracy GPS coordinates are streaming to customer every 20 seconds.
              </div>
              <Button
                variant="primary"
                fullWidth
                disabled={busy}
                loading={busy}
                onClick={() => void onAction(job, "arrive")}
              >
                ✓ Mark Arrived at Customer Location
              </Button>
            </>
          )}

          {isArrived && (
            <div style={{ display: "flex", gap: "10px", width: "100%", flexWrap: "wrap" }}>
              <Button
                variant="amber"
                onClick={() => setShowQuoteBuilder(prev => !prev)}
                style={{ flex: 1, minWidth: "160px" }}
              >
                {showQuoteBuilder ? "Hide Quotation Builder" : "📋 Create / Edit Quotation"}
              </Button>
              <Button
                variant="primary"
                disabled={busy}
                onClick={() => void onAction(job, "complete")}
                style={{ flex: 1, minWidth: "160px" }}
              >
                Start Service / Complete
              </Button>
            </div>
          )}

          {isQuoted && (
            <div style={{ width: "100%" }}>
              <div
                style={{
                  background: "#FFFBEB",
                  border: "1px solid #FDE68A",
                  padding: "10px 14px",
                  borderRadius: "8px",
                  marginBottom: "10px",
                  fontSize: "13px",
                  color: "#92400E"
                }}
              >
                <strong>Quotation Submitted (₹{job.quote}):</strong> Awaiting customer review and
                in-app approval.
              </div>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setShowQuoteBuilder(prev => !prev)}
              >
                {showQuoteBuilder ? "Hide Quotation Details" : "Edit Quotation"}
              </Button>
            </div>
          )}

          {isWorking && (
            <div style={{ display: "flex", gap: "10px", width: "100%", flexWrap: "wrap" }}>
              <Button
                variant="primary"
                disabled={busy}
                loading={busy}
                onClick={() => void onAction(job, "complete")}
                style={{ flex: 1, minWidth: "180px", fontWeight: "bold" }}
              >
                ✓ Mark Repair Work Completed
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowQuoteBuilder(prev => !prev)}
              >
                Quotation Scope
              </Button>
            </div>
          )}
        </div>
      </div>

      {/* Itemized Quotation Builder Accordion */}
      {(showQuoteBuilder || (["ARRIVED", "QUOTED", "WORKING"].includes(job.state) && showQuoteBuilder)) && (
        <ItemizedQuoteBuilder
          job={job}
          onQuoteSubmit={async (items, notes) => {
            const total = items.reduce((s, it) => s + it.totalPrice, 0);
            await onAction(job, "quote", { amount: total, note: notes, items });
            setShowQuoteBuilder(false);
          }}
          busy={busy}
          apiPrefix={apiPrefix}
        />
      )}

      {/* Cash Collection & Settlement */}
      {((isCompleted && !job.paid) ||
        (isArrived && job.inspection_fee && !job.inspection_fee_waived && !job.paid)) && (
        <PaymentPanel
          job={job}
          csrf={csrf}
          role="TECHNICIAN"
          onPaymentSuccess={() => void onReload()}
          apiPrefix={apiPrefix}
        />
      )}

      {/* Paid / Handover Status */}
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
          <div>
            <span style={{ color: "#166534", fontWeight: "bold" }}>✓ Customer Payment Settled</span>
            <div style={{ fontSize: "12px", color: "#166534" }}>
              Method: {job.payment_method || "Recorded"} · Receipt verified
            </div>
          </div>
          <Button variant="secondary" size="sm" onClick={() => setReceiptOpen(true)}>
            🧾 View Customer Receipt
          </Button>
        </div>
      ) : job.payment_method === "CASH" ? (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: "8px",
            background: "#E0F2FE",
            border: "1px solid #BAE6FD",
            padding: "10px 14px",
            borderRadius: "8px",
            margin: "12px 0"
          }}
        >
          <div>
            <strong style={{ color: "#0369A1" }}>💵 Cash Collected in Hand</strong>
            <div style={{ fontSize: "12px", color: "#0284C7" }}>
              Customer invoice settled. Hand over collected cash to Fixmate operations for reconciliation.
            </div>
          </div>
          <Button variant="secondary" size="sm" onClick={() => setReceiptOpen(true)}>
            🧾 View Receipt
          </Button>
        </div>
      ) : null}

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
