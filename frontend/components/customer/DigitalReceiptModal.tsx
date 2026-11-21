"use client";

import { useEffect, useState } from "react";
import { DigitalReceiptData } from "@/types";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";

interface DigitalReceiptModalProps {
  jobId: string;
  isOpen: boolean;
  onClose: () => void;
  apiPrefix?: string;
}

const fallbackReceiptData: DigitalReceiptData = {
  receiptNumber: "FMX-2026-HYD-7821",
  bookingId: "fm-demo-7821",
  date: "2026-11-21T18:45:00Z",
  customerName: "Arjun Reddy",
  technicianName: "Ramesh Kumar (Certified Specialist)",
  service: "Puncture assistance",
  address: "Cyber Towers Junction, Hitec City, Hyderabad 500081",
  items: [
    { description: "On-site Roadside Diagnostic Inspection", quantity: 1, unitPrice: 149, totalPrice: 149 },
    { description: "Tubeless Tyre Puncture Extraction & Radial Plug Seal", quantity: 1, unitPrice: 301, totalPrice: 301 }
  ],
  grossAmount: 450,
  inspectionFeeCredit: 149,
  totalAmount: 301,
  amountPaid: 450,
  customerPaid: 450,
  balanceDue: 0,
  paymentStatus: "COLLECTED_BY_TECHNICIAN",
  companyHandoverStatus: "PENDING_HANDOVER",
  paymentMethod: "CASH",
  paymentRef: "CASH-REC-7821",
  companyName: "Fixmate Hyderabad Hyperlocal Services Pvt Ltd",
  companyAddress: "Level 4, Cyber Gateway, Hitec City, Hyderabad 500081 · GSTIN: 36AAACF1234F1Z5"
};

