"use client";

import { useEffect, useState } from "react";
import { Job, QuoteItemLine, QuoteRecord } from "@/types";
import { Button } from "@/components/ui/Button";

interface ItemizedQuoteBuilderProps {
  job: Job;
  onQuoteSubmit: (items: QuoteItemLine[], notes: string) => Promise<void>;
  busy?: boolean;
  apiPrefix?: string;
}

export function ItemizedQuoteBuilder({
  job,
  onQuoteSubmit,
  busy = false,
  apiPrefix = "/api/v1/work"
}: ItemizedQuoteBuilderProps) {
  const [items, setItems] = useState<QuoteItemLine[]>([
    {
      itemType: "LABOR",
      description: "Standard repair service",
      quantity: 1,
      unitPrice: 350,
      totalPrice: 350
    }
  ]);
  const [notes, setNotes] = useState("Estimated labor and replacement parts");
  const [quoteHistory, setQuoteHistory] = useState<QuoteRecord[]>([]);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const res = await fetch(`${apiPrefix}/bookings/${job.id}/quotes`, { cache: "no-store" });
        if (res.ok && active) {
          const list: QuoteRecord[] = await res.json();
          setQuoteHistory(list);
        }
      } catch {
        // ignore
      }
    })();
    return () => {
      active = false;
    };
  }, [job.id, apiPrefix]);

  function addItem() {
    setItems(prev => [
      ...prev,
      {
        itemType: "PARTS",
        description: "Replacement part",
        quantity: 1,
        unitPrice: 200,
        totalPrice: 200
      }
    ]);
  }

  function removeItem(index: number) {
    if (items.length <= 1) return;
    setItems(prev => prev.filter((_, i) => i !== index));
  }

  function updateItem(index: number, field: keyof QuoteItemLine, val: string | number) {
    setItems(prev => {
      const copy = [...prev];
      const cur = { ...copy[index] };
      if (field === "itemType") cur.itemType = val as "LABOR" | "PARTS" | "DIAGNOSTIC";
      if (field === "description") cur.description = String(val);
      if (field === "quantity") {
        cur.quantity = Math.max(1, Number(val));
        cur.totalPrice = cur.quantity * cur.unitPrice;
      }
      if (field === "unitPrice") {
        cur.unitPrice = Math.max(0, Number(val));
        cur.totalPrice = cur.quantity * cur.unitPrice;
      }
      copy[index] = cur;
      return copy;
    });
  }

  const grandTotal = items.reduce((sum, it) => sum + it.totalPrice, 0);

  return (
    <div
      style={{
        background: "var(--color-surface)",
        border: "1px solid var(--color-border)",
        borderRadius: "10px",
        padding: "16px",
        margin: "14px 0"
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: "6px"
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
          <span>📋</span>
          <strong style={{ fontSize: "15px", color: "var(--color-primary-navy)" }}>
            Itemized Repair Quotation
          </strong>
        </div>
        <span style={{ fontSize: "12px", color: "var(--color-text-secondary)" }}>
          Version {quoteHistory.length + 1}
        </span>
      </div>

      <p style={{ fontSize: "12px", color: "var(--color-text-secondary)", margin: "0 0 12px" }}>
        Specify labor and replacement parts with transparent pricing for the customer.
      </p>

      {/* Item rows */}
      <div style={{ display: "grid", gap: "8px" }}>
        {items.map((it, idx) => (
          <div
            key={idx}
            style={{
              display: "flex",
              gap: "6px",
              alignItems: "center",
              flexWrap: "wrap",
              background: "#ffffff",
              padding: "8px 10px",
              borderRadius: "6px",
              border: "1px solid var(--color-border)"
            }}
          >
            <select
              value={it.itemType}
              onChange={e => updateItem(idx, "itemType", e.target.value)}
              style={{
                width: "110px",
                padding: "6px 8px",
                borderRadius: "4px",
                border: "1px solid var(--color-border)",
                fontSize: "12px"
              }}
            >
              <option value="LABOR">Labor</option>
              <option value="PARTS">Parts</option>
              <option value="DIAGNOSTIC">Diagnostic</option>
            </select>

            <input
              value={it.description}
              onChange={e => updateItem(idx, "description", e.target.value)}
              placeholder="Description (e.g. Capacitor, Gas refill)"
              maxLength={200}
              required
              style={{
                flex: 1,
                minWidth: "140px",
                padding: "6px 8px",
                borderRadius: "4px",
                border: "1px solid var(--color-border)",
                fontSize: "12px"
              }}
            />

            <input
              type="number"
              min="1"
              value={it.quantity}
              onChange={e => updateItem(idx, "quantity", e.target.value)}
              title="Qty"
              style={{
                width: "55px",
                padding: "6px 4px",
                borderRadius: "4px",
                border: "1px solid var(--color-border)",
                fontSize: "12px",
                textAlign: "center"
              }}
            />

            <input
              type="number"
              min="0"
              value={it.unitPrice}
              onChange={e => updateItem(idx, "unitPrice", e.target.value)}
              title="Unit Price ₹"
              style={{
                width: "80px",
                padding: "6px 8px",
                borderRadius: "4px",
                border: "1px solid var(--color-border)",
                fontSize: "12px"
              }}
            />

            <span
              style={{
                fontSize: "13px",
                fontWeight: "bold",
                minWidth: "60px",
                textAlign: "right",
                color: "var(--color-primary-navy)"
              }}
            >
              ₹{it.totalPrice}
            </span>

            {items.length > 1 && (
              <button
                type="button"
                onClick={() => removeItem(idx)}
                style={{
                  background: "#FEE2E2",
                  color: "#991B1B",
                  border: "none",
                  borderRadius: "4px",
                  padding: "4px 8px",
                  fontSize: "12px",
                  cursor: "pointer"
                }}
              >
                ✕
              </button>
            )}
          </div>
        ))}
      </div>

      <div style={{ marginTop: "10px" }}>
        <button
          type="button"
          onClick={addItem}
          style={{
            background: "#ffffff",
            border: "1px dashed var(--color-primary-teal)",
            color: "var(--color-primary-teal)",
            borderRadius: "6px",
            padding: "6px 12px",
            fontSize: "12px",
            fontWeight: 600,
            cursor: "pointer"
          }}
        >
          + Add Line Item
        </button>
      </div>

      <div style={{ marginTop: "12px" }}>
        <label style={{ fontSize: "12px", fontWeight: 600, display: "block" }}>
          Scope notes / Warranty summary:
          <input
            value={notes}
            onChange={e => setNotes(e.target.value)}
            maxLength={500}
            style={{
              width: "100%",
              padding: "8px 10px",
              borderRadius: "6px",
              border: "1px solid var(--color-border)",
              fontSize: "12px",
              marginTop: "4px",
              boxSizing: "border-box"
            }}
          />
        </label>
      </div>

      <div
        style={{
          marginTop: "16px",
          paddingTop: "12px",
          borderTop: "1px solid var(--color-border)",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "10px"
        }}
      >
        <div>
          <span style={{ fontSize: "15px", fontWeight: "bold", color: "var(--color-primary-navy)" }}>
            Total Quote: ₹{grandTotal}
          </span>
        </div>
        <Button
          variant="primary"
          disabled={busy || grandTotal <= 0}
          loading={busy}
          onClick={() => void onQuoteSubmit(items, notes)}
        >
          Submit Quote to Customer (₹{grandTotal})
        </Button>
      </div>
    </div>
  );
}
