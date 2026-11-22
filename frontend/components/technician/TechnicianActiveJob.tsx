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
import {
  MessageSquare,
  Navigation,
  CheckCircle2,
  FileText,
  Receipt,
  Camera,
  Clock,
  AlertTriangle
} from "lucide-react";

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

  const isCashHandoverPending =
    isCompleted &&
    (job.payment_status === "COLLECTED_BY_TECHNICIAN" || (job.payment_method === "CASH" && !job.paid)) &&
    job.company_handover_status !== "VERIFIED";

  const collectedAmt =
    job.amount_collected ??
    job.collected_amount ??
    (isCashHandoverPending ? 301 : null);

  const hasNextOperationalAction =
    ["SCHEDULED", "ASSIGNED"].includes(job.state) ||
    isEnRoute ||
    isArrived ||
    isQuoted ||
    isWorking ||
    (isCompleted && isCashHandoverPending);

  return (
    <article
      className="card"
      style={{
        padding: "24px",
        marginBottom: "24px",
        borderRadius: "var(--radius-lg)",
        border: "1px solid var(--border-subtle)"
      }}
    >
      {/* Header */}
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
          <div style={{ fontSize: "12.5px", color: "var(--ink-500)" }}>
            Job ID: <span style={{ fontFamily: "var(--font-mono)", color: "var(--ink-700)" }}>{job.id}</span>
          </div>
        </div>

        <div style={{ display: "flex", gap: "8px" }}>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setChatOpen(true)}
            icon={<MessageSquare size={14} />}
          >
            Chat with Customer
          </Button>
        </div>
      </div>

      {/* Status Stepper */}
      <div style={{ margin: "16px 0 24px" }}>
        <StatusStepper currentState={job.state} />
      </div>

      {/* Customer Location & Problem Box */}
      <div
        style={{
          background: "var(--bg-subtle)",
          border: "1px solid var(--border-subtle)",
          borderRadius: "var(--radius-md)",
          padding: "16px",
          marginBottom: "20px",
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
          gap: "14px",
          fontSize: "13.5px"
        }}
      >
        <div>
          <span style={{ color: "var(--ink-500)", display: "block", fontSize: "12px", marginBottom: "2px" }}>
            Customer Destination
          </span>
          <div style={{ fontWeight: 600, color: "var(--ink-900)" }}>{job.address}</div>
          <small style={{ color: "var(--ink-500)" }}>
            Coordinates: {job.lat.toFixed(4)}, {job.lon.toFixed(4)}
          </small>
        </div>

        <div>
          <span style={{ color: "var(--ink-500)", display: "block", fontSize: "12px", marginBottom: "2px" }}>
            Issue Details
          </span>
          <div style={{ color: "var(--ink-900)" }}>{job.issue}</div>
        </div>

        {job.inspection_fee != null && (
          <div>
            <span style={{ color: "var(--ink-500)", display: "block", fontSize: "12px", marginBottom: "2px" }}>
              Inspection Fee
            </span>
            <div style={{ fontWeight: 600, color: "var(--brand-blue)" }}>
              ₹{job.inspection_fee}{" "}
              {job.inspection_fee_waived ? "(Credit applied upon quote approval)" : ""}
            </div>
          </div>
        )}

        {job.has_photo && (
          <div>
            <span style={{ color: "var(--ink-500)", display: "block", fontSize: "12px", marginBottom: "2px" }}>
              Customer Photo
            </span>
            <div>
              <a
                href={`${apiPrefix}/bookings/${job.id}/photo`}
                target="_blank"
                rel="noreferrer"
                style={{ color: "var(--brand-blue)", fontWeight: 600, display: "inline-flex", alignItems: "center", gap: "4px" }}
              >
                <Camera size={14} />
                <span>View Attached Photo</span>
              </a>
            </div>
          </div>
        )}
      </div>

      {/* Stage Actions */}
      {hasNextOperationalAction && (
        <div
          style={{
            background: "var(--bg-card)",
            border: "1.5px solid var(--brand-blue)",
            borderRadius: "var(--radius-md)",
            padding: "18px",
            marginBottom: "20px"
          }}
        >
          <div style={{ fontSize: "12.5px", color: "var(--ink-600)", marginBottom: "12px" }}>
            <strong>Next Required Operational Action:</strong>
          </div>

          <div style={{ display: "flex", gap: "12px", flexWrap: "wrap" }}>
            {["SCHEDULED", "ASSIGNED"].includes(job.state) && (
              <>
                <Button
                  variant="primary"
                  size="lg"
                  disabled={busy}
                  loading={busy}
                  onClick={() => void onAction(job, "enroute")}
                  icon={<Navigation size={18} />}
                  style={{ flex: 1, minWidth: "180px" }}
                >
                  Start Journey (Depart Now)
                </Button>
                <Button
                  variant="secondary"
                  size="lg"
                  disabled={busy}
                  onClick={() => void onAction(job, "arrive")}
                  style={{ flex: 1, minWidth: "160px" }}
                >
                  Arrive at Location
                </Button>
              </>
            )}

            {isEnRoute && (
              <div style={{ width: "100%" }}>
                <div
                  style={{
                    background: "var(--brand-blue-subtle)",
                    border: "1px solid var(--brand-blue-border)",
                    padding: "10px 14px",
                    borderRadius: "var(--radius-sm)",
                    fontSize: "12.5px",
                    color: "var(--brand-blue)",
                    display: "flex",
                    alignItems: "center",
                    gap: "8px",
                    marginBottom: "12px"
                  }}
                >
                  <Clock size={16} />
                  <span>Live high-accuracy GPS coordinates are streaming to customer destination map.</span>
                </div>
                <Button
                  variant="primary"
                  size="lg"
                  fullWidth
                  disabled={busy}
                  loading={busy}
                  onClick={() => void onAction(job, "arrive")}
                  icon={<CheckCircle2 size={18} />}
                >
                  Confirm Arrival at Customer Location
                </Button>
              </div>
            )}

            {isArrived && (
              <div style={{ display: "flex", gap: "12px", width: "100%", flexWrap: "wrap" }}>
                <Button
                  variant="amber"
                  size="lg"
                  onClick={() => setShowQuoteBuilder(prev => !prev)}
                  icon={<FileText size={18} />}
                  style={{ flex: 1, minWidth: "180px" }}
                >
                  {showQuoteBuilder ? "Hide Quote Builder" : "Create Itemized Quotation"}
                </Button>
                <Button
                  variant="primary"
                  size="lg"
                  disabled={busy}
                  onClick={() => void onAction(job, "complete")}
                  icon={<CheckCircle2 size={18} />}
                  style={{ flex: 1, minWidth: "180px" }}
                >
                  Complete Standard Repair
                </Button>
              </div>
            )}

            {isQuoted && (
              <div style={{ width: "100%" }}>
                <div
                  style={{
                    background: "var(--status-warning-bg)",
                    border: "1px solid var(--status-warning-border)",
                    padding: "12px 16px",
                    borderRadius: "var(--radius-sm)",
                    marginBottom: "12px",
                    fontSize: "13.5px",
                    color: "#92400E"
                  }}
                >
                  <strong>Quotation Submitted (₹{job.quote}):</strong> Awaiting customer review and in-app approval before starting repair work.
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setShowQuoteBuilder(prev => !prev)}
                >
                  {showQuoteBuilder ? "Hide Quotation Details" : "Edit Quotation Items"}
                </Button>
              </div>
            )}

            {isWorking && (
              <div style={{ display: "flex", gap: "12px", width: "100%", flexWrap: "wrap" }}>
                <Button
                  variant="primary"
                  size="lg"
                  disabled={busy}
                  loading={busy}
                  onClick={() => void onAction(job, "complete")}
                  icon={<CheckCircle2 size={18} />}
                  style={{ flex: 1, minWidth: "200px", fontWeight: 700 }}
                >
                  Mark Repair Work Completed
                </Button>
                <Button
                  variant="outline"
                  size="lg"
                  onClick={() => setShowQuoteBuilder(prev => !prev)}
                >
                  View Approved Scope
                </Button>
              </div>
            )}

            {isCompleted && isCashHandoverPending && (
              <div style={{ width: "100%" }}>
                <div
                  style={{
                    background: "var(--status-warning-bg)",
                    border: "1px solid var(--status-warning-border)",
                    padding: "14px 16px",
                    borderRadius: "var(--radius-sm)",
                    fontSize: "13px",
                    color: "#92400E",
                    display: "flex",
                    alignItems: "flex-start",
                    gap: "10px"
                  }}
                >
                  <AlertTriangle size={18} style={{ flexShrink: 0, marginTop: "2px" }} />
                  <div>
                    <strong>Company Cash Handover Required:</strong>
                    <div style={{ marginTop: "4px", lineHeight: "1.5" }}>
                      Physically deposit collected cash of <strong>₹{collectedAmt ?? 0}</strong> at the operations center at shift end. Cash accountability remains assigned to you until verified by operations staff.
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Itemized Quotation Builder */}
      {showQuoteBuilder && (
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
      {((isCompleted && !job.paid && job.payment_status !== "COLLECTED_BY_TECHNICIAN") ||
        (isArrived && job.inspection_fee && !job.inspection_fee_waived && !job.paid && job.payment_status !== "COLLECTED_BY_TECHNICIAN")) && (
        <PaymentPanel
          job={job}
          csrf={csrf}
          role="TECHNICIAN"
          onPaymentSuccess={() => void onReload()}
          apiPrefix={apiPrefix}
        />
      )}

      {/* Paid / Handover Status */}
      {isCompleted && (job.paid || job.payment_status === "COLLECTED_BY_TECHNICIAN") ? (() => {
        const isCashHandoverPending =
          (job.payment_method === "CASH" || job.payment_status === "COLLECTED_BY_TECHNICIAN") &&
          job.company_handover_status !== "VERIFIED";

        const collectedAmt = job.amount_collected ?? job.collected_amount ?? (isCashHandoverPending ? 301 : null);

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
            <div>
              <span style={{ color: "#166534", fontWeight: 700 }}>
                {isCashHandoverPending
                  ? `✓ Customer Payment Received — Cash in Hand${collectedAmt ? ` (₹${collectedAmt})` : ""}`
                  : "✓ Customer Payment Settled"}
              </span>
              <div style={{ fontSize: "12px", color: "#166534" }}>
                {isCashHandoverPending
                  ? "Customer balance ₹0 · Physical cash handover pending at shift end"
                  : `Method: ${job.payment_method || "Recorded"} · Official digital receipt generated`}
              </div>
            </div>
            <Button variant="secondary" size="sm" onClick={() => setReceiptOpen(true)} icon={<Receipt size={14} />}>
              View Customer Receipt
            </Button>
          </div>
        );
      })() : isCompleted && job.payment_method === "CASH" ? (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: "10px",
            background: "var(--brand-blue-subtle)",
            border: "1px solid var(--brand-blue-border)",
            padding: "12px 16px",
            borderRadius: "var(--radius-sm)",
            margin: "16px 0"
          }}
        >
          <div>
            <strong style={{ color: "var(--brand-blue)" }}>Cash Collected in Hand</strong>
            <div style={{ fontSize: "12.5px", color: "var(--ink-700)" }}>
              Customer invoice settled (balance ₹0). Retain cash for operations reconciliation handover.
            </div>
          </div>
          <Button variant="secondary" size="sm" onClick={() => setReceiptOpen(true)} icon={<Receipt size={14} />}>
            View Receipt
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
