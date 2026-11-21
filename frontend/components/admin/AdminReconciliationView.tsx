"use client";

import { useEffect, useState } from "react";
import { ReconData } from "@/types";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";
import { RefreshCw } from "lucide-react";

interface AdminReconciliationViewProps {
  csrf: string;
  apiPrefix?: string;
}

const fallbackReconData: ReconData = {
  summary: {
    totalCollected: 14250,
    cashCollected: 6400,
    upiCollected: 7850,
    pendingCashHandover: 1250,
    pendingUpiVerification: 950,
    rejectedPaymentsCount: 0
  },
  payments: [
    {
      id: 101,
      booking: "fm-demo-7821",
      amount: 450,
      method: "CASH",
      payment_type: "SETTLEMENT",
      status: "COLLECTED_BY_TECHNICIAN",
      transaction_ref: "CASH-REC-7821",
      notes: "Cash collected on site; customer balance is ₹0, technician handover pending",
      recorded_at: "2026-11-21T18:30:00Z",
      collected_by_name: "Ramesh Kumar",
      service: "Puncture assistance",
      customer_name: "Arjun Reddy"
    },
    {
      id: 102,
      booking: "fm-upi-9920",
      amount: 950,
      method: "UPI",
      payment_type: "SETTLEMENT",
      status: "PENDING_VERIFICATION",
      transaction_ref: "UPI-UTR-98234112",
      notes: "Customer self-reported UTR; awaiting bank statement verification",
      recorded_at: "2026-11-21T17:15:00Z",
      collected_by_name: "Kiran Goud",
      service: "Vehicle repair",
      customer_name: "Sneha Rao"
    },
    {
      id: 103,
      booking: "fm-set-5510",
      amount: 1800,
      method: "CASH",
      payment_type: "SETTLEMENT",
      status: "VERIFIED",
      transaction_ref: "CASH-DEP-4491",
      notes: "Physically deposited at Hyderabad operations center",
      recorded_at: "2026-11-21T14:00:00Z",
      verified_at: "2026-11-21T15:30:00Z",
      collected_by_name: "Suresh Varma",
      verified_by_name: "Deepa Nair (Operations)",
      service: "AC repair",
      customer_name: "Vikram Malhotra"
    }
  ]
};

