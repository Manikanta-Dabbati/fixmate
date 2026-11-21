"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Board, Job } from "@/types";
import { Navbar } from "@/components/layout/Navbar";
import { RoleSwitcher } from "@/components/layout/RoleSwitcher";
import { BottomNav } from "@/components/layout/BottomNav";
import { CustomerHero } from "@/components/customer/CustomerHero";
import { ServiceSelector } from "@/components/customer/ServiceSelector";
import { BookingWizard } from "@/components/customer/BookingWizard";
import { ActiveBookingCard } from "@/components/customer/ActiveBookingCard";
import { BookingHistory } from "@/components/customer/BookingHistory";
import { TechnicianShiftBar } from "@/components/technician/TechnicianShiftBar";
import { TechnicianActiveJob } from "@/components/technician/TechnicianActiveJob";
import { TechnicianHandoverCard } from "@/components/technician/TechnicianHandoverCard";
import { AdminOperationsDashboard } from "@/components/admin/AdminOperationsDashboard";
import { Skeleton } from "@/components/ui/Skeleton";
import { Button } from "@/components/ui/Button";
import {
  Lock,
  Radio,
  Wrench,
  ShieldCheck,
  AlertCircle,
  Sparkles,
  RefreshCw,
  Clock
} from "lucide-react";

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

  const [viewParam] = useState<string | null>(() => {
    if (typeof window !== "undefined") {
      return new URLSearchParams(window.location.search).get("view");
    }
    return null;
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
    <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column", background: "var(--bg-page)" }}>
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

      <main style={{ flex: 1, padding: "clamp(20px, 3.5vw, 36px) 24px 80px", maxWidth: "1240px", margin: "0 auto", width: "100%", boxSizing: "border-box" }}>
        {error && activeBoard && (
          <div
            role="alert"
            style={{
              padding: "12px 18px",
              background: "var(--status-danger-bg)",
              border: "1px solid var(--status-danger-border)",
              borderRadius: "var(--radius-sm)",
              color: "var(--status-danger)",
              marginBottom: "24px",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              fontSize: "13.5px"
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <AlertCircle size={16} />
              <span>{error}</span>
            </div>
            <Button
              variant="danger"
              size="sm"
              onClick={() => {
                setError("");
                void load();
              }}
            >
              Retry
            </Button>
          </div>
        )}

        {/* Live Server Unauthenticated / Sign In Screen */}
        {login && previewRole === "LIVE" && (
          <div
            className="card"
            style={{
              padding: "44px 28px",
              textAlign: "center",
              maxWidth: "520px",
              margin: "48px auto",
              borderRadius: "var(--radius-xl)"
            }}
          >
            <div
              style={{
                width: "60px",
                height: "60px",
                borderRadius: "50%",
                background: "var(--brand-blue-subtle)",
                color: "var(--brand-blue)",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                marginBottom: "18px"
              }}
            >
              <Lock size={28} />
            </div>

            <h2 style={{ fontSize: "22px", color: "var(--ink-900)", margin: "0 0 10px" }}>
              Sign In to Your Fixmate Account
            </h2>

            <p style={{ color: "var(--ink-600)", fontSize: "14.5px", margin: "0 0 24px", lineHeight: "1.5" }}>
              Authenticate with your credentials to book repairs, track technicians, or access your field service console.
            </p>

            <div style={{ display: "flex", gap: "12px", justifyContent: "center", flexWrap: "wrap" }}>
              <a
                href="/oauth2/authorization/fixmate"
                className="btn btn-primary btn-lg"
              >
                Sign In with Fixmate OIDC →
              </a>

              {isDevMode && (
                <button
                  type="button"
                  onClick={() => setPreviewRole("CUSTOMER")}
                  className="btn btn-outline btn-lg"
                >
                  Inspect Dev Fixtures
                </button>
              )}
            </div>
          </div>
        )}

        {/* Live Connecting Skeleton */}
        {busy && !activeBoard && !login && previewRole === "LIVE" && (
          <div style={{ display: "grid", gap: "24px", maxWidth: "900px", margin: "24px auto" }}>
            <Skeleton width="100%" height="140px" borderRadius="16px" />
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: "16px" }}>
              <Skeleton width="100%" height="180px" borderRadius="16px" />
              <Skeleton width="100%" height="180px" borderRadius="16px" />
            </div>
            <Skeleton width="100%" height="240px" borderRadius="16px" />
          </div>
        )}

        {/* Live Server Offline / Connection Error Screen */}
        {!busy && !activeBoard && !login && previewRole === "LIVE" && (
          <div
            className="card"
            style={{
              padding: "48px 28px",
              textAlign: "center",
              maxWidth: "520px",
              margin: "48px auto",
              borderRadius: "var(--radius-xl)"
            }}
          >
            <div
              style={{
                width: "60px",
                height: "60px",
                borderRadius: "50%",
                background: "var(--brand-blue-subtle)",
                color: "var(--brand-blue)",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                marginBottom: "18px"
              }}
            >
              <Radio size={28} />
            </div>

            <h2 style={{ fontSize: "22px", color: "var(--ink-900)", margin: "0 0 10px" }}>
              {error ? "Unable to Reach Fixmate Service" : "Connecting to Fixmate Service…"}
            </h2>

            <p style={{ color: "var(--ink-600)", fontSize: "14.5px", margin: "0 0 24px", lineHeight: "1.5" }}>
              {error
                ? "The live Fixmate backend is currently unreachable. Check your local service status and retry."
                : "Establishing a secure connection to Fixmate service operations…"}
            </p>

            <div style={{ display: "flex", gap: "12px", justifyContent: "center", flexWrap: "wrap" }}>
              <Button
                variant="primary"
                size="md"
                onClick={() => {
                  setError("");
                  void load();
                }}
                disabled={busy}
                icon={<RefreshCw size={16} />}
              >
                Retry Live Connection
              </Button>

              {IS_DEV && (
                <Button
                  variant="lime"
                  size="md"
                  onClick={() => {
                    setDevModeSafe(true);
                    setPreviewRoleSafe("CUSTOMER");
                  }}
                  icon={<Sparkles size={16} />}
                >
                  Open Design Showcase
                </Button>
              )}
            </div>
          </div>
        )}

        {/* ==========================================================================
            CUSTOMER EXPERIENCE
            ========================================================================== */}
        {currentRole === "CUSTOMER" && activeBoard && (
          <div>
            {viewParam === "history" ? (
              <div id="booking-history-section">
                <div style={{ marginBottom: "24px" }}>
                  <div style={{ display: "inline-flex", alignItems: "center", gap: "6px", background: "var(--brand-blue-subtle)", color: "var(--brand-blue)", padding: "4px 10px", borderRadius: "12px", fontSize: "12px", fontWeight: 700, marginBottom: "8px" }}>
                    <Clock size={13} />
                    <span>SERVICE RECORDS & TAX INVOICES</span>
                  </div>
                  <h1 style={{ margin: "4px 0 6px", fontSize: "24px", fontWeight: 800, color: "var(--ink-900)" }}>
                    Customer Booking History & Receipts
                  </h1>
                  <p style={{ margin: 0, fontSize: "14px", color: "var(--ink-600)" }}>
                    Review past repair services, completed job details, specialist assignments, and access digital tax invoices.
                  </p>
                </div>
                <BookingHistory
                  jobs={activeBoard.jobs}
                  csrf={activeBoard.csrf}
                  apiPrefix={api}
                />
              </div>
            ) : (
              <>
                <CustomerHero
                  initialService={selectedService}
                  onSelectService={handleSelectService}
                />

                <ServiceSelector
                  selectedService={selectedService}
                  onSelect={handleSelectService}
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

                {/* Active Bookings Section */}
                <div id="active-booking-section" style={{ marginTop: "40px" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "18px" }}>
                    <Clock size={20} style={{ color: "var(--brand-blue)" }} />
                    <h2 style={{ fontSize: "20px", fontWeight: 700, color: "var(--ink-900)", margin: 0 }}>
                      Active Service Bookings
                    </h2>
                  </div>

                  {activeBoard.jobs.filter(j => !["COMPLETED", "CANCELLED", "UNAVAILABLE"].includes(j.state))
                    .length === 0 ? (
                    <div
                      className="card"
                      style={{
                        padding: "32px 20px",
                        textAlign: "center",
                        color: "var(--ink-500)",
                        fontSize: "14px"
                      }}
                    >
                      No active bookings in progress. Choose a service above to dispatch a certified technician!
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
              </>
            )}
          </div>
        )}

        {/* ==========================================================================
            TECHNICIAN FIELD DESK
            ========================================================================== */}
        {currentRole === "TECHNICIAN" && activeBoard && (
          <div>
            <TechnicianShiftBar
              board={activeBoard}
              onSend={send}
              busy={busy}
            />

            <TechnicianHandoverCard jobs={activeBoard.jobs} />

            <div style={{ marginTop: "32px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "18px" }}>
                <Wrench size={20} style={{ color: "var(--brand-blue)" }} />
                <h2 style={{ fontSize: "20px", fontWeight: 700, color: "var(--ink-900)", margin: 0 }}>
                  Assigned Field Jobs ({activeBoard.jobs.length})
                </h2>
              </div>

              {activeBoard.jobs.length === 0 ? (
                <div
                  className="card"
                  style={{
                    padding: "48px 24px",
                    textAlign: "center",
                    color: "var(--ink-500)"
                  }}
                >
                  <Radio size={36} style={{ color: "var(--ink-400)", marginBottom: "12px" }} />
                  <strong style={{ fontSize: "17px", color: "var(--ink-900)", display: "block" }}>
                    Standby For Dispatch
                  </strong>
                  <p style={{ margin: "6px 0 0", fontSize: "13.5px" }}>
                    Keep your shift online and GPS active. Incoming offers within your Hyderabad zone will trigger alerts here.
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

        {/* ==========================================================================
            OPERATIONS ADMIN COMMAND CENTER
            ========================================================================== */}
        {currentRole === "ADMIN" && activeBoard && (
          <div>
            <div style={{ marginBottom: "24px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "4px" }}>
                <ShieldCheck size={24} style={{ color: "var(--brand-blue)" }} />
                <h1 style={{ margin: 0, fontSize: "26px", fontWeight: 800, color: "var(--ink-900)" }}>
                  Operations Command Console
                </h1>
              </div>
              <p style={{ margin: 0, fontSize: "14px", color: "var(--ink-500)" }}>
                Centralized Hyderabad dispatch surveillance, delay SLA recovery, technician capability auditing, and multi-tier payment reconciliation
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
