"use client";

import { useEffect, useState } from "react";
import { Job, QuoteRecord } from "@/types";
import { Button } from "@/components/ui/Button";
import { FileText, CheckCircle2, ShieldCheck } from "lucide-react";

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
    if (job.id.startsWith("fm-demo") || !apiPrefix || apiPrefix.includes("demo")) {
      return;
    }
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
        background: "var(--bg-card)",
        border: "2px solid var(--brand-blue)",
        borderRadius: "var(--radius-lg)",
        padding: "20px",
        margin: "18px 0",
        boxShadow: "var(--shadow-md)"
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "12px",
          marginBottom: "14px"
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          <div
            style={{
              width: "36px",
              height: "36px",
              borderRadius: "8px",
              background: "var(--brand-blue-subtle)",
              color: "var(--brand-blue)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center"
            }}
          >
            <FileText size={18} />
          </div>
          <div>
            <strong style={{ color: "var(--ink-900)", fontSize: "16px", display: "block" }}>
              Service Quotation Awaiting Approval
            </strong>
            <small style={{ color: "var(--ink-500)" }}>
              Itemized parts and labor breakdown submitted by technician
            </small>
          </div>
        </div>

        <div style={{ textAlign: "right" }}>
          <span style={{ fontSize: "12px", color: "var(--ink-500)", display: "block" }}>Total Payable</span>
          <span
            style={{
              fontSize: "22px",
              fontFamily: "var(--font-display)",
              fontWeight: 800,
              color: "var(--brand-blue)"
            }}
          >
            ₹{job.quote}
          </span>
        </div>
      </div>

      <div
        style={{
          background: "var(--bg-subtle)",
          padding: "12px 14px",
          borderRadius: "var(--radius-sm)",
          fontSize: "13px",
          color: "var(--ink-700)",
          marginBottom: "16px",
          border: "1px solid var(--border-subtle)"
        }}
      >
        <strong>Scope & Notes:</strong> {job.quote_note || "Standard replacement and inspection"}
      </div>

      {latestPending?.items && latestPending.items.length > 0 && (
        <div
          style={{
            margin: "14px 0",
            background: "#FFFFFF",
            borderRadius: "var(--radius-sm)",
            border: "1px solid var(--border-subtle)",
            overflow: "hidden"
          }}
        >
          <table style={{ width: "100%", fontSize: "13px", borderCollapse: "collapse" }}>
            <thead>
              <tr style={{ background: "var(--bg-subtle)", textAlign: "left", color: "var(--ink-700)" }}>
                <th style={{ padding: "10px 14px", fontWeight: 600 }}>Description</th>
                <th style={{ padding: "10px 14px", fontWeight: 600 }}>Type</th>
                <th style={{ padding: "10px 14px", fontWeight: 600 }}>Qty</th>
                <th style={{ padding: "10px 14px", fontWeight: 600 }}>Unit Price</th>
                <th style={{ padding: "10px 14px", textAlign: "right", fontWeight: 600 }}>Total</th>
              </tr>
            </thead>
            <tbody>
              {latestPending.items.map((it, i) => (
                <tr key={i} style={{ borderBottom: "1px solid var(--border-subtle)" }}>
                  <td style={{ padding: "10px 14px", fontWeight: 500, color: "var(--ink-900)" }}>{it.description}</td>
                  <td style={{ padding: "10px 14px" }}>
                    <span
                      style={{
                        padding: "2px 7px",
                        borderRadius: "var(--radius-pill)",
                        fontSize: "10.5px",
                        background:
                          it.itemType === "PARTS"
                            ? "var(--brand-blue-subtle)"
                            : it.itemType === "LABOR"
                            ? "var(--status-success-bg)"
                            : "var(--ink-100)",
                        color:
                          it.itemType === "PARTS"
                            ? "var(--brand-blue)"
                            : it.itemType === "LABOR"
                            ? "var(--status-success)"
                            : "var(--ink-700)",
                        fontWeight: 700,
                        textTransform: "uppercase"
                      }}
                    >
                      {it.itemType}
                    </span>
                  </td>
                  <td style={{ padding: "10px 14px", color: "var(--ink-700)" }}>{it.quantity}</td>
                  <td style={{ padding: "10px 14px", color: "var(--ink-700)" }}>₹{it.unitPrice}</td>
                  <td style={{ padding: "10px 14px", textAlign: "right", fontWeight: 700, color: "var(--ink-900)" }}>
                    ₹{it.totalPrice}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Transparent Diagnostic Fee Waiver Notice */}
      <div
        style={{
          background: "var(--brand-lime-subtle)",
          border: "1px solid var(--brand-lime)",
          padding: "12px 14px",
          borderRadius: "var(--radius-sm)",
          fontSize: "13px",
          color: "var(--brand-lime-ink)",
          marginBottom: "18px",
          display: "flex",
          alignItems: "flex-start",
          gap: "8px"
        }}
      >
        <ShieldCheck size={18} style={{ color: "#4D7C0F", flexShrink: 0, marginTop: "2px" }} />
        <div>
          <strong>Transparent Pricing Policy:</strong>{" "}
          {inspectionFee > 0 ? (
            <>
              Approving this quotation waives your <strong>₹{inspectionFee}</strong> diagnostic fee entirely. Only the ₹{job.quote} quotation amount is payable upon completion. If you decline, only the ₹{inspectionFee} diagnostic fee applies.
              {job.id.startsWith("fm-demo") && (
                <div style={{ marginTop: "4px", fontSize: "11.5px", color: "#4D7C0F" }}>
                  <em>Note: Diagnostic visit fee is shown here for showcase demonstration. In live workflows, unapproved fees remain strictly ₹0 until configured by operations management.</em>
                </div>
              )}
            </>
          ) : (
            <>
              Approving this quotation confirms the repair total. Diagnostic inspection was included at ₹0 charge (Free Diagnostics).
            </>
          )}
        </div>
      </div>

      <div style={{ display: "flex", gap: "12px", flexWrap: "wrap" }}>
        <Button
          variant="primary"
          size="lg"
          disabled={busy}
          loading={busy}
          onClick={onApprove}
          icon={<CheckCircle2 size={18} />}
          style={{ flex: 1, minWidth: "180px" }}
        >
          Approve Quote (₹{job.quote})
        </Button>
        <Button
          variant="outline"
          size="lg"
          disabled={busy}
          onClick={onDecline}
          style={{ flex: 1, minWidth: "180px", color: "var(--status-danger)", borderColor: "var(--status-danger-border)" }}
        >
          Decline Quote{inspectionFee > 0 ? ` (Pay ₹${inspectionFee} Inspection Fee)` : ""}
        </Button>
      </div>
    </div>
  );
}