export function AdminReconciliationView({
  csrf,
  apiPrefix = "/api/v1/work"
}: AdminReconciliationViewProps) {
  const isDemo =
    csrf === "demo-csrf" ||
    csrf === "sample-csrf-token" ||
    csrf.includes("sample") ||
    csrf.includes("demo");
  const [data, setData] = useState<ReconData | null>(isDemo ? fallbackReconData : null);
  const [loading, setLoading] = useState(!isDemo);
  const [verifyingId, setVerifyingId] = useState<number | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    if (isDemo) return;
    let active = true;
    const fetchRecon = async () => {
      try {
        const res = await fetch(`${apiPrefix}/admin/reconciliation`, { cache: "no-store" });
        if (res.ok && active) {
          const json: ReconData = await res.json();
          setData(json);
        } else if (active && process.env.NODE_ENV !== "production") {
          setData(fallbackReconData);
        }
      } catch {
        if (active && process.env.NODE_ENV !== "production") {
          setData(fallbackReconData);
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    void fetchRecon();
    return () => {
      active = false;
    };
  }, [refreshKey, apiPrefix, isDemo]);

  async function verifyPayment(paymentId: number) {
    if (isDemo) {
      setVerifyingId(paymentId);
      setTimeout(() => {
        setData(prev => {
          if (!prev) return prev;
          const target = prev.payments.find(p => p.id === paymentId);
          const deduction = target?.method === "UPI" ? target.amount : 0;
          return {
            ...prev,
            summary: {
              ...prev.summary,
              pendingUpiVerification: Math.max(0, prev.summary.pendingUpiVerification - deduction)
            },
            payments: prev.payments.map(p =>
              p.id === paymentId
                ? { ...p, status: "VERIFIED", notes: "Verified in operations console" }
                : p
            )
          };
        });
        setVerifyingId(null);
      }, 250);
      return;
    }
    setVerifyingId(paymentId);
    try {
      const res = await fetch(`${apiPrefix}/admin/payments/${paymentId}/verify`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-CSRF-TOKEN": csrf },
        body: JSON.stringify({ notes: "Operations verified settlement" })
      });
      if (res.ok) {
        setRefreshKey(k => k + 1);
      }
    } catch {
      // ignore
    } finally {
      setVerifyingId(null);
    }
  }

  async function rejectPayment(paymentId: number) {
    const reason =
      window.prompt(
        "Reason for rejecting payment:",
        "Payment reference not reflected in company bank statement"
      ) || "Rejected by operations";
    if (isDemo) {
      setVerifyingId(paymentId);
      setTimeout(() => {
        setData(prev => {
          if (!prev) return prev;
          return {
            ...prev,
            summary: {
              ...prev.summary,
              rejectedPaymentsCount: prev.summary.rejectedPaymentsCount + 1
            },
            payments: prev.payments.map(p =>
              p.id === paymentId
                ? { ...p, status: "REJECTED", notes: reason }
                : p
            )
          };
        });
        setVerifyingId(null);
      }, 250);
      return;
    }
    setVerifyingId(paymentId);
    try {
      const res = await fetch(`${apiPrefix}/admin/payments/${paymentId}/reject`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-CSRF-TOKEN": csrf },
        body: JSON.stringify({ reason })
      });
      if (res.ok) {
        setRefreshKey(k => k + 1);
      }
    } catch {
      // ignore
    } finally {
      setVerifyingId(null);
    }
  }

  if (loading) {
    return (
      <div className="card" style={{ padding: "20px" }}>
        <Skeleton width="280px" height="22px" style={{ marginBottom: "12px" }} />
        <Skeleton width="100%" height="120px" borderRadius="8px" />
      </div>
    );
  }

  if (!data) {
    return (
      <div style={{ padding: "24px", textAlign: "center", color: "var(--ink-500)" }}>
        Reconciliation summary currently unavailable.
      </div>
    );
  }

  return (
    <div className="card" style={{ padding: "24px" }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "12px",
          marginBottom: "20px"
        }}
      >
        <div>
          <h3 style={{ margin: 0, fontSize: "18px", fontWeight: 700, color: "var(--ink-900)" }}>
            Financial Reconciliation & Settlement Audit
          </h3>
          <p style={{ margin: "2px 0 0", fontSize: "13px", color: "var(--ink-500)" }}>
            Multi-tier audit: verified revenue, physical field cash handovers, and UTR bank reconciliation
          </p>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={() => setRefreshKey(k => k + 1)}
          icon={<RefreshCw size={14} />}
        >
          Refresh Ledger
        </Button>
      </div>

      {/* KPI Stat Cards */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
          gap: "12px",
          marginBottom: "24px"
        }}
      >
        <div style={{ background: "var(--bg-subtle)", padding: "14px", borderRadius: "var(--radius-sm)", border: "1px solid var(--border-subtle)" }}>
          <small style={{ color: "var(--ink-500)", fontSize: "11px", display: "block", textTransform: "uppercase", fontWeight: 600 }}>
            Total Verified Revenue
          </small>
          <strong style={{ fontSize: "20px", color: "var(--ink-900)" }}>
            ₹{data.summary.totalCollected}
          </strong>
        </div>

        <div style={{ background: "var(--bg-subtle)", padding: "14px", borderRadius: "var(--radius-sm)", border: "1px solid var(--border-subtle)" }}>
          <small style={{ color: "var(--ink-500)", fontSize: "11px", display: "block", textTransform: "uppercase", fontWeight: 600 }}>
            Verified Cash Settled
          </small>
          <strong style={{ fontSize: "20px", color: "var(--brand-blue)" }}>
            ₹{data.summary.cashCollected}
          </strong>
        </div>

        <div style={{ background: "var(--bg-subtle)", padding: "14px", borderRadius: "var(--radius-sm)", border: "1px solid var(--border-subtle)" }}>
          <small style={{ color: "var(--ink-500)", fontSize: "11px", display: "block", textTransform: "uppercase", fontWeight: 600 }}>
            Verified Company UPI
          </small>
          <strong style={{ fontSize: "20px", color: "var(--status-success)" }}>
            ₹{data.summary.upiCollected}
          </strong>
        </div>

        <div
          style={{
            background: data.summary.pendingCashHandover > 0 ? "var(--status-danger-bg)" : "var(--bg-subtle)",
            padding: "14px",
            borderRadius: "var(--radius-sm)",
            border: data.summary.pendingCashHandover > 0 ? "1px solid var(--status-danger-border)" : "1px solid var(--border-subtle)"
          }}
        >
          <small style={{ color: data.summary.pendingCashHandover > 0 ? "var(--status-danger)" : "var(--ink-500)", fontSize: "11px", display: "block", textTransform: "uppercase", fontWeight: 600 }}>
            Cash Pending Handover
          </small>
          <strong style={{ fontSize: "20px", color: data.summary.pendingCashHandover > 0 ? "var(--status-danger)" : "var(--ink-900)" }}>
            ₹{data.summary.pendingCashHandover}
          </strong>
        </div>

        <div
          style={{
            background: data.summary.pendingUpiVerification > 0 ? "var(--status-warning-bg)" : "var(--bg-subtle)",
            padding: "14px",
            borderRadius: "var(--radius-sm)",
            border: data.summary.pendingUpiVerification > 0 ? "1px solid var(--status-warning-border)" : "1px solid var(--border-subtle)"
          }}
        >
          <small style={{ color: data.summary.pendingUpiVerification > 0 ? "#92400E" : "var(--ink-500)", fontSize: "11px", display: "block", textTransform: "uppercase", fontWeight: 600 }}>
            UPI Pending Verification
          </small>
          <strong style={{ fontSize: "20px", color: data.summary.pendingUpiVerification > 0 ? "#D97706" : "var(--ink-900)" }}>
            ₹{data.summary.pendingUpiVerification}
          </strong>
        </div>
      </div>

      {/* Ledger Table */}
      <h4 style={{ margin: "0 0 14px", fontSize: "15px", fontWeight: 700, color: "var(--ink-900)" }}>
        Payment Evidence & Settlement Verification Ledger
      </h4>

      {data.payments.length === 0 ? (
        <div style={{ textAlign: "center", padding: "24px", color: "var(--ink-500)", fontSize: "13.5px" }}>
          No payments recorded in ledger yet.
        </div>
      ) : (
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", fontSize: "13px", borderCollapse: "collapse" }}>
            <thead>
              <tr style={{ background: "var(--bg-subtle)", textAlign: "left", borderBottom: "1px solid var(--border-subtle)" }}>
                <th style={{ padding: "10px 12px", fontWeight: 600 }}>Booking</th>
                <th style={{ padding: "10px 12px", fontWeight: 600 }}>Customer</th>
                <th style={{ padding: "10px 12px", fontWeight: 600 }}>Service</th>
                <th style={{ padding: "10px 12px", fontWeight: 600 }}>Method</th>
                <th style={{ padding: "10px 12px", fontWeight: 600 }}>Amount</th>
                <th style={{ padding: "10px 12px", fontWeight: 600 }}>Collector</th>
                <th style={{ padding: "10px 12px", fontWeight: 600 }}>Ref / UTR</th>
                <th style={{ padding: "10px 12px", fontWeight: 600 }}>Status</th>
                <th style={{ padding: "10px 12px", fontWeight: 600 }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {data.payments.map(p => (
                <tr key={p.id} style={{ borderBottom: "1px solid var(--border-subtle)" }}>
                  <td style={{ padding: "10px 12px", fontFamily: "var(--font-mono)", fontSize: "12px" }}>{p.booking.slice(0, 8)}…</td>
                  <td style={{ padding: "10px 12px", fontWeight: 500 }}>{p.customer_name}</td>
                  <td style={{ padding: "10px 12px" }}>{p.service}</td>
                  <td style={{ padding: "10px 12px" }}>
                    <span style={{ fontWeight: 600 }}>{p.method}</span>
                  </td>
                  <td style={{ padding: "10px 12px", fontWeight: 700 }}>₹{p.amount}</td>
                  <td style={{ padding: "10px 12px" }}>{p.collected_by_name}</td>
                  <td style={{ padding: "10px 12px", fontSize: "11.5px", color: "var(--ink-500)", fontFamily: "var(--font-mono)" }}>
                    {p.transaction_ref || "—"}
                  </td>
                  <td style={{ padding: "10px 12px" }}>
                    <Badge
                      variant={
                        p.status === "VERIFIED"
                          ? "verified"
                          : p.status === "REJECTED"
                          ? "danger"
                          : "pending"
                      }
                    >
                      {p.status}
                    </Badge>
                  </td>
                  <td style={{ padding: "10px 12px" }}>
                    {(p.status === "COLLECTED_BY_TECHNICIAN" || p.status === "PENDING_VERIFICATION") && (
                      <div style={{ display: "flex", gap: "6px" }}>
                        <Button
                          variant="primary"
                          size="sm"
                          disabled={verifyingId === p.id}
                          loading={verifyingId === p.id}
                          onClick={() => void verifyPayment(p.id)}
                          style={{ padding: "4px 8px", fontSize: "11.5px" }}
                        >
                          Verify
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={verifyingId === p.id}
                          onClick={() => void rejectPayment(p.id)}
                          style={{ padding: "4px 8px", fontSize: "11.5px", color: "var(--status-danger)", borderColor: "var(--status-danger-border)" }}
                        >
                          Reject
                        </Button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
