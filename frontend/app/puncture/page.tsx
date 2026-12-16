"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Navbar } from "@/components/layout/Navbar";
import { BottomNav } from "@/components/layout/BottomNav";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import {
  Zap,
  Bike,
  Car,
  Truck
} from "lucide-react";

type Job = { id: string; state: string; tech: number | null; name: string | null; minutes: number | null };
const api = "/api/v1/demo/punctures";
const pins = [
  { name: "Ameerpet Metro Hub", lat: 17.4375, lon: 78.4483 },
  { name: "Banjara Hills Road 12", lat: 17.414, lon: 78.448 },
  { name: "Madhapur Cyber Towers", lat: 17.4435, lon: 78.3772 }
];
const messages: Record<string, string> = {
  OFFERED: "Broadcasting to Nearest On-Duty Specialist",
  ACCEPTED: "Technician Confirmed & En Route",
  COMPLETED: "Repair Completed & Settled",
  UNAVAILABLE: "No eligible technician available in this radius"
};

export default function Puncture() {
  const [wheels, setWheels] = useState(2);
  const [tyre, setTyre] = useState("UNKNOWN");
  const [pin, setPin] = useState(0);
  const [job, setJob] = useState<Job | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [id, setId] = useState(() => (typeof window === "undefined" ? "" : sessionStorage.getItem("puncture-demo") ?? ""));
  const base = wheels * 50 + 50;
  const active = job?.state === "OFFERED" || job?.state === "ACCEPTED";

  useEffect(() => {
    if (!id || busy) return;
    const controller = new AbortController();
    async function refresh() {
      try {
        const response = await fetch(api + "/" + id, { cache: "no-store", signal: controller.signal });
        if (response.status === 404) return;
        if (!response.ok) throw new Error();
        setJob(await response.json());
        setError("");
      } catch {
        if (!controller.signal.aborted) setError("Could not refresh the request. Check that the local demo API is running.");
      }
    }
    void refresh();
    const timer = setInterval(refresh, 4000);
    return () => {
      controller.abort();
      clearInterval(timer);
    };
  }, [id, busy]);

  async function submit(action?: string) {
    setBusy(true);
    setError("");
    const requestId = id || crypto.randomUUID();
    sessionStorage.setItem("puncture-demo", requestId);
    setId(requestId);
    try {
      const response = await fetch(action ? api + "/" + requestId + "/reply" : api, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          action
            ? { action, tech: job?.tech }
            : { id: requestId, wheels, tyre, lat: pins[pin].lat, lon: pins[pin].lon }
        )
      });
      if (!response.ok) throw new Error();
      setJob(await response.json());
    } catch {
      setError("Could not confirm action. Verify that the local demo API is running.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column", background: "var(--bg-page)" }}>
      <Navbar currentRole="CUSTOMER" userName="Roadside Guest" />

      <main style={{ flex: 1, padding: "clamp(16px, 3.5vw, 40px) clamp(12px, 3vw, 24px) 80px", maxWidth: "800px", margin: "0 auto", width: "100%", boxSizing: "border-box" }}>
        <div style={{ marginBottom: "20px" }}>
          <Link
            href="/"
            style={{
              fontSize: "13px",
              fontWeight: 600,
              color: "var(--brand-blue)",
              display: "inline-flex",
              alignItems: "center",
              gap: "4px",
              marginBottom: "12px"
            }}
          >
            ← Back to All Services
          </Link>
          <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "6px" }}>
            <div
              style={{
                width: "36px",
                height: "36px",
                borderRadius: "10px",
                background: "var(--brand-lime)",
                color: "var(--brand-lime-ink)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center"
              }}
            >
              <Zap size={20} />
            </div>
            <h1 style={{ margin: 0, fontSize: "clamp(18px, 4vw, 24px)", fontWeight: 800, color: "var(--ink-900)" }}>
              Emergency Puncture Assistance
            </h1>
          </div>
          <p style={{ margin: 0, fontSize: "13.5px", color: "var(--ink-600)" }}>
            Instant on-location dispatch for two, three, and four-wheeler tyres across Hyderabad.
          </p>
        </div>

        {!job ? (
          <form
            onSubmit={event => {
              event.preventDefault();
              void submit();
            }}
            className="card"
            style={{ padding: "clamp(16px, 4vw, 28px)" }}
          >
            <div className="form-group">
              <label className="form-label">Vehicle Type</label>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "8px" }}>
                {[
                  { w: 2, label: "2-Wheeler", icon: Bike },
                  { w: 3, label: "3-Wheeler", icon: Truck },
                  { w: 4, label: "4-Wheeler", icon: Car }
                ].map(v => {
                  const Icon = v.icon;
                  const isSel = wheels === v.w;
                  return (
                    <button
                      key={v.w}
                      type="button"
                      onClick={() => setWheels(v.w)}
                      style={{
                        padding: "10px 4px",
                        borderRadius: "var(--radius-md)",
                        border: isSel ? "2px solid var(--brand-blue)" : "1px solid var(--border-subtle)",
                        background: isSel ? "var(--brand-blue-subtle)" : "#FFFFFF",
                        color: isSel ? "var(--brand-blue)" : "var(--ink-700)",
                        fontWeight: 600,
                        fontSize: "12px",
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "center",
                        gap: "4px",
                        cursor: "pointer"
                      }}
                    >
                      <Icon size={20} />
                      <span>{v.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Tyre Construction</label>
              <select
                className="select"
                value={tyre}
                onChange={e => setTyre(e.target.value)}
              >
                <option value="UNKNOWN">I’m not sure (Technician inspects on arrival)</option>
                <option value="TUBE">Tube-type (+₹50 patch)</option>
                <option value="TUBELESS">Tubeless</option>
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">Demonstration Pickup Point</label>
              <select
                className="select"
                value={pin}
                onChange={e => setPin(Number(e.target.value))}
              >
                {pins.map((p, i) => (
                  <option key={p.name} value={i}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div
              style={{
                background: "var(--bg-subtle)",
                border: "1px solid var(--border-subtle)",
                borderRadius: "var(--radius-sm)",
                padding: "14px 16px",
                margin: "18px 0"
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "14.5px", fontWeight: 700, color: "var(--ink-900)" }}>
                <span>Fixed Transparent Price:</span>
                <span style={{ color: "var(--brand-blue)" }}>
                  {tyre !== "TUBE" && `Tubeless ₹${base} `}
                  {tyre !== "TUBELESS" && `Tube-type ₹${base + 50}`}
                </span>
              </div>
              <small style={{ color: "var(--ink-500)", fontSize: "12px", display: "block", marginTop: "4px" }}>
                Includes specialist travel to your GPS location, roadside leak diagnosis, and repair.
              </small>
            </div>

            <Button
              variant="lime"
              size="lg"
              fullWidth
              disabled={busy}
              loading={busy}
              icon={<Zap size={18} />}
            >
              Request Roadside Repair Dispatch
            </Button>
          </form>
        ) : (
          <section className="card" style={{ padding: "28px" }} aria-live="polite">
            <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "12px" }}>
              <Badge variant={job.state === "COMPLETED" ? "verified" : "live"}>
                {job.state}
              </Badge>
              <h2 style={{ margin: 0, fontSize: "18px", color: "var(--ink-900)" }}>
                {messages[job.state] || job.state}
              </h2>
            </div>

            {job.state === "ACCEPTED" && (
              <p style={{ fontSize: "14px", color: "var(--ink-700)", margin: "0 0 16px" }}>
                Specialist: <strong>{job.name}</strong> · Estimated {job.minutes} minutes away via demo distance.
              </p>
            )}

            {active && (
              <fieldset
                style={{
                  border: "1px solid var(--border-subtle)",
                  borderRadius: "var(--radius-md)",
                  padding: "16px",
                  margin: "16px 0",
                  background: "var(--bg-subtle)"
                }}
              >
                <legend style={{ fontSize: "12px", fontWeight: 700, color: "var(--ink-500)", padding: "0 6px" }}>
                  Technician Simulator Controls
                </legend>
                <div style={{ fontSize: "13.5px", fontWeight: 600, color: "var(--ink-900)", marginBottom: "12px" }}>
                  Assigned: {job.name}
                </div>
                <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
                  {job.state === "OFFERED" ? (
                    <>
                      <Button variant="primary" size="sm" disabled={busy} onClick={() => submit("accept")}>
                        Simulate Accept Offer
                      </Button>
                      <Button variant="outline" size="sm" disabled={busy} onClick={() => submit("decline")}>
                        Simulate Decline
                      </Button>
                    </>
                  ) : (
                    <Button variant="primary" size="sm" disabled={busy} onClick={() => submit("complete")}>
                      Simulate Mark Completed
                    </Button>
                  )}
                </div>
              </fieldset>
            )}

            {!active && (
              <Button
                variant="outline"
                size="md"
                onClick={() => {
                  sessionStorage.removeItem("puncture-demo");
                  setId("");
                  setJob(null);
                }}
              >
                New Puncture Request
              </Button>
            )}
          </section>
        )}

        {error && (
          <div
            role="alert"
            style={{
              marginTop: "16px",
              padding: "12px",
              background: "var(--status-danger-bg)",
              color: "var(--status-danger)",
              borderRadius: "var(--radius-sm)",
              fontSize: "13px"
            }}
          >
            {error}
          </div>
        )}
      </main>

      <BottomNav />
    </div>
  );
}