export function DigitalReceiptModal({
  jobId,
  isOpen,
  onClose,
  apiPrefix = "/api/v1/work"
}: DigitalReceiptModalProps) {
  const [receipt, setReceipt] = useState<DigitalReceiptData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    void (async () => {
      try {
        const res = await fetch(`${apiPrefix}/bookings/${jobId}/receipt`, { cache: "no-store" });
        if (res.ok && active) {
          const data = await res.json();
          setReceipt(data);
        } else if (active && process.env.NODE_ENV !== "production") {
          setReceipt(fallbackReceiptData);
        }
      } catch {
        if (active && process.env.NODE_ENV !== "production") {
          setReceipt(fallbackReceiptData);
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [jobId, isOpen, apiPrefix]);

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
              background: "#DCFCE7",
              color: "#166534",
              display: "inline-block"
            }}
          >
            ✓ VERIFIED PAID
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
              background: "#E0F2FE",
              color: "#0369A1",
              display: "inline-block"
            }}
          >
            💵 CASH COLLECTED AT LOCATION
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
              background: "#FEF3C7",
              color: "#92400E",
              display: "inline-block"
            }}
          >
            ⏳ PENDING VERIFICATION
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
              background: "#FEE2E2",
              color: "#991B1B",
              display: "inline-block"
            }}
          >
            ✕ PAYMENT REJECTED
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
              background: "#F1F5F9",
              color: "#475569",
              display: "inline-block"
            }}
          >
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

          <div style={{ background: "var(--color-surface)", padding: "14px", borderRadius: "8px", display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
            <Skeleton width="110px" height="14px" />
            <Skeleton width="110px" height="14px" />
            <Skeleton width="110px" height="14px" />
            <Skeleton width="110px" height="14px" />
          </div>

          <div style={{ border: "1px solid var(--color-border)", borderRadius: "8px", padding: "12px", display: "grid", gap: "8px" }}>
            <Skeleton width="100%" height="20px" />
            <Skeleton width="100%" height="20px" />
            <Skeleton width="100%" height="20px" />
          </div>

          <div style={{ background: "#F8FAFC", padding: "14px", borderRadius: "8px", display: "grid", gap: "8px" }}>
            <Skeleton width="100%" height="16px" />
            <Skeleton width="100%" height="20px" />
          </div>
        </div>
      ) : !receipt ? (
        <div style={{ textAlign: "center", padding: "30px 0" }}>
          <p style={{ color: "var(--color-text-secondary)" }}>Digital receipt unavailable.</p>
          <Button variant="secondary" onClick={onClose}>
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
              borderBottom: "1px solid var(--color-border)",
              paddingBottom: "14px",
              marginBottom: "16px"
            }}
          >
            <div>
              <div
                style={{
                  fontSize: "22px",
                  fontWeight: "bold",
                  color: "var(--color-primary-navy)",
                  display: "flex",
                  alignItems: "center",
                  gap: "4px"
                }}
              >
                fixmate<span style={{ color: "var(--color-accent-amber)" }}>✳</span>
              </div>
              <small style={{ color: "var(--color-text-secondary)", fontSize: "12px" }}>
                Hyderabad On-Demand Roadside & Home Repair
              </small>
            </div>
            <div style={{ textAlign: "right" }}>
              {renderBadge()}
              <div style={{ fontSize: "11px", color: "var(--color-text-secondary)", marginTop: "4px" }}>
                Receipt #{receipt.receiptNumber}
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
              background: "var(--color-surface)",
              padding: "12px",
              borderRadius: "8px"
            }}
          >
            <div>
              <strong style={{ color: "var(--color-text-secondary)" }}>Customer:</strong>{" "}
              {receipt.customerName}
            </div>
            <div>
              <strong style={{ color: "var(--color-text-secondary)" }}>Technician:</strong>{" "}
              {receipt.technicianName || "Unassigned"}
            </div>
            <div>
              <strong style={{ color: "var(--color-text-secondary)" }}>Service:</strong>{" "}
              {receipt.service}
            </div>
            <div>
              <strong style={{ color: "var(--color-text-secondary)" }}>Date:</strong>{" "}
              {receipt.date ? new Date(receipt.date).toLocaleString() : "—"}
            </div>
            <div>
              <strong style={{ color: "var(--color-text-secondary)" }}>Method:</strong>{" "}
              {receipt.paymentMethod || "Pending"}
            </div>
            <div>
              <strong style={{ color: "var(--color-text-secondary)" }}>Ref / UTR:</strong>{" "}
              {receipt.paymentRef || "N/A"}
            </div>
          </div>

          <p style={{ fontSize: "12px", color: "var(--color-text-secondary)", margin: "0 0 16px" }}>
            <strong>Service Location:</strong> {receipt.address}
          </p>

          {receipt.items && receipt.items.length > 0 && (
            <div
              style={{
                borderRadius: "8px",
                border: "1px solid var(--color-border)",
                overflow: "hidden",
                marginBottom: "16px"
              }}
            >
              <table style={{ width: "100%", fontSize: "12px", borderCollapse: "collapse" }}>
                <thead>
                  <tr
                    style={{
                      background: "var(--color-surface)",
                      textAlign: "left",
                      borderBottom: "1px solid var(--color-border)"
                    }}
                  >
                    <th style={{ padding: "8px 10px" }}>Item</th>
                    <th style={{ padding: "8px 10px" }}>Type</th>
                    <th style={{ padding: "8px 10px" }}>Qty</th>
                    <th style={{ padding: "8px 10px" }}>Rate</th>
                    <th style={{ padding: "8px 10px", textAlign: "right" }}>Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {receipt.items.map((it, idx) => (
                    <tr key={idx} style={{ borderBottom: "1px solid var(--color-border)" }}>
                      <td style={{ padding: "8px 10px", fontWeight: 500 }}>{it.description}</td>
                      <td style={{ padding: "8px 10px", textTransform: "capitalize" }}>
                        {(it.item_type || it.itemType || "PART").toLowerCase()}
                      </td>
                      <td style={{ padding: "8px 10px" }}>{it.quantity}</td>
                      <td style={{ padding: "8px 10px" }}>₹{it.unit_price ?? it.unitPrice}</td>
                      <td style={{ padding: "8px 10px", textAlign: "right", fontWeight: "bold" }}>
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
              background: "#F8FAFC",
              border: "1px solid #E2E8F0",
              padding: "14px",
              borderRadius: "8px",
              fontSize: "13px",
              marginBottom: "16px"
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "6px" }}>
              <span>Gross Service Total:</span>
              <strong>₹{receipt.grossAmount}</strong>
            </div>
            {receipt.inspectionFeeCredit > 0 && (
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  color: "#166534",
                  marginBottom: "6px"
                }}
              >
                <span>Diagnostic Fee Credit (Waived):</span>
                <strong>-₹{receipt.inspectionFeeCredit}</strong>
              </div>
            )}
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                borderTop: "1px solid #E2E8F0",
                paddingTop: "6px",
                marginBottom: "6px",
                fontWeight: "bold"
              }}
            >
              <span>Net Service Total:</span>
              <span>₹{receipt.totalAmount}</span>
            </div>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                color: "#166534",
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
                  color: "#0369A1",
                  fontSize: "12px",
                  marginBottom: "6px",
                  background: "#E0F2FE",
                  padding: "4px 8px",
                  borderRadius: "4px"
                }}
              >
                <span>Technician Company Handover:</span>
                <span>
                  Pending Admin Verification (₹{receipt.pendingHandover ?? receipt.amountPaid})
                </span>
              </div>
            )}
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                color: receipt.balanceDue > 0 ? "#DC2626" : "#166534",
                fontWeight: "bold",
                fontSize: "14px",
                borderTop: "1px dashed #CBD5E1",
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
              color: "var(--color-text-secondary)",
              lineHeight: "1.4",
              marginBottom: "16px"
            }}
          >
            <p style={{ margin: "2px 0" }}>
              Fixmate · Hyderabad, Telangana
            </p>
            <p style={{ margin: "2px 0" }}>
              * Receipts accurately state verification status. UTR submissions remain pending until
              bank reconciliation.
            </p>
          </div>

          <div style={{ display: "flex", gap: "10px", justifyContent: "flex-end" }}>
            <Button variant="secondary" onClick={() => window.print()}>
              🖨️ Print Receipt
            </Button>
            <Button variant="primary" onClick={onClose}>
              Close
            </Button>
          </div>
        </div>
      )}
    </Modal>
  );
}
