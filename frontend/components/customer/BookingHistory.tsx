"use client";

import { useState } from "react";
import { Job } from "@/types";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { DigitalReceiptModal } from "./DigitalReceiptModal";
import { Receipt } from "lucide-react";

interface BookingHistoryProps {
  jobs: Job[];
  csrf: string;
  onOpenReceipt?: (jobId: string) => void;
  apiPrefix?: string;
}

export function BookingHistory({ jobs, apiPrefix = "/api/v1/work" }: BookingHistoryProps) {
  const [filter, setFilter] = useState<"ALL" | "COMPLETED" | "CANCELLED">("ALL");
  const [selectedReceiptJobId, setSelectedReceiptJobId] = useState<string | null>(null);

  const pastJobs = jobs.filter(j =>
    filter === "COMPLETED"
      ? j.state === "COMPLETED"
      : filter === "CANCELLED"
      ? j.state === "CANCELLED" || j.state === "UNAVAILABLE"
      : j.state === "COMPLETED" || j.state === "CANCELLED" || j.state === "UNAVAILABLE"
  );

  return (
    <div style={{ marginTop: "32px" }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "12px",
          marginBottom: "16px"
        }}
      >
        <div>
          <span style={{ fontSize: "11.5px", fontWeight: 700, textTransform: "uppercase", color: "var(--brand-blue)", letterSpacing: "0.04em" }}>
            Activity Record
          </span>
          <h3 style={{ margin: "2px 0 0", fontSize: "18px", fontWeight: 700, color: "var(--ink-900)" }}>
            Booking History & Invoices
          </h3>
        </div>

        <div style={{ display: "flex", gap: "8px" }}>
          <button
            type="button"
            onClick={() => setFilter("ALL")}
            style={{
              padding: "6px 12px",
              borderRadius: "var(--radius-pill)",
              border: "1px solid var(--border-subtle)",
              background: filter === "ALL" ? "var(--ink-900)" : "#FFFFFF",
              color: filter === "ALL" ? "#FFFFFF" : "var(--ink-700)",
              fontSize: "12.5px",
              fontWeight: 600,
              cursor: "pointer",
              transition: "all 0.15s ease"
            }}
          >
            All Past ({jobs.filter(j => ["COMPLETED", "CANCELLED", "UNAVAILABLE"].includes(j.state)).length})
          </button>
          <button
            type="button"
            onClick={() => setFilter("COMPLETED")}
            style={{
              padding: "6px 12px",
              borderRadius: "var(--radius-pill)",
              border: "1px solid var(--border-subtle)",
              background: filter === "COMPLETED" ? "var(--ink-900)" : "#FFFFFF",
              color: filter === "COMPLETED" ? "#FFFFFF" : "var(--ink-700)",
              fontSize: "12.5px",
              fontWeight: 600,
              cursor: "pointer",
              transition: "all 0.15s ease"
            }}
          >
            Completed
          </button>
          <button
            type="button"
            onClick={() => setFilter("CANCELLED")}
            style={{
              padding: "6px 12px",
              borderRadius: "var(--radius-pill)",
              border: "1px solid var(--border-subtle)",
              background: filter === "CANCELLED" ? "var(--ink-900)" : "#FFFFFF",
              color: filter === "CANCELLED" ? "#FFFFFF" : "var(--ink-700)",
              fontSize: "12.5px",
              fontWeight: 600,
              cursor: "pointer",
              transition: "all 0.15s ease"
            }}
          >
            Cancelled
          </button>
        </div>
      </div>

      {pastJobs.length === 0 ? (
        <div
          style={{
            background: "var(--bg-subtle)",
            border: "1px solid var(--border-subtle)",
            borderRadius: "var(--radius-md)",
            padding: "32px 20px",
            textAlign: "center",
            color: "var(--ink-500)",
            fontSize: "13.5px"
          }}
        >
          No past booking records in this category.
        </div>
      ) : (
        <div style={{ display: "grid", gap: "12px" }}>
          {pastJobs.map(j => {
            const finalAmount =
              j.quote ??
              (j.tyre === "Tube-type" ? j.tube_price : j.price) ??
              j.inspection_fee ??
              0;

            return (
              <div
                key={j.id}
                style={{
                  background: "var(--bg-card)",
                  border: "1px solid var(--border-subtle)",
                  borderRadius: "var(--radius-md)",
                  padding: "16px 20px",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: "14px",
                  boxShadow: "var(--shadow-xs)"
                }}
              >
                <div>
                  <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "4px" }}>
                    <strong style={{ fontSize: "15px", color: "var(--ink-900)" }}>
                      {j.service}
                    </strong>
                    <Badge
                      variant={
                        j.state === "COMPLETED"
                          ? "verified"
                          : j.state === "CANCELLED"
                          ? "danger"
                          : "neutral"
                      }
                    >
                      {j.state}
                    </Badge>
                  </div>
                  <div style={{ fontSize: "12.5px", color: "var(--ink-600)" }}>
                    {j.address} · Specialist: {j.technician_name || "Unassigned"}
                  </div>
                  {j.cancel_reason && (
                    <div style={{ fontSize: "12px", color: "var(--status-danger)", marginTop: "2px" }}>
                      Reason: {j.cancel_reason}
                    </div>
                  )}
                </div>

                <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
                  {j.state === "COMPLETED" && (
                    <div style={{ textAlign: "right" }}>
                      <div style={{ fontSize: "15px", fontWeight: 800, color: "var(--ink-900)" }}>
                        ₹{finalAmount}
                      </div>
                      <small style={{ color: j.paid ? "var(--status-success)" : "var(--status-warning)", fontWeight: 600 }}>
                        {j.paid ? "Settled Paid" : "Payment Pending"}
                      </small>
                    </div>
                  )}

                  {j.paid && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setSelectedReceiptJobId(j.id)}
                      icon={<Receipt size={14} />}
                    >
                      Receipt
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {selectedReceiptJobId && (
        <DigitalReceiptModal
          jobId={selectedReceiptJobId}
          isOpen={true}
          onClose={() => setSelectedReceiptJobId(null)}
          apiPrefix={apiPrefix}
        />
      )}
    </div>
  );
}
