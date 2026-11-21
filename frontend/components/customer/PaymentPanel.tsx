"use client";

import { useEffect, useState } from "react";
import { Job } from "@/types";
import { Button } from "@/components/ui/Button";
import { CreditCard, Banknote, ShieldAlert, CheckCircle2 } from "lucide-react";

interface PaymentPanelProps {
  job: Job;
  csrf: string;
  role?: string;
  onPaymentSuccess: () => void;
  apiPrefix?: string;
}

export function PaymentPanel({
  job,
  csrf,
  role = "CUSTOMER",
  onPaymentSuccess,
  apiPrefix = "/api/v1/work"
}: PaymentPanelProps) {
  const isSyntheticDemo = job.id.startsWith("fm-demo");
  const [method, setMethod] = useState<"CASH" | "COMPANY_UPI">("COMPANY_UPI");
  const [upiIntent, setUpiIntent] = useState<{
    enabled?: boolean;
    verified?: boolean;
    vpa?: string;
    payeeName?: string;
    amount?: number;
    upiUri?: string;
    message?: string;
  } | null>(() => {
    if (isSyntheticDemo) {
      return {
        enabled: false,
        message: "Direct company UPI gateway is undergoing founder verification. Please settle via physical cash handover."
      };
    }
    return null;
  });
  const [utr, setUtr] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const amountDue =
    job.quote ??
    (job.tyre === "Tube-type" ? job.tube_price : job.price) ??
    job.inspection_fee ??
    0;

  useEffect(() => {
    if (isSyntheticDemo) return;
    let active = true;
    void (async () => {
      try {
        const res = await fetch(`${apiPrefix}/bookings/${job.id}/upi-intent`, {
          cache: "no-store"
        });
        if (res.ok && active) {
          const data = await res.json();
          setUpiIntent(data);
        }
      } catch {
        // ignore
      }
    })();
    return () => {
      active = false;
    };
  }, [job.id, apiPrefix, isSyntheticDemo]);

  async function handlePayment(selectedMethod: "CASH" | "COMPANY_UPI") {
    setBusy(true);
    setErr("");
    try {
      const res = await fetch(`${apiPrefix}/bookings/${job.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-CSRF-TOKEN": csrf },
        body: JSON.stringify({
          action: "paid",
          amount: amountDue,
          method: selectedMethod,
          paymentRef: selectedMethod === "COMPANY_UPI" ? utr.trim() || undefined : undefined
        })
      });
      if (!res.ok) {
        const txt = await res.text().catch(() => "");
        throw new Error(txt || "Payment recording failed.");
      }
      onPaymentSuccess();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Payment failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      style={{
        background: "var(--bg-subtle)",
        border: "1px solid var(--border-subtle)",
        borderRadius: "var(--radius-lg)",
        padding: "20px",
        margin: "16px 0"
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "10px",
          marginBottom: "16px"
        }}
      >
        <div>
          <strong style={{ fontSize: "16px", color: "var(--ink-900)" }}>
            Service Fee Settlement
          </strong>
          <div style={{ fontSize: "12.5px", color: "var(--ink-500)", marginTop: "2px" }}>
            {job.state === "COMPLETED" ? "Work completed. Clear payable balance:" : "Diagnostic inspection payment:"}
          </div>
        </div>
        <span
          style={{
            fontSize: "20px",
            fontWeight: 800,
            color: "var(--brand-blue)",
            fontFamily: "var(--font-display)"
          }}
        >
          ₹{amountDue}
        </span>
      </div>

      {err && (
        <div
          role="alert"
          style={{
            background: "var(--status-danger-bg)",
            color: "var(--status-danger)",
            padding: "10px 14px",
            borderRadius: "var(--radius-sm)",
            fontSize: "13px",
            marginBottom: "14px",
            border: "1px solid var(--status-danger-border)"
          }}
        >
          {err}
        </div>
      )}

      {/* Payment Method Selector */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px", marginBottom: "16px" }}>
        <button
          type="button"
          onClick={() => setMethod("COMPANY_UPI")}
          style={{
            padding: "12px",
            borderRadius: "var(--radius-md)",
            border: method === "COMPANY_UPI" ? "2px solid var(--brand-blue)" : "1px solid var(--border-subtle)",
            background: method === "COMPANY_UPI" ? "var(--brand-blue-subtle)" : "#FFFFFF",
            color: method === "COMPANY_UPI" ? "var(--brand-blue)" : "var(--ink-700)",
            fontWeight: 600,
            fontSize: "13px",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: "8px",
            cursor: "pointer",
            transition: "all 0.15s ease"
          }}
        >
          <CreditCard size={16} />
          <span>Company UPI</span>
        </button>

        <button
          type="button"
          onClick={() => setMethod("CASH")}
          style={{
            padding: "12px",
            borderRadius: "var(--radius-md)",
            border: method === "CASH" ? "2px solid var(--brand-blue)" : "1px solid var(--border-subtle)",
            background: method === "CASH" ? "var(--brand-blue-subtle)" : "#FFFFFF",
            color: method === "CASH" ? "var(--brand-blue)" : "var(--ink-700)",
            fontWeight: 600,
            fontSize: "13px",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: "8px",
            cursor: "pointer",
            transition: "all 0.15s ease"
          }}
        >
          <Banknote size={16} />
          <span>Cash Handover</span>
        </button>
      </div>

      {method === "COMPANY_UPI" ? (
        <div>
          {upiIntent && !upiIntent.enabled ? (
            <div
              style={{
                background: "var(--status-warning-bg)",
                border: "1px solid var(--status-warning-border)",
                borderRadius: "var(--radius-sm)",
                padding: "12px 14px",
                fontSize: "13px",
                color: "#92400E",
                marginBottom: "14px"
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "6px", marginBottom: "4px" }}>
                <ShieldAlert size={16} style={{ color: "#D97706" }} />
                <strong>Direct Company UPI Gateway Disabled</strong>
              </div>
              <div>
                Official Fixmate VPA is currently undergoing founder configuration. Please pay via Cash Handover or provide a transaction UTR below for manual operations review.
              </div>
            </div>
          ) : upiIntent?.upiUri ? (
            <div style={{ marginBottom: "14px", textAlign: "center" }}>
              <a
                href={upiIntent.upiUri}
                className="btn btn-primary"
                style={{ display: "inline-flex", width: "100%", justifyContent: "center" }}
              >
                Open UPI App (Pay ₹{amountDue})
              </a>
              <div style={{ fontSize: "11.5px", color: "var(--ink-500)", marginTop: "6px" }}>
                VPA: <strong>{upiIntent.vpa}</strong>
              </div>
            </div>
          ) : null}

          <div className="form-group" style={{ marginBottom: "14px" }}>
            <label className="form-label">
              <span>UPI Transaction Reference (UTR / Txn ID)</span>
              <span style={{ color: "var(--ink-500)", fontSize: "11.5px", marginLeft: "6px" }}>
                (Unverified evidence until verified by admin)
              </span>
            </label>
            <input
              type="text"
              className="input"
              placeholder="e.g. 431289102938"
              value={utr}
              onChange={e => setUtr(e.target.value)}
            />
          </div>

          <Button
            variant="primary"
            fullWidth
            disabled={busy || !utr.trim()}
            loading={busy}
            onClick={() => handlePayment("COMPANY_UPI")}
          >
            Submit UTR Reference (₹{amountDue})
          </Button>
        </div>
      ) : (
        <div>
          <div
            style={{
              background: "var(--brand-blue-subtle)",
              border: "1px solid var(--brand-blue-border)",
              borderRadius: "var(--radius-sm)",
              padding: "12px 14px",
              fontSize: "13px",
              color: "var(--ink-800)",
              marginBottom: "14px",
              display: "flex",
              alignItems: "flex-start",
              gap: "8px"
            }}
          >
            <CheckCircle2 size={16} style={{ color: "var(--brand-blue)", flexShrink: 0, marginTop: "2px" }} />
            <div>
              <strong>Instant Customer Obligation Settlement:</strong> Handing ₹{amountDue} in physical cash to your technician immediately discharges your customer balance to <strong>₹0 (Settled in Full)</strong>. The specialist holds the cash as an internal company liability pending shift-end deposit to Fixmate accounts.
            </div>
          </div>

          <Button
            variant="lime"
            fullWidth
            disabled={busy}
            loading={busy}
            onClick={() => handlePayment("CASH")}
          >
            {role === "TECHNICIAN" ? `Confirm Cash Collection from Customer (Cust. Balance ₹0)` : `Handed ₹${amountDue} Cash (Discharge Customer Balance to ₹0)`}
          </Button>
        </div>
      )}
    </div>
  );
}
