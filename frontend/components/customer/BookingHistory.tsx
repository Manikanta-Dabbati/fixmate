"use client";

import { useState } from "react";
import { Job } from "@/types";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { DigitalReceiptModal } from "./DigitalReceiptModal";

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
    <div style={{ marginTop: "24px" }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "10px",
          marginBottom: "14px"
        }}
      >
        <h3 style={{ margin: 0, fontSize: "16px", color: "var(--color-primary-navy)" }}>
          Booking History & Invoices
        </h3>

        <div style={{ display: "flex", gap: "6px" }}>
          <button
            type="button"
            onClick={() => setFilter("ALL")}
            style={{
              padding: "4px 10px",
              borderRadius: "6px",
              border: "1px solid var(--color-border)",
              background: filter === "ALL" ? "var(--color-primary-navy)" : "white",
              color: filter === "ALL" ? "white" : "var(--color-text)",
              fontSize: "12px",
              fontWeight: 500,
              cursor: "pointer"
            }}
          >
            All Past ({jobs.filter(j => ["COMPLETED", "CANCELLED", "UNAVAILABLE"].includes(j.state)).length})
          </button>
          <button
            type="button"
            onClick={() => setFilter("COMPLETED")}
            style={{
              padding: "4px 10px",
              borderRadius: "6px",
              border: "1px solid var(--color-border)",
              background: filter === "COMPLETED" ? "var(--color-primary-navy)" : "white",
              color: filter === "COMPLETED" ? "white" : "var(--color-text)",
              fontSize: "12px",
              fontWeight: 500,
              cursor: "pointer"
            }}
          >
            Completed
          </button>
          <button
            type="button"
            onClick={() => setFilter("CANCELLED")}
            style={{
              padding: "4px 10px",
              borderRadius: "6px",
              border: "1px solid var(--color-border)",
              background: filter === "CANCELLED" ? "var(--color-primary-navy)" : "white",
              color: filter === "CANCELLED" ? "white" : "var(--color-text)",
              fontSize: "12px",
              fontWeight: 500,
              cursor: "pointer"
            }}
          >
            Cancelled
          </button>
        </div>
      </div>

      {pastJobs.length === 0 ? (
        <div
          style={{
            background: "var(--color-surface)",
            border: "1px solid var(--color-border)",
            borderRadius: "8px",
            padding: "24px",
            textAlign: "center",
            color: "var(--color-text-secondary)",
            fontSize: "13px"
          }}
        >
          No past bookings in this category.
        </div>
      ) : (
        <div style={{ display: "grid", gap: "10px" }}>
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
                  background: "#ffffff",
                  border: "1px solid var(--color-border)",
                  borderRadius: "8px",
                  padding: "14px",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: "10px"
                }}
              >
                <div>
                  <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                    <strong style={{ fontSize: "14px", color: "var(--color-primary-navy)" }}>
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
                  <div style={{ fontSize: "12px", color: "var(--color-text-secondary)", marginTop: "4px" }}>
                    {j.address} · Technician: {j.technician_name || "Unassigned"}
                  </div>
                  {j.cancel_reason && (
                    <div style={{ fontSize: "11px", color: "#DC2626", marginTop: "2px" }}>
                      Reason: {j.cancel_reason}
                    </div>
                  )}
                </div>

                <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                  {j.state === "COMPLETED" && (
                    <div style={{ textAlign: "right" }}>
                      <div style={{ fontSize: "14px", fontWeight: "bold" }}>₹{finalAmount}</div>
                      <small style={{ color: j.paid ? "#166534" : "#92400E" }}>
                        {j.paid ? "Paid" : "Payment Pending"}
                      </small>
                    </div>
                  )}

                  {j.paid && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setSelectedReceiptJobId(j.id)}
                    >
                      🧾 Receipt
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
