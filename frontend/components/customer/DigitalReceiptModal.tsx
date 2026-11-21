"use client";

import { useEffect, useState } from "react";
import { DigitalReceiptData } from "@/types";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";
import { Printer, CheckCircle2, Clock, AlertTriangle, XCircle, FileText } from "lucide-react";

interface DigitalReceiptModalProps {
  jobId: string;
  isOpen: boolean;
  onClose: () => void;
  apiPrefix?: string;
  isDemo?: boolean;
  demoReceipt?: DigitalReceiptData;
}

export const syntheticDemoReceipt: DigitalReceiptData = {
  receiptNumber: "FMX-DEMO-2026-001",
  bookingId: "fm-demo-7821",
  date: "2026-11-21T18:45:00Z",
  customerName: "Arjun Reddy",
  technicianName: "Ramesh Kumar (Assigned Field Technician)",
  service: "Puncture assistance",
  address: "Cyber Towers Junction, Hitec City, Hyderabad 500081",
  items: [
    {
      description: "On-site Roadside Diagnostic Inspection",
      itemType: "DIAGNOSTIC",
      quantity: 1,
      unitPrice: 149,
      totalPrice: 149
    },
    {
      description: "Tubeless Radial Tyre Puncture Repair & Valve Seal",
      itemType: "LABOR_AND_PARTS",
      quantity: 1,
      unitPrice: 301,
      totalPrice: 301
    }
  ],
  grossAmount: 450,
  inspectionFeeCredit: 149,
  totalAmount: 301,
  amountPaid: 301,
  customerPaid: 301,
  pendingHandover: 301,
  balanceDue: 0,
  paymentStatus: "COLLECTED_BY_TECHNICIAN",
  companyHandoverStatus: "PENDING_HANDOVER",
  paymentMethod: "CASH",
  paymentRef: "CASH-HANDOVER-7821",
  companyName: "Fixmate Demonstration Environment (Synthetic Preview)",
  companyAddress: "Fixmate Interactive Simulation Instance · Not a Legal Invoice · No Tax / GST Applicable"
};

