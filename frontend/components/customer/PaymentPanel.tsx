"use client";

import { useEffect, useState } from "react";
import { Job } from "@/types";
import { Button } from "@/components/ui/Button";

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
  const [method, setMethod] = useState<"CASH" | "COMPANY_UPI">("COMPANY_UPI");
  const [upiIntent, setUpiIntent] = useState<{
    enabled?: boolean;
    verified?: boolean;
    vpa?: string;
    payeeName?: string;
    amount?: number;
    upiUri?: string;
    message?: string;
  } | null>(null);
  const [utr, setUtr] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const amountDue =
    job.quote ??
    (job.tyre === "Tube-type" ? job.tube_price : job.price) ??
    job.inspection_fee ??
    0;

  useEffect(() => {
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
  }, [job.id, apiPrefix]);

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
      className="payment-card"
      style={{
        background: "var(--color-surface)",
        border: "1px solid var(--color-border)",
        borderRadius: "10px",
        padding: "16px",
        margin: "12px 0"
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "8px",
          marginBottom: "12px"
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <span style={{ fontSize: "18px" }}>💳</span>
          <strong style={{ fontSize: "15px", color: "var(--color-primary-navy)" }}>
            Payment Settlement
          </strong>
        </div>
        <span
          style={{
            fontSize: "16px",
            fontWeight: "bold",
            color: "var(--color-primary-teal)",
            background: "#E6F4F5",
            padding: "4px 10px",
            borderRadius: "6px"
          }}
        >
          Due: ₹{amountDue}
        </span>
      </div>

      {err && (
        <div
          style={{
            padding: "8px 12px",
            background: "#FEE2E2",
            border: "1px solid #FECACA",
            color: "#991B1B",
            borderRadius: "6px",
            fontSize: "13px",
            marginBottom: "12px"
          }}
        >
          {err}
        </div>
      )}

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px", marginBottom: "14px" }}>
        <button
          type="button"
          onClick={() => setMethod("COMPANY_UPI")}
          style={{
            padding: "10px",
            borderRadius: "8px",
            border: method === "COMPANY_UPI" ? "2px solid var(--color-primary-teal)" : "1px solid var(--color-border)",
            background: method === "COMPANY_UPI" ? "#E6F4F5" : "white",
            color: method === "COMPANY_UPI" ? "var(--color-primary-teal)" : "var(--color-text)",
            fontWeight: 600,
            fontSize: "13px",
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: "6px",
            transition: "all 0.15s ease"
          }}
        >
          <span>📱</span> Company UPI
        </button>
        <button
          type="button"
          onClick={() => setMethod("CASH")}
          style={{
            padding: "10px",
            borderRadius: "8px",
            border: method === "CASH" ? "2px solid var(--color-primary-teal)" : "1px solid var(--color-border)",
            background: method === "CASH" ? "#E6F4F5" : "white",
            color: method === "CASH" ? "var(--color-primary-teal)" : "var(--color-text)",
            fontWeight: 600,
            fontSize: "13px",
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: "6px",
            transition: "all 0.15s ease"
          }}
        >
          <span>💵</span> Cash at Location
        </button>
      </div>

      {method === "COMPANY_UPI" ? (
        <div
          style={{
            background: "#ffffff",
            border: "1px solid var(--color-border)",
            borderRadius: "8px",
            padding: "14px"
          }}
        >
          {!upiIntent?.enabled ? (
            <div
              style={{
                background: "#FEF3C7",
                border: "1px solid #FDE047",
                borderRadius: "8px",
                padding: "12px",
                color: "#92400E"
              }}
            >
              <p
                style={{
                  margin: "0 0 4px",
                  fontSize: "13px",
                  fontWeight: "bold",
                  display: "flex",
                  alignItems: "center",
                  gap: "6px"
                }}
              >
                <span>🔒</span> Official Company UPI Initiation Disabled
              </p>
              <p style={{ margin: 0, fontSize: "12px", lineHeight: "1.4" }}>
                Receiving account verification is pending founder setup. Real digital UPI
                collection is disabled to protect customers from unverified payment channels.
                Please settle via <strong>Cash at Location</strong>.
              </p>
            </div>
          ) : (
            <>
              <div
                style={{
                  background: "#F0FDF4",
                  border: "1px solid #DCFCE7",
                  padding: "10px 12px",
                  borderRadius: "6px",
                  marginBottom: "12px"
                }}
              >
                <div style={{ fontSize: "12px", color: "#166534" }}>
                  <strong>Verified Fixmate Account:</strong>
                </div>
                <div style={{ fontSize: "14px", fontWeight: "bold", color: "#166534" }}>
                  {upiIntent.vpa} ({upiIntent.payeeName})
                </div>
              </div>

              {upiIntent.upiUri && (
                <div style={{ margin: "10px 0" }}>
                  <a
                    href={upiIntent.upiUri}
                    style={{
                      display: "block",
                      textAlign: "center",
                      padding: "10px 16px",
                      background: "var(--color-primary-teal)",
                      color: "white",
                      borderRadius: "8px",
                      textDecoration: "none",
                      fontSize: "13px",
                      fontWeight: 600
                    }}
                  >
                    📱 Open in UPI App (GPay / PhonePe / Paytm)
                  </a>
                </div>
              )}

              <div style={{ marginTop: "12px" }}>
                <label style={{ fontSize: "12px", fontWeight: 600, display: "block", marginBottom: "4px" }}>
                  12-digit UPI Reference / UTR Number:
                  <input
                    value={utr}
                    onChange={e => setUtr(e.target.value)}
                    placeholder="e.g. 432109876543"
                    maxLength={40}
                    style={{
                      width: "100%",
                      padding: "8px 12px",
                      borderRadius: "6px",
                      border: "1px solid var(--color-border)",
                      fontSize: "13px",
                      marginTop: "4px",
                      boxSizing: "border-box"
                    }}
                  />
                </label>
                <small
                  style={{
                    display: "block",
                    color: "var(--color-text-secondary)",
                    margin: "4px 0 10px",
                    fontSize: "11px",
                    lineHeight: "1.3"
                  }}
                >
                  * Submitting UTR provides unverified payment evidence. Your receipt will remain{" "}
                  <strong>PENDING VERIFICATION</strong> until reconciled against company bank statements.
                </small>
                <Button
                  variant="primary"
                  fullWidth
                  disabled={busy || !utr.trim()}
                  loading={busy}
                  onClick={() => void handlePayment("COMPANY_UPI")}
                >
                  Submit UPI Evidence (₹{amountDue})
                </Button>
              </div>
            </>
          )}
        </div>
      ) : (
        <div
          style={{
            background: "#ffffff",
            border: "1px solid var(--color-border)",
            borderRadius: "8px",
            padding: "14px"
          }}
        >
          <p
            style={{
              fontSize: "13px",
              margin: "0 0 10px",
              color: "var(--color-text)",
              lineHeight: "1.4"
            }}
          >
            {role === "TECHNICIAN" || role === "ADMIN"
              ? `Technician collects cash of ₹${amountDue} in person. This cash must be handed over to operations for official verification.`
              : `Hand ₹${amountDue} cash directly to the technician. The technician will record cash collection on their app.`}
          </p>
          {(role === "TECHNICIAN" || role === "ADMIN") && (
            <Button
              variant="primary"
              fullWidth
              disabled={busy}
              loading={busy}
              onClick={() => void handlePayment("CASH")}
            >
              Confirm Cash Collection (₹{amountDue})
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
