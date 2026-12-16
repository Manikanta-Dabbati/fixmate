"use client";

import { useEffect, useState } from "react";
import { Job, QuoteItemLine, QuoteRecord } from "@/types";
import { Button } from "@/components/ui/Button";
import { Plus, Trash2, FileText, CheckCircle2 } from "lucide-react";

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
  const [items, setItems] = useState<QuoteItemLine[]>(() => {
    const isDemo = job.id.startsWith("fm-demo");
    return [
      {
        itemType: "LABOR",
        description: isDemo
          ? "Tubeless radial tyre puncture repair & valve seal"
          : "Standard repair service & diagnostics",
        quantity: 1,
        unitPrice: isDemo ? 301 : 350,
        totalPrice: isDemo ? 301 : 350
      }
    ];
  });
  const [notes, setNotes] = useState("Estimated labor and replacement parts. Direct transparent pricing.");
  const [quoteHistory, setQuoteHistory] = useState<QuoteRecord[]>([]);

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
        description: "Replacement component",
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
        background: "var(--bg-subtle)",
        border: "1px solid var(--border-subtle)",
        borderRadius: "var(--radius-lg)",
        padding: "20px",
        margin: "18px 0"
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
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <FileText size={18} style={{ color: "var(--brand-blue)" }} />
          <div>
            <strong style={{ fontSize: "15.5px", color: "var(--ink-900)" }}>
              Itemized Service Quotation Builder
            </strong>
            <div style={{ fontSize: "12px", color: "var(--ink-500)" }}>
              Specify labor and parts for customer approval
            </div>
          </div>
        </div>

        <div style={{ textAlign: "right" }}>
          <span style={{ fontSize: "12px", color: "var(--ink-500)" }}>Quotation Total: </span>
          <span style={{ fontSize: "20px", fontWeight: 800, color: "var(--brand-blue)" }}>
            ₹{grandTotal}
          </span>
        </div>
      </div>

      <div style={{ display: "grid", gap: "10px", marginBottom: "14px" }}>
        {items.map((it, idx) => (
          <div
            key={idx}
            style={{
              background: "#FFFFFF",
              border: "1px solid var(--border-subtle)",
              borderRadius: "var(--radius-sm)",
              padding: "12px",
              display: "grid",
              gridTemplateColumns: "110px 1fr 70px 90px auto",
              gap: "8px",
              alignItems: "center"
            }}
          >
            <select
              className="select"
              value={it.itemType}
              onChange={e => updateItem(idx, "itemType", e.target.value)}
              style={{ padding: "6px 8px", fontSize: "12px", minHeight: "36px" }}
            >
              <option value="LABOR">Labor</option>
              <option value="PARTS">Parts</option>
              <option value="DIAGNOSTIC">Diagnostic</option>
            </select>

            <input
              type="text"
              className="input"
              value={it.description}
              placeholder="Item description…"
              onChange={e => updateItem(idx, "description", e.target.value)}
              style={{ padding: "6px 10px", fontSize: "13px", minHeight: "36px" }}
            />

            <input
              type="number"
              min="1"
              className="input"
              value={it.quantity}
              onChange={e => updateItem(idx, "quantity", Number(e.target.value))}
              style={{ padding: "6px 8px", fontSize: "13px", minHeight: "36px", textAlign: "center" }}
            />

            <input
              type="number"
              min="0"
              className="input"
              value={it.unitPrice}
              onChange={e => updateItem(idx, "unitPrice", Number(e.target.value))}
              style={{ padding: "6px 8px", fontSize: "13px", minHeight: "36px" }}
            />

            <button
              type="button"
              disabled={items.length <= 1}
              onClick={() => removeItem(idx)}
              style={{
                background: "transparent",
                border: "none",
                color: items.length <= 1 ? "var(--ink-300)" : "var(--status-danger)",
                cursor: items.length <= 1 ? "not-allowed" : "pointer",
                padding: "4px"
              }}
            >
              <Trash2 size={16} />
            </button>
          </div>
        ))}
      </div>

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px" }}>
        <Button variant="outline" size="sm" onClick={addItem} icon={<Plus size={14} />}>
          Add Line Item
        </Button>
        <span style={{ fontSize: "13px", color: "var(--ink-600)" }}>
          Calculated Total: <strong>₹{grandTotal}</strong>
        </span>
      </div>

      <div className="form-group" style={{ marginBottom: "16px" }}>
        <label className="form-label">Technician Notes & Scope of Work</label>
        <textarea
          className="textarea"
          value={notes}
          onChange={e => setNotes(e.target.value)}
          rows={2}
          placeholder="Scope of work, diagnostic findings, or parts description…"
        />
      </div>

      <Button
        variant="primary"
        fullWidth
        disabled={busy || grandTotal <= 0}
        loading={busy}
        onClick={() => onQuoteSubmit(items, notes)}
        icon={<CheckCircle2 size={16} />}
      >
        Submit Quotation (₹{grandTotal}) For Customer Approval
      </Button>

      {quoteHistory.length > 0 && (
        <details style={{ marginTop: "16px", fontSize: "12.5px" }}>
          <summary style={{ cursor: "pointer", color: "var(--brand-blue)", fontWeight: 600 }}>
            Quotation Revision History ({quoteHistory.length})
          </summary>
          <div style={{ display: "grid", gap: "6px", marginTop: "8px" }}>
            {quoteHistory.map(q => (
              <div
                key={q.id}
                style={{
                  background: "#FFFFFF",
                  border: "1px solid var(--border-subtle)",
                  padding: "8px 12px",
                  borderRadius: "var(--radius-sm)",
                  display: "flex",
                  justifyContent: "space-between"
                }}
              >
                <span>v{q.version} — ₹{q.totalAmount} ({q.status})</span>
                <span style={{ color: "var(--ink-500)" }}>{new Date(q.createdAt).toLocaleTimeString()}</span>
              </div>
            ))}
          </div>
        </details>
      )}
    </div>
  );
}
