"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Board, Job } from "@/types";
import { Navbar } from "@/components/layout/Navbar";
import { RoleSwitcher } from "@/components/layout/RoleSwitcher";
import { BottomNav } from "@/components/layout/BottomNav";
import { CustomerHero } from "@/components/customer/CustomerHero";
import { BookingWizard } from "@/components/customer/BookingWizard";
import { ActiveBookingCard } from "@/components/customer/ActiveBookingCard";
import { BookingHistory } from "@/components/customer/BookingHistory";
import { TechnicianShiftBar } from "@/components/technician/TechnicianShiftBar";
import { TechnicianActiveJob } from "@/components/technician/TechnicianActiveJob";
import { TechnicianHandoverCard } from "@/components/technician/TechnicianHandoverCard";
import { AdminOperationsDashboard } from "@/components/admin/AdminOperationsDashboard";
import {
  sampleCustomerBoard,
  sampleTechnicianBoard,
  sampleAdminBoard
} from "@/fixtures/sampleData";

const api = "/api/v1/work";

export default function Workspace({ initialService }: { initialService: string }) {
  const [board, setBoard] = useState<Board | null>(null);
  const [login, setLogin] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  // Preview mode role override
  const [previewRole, setPreviewRole] = useState<"LIVE" | "CUSTOMER" | "TECHNICIAN" | "ADMIN">(
    "LIVE"
  );

  const requestId = useRef("");
  const sequence = useRef(0);

  const load = useCallback(async (signal?: AbortSignal) => {
    const version = ++sequence.current;
    try {
      const res = await fetch(api + "/dashboard", { cache: "no-store", signal });
      if (version !== sequence.current) return;
      if (res.status === 401) {
        setLogin(true);
        setBoard(null);
        return;
      }
      if (!res.ok) throw Error();
      const data: Board = await res.json();
      if (version === sequence.current) {
        setBoard(data);
        setLogin(false);
      }
    } catch {
      if (!signal?.aborted) {
        // In local development without live backend, gracefully allow inspecting preview boards
        // Do not crash the UI
      }
    }
  }, []);

  useEffect(() => {
    const ac = new AbortController();
    const initial = setTimeout(() => void load(ac.signal), 0);
    const t = setInterval(() => void load(ac.signal), 6000);
    return () => {
      ac.abort();
      clearTimeout(initial);
      clearInterval(t);
    };
  }, [load]);

  // GPS Heartbeat for Technicians
  useEffect(() => {
    if (board?.user.role !== "TECHNICIAN" || !board?.online) return;
    const sendHeartbeat = () => {
      if (!navigator.geolocation) return;
      navigator.geolocation.getCurrentPosition(
        p => {
          void fetch(api + "/presence/location", {
            method: "POST",
            headers: { "Content-Type": "application/json", "X-CSRF-TOKEN": board.csrf },
            body: JSON.stringify({ lat: p.coords.latitude, lon: p.coords.longitude })
          });
        },
        () => {},
        { timeout: 10000 }
      );
    };
    sendHeartbeat();
    const timer = setInterval(sendHeartbeat, 60000);
    return () => clearInterval(timer);
  }, [board?.user.role, board?.online, board?.csrf]);

  // En Route GPS Streaming for Technicians
  useEffect(() => {
    if (board?.user.role !== "TECHNICIAN") return;
    const enrouteJob = board?.jobs?.find(j => j.state === "ENROUTE");
    if (!enrouteJob) return;
    const sendLocation = () => {
      if (!navigator.geolocation) return;
      navigator.geolocation.getCurrentPosition(
        p => {
          void fetch(api + "/bookings/" + enrouteJob.id + "/location", {
            method: "POST",
            headers: { "Content-Type": "application/json", "X-CSRF-TOKEN": board.csrf },
            body: JSON.stringify({ lat: p.coords.latitude, lon: p.coords.longitude })
          });
        },
        () => {},
        { timeout: 10000, enableHighAccuracy: true }
      );
    };
    sendLocation();
    const timer = setInterval(sendLocation, 20000);
    return () => clearInterval(timer);
  }, [board?.user.role, board?.jobs, board?.csrf]);

  async function send(path: string, body?: object, method = "POST"): Promise<boolean> {
    if (busy) return false;
    setBusy(true);
    setError("");
    try {
      const csrfToken = board?.csrf || "sample-csrf-token";
      const res = await fetch(api + path, {
        method,
        headers: { "Content-Type": "application/json", "X-CSRF-TOKEN": csrfToken },
        body: body ? JSON.stringify(body) : undefined
      });
      if (!res.ok) {
        const errText = await res.text().catch(() => "");
        const cleanErr =
          errText && !errText.trim().startsWith("<")
            ? errText
            : res.status === 409
            ? "That booking changed. Check its latest status."
            : res.status === 404
            ? "Live API service is offline or unreachable."
            : "Could not save. Check your inputs and connection.";
        throw Error(cleanErr);
      }
      await load();
      return true;
    } catch (e) {
      if (previewRole !== "LIVE" && !board) {
        // In local preview mode without live backend, gracefully update preview state
        return true;
      }
      setError(e instanceof Error ? e.message : "Connection lost. Retry to confirm.");
      await load();
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function handleBookingSubmit(data: {
    service: string;
    wheels?: number;
    tyre?: string;
    lat: number;
    lon: number;
    address: string;
    issue: string;
    preferred?: string | null;
    slot?: string | null;
    dispatch?: boolean;
  }): Promise<boolean> {
    requestId.current ||= crypto.randomUUID();
    const ok = await send("/bookings", {
      ...data,
      id: requestId.current,
      dispatch: Boolean(data.dispatch)
    });
    if (ok) {
      requestId.current = "";
    }
    return ok;
  }

  const act = (job: Job, action: string, extra: Record<string, unknown> = {}) =>
    send("/bookings/" + job.id, { action, ...extra });

  // Determine which board to display (live vs preview role)
  let activeBoard: Board | null = board;
  if (previewRole === "CUSTOMER") activeBoard = sampleCustomerBoard;
  else if (previewRole === "TECHNICIAN") activeBoard = sampleTechnicianBoard;
  else if (previewRole === "ADMIN") activeBoard = sampleAdminBoard;
  else if (!board) activeBoard = sampleCustomerBoard; // Fallback to customer preview if unauthenticated

  const currentRole = activeBoard?.user.role || "CUSTOMER";

  return (
    <div className="site-wrapper" style={{ minHeight: "100vh", display: "flex", flexDirection: "column" }}>
      {/* Role Switcher Toolbar for Visual QA & Preview */}
      <RoleSwitcher
        currentRole={previewRole === "LIVE" ? currentRole : previewRole}
        onSwitch={role => setPreviewRole(role)}
        isLiveAvailable={Boolean(board)}
      />

      {/* Main Navigation Bar */}
      <Navbar
        currentRole={currentRole}
        userName={activeBoard?.user.name}
        onSignOut={board ? () => void send("/logout") : undefined}
        busy={busy}
      />

      <main style={{ flex: 1, padding: "24px 20px 80px", maxWidth: "1140px", margin: "0 auto", width: "100%" }}>
        {error && (
          <div
            className="notice"
            role="alert"
            style={{
              padding: "12px 16px",
              background: "#FEE2E2",
              border: "1px solid #FECACA",
              borderRadius: "8px",
              color: "#991B1B",
              marginBottom: "20px",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center"
            }}
          >
            <span>{error}</span>
            <button
              onClick={() => {
                setError("");
                void load();
              }}
              style={{
                background: "#991B1B",
                color: "#ffffff",
                border: "none",
                borderRadius: "4px",
                padding: "4px 8px",
                fontSize: "12px",
                cursor: "pointer"
              }}
            >
              Retry
            </button>
          </div>
        )}

        {/* Login Prompt Banner (if live server returned 401 and not in preview) */}
        {login && previewRole === "LIVE" && (
          <div
            style={{
              background: "#ffffff",
              border: "1px solid var(--color-border)",
              borderRadius: "12px",
              padding: "24px",
              textAlign: "center",
              marginBottom: "24px",
              boxShadow: "0 2px 8px rgba(0,0,0,0.04)"
            }}
          >
            <h2 style={{ fontSize: "20px", color: "var(--color-primary-navy)", margin: "0 0 8px" }}>
              Sign In to Your Fixmate Account
            </h2>
            <p style={{ color: "var(--color-text-secondary)", fontSize: "14px", margin: "0 0 16px" }}>
              Sign in to manage your active service requests, track technicians, or review payments.
            </p>
            <div style={{ display: "flex", gap: "10px", justifyContent: "center", flexWrap: "wrap" }}>
              <a
                href="/oauth2/authorization/fixmate"
                style={{
                  background: "var(--color-primary-teal)",
                  color: "#ffffff",
                  padding: "10px 20px",
                  borderRadius: "8px",
                  textDecoration: "none",
                  fontWeight: 600,
                  fontSize: "14px"
                }}
              >
                Continue with OIDC Sign In
              </a>
              <button
                type="button"
                onClick={() => setPreviewRole("CUSTOMER")}
                style={{
                  background: "var(--color-surface)",
                  color: "var(--color-text)",
                  border: "1px solid var(--color-border)",
                  padding: "10px 16px",
                  borderRadius: "8px",
                  fontWeight: 500,
                  fontSize: "14px",
                  cursor: "pointer"
                }}
              >
                Inspect Visual Preview Mode
              </button>
            </div>
          </div>
        )}

        {/* CUSTOMER EXPERIENCE */}
        {currentRole === "CUSTOMER" && activeBoard && (
          <div>
            <CustomerHero initialService={initialService} />

            <BookingWizard
              services={activeBoard.services}
              inspectionFeeApproved={Boolean(activeBoard.inspectionFeeApproved)}
              onSubmit={handleBookingSubmit}
              busy={busy}
              apiPrefix={api}
            />

            {/* Active Bookings */}
            <div style={{ marginTop: "32px" }}>
              <h2
                style={{
                  fontSize: "20px",
                  color: "var(--color-primary-navy)",
                  margin: "0 0 16px",
                  display: "flex",
                  alignItems: "center",
                  gap: "8px"
                }}
              >
                <span>📋</span> Your Active Service Bookings
              </h2>

              {activeBoard.jobs.filter(j => !["COMPLETED", "CANCELLED", "UNAVAILABLE"].includes(j.state))
                .length === 0 ? (
                <div
                  style={{
                    background: "var(--color-surface)",
                    border: "1px solid var(--color-border)",
                    borderRadius: "10px",
                    padding: "24px",
                    textAlign: "center",
                    color: "var(--color-text-secondary)",
                    fontSize: "14px"
                  }}
                >
                  No active bookings in progress. Submit a service request above to dispatch a technician!
                </div>
              ) : (
                activeBoard.jobs
                  .filter(j => !["COMPLETED", "CANCELLED", "UNAVAILABLE"].includes(j.state))
                  .map(j => (
                    <ActiveBookingCard
                      key={j.id}
                      job={j}
                      csrf={activeBoard.csrf}
                      currentUserName={activeBoard.user.name}
                      onAction={act}
                      onReload={load}
                      busy={busy}
                      apiPrefix={api}
                    />
                  ))
              )}
            </div>

            {/* Booking History & Invoices */}
            <BookingHistory
              jobs={activeBoard.jobs}
              csrf={activeBoard.csrf}
              apiPrefix={api}
            />
          </div>
        )}

        {/* TECHNICIAN FIELD DESK */}
        {currentRole === "TECHNICIAN" && activeBoard && (
          <div>
            <TechnicianShiftBar
              board={activeBoard}
              onSend={send}
              busy={busy}
            />

            <TechnicianHandoverCard jobs={activeBoard.jobs} />

            <div style={{ marginTop: "24px" }}>
              <h2
                style={{
                  fontSize: "20px",
                  color: "var(--color-primary-navy)",
                  margin: "0 0 16px",
                  display: "flex",
                  alignItems: "center",
                  gap: "8px"
                }}
              >
                <span>🛵</span> Assigned Field Jobs ({activeBoard.jobs.length})
              </h2>

              {activeBoard.jobs.length === 0 ? (
                <div
                  style={{
                    background: "#ffffff",
                    border: "1px solid var(--color-border)",
                    borderRadius: "10px",
                    padding: "36px",
                    textAlign: "center",
                    color: "var(--color-text-secondary)"
                  }}
                >
                  <div style={{ fontSize: "32px", marginBottom: "8px" }}>📡</div>
                  <strong style={{ fontSize: "16px", color: "var(--color-primary-navy)", display: "block" }}>
                    Waiting for Job Dispatches
                  </strong>
                  <p style={{ margin: "4px 0 0", fontSize: "13px" }}>
                    Stay online with GPS enabled. New requests in your service zone will alert you here.
                  </p>
                </div>
              ) : (
                activeBoard.jobs.map(j => (
                  <TechnicianActiveJob
                    key={j.id}
                    job={j}
                    csrf={activeBoard.csrf}
                    currentUserName={activeBoard.user.name}
                    onAction={act}
                    onReload={load}
                    busy={busy}
                    apiPrefix={api}
                  />
                ))
              )}
            </div>
          </div>
        )}

        {/* OPERATIONS ADMIN */}
        {currentRole === "ADMIN" && activeBoard && (
          <div>
            <div style={{ marginBottom: "20px" }}>
              <h1 style={{ margin: "0 0 4px", fontSize: "24px", color: "var(--color-primary-navy)" }}>
                Fixmate Operations Control Center
              </h1>
              <p style={{ margin: 0, fontSize: "13px", color: "var(--color-text-secondary)" }}>
                Centralized Hyderabad dispatch monitoring, delay recovery, qualification reviews, and multi-tier payment reconciliation
              </p>
            </div>

            <AdminOperationsDashboard
              board={activeBoard}
              onAction={act}
              onSend={send}
              busy={busy}
            />
          </div>
        )}
      </main>

      <BottomNav />
    </div>
  );
}
