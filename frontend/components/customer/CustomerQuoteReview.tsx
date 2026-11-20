"use client";

import { useEffect, useState } from "react";
import { Job, QuoteRecord } from "@/types";
import { Button } from "@/components/ui/Button";

interface CustomerQuoteReviewProps {
  job: Job;
  onApprove: () => void;
  onDecline: () => void;
  busy?: boolean;
  apiPrefix?: string;
}

export function CustomerQuoteReview({
  job,
  onApprove,
  onDecline,
  busy = false,
  apiPrefix = "/api/v1/work"
}: CustomerQuoteReviewProps) {
  const [quotes, setQuotes] = useState<QuoteRecord[]>([]);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const res = await fetch(`${apiPrefix}/bookings/${job.id}/quotes`, { cache: "no-store" });
        if (res.ok && active) {
          const list: QuoteRecord[] = await res.json();
          setQuotes(list);
        }
      } catch {
        // ignore
      }
    })();
    return () => {
      active = false;
    };
  }, [job.id, apiPrefix]);

  const latestPending =
    quotes.find(q => q.status === "PENDING_APPROVAL") || quotes[quotes.length - 1];
  const inspectionFee = job.inspection_fee || 0;

  return (
    <div
      style={{
        background: "#FFFBEB",
        border: "1px solid #FDE68A",
        borderLeft: "5px solid var(--color-accent-amber)",
        borderRadius: "10px",
        padding: "16px",
        margin: "12px 0",
        boxShadow: "0 2px 6px rgba(0,0,0,0.04)"
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "8px"
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <span style={{ fontSize: "18px" }}>⚠️</span>
          <div>
            <strong style={{ color: "#92400E", fontSize: "15px", display: "block" }}>
              Service Quotation Awaiting Your Approval
            </strong>
            <small style={{ color: "#B45309" }}>Review labor & replacement parts estimate</small>
          </div>
        </div>
        <span
          style={{
            fontSize: "18px",
            fontWeight: "bold",
            color: "var(--color-primary-navy)",
            background: "rgba(242, 163, 74, 0.15)",
            padding: "4px 10px",
            borderRadius: "6px"
          }}
        >
          ₹{job.quote}
        </span>
      </div>

      <p style={{ fontSize: "13px", color: "#78350F", margin: "10px 0 6px" }}>
        <strong>Scope & Warranty:</strong> {job.quote_note || "Standard repair estimate"}
      </p>

      {latestPending?.items && latestPending.items.length > 0 && (
        <div
          style={{
            margin: "12px 0",
            background: "#ffffff",
            borderRadius: "8px",
            border: "1px solid #FEF3C7",
            overflow: "hidden"
          }}
        >
          <table style={{ width: "100%", fontSize: "12px", borderCollapse: "collapse" }}>
            <thead>
              <tr style={{ background: "#FEF3C7", textAlign: "left", color: "#92400E" }}>
                <th style={{ padding: "8px 10px" }}>Item Description</th>
                <th style={{ padding: "8px 10px" }}>Type</th>
                <th style={{ padding: "8px 10px" }}>Qty</th>
                <th style={{ padding: "8px 10px" }}>Unit Price</th>
                <th style={{ padding: "8px 10px", textAlign: "right" }}>Total</th>
              </tr>
            </thead>
            <tbody>
              {latestPending.items.map((it, i) => (
                <tr key={i} style={{ borderBottom: "1px solid #FEF3C7" }}>
                  <td style={{ padding: "8px 10px", fontWeight: 500 }}>{it.description}</td>
                  <td style={{ padding: "8px 10px" }}>
                    <span
                      style={{
                        padding: "2px 6px",
                        borderRadius: "4px",
                        fontSize: "10px",
                        background:
                          it.itemType === "PARTS"
                            ? "#EFF6FF"
                            : it.itemType === "LABOR"
                            ? "#F0FDF4"
                            : "#F5F3FF",
                        color:
                          it.itemType === "PARTS"
                            ? "#1E40AF"
                            : it.itemType === "LABOR"
                            ? "#166534"
                            : "#5B21B6",
                        fontWeight: 600,
                        textTransform: "uppercase"
                      }}
                    >
                      {it.itemType}
                    </span>
                  </td>
                  <td style={{ padding: "8px 10px" }}>{it.quantity}</td>
                  <td style={{ padding: "8px 10px" }}>₹{it.unitPrice}</td>
                  <td style={{ padding: "8px 10px", textAlign: "right", fontWeight: "bold" }}>
                    ₹{it.totalPrice}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div
        style={{
          background: "#FEF9C3",
          padding: "10px 12px",
          borderRadius: "8px",
          fontSize: "12px",
          color: "#854D0E",
          marginBottom: "14px",
          display: "flex",
          alignItems: "flex-start",
          gap: "8px"
        }}
      >
        <span>💡</span>
        <div>
          <strong>Transparent Pricing Guarantee:</strong>{" "}
          {inspectionFee > 0 ? (
            <>
              Approving this quotation waives the <strong>₹{inspectionFee}</strong> diagnostic
              inspection fee entirely. If you decline, only the ₹{inspectionFee} inspection fee
              applies for the physical visit.
            </>
          ) : (
            <>
              Approving this quotation confirms the repair work total. Diagnostic inspection was
              included at ₹0 diagnostic charge.
            </>
          )}
        </div>
      </div>

      <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
        <Button
          variant="primary"
          disabled={busy}
          loading={busy}
          onClick={onApprove}
          style={{ flex: 1, minWidth: "160px" }}
        >
          Approve Quote (₹{job.quote})
        </Button>
        <Button
          variant="danger"
          disabled={busy}
          onClick={onDecline}
          style={{ flex: 1, minWidth: "160px" }}
        >
          Decline Quote{inspectionFee > 0 ? ` (Pay ₹${inspectionFee} Inspection Fee)` : ""}
        </Button>
      </div>
    </div>
  );
}
