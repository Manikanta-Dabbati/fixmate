"use client";

import { useEffect, useState } from "react";
import { ReconData } from "@/types";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";

interface AdminReconciliationViewProps {
  csrf: string;
  apiPrefix?: string;
}

export function AdminReconciliationView({
  csrf,
  apiPrefix = "/api/v1/work"
}: AdminReconciliationViewProps) {
  const [data, setData] = useState<ReconData | null>(null);
  const [loading, setLoading] = useState(true);
  const [verifyingId, setVerifyingId] = useState<number | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let active = true;
    const fetchRecon = async () => {
      try {
        const res = await fetch(`${apiPrefix}/admin/reconciliation`, { cache: "no-store" });
        if (res.ok && active) {
          const json: ReconData = await res.json();
          setData(json);
        }
      } catch {
        // ignore
      } finally {
        if (active) setLoading(false);
      }
    };
    void fetchRecon();
    return () => {
      active = false;
    };
  }, [refreshKey, apiPrefix]);

  async function verifyPayment(paymentId: number) {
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
      <div
        style={{
          background: "#ffffff",
          border: "1px solid var(--color-border)",
          borderRadius: "12px",
          padding: "20px",
          margin: "20px 0",
          boxShadow: "0 2px 8px rgba(0,0,0,0.04)"
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "20px" }}>
          <div>
            <Skeleton width="280px" height="22px" style={{ marginBottom: "6px" }} />
            <Skeleton width="380px" height="14px" />
          </div>
          <Skeleton width="120px" height="34px" borderRadius="8px" />
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: "12px", marginBottom: "20px" }}>
          {[1, 2, 3, 4].map(i => (
            <div key={i} style={{ padding: "14px", background: "var(--color-surface)", borderRadius: "8px", border: "1px solid var(--color-border)" }}>
              <Skeleton width="90px" height="12px" style={{ marginBottom: "8px" }} />
              <Skeleton width="110px" height="24px" />
            </div>
          ))}
        </div>

        <div style={{ display: "grid", gap: "10px" }}>
          <Skeleton width="100%" height="40px" borderRadius="8px" />
          <Skeleton width="100%" height="48px" borderRadius="8px" />
          <Skeleton width="100%" height="48px" borderRadius="8px" />
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div style={{ padding: "20px", textAlign: "center", color: "var(--color-text-secondary)" }}>
        Reconciliation summary currently unavailable.
      </div>
    );
  }

  return (
    <div
      style={{
        background: "#ffffff",
        border: "1px solid var(--color-border)",
        borderRadius: "12px",
        padding: "20px",
        margin: "20px 0",
        boxShadow: "0 2px 8px rgba(0,0,0,0.04)"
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
          <h3 style={{ margin: 0, fontSize: "17px", color: "var(--color-primary-navy)" }}>
            💵 Financial Reconciliation & Settlement Audit
          </h3>
          <p style={{ margin: "2px 0 0", fontSize: "12px", color: "var(--color-text-secondary)" }}>
            Multi-tier audit: verified funds, field cash handovers, and UTR bank verification
          </p>
        </div>

        <Button
          variant="secondary"
          size="sm"
          onClick={() => setRefreshKey(k => k + 1)}
        >
          🔄 Refresh Ledger
        </Button>
      </div>

      {/* KPI Stat Cards */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
          gap: "12px",
          marginBottom: "20px"
        }}
      >
        <div
          style={{
            background: "var(--color-surface)",
            padding: "12px",
            borderRadius: "8px",
            border: "1px solid var(--color-border)"
          }}
        >
          <small style={{ color: "var(--color-text-secondary)", fontSize: "11px", display: "block" }}>
            Total Verified Revenue
          </small>
          <strong style={{ fontSize: "18px", color: "var(--color-primary-navy)" }}>
            ₹{data.summary.totalCollected}
          </strong>
        </div>

        <div
          style={{
            background: "var(--color-surface)",
            padding: "12px",
            borderRadius: "8px",
            border: "1px solid var(--color-border)"
          }}
        >
          <small style={{ color: "var(--color-text-secondary)", fontSize: "11px", display: "block" }}>
            Verified Cash Settled
          </small>
          <strong style={{ fontSize: "18px", color: "var(--color-accent-amber)" }}>
            ₹{data.summary.cashCollected}
          </strong>
        </div>

        <div
          style={{
            background: "var(--color-surface)",
            padding: "12px",
            borderRadius: "8px",
            border: "1px solid var(--color-border)"
          }}
        >
          <small style={{ color: "var(--color-text-secondary)", fontSize: "11px", display: "block" }}>
            Verified Company UPI
          </small>
          <strong style={{ fontSize: "18px", color: "#166534" }}>
            ₹{data.summary.upiCollected}
          </strong>
        </div>

        <div
          style={{
            background: data.summary.pendingCashHandover > 0 ? "#FEF2F2" : "var(--color-surface)",
            padding: "12px",
            borderRadius: "8px",
            border: data.summary.pendingCashHandover > 0 ? "1px solid #FECACA" : "1px solid var(--color-border)"
          }}
        >
          <small
            style={{
              color: data.summary.pendingCashHandover > 0 ? "#991B1B" : "var(--color-text-secondary)",
              fontSize: "11px",
              display: "block"
            }}
          >
            Cash Pending Handover
          </small>
          <strong style={{ fontSize: "18px", color: data.summary.pendingCashHandover > 0 ? "#DC2626" : "var(--color-primary-navy)" }}>
            ₹{data.summary.pendingCashHandover}
          </strong>
        </div>

        <div
          style={{
            background: data.summary.pendingUpiVerification > 0 ? "#FFFBEB" : "var(--color-surface)",
            padding: "12px",
            borderRadius: "8px",
            border: data.summary.pendingUpiVerification > 0 ? "1px solid #FDE68A" : "1px solid var(--color-border)"
          }}
        >
          <small
            style={{
              color: data.summary.pendingUpiVerification > 0 ? "#92400E" : "var(--color-text-secondary)",
              fontSize: "11px",
              display: "block"
            }}
          >
            UPI Pending Verification
          </small>
          <strong style={{ fontSize: "18px", color: data.summary.pendingUpiVerification > 0 ? "#D97706" : "var(--color-primary-navy)" }}>
            ₹{data.summary.pendingUpiVerification}
          </strong>
        </div>

        <div
          style={{
            background: "var(--color-surface)",
            padding: "12px",
            borderRadius: "8px",
            border: "1px solid var(--color-border)"
          }}
        >
          <small style={{ color: "var(--color-text-secondary)", fontSize: "11px", display: "block" }}>
            Rejected Settlements
          </small>
          <strong style={{ fontSize: "18px", color: "#64748B" }}>
            {data.summary.rejectedPaymentsCount}
          </strong>
        </div>
      </div>

      {/* Ledger Table */}
      <h4 style={{ margin: "16px 0 10px", fontSize: "14px", color: "var(--color-primary-navy)" }}>
        Payment Records & Settlement Auditing
      </h4>

      {data.payments.length === 0 ? (
        <div style={{ textAlign: "center", padding: "20px", color: "var(--color-text-secondary)", fontSize: "13px" }}>
          No payments recorded yet.
        </div>
      ) : (
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", fontSize: "12px", borderCollapse: "collapse" }}>
            <thead>
              <tr style={{ background: "var(--color-surface)", textAlign: "left", borderBottom: "1px solid var(--color-border)" }}>
                <th style={{ padding: "8px 10px" }}>Booking</th>
                <th style={{ padding: "8px 10px" }}>Customer</th>
                <th style={{ padding: "8px 10px" }}>Service</th>
                <th style={{ padding: "8px 10px" }}>Method</th>
                <th style={{ padding: "8px 10px" }}>Amount</th>
                <th style={{ padding: "8px 10px" }}>Collector</th>
                <th style={{ padding: "8px 10px" }}>Ref / UTR</th>
                <th style={{ padding: "8px 10px" }}>Status</th>
                <th style={{ padding: "8px 10px" }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {data.payments.map(p => (
                <tr key={p.id} style={{ borderBottom: "1px solid var(--color-border)" }}>
                  <td style={{ padding: "8px 10px", fontFamily: "monospace" }}>{p.booking.slice(0, 8)}…</td>
                  <td style={{ padding: "8px 10px" }}>{p.customer_name}</td>
                  <td style={{ padding: "8px 10px" }}>{p.service}</td>
                  <td style={{ padding: "8px 10px" }}>
                    <span style={{ fontWeight: 600 }}>{p.method}</span>
                  </td>
                  <td style={{ padding: "8px 10px", fontWeight: "bold" }}>₹{p.amount}</td>
                  <td style={{ padding: "8px 10px" }}>{p.collected_by_name}</td>
                  <td style={{ padding: "8px 10px", fontSize: "11px", color: "var(--color-text-secondary)" }}>
                    {p.transaction_ref || "—"}
                  </td>
                  <td style={{ padding: "8px 10px" }}>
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
                    {p.rejection_reason && (
                      <div style={{ fontSize: "10px", color: "#DC2626", marginTop: "2px" }}>
                        {p.rejection_reason}
                      </div>
                    )}
                  </td>
                  <td style={{ padding: "8px 10px" }}>
                    {(p.status === "COLLECTED_BY_TECHNICIAN" || p.status === "PENDING_VERIFICATION") && (
                      <div style={{ display: "flex", gap: "6px" }}>
                        <Button
                          variant="primary"
                          size="sm"
                          disabled={verifyingId === p.id}
                          loading={verifyingId === p.id}
                          onClick={() => void verifyPayment(p.id)}
                          style={{ padding: "3px 8px", fontSize: "11px" }}
                        >
                          Verify
                        </Button>
                        <Button
                          variant="danger"
                          size="sm"
                          disabled={verifyingId === p.id}
                          onClick={() => void rejectPayment(p.id)}
                          style={{ padding: "3px 8px", fontSize: "11px" }}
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
