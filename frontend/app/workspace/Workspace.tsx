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
import { Skeleton } from "@/components/ui/Skeleton";

const IS_DEV = process.env.NODE_ENV !== "production";
const api = "/api/v1/work";

export default function Workspace({ initialService }: { initialService: string }) {
  const [board, setBoard] = useState<Board | null>(null);
  const [login, setLogin] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  // Selected service state with URL synchronization
  const [selectedService, setSelectedService] = useState<string>(() => {
    if (typeof window !== "undefined") {
      const sp = new URLSearchParams(window.location.search);
      const svcParam = sp.get("service");
      if (svcParam) return svcParam;
    }
    return initialService || "Puncture assistance";
  });

  // Explicit development-only preview fixture mechanism
  // In production builds (NODE_ENV === 'production'), devMode is strictly false,
  // query parameters are ignored, and previewRole is locked to 'LIVE'.
  const [isDevMode, setIsDevMode] = useState<boolean>(() => {
    if (!IS_DEV) return false;
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      return params.get("devPreview") === "true" || params.has("preview") || Boolean(params.get("role"));
    }
    return false;
  });

  const [previewRole, setPreviewRole] = useState<"LIVE" | "CUSTOMER" | "TECHNICIAN" | "ADMIN">(() => {
    if (!IS_DEV) return "LIVE";
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const r = params.get("role")?.toUpperCase();
      if (r === "CUSTOMER" || r === "TECHNICIAN" || r === "ADMIN") return r;
      if (params.get("devPreview") === "true" || params.has("preview")) return "CUSTOMER";
    }
    return "LIVE";
  });

  // Safe state mutators that are strictly no-ops in production
  const setDevModeSafe = useCallback((val: boolean) => {
    if (!IS_DEV) return;
    setIsDevMode(val);
  }, []);

  const setPreviewRoleSafe = useCallback((role: "LIVE" | "CUSTOMER" | "TECHNICIAN" | "ADMIN") => {
    if (!IS_DEV) return;
    setPreviewRole(role);
  }, []);

  // Dynamically load sample fixture data only in development when devMode is active
  const [devFixtures, setDevFixtures] = useState<{
    sampleCustomerBoard: Board;
    sampleTechnicianBoard: Board;
    sampleAdminBoard: Board;
  } | null>(null);

  useEffect(() => {
    if (IS_DEV && isDevMode) {
      import("@/fixtures/sampleData")
        .then(mod => {
          setDevFixtures({
            sampleCustomerBoard: mod.sampleCustomerBoard,
            sampleTechnicianBoard: mod.sampleTechnicianBoard,
            sampleAdminBoard: mod.sampleAdminBoard
          });
        })
        .catch(() => {});
    }
  }, [isDevMode]);

  const handleSelectService = (srv: string) => {
    setSelectedService(srv);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.set("service", srv);
      window.history.replaceState({}, "", url.toString());
      const el = document.getElementById("booking-wizard");
      if (el) {
        el.scrollIntoView({ behavior: "smooth" });
      }
    }
  };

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
        setError("");
      }
    } catch {
      if (!signal?.aborted) {
        // Honest connection state
        if (previewRole === "LIVE" && !board) {
          setError("Unable to connect to Fixmate live API. Check connection or retry.");
        }
      }
    }
  }, [previewRole, board]);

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

  // GPS Heartbeat for Technicians (live only)
  useEffect(() => {
    if (previewRole !== "LIVE" || board?.user.role !== "TECHNICIAN" || !board?.online) return;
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
  }, [previewRole, board?.user.role, board?.online, board?.csrf]);

  // En Route GPS Streaming for Technicians (live only)
  useEffect(() => {
    if (previewRole !== "LIVE" || board?.user.role !== "TECHNICIAN") return;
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
  }, [previewRole, board?.user.role, board?.jobs, board?.csrf]);

  async function send(path: string, body?: object, method = "POST"): Promise<boolean> {
    if (previewRole !== "LIVE") {
      setError("Actions are disabled in visual preview mode. Return to Live mode to perform real actions.");
      return false;
    }
    if (!board) {
      setError("Not connected to live API. Please sign in or retry connection.");
      return false;
    }
    if (busy) return false;
    setBusy(true);
    setError("");
    try {
      const res = await fetch(api + path, {
        method,
        headers: { "Content-Type": "application/json", "X-CSRF-TOKEN": board.csrf },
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
            ? "Service endpoint not found or unreachable."
            : "Could not save. Check your inputs and connection.";
        throw Error(cleanErr);
      }
      await load();
      return true;
    } catch (e) {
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

  // Determine active board safely - NEVER use fixtures in production builds
  let activeBoard: Board | null = board;
  if (IS_DEV && isDevMode && devFixtures) {
    if (previewRole === "CUSTOMER") activeBoard = devFixtures.sampleCustomerBoard;
    else if (previewRole === "TECHNICIAN") activeBoard = devFixtures.sampleTechnicianBoard;
    else if (previewRole === "ADMIN") activeBoard = devFixtures.sampleAdminBoard;
  }

  const currentRole = activeBoard?.user.role || (board ? board.user.role : "GUEST");

  return (
    <div className="site-wrapper" style={{ minHeight: "100vh", display: "flex", flexDirection: "column" }}>
      {/* Role Switcher Toolbar for Visual QA & Preview (Strictly Development/QA only) */}
      {IS_DEV && isDevMode && (
        <RoleSwitcher
          currentRole={previewRole === "LIVE" ? currentRole : previewRole}
          onSwitch={role => setPreviewRoleSafe(role)}
          isLiveAvailable={Boolean(board)}
        />
      )}

      {/* Main Navigation Bar */}
      <Navbar
        currentRole={currentRole}
        userName={activeBoard?.user.name}
        onSignOut={board ? () => void send("/logout") : undefined}
        busy={busy}
      />

      <main style={{ flex: 1, padding: "24px 20px 80px", maxWidth: "1140px", margin: "0 auto", width: "100%" }}>
        {error && activeBoard && (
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

        {/* Live Server Unauthenticated / Sign In Screen */}
        {login && previewRole === "LIVE" && (
          <div
            style={{
              background: "#ffffff",
              border: "1px solid var(--color-border)",
              borderRadius: "12px",
              padding: "36px 24px",
              textAlign: "center",
              marginBottom: "24px",
              boxShadow: "0 2px 8px rgba(0,0,0,0.04)",
              maxWidth: "520px",
              margin: "40px auto"
            }}
          >
            <div style={{ fontSize: "36px", marginBottom: "12px" }}>🔐</div>
            <h2 style={{ fontSize: "20px", color: "var(--color-primary-navy)", margin: "0 0 8px" }}>
              Sign In to Your Fixmate Account
            </h2>
            <p style={{ color: "var(--color-text-secondary)", fontSize: "14px", margin: "0 0 20px", lineHeight: 1.5 }}>
              Sign in with your verified credentials to request service dispatches, track technicians, or review payments.
            </p>
            <div style={{ display: "flex", gap: "10px", justifyContent: "center", flexWrap: "wrap" }}>
              <a
                href="/oauth2/authorization/fixmate"
                style={{
                  background: "var(--color-primary-teal)",
                  color: "#ffffff",
                  padding: "12px 24px",
                  borderRadius: "8px",
                  textDecoration: "none",
                  fontWeight: 600,
                  fontSize: "14px",
                  boxShadow: "0 2px 6px rgba(20, 125, 131, 0.3)"
                }}
              >
                Sign In with Fixmate OIDC →
              </a>
              {isDevMode && (
                <button
                  type="button"
                  onClick={() => setPreviewRole("CUSTOMER")}
                  style={{
                    background: "var(--color-surface)",
                    color: "var(--color-text)",
                    border: "1px solid var(--color-border)",
                    padding: "12px 18px",
                    borderRadius: "8px",
                    fontWeight: 500,
                    fontSize: "14px",
                    cursor: "pointer"
                  }}
                >
                  Inspect Dev Fixtures
                </button>
              )}
            </div>
          </div>
        )}

        {/* Live Connecting Skeleton */}
        {busy && !activeBoard && !login && previewRole === "LIVE" && (
          <div style={{ display: "grid", gap: "20px", maxWidth: "900px", margin: "20px auto" }}>
            <Skeleton width="100%" height="140px" borderRadius="12px" />
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: "16px" }}>
              <Skeleton width="100%" height="180px" borderRadius="12px" />
              <Skeleton width="100%" height="180px" borderRadius="12px" />
            </div>
            <Skeleton width="100%" height="240px" borderRadius="12px" />
          </div>
        )}

        {/* Live Server Offline / Connection Error Screen */}
        {!busy && !activeBoard && !login && previewRole === "LIVE" && (
          <div
            style={{
              background: "#ffffff",
              border: "1px solid var(--color-border)",
              borderRadius: "12px",
              padding: "40px 24px",
              textAlign: "center",
              maxWidth: "520px",
              margin: "40px auto"
            }}
          >
            <div style={{ fontSize: "36px", marginBottom: "12px" }}>📡</div>
            <h2 style={{ fontSize: "20px", color: "var(--color-primary-navy)", margin: "0 0 8px" }}>
              {error ? "Unable to Connect to Live Service" : "Connecting to Fixmate Service…"}
            </h2>
            <p style={{ color: "var(--color-text-secondary)", fontSize: "14px", margin: "0 0 20px", lineHeight: 1.5 }}>
              {error
                ? "The live Fixmate backend service is unreachable or starting up. Verify your network connection and retry."
                : "Establishing a secure connection to Fixmate service operations…"}
            </p>
            <div style={{ display: "flex", gap: "10px", justifyContent: "center", flexWrap: "wrap" }}>
              <button
                type="button"
                onClick={() => {
                  setError("");
                  void load();
                }}
                disabled={busy}
                style={{
                  background: "var(--color-primary-teal)",
                  color: "#ffffff",
                  border: "none",
                  padding: "10px 20px",
                  borderRadius: "8px",
                  fontWeight: 600,
                  fontSize: "14px",
                  cursor: "pointer"
                }}
              >
                Retry Connection
              </button>
              {IS_DEV && (
                <button
                  type="button"
                  onClick={() => {
                    setDevModeSafe(true);
                    setPreviewRoleSafe("CUSTOMER");
                  }}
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
                  Inspect Visual Fixtures (Dev QA)
                </button>
              )}
            </div>
          </div>
        )}

        {/* CUSTOMER EXPERIENCE */}
        {currentRole === "CUSTOMER" && activeBoard && (
          <div>
            <CustomerHero
              initialService={selectedService}
              onSelectService={handleSelectService}
            />

            <BookingWizard
              initialService={selectedService}
              services={activeBoard.services}
              inspectionFeeApproved={Boolean(activeBoard.inspectionFeeApproved)}
              inspectionFees={activeBoard.inspectionFees}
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