export function DigitalReceiptModal({
  jobId,
  isOpen,
  onClose,
  apiPrefix = "/api/v1/work",
  isDemo = false,
  demoReceipt
}: DigitalReceiptModalProps) {
  const isExplicitDemo = isDemo || jobId.startsWith("fm-demo");
  const useDemoFallback = isExplicitDemo && (!apiPrefix || apiPrefix.includes("demo") || process.env.NODE_ENV !== "production");

  const [receipt, setReceipt] = useState<DigitalReceiptData | null>(() => {
    if (useDemoFallback) {
      return demoReceipt || syntheticDemoReceipt;
    }
    return null;
  });
  const [loading, setLoading] = useState<boolean>(() => !useDemoFallback);

  useEffect(() => {
    if (!isOpen || useDemoFallback) return;

    let active = true;
    void (async () => {
      try {
        const res = await fetch(`${apiPrefix}/bookings/${jobId}/receipt`, { cache: "no-store" });
        if (res.ok && active) {
          const data = await res.json();
          setReceipt(data);
        } else if (active) {
          // Live or real booking request failed: NEVER display a fabricated receipt!
          setReceipt(null);
        }
      } catch {
        if (active) {
          // Failed request: NEVER display a fabricated receipt!
          setReceipt(null);
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [jobId, isOpen, apiPrefix, useDemoFallback]);

  const renderBadge = () => {
    if (!receipt) return null;
    switch (receipt.paymentStatus) {
      case "VERIFIED":
        return (
          <span
            style={{
              padding: "4px 10px",
              borderRadius: "12px",
              fontSize: "12px",
              fontWeight: 600,
              background: "var(--status-success-bg)",
              color: "var(--status-success)",
              border: "1px solid var(--status-success-border)",
              display: "inline-flex",
              alignItems: "center",
              gap: "4px"
            }}
          >
            <CheckCircle2 size={13} />
            VERIFIED PAID
          </span>
        );
      case "COLLECTED_BY_TECHNICIAN":
        return (
          <span
            style={{
              padding: "4px 10px",
              borderRadius: "12px",
              fontSize: "12px",
              fontWeight: 600,
              background: "var(--brand-blue-subtle)",
              color: "var(--brand-blue)",
              border: "1px solid #BFDBFE",
              display: "inline-flex",
              alignItems: "center",
              gap: "4px"
            }}
          >
            <CheckCircle2 size={13} />
            CASH COLLECTED AT LOCATION
          </span>
        );
      case "PENDING_VERIFICATION":
        return (
          <span
            style={{
              padding: "4px 10px",
              borderRadius: "12px",
              fontSize: "12px",
              fontWeight: 600,
              background: "var(--status-warning-bg)",
              color: "var(--status-warning)",
              border: "1px solid var(--status-warning-border)",
              display: "inline-flex",
              alignItems: "center",
              gap: "4px"
            }}
          >
            <Clock size={13} />
            PENDING VERIFICATION
          </span>
        );
      case "REJECTED":
        return (
          <span
            style={{
              padding: "4px 10px",
              borderRadius: "12px",
              fontSize: "12px",
              fontWeight: 600,
              background: "var(--status-danger-bg)",
              color: "var(--status-danger)",
              border: "1px solid var(--status-danger-border)",
              display: "inline-flex",
              alignItems: "center",
              gap: "4px"
            }}
          >
            <XCircle size={13} />
            PAYMENT REJECTED
          </span>
        );
      default:
        return (
          <span
            style={{
              padding: "4px 10px",
              borderRadius: "12px",
              fontSize: "12px",
              fontWeight: 600,
              background: "var(--bg-subtle)",
              color: "var(--ink-500)",
              border: "1px solid var(--border-subtle)",
              display: "inline-flex",
              alignItems: "center",
              gap: "4px"
            }}
          >
            <AlertTriangle size={13} />
            UNPAID INVOICE
          </span>
        );
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Digital Service Receipt & Payment Confirmation"
      subtitle={receipt ? `Receipt #${receipt.receiptNumber}` : undefined}
      maxWidth="620px"
    >
      {loading ? (
        <div style={{ padding: "16px 0", display: "grid", gap: "16px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div>
              <Skeleton width="140px" height="24px" style={{ marginBottom: "6px" }} />
              <Skeleton width="180px" height="12px" />
            </div>
            <Skeleton width="120px" height="28px" borderRadius="12px" />
          </div>

          <div style={{ background: "var(--bg-subtle)", padding: "14px", borderRadius: "var(--radius-sm)", display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
            <Skeleton width="110px" height="14px" />
            <Skeleton width="110px" height="14px" />
            <Skeleton width="110px" height="14px" />
            <Skeleton width="110px" height="14px" />
          </div>

          <div style={{ border: "1px solid var(--border-subtle)", borderRadius: "var(--radius-sm)", padding: "12px", display: "grid", gap: "8px" }}>
            <Skeleton width="100%" height="20px" />
            <Skeleton width="100%" height="20px" />
            <Skeleton width="100%" height="20px" />
          </div>

          <div style={{ background: "var(--bg-subtle)", padding: "14px", borderRadius: "var(--radius-sm)", display: "grid", gap: "8px" }}>
            <Skeleton width="100%" height="16px" />
            <Skeleton width="100%" height="20px" />
          </div>
        </div>
      ) : !receipt ? (
        <div style={{ textAlign: "center", padding: "36px 16px" }}>
          <div
            style={{
              width: "48px",
              height: "48px",
              borderRadius: "50%",
              background: "var(--bg-subtle)",
              color: "var(--ink-500)",
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              marginBottom: "12px"
            }}
          >
            <FileText size={24} />
          </div>
          <p style={{ color: "var(--ink-900)", fontSize: "15px", fontWeight: 700, margin: "0 0 6px" }}>
            Digital Receipt Unavailable
          </p>
          <p style={{ color: "var(--ink-500)", fontSize: "13px", margin: "0 0 20px" }}>
            Unable to retrieve verified payment or invoice data for booking #{jobId}.
          </p>
          <Button variant="outline" size="sm" onClick={onClose}>
            Close
          </Button>
        </div>
      ) : (
        <div className="receipt-content-printable">
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "flex-start",
              flexWrap: "wrap",
              gap: "12px",
              borderBottom: "1px solid var(--border-subtle)",
              paddingBottom: "14px",
              marginBottom: "16px"
            }}
          >
            <div>
              <div
                style={{
                  fontSize: "20px",
                  fontWeight: 800,
                  color: "var(--ink-900)",
                  letterSpacing: "-0.02em",
                  display: "flex",
                  alignItems: "center",
                  gap: "3px"
                }}
              >
                fixmate<span style={{ color: "var(--brand-blue)" }}>•</span>
              </div>
              <small style={{ color: "var(--ink-500)", fontSize: "12px" }}>
                Hyderabad On-Demand Roadside & Home Repair
              </small>
            </div>
            <div style={{ textAlign: "right" }}>
              {renderBadge()}
              <div style={{ fontSize: "11px", color: "var(--ink-500)", marginTop: "4px", fontFamily: "var(--font-mono)" }}>
                #{receipt.receiptNumber}
              </div>
            </div>
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
              gap: "8px 16px",
              fontSize: "13px",
              marginBottom: "16px",
              background: "var(--bg-subtle)",
              padding: "12px 14px",
              borderRadius: "var(--radius-sm)",
              border: "1px solid var(--border-subtle)"
            }}
          >
            <div>
              <strong style={{ color: "var(--ink-600)" }}>Customer:</strong>{" "}
              <span style={{ color: "var(--ink-900)" }}>{receipt.customerName}</span>
            </div>
            <div>
              <strong style={{ color: "var(--ink-600)" }}>Technician:</strong>{" "}
              <span style={{ color: "var(--ink-900)" }}>{receipt.technicianName || "Unassigned"}</span>
            </div>
            <div>
              <strong style={{ color: "var(--ink-600)" }}>Service:</strong>{" "}
              <span style={{ color: "var(--ink-900)" }}>{receipt.service}</span>
            </div>
            <div>
              <strong style={{ color: "var(--ink-600)" }}>Date:</strong>{" "}
              <span style={{ color: "var(--ink-900)" }}>{receipt.date ? new Date(receipt.date).toLocaleString() : "—"}</span>
            </div>
            <div>
              <strong style={{ color: "var(--ink-600)" }}>Payment Method:</strong>{" "}
              <span style={{ color: "var(--ink-900)", fontWeight: 600 }}>{receipt.paymentMethod || "Pending"}</span>
            </div>
            <div>
              <strong style={{ color: "var(--ink-600)" }}>Ref / Transaction:</strong>{" "}
              <span style={{ fontFamily: "var(--font-mono)", color: "var(--ink-700)" }}>{receipt.paymentRef || "N/A"}</span>
            </div>
          </div>

          <p style={{ fontSize: "12.5px", color: "var(--ink-600)", margin: "0 0 16px" }}>
            <strong style={{ color: "var(--ink-800)" }}>Service Location:</strong> {receipt.address}
          </p>

          {receipt.items && receipt.items.length > 0 && (
            <div
              style={{
                borderRadius: "var(--radius-sm)",
                border: "1px solid var(--border-subtle)",
                overflow: "hidden",
                marginBottom: "16px"
              }}
            >
              <table style={{ width: "100%", fontSize: "12.5px", borderCollapse: "collapse" }}>
                <thead>
                  <tr
                    style={{
                      background: "var(--bg-subtle)",
                      textAlign: "left",
                      borderBottom: "1px solid var(--border-subtle)"
                    }}
                  >
                    <th style={{ padding: "8px 10px", color: "var(--ink-700)" }}>Item Description</th>
                    <th style={{ padding: "8px 10px", color: "var(--ink-700)" }}>Type</th>
                    <th style={{ padding: "8px 10px", color: "var(--ink-700)", textAlign: "center" }}>Qty</th>
                    <th style={{ padding: "8px 10px", color: "var(--ink-700)", textAlign: "right" }}>Rate</th>
                    <th style={{ padding: "8px 10px", color: "var(--ink-700)", textAlign: "right" }}>Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {receipt.items.map((it, idx) => (
                    <tr key={idx} style={{ borderBottom: "1px solid var(--border-subtle)" }}>
                      <td style={{ padding: "8px 10px", fontWeight: 500, color: "var(--ink-900)" }}>{it.description}</td>
                      <td style={{ padding: "8px 10px", textTransform: "capitalize", color: "var(--ink-600)" }}>
                        {(it.item_type || it.itemType || "PART").toLowerCase()}
                      </td>
                      <td style={{ padding: "8px 10px", textAlign: "center", color: "var(--ink-700)" }}>{it.quantity}</td>
                      <td style={{ padding: "8px 10px", textAlign: "right", color: "var(--ink-700)" }}>₹{it.unit_price ?? it.unitPrice}</td>
                      <td style={{ padding: "8px 10px", textAlign: "right", fontWeight: 600, color: "var(--ink-900)" }}>
                        ₹{it.total_price ?? it.totalPrice}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div
            style={{
              background: "var(--bg-subtle)",
              border: "1px solid var(--border-subtle)",
              padding: "14px 16px",
              borderRadius: "var(--radius-sm)",
              fontSize: "13px",
              marginBottom: "16px"
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "6px" }}>
              <span style={{ color: "var(--ink-600)" }}>Gross Service Total:</span>
              <strong style={{ color: "var(--ink-900)" }}>₹{receipt.grossAmount}</strong>
            </div>
            {receipt.inspectionFeeCredit > 0 && (
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  color: "var(--status-success)",
                  marginBottom: "6px"
                }}
              >
                <span>Diagnostic Fee Credit (Waived upon Repair):</span>
                <strong>-₹{receipt.inspectionFeeCredit}</strong>
              </div>
            )}
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                borderTop: "1px solid var(--border-subtle)",
                paddingTop: "6px",
                marginBottom: "6px",
                fontWeight: 700
              }}
            >
              <span style={{ color: "var(--ink-900)" }}>Net Service Total Payable:</span>
              <span style={{ color: "var(--ink-900)", fontSize: "14px" }}>₹{receipt.totalAmount}</span>
            </div>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                color: "var(--status-success)",
                marginBottom: "6px"
              }}
            >
              <span>Customer Amount Paid:</span>
              <strong>₹{receipt.amountPaid}</strong>
            </div>
            {receipt.paymentStatus === "COLLECTED_BY_TECHNICIAN" && (
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  color: "var(--brand-blue)",
                  fontSize: "12px",
                  marginBottom: "6px",
                  background: "var(--brand-blue-subtle)",
                  padding: "6px 10px",
                  borderRadius: "var(--radius-xs)"
                }}
              >
                <span>Technician Company Handover Status:</span>
                <span style={{ fontWeight: 600 }}>
                  Pending Handover (₹{receipt.pendingHandover ?? receipt.amountPaid})
                </span>
              </div>
            )}
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                color: receipt.balanceDue > 0 ? "var(--status-danger)" : "var(--status-success)",
                fontWeight: 700,
                fontSize: "14px",
                borderTop: "1px dashed var(--border-default)",
                paddingTop: "6px"
              }}
            >
              <span>Customer Balance Due:</span>
              <span>₹{receipt.balanceDue}</span>
            </div>
          </div>

          <div
            style={{
              fontSize: "11px",
              color: "var(--ink-500)",
              lineHeight: "1.45",
              marginBottom: "16px",
              borderTop: "1px solid var(--border-subtle)",
              paddingTop: "10px"
            }}
          >
            <p style={{ margin: "2px 0", fontWeight: 600, color: "var(--ink-700)" }}>
              {receipt.companyName || "Fixmate Demonstration Environment (Synthetic Preview)"}
            </p>
            <p style={{ margin: "2px 0" }}>
              {receipt.companyAddress || "Fixmate Interactive Simulation Instance · Not a Legal Invoice · No Tax / GST Applicable"}
            </p>
            <p style={{ margin: "2px 0", color: "var(--ink-400)" }}>
              * Demonstration receipt for workflow preview only. Live operational receipts reflect verified bank settlements and cash handovers.
            </p>
          </div>

          <div style={{ display: "flex", gap: "10px", justifyContent: "flex-end" }}>
            <Button variant="secondary" size="sm" onClick={() => window.print()} icon={<Printer size={14} />}>
              Print Receipt
            </Button>
            <Button variant="primary" size="sm" onClick={onClose}>
              Close
            </Button>
          </div>
        </div>
      )}
    </Modal>
  );
}
