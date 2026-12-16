"use client";

import { useState } from "react";
import { Navbar } from "@/components/layout/Navbar";
import { BottomNav } from "@/components/layout/BottomNav";
import { ServiceSelector } from "@/components/customer/ServiceSelector";
import { BookingWizard } from "@/components/customer/BookingWizard";
import { ActiveBookingCard } from "@/components/customer/ActiveBookingCard";
import { CustomerQuoteReview } from "@/components/customer/CustomerQuoteReview";
import { TechnicianOfferCard } from "@/components/technician/TechnicianOfferCard";
import { TechnicianActiveJob } from "@/components/technician/TechnicianActiveJob";
import { ItemizedQuoteBuilder } from "@/components/technician/ItemizedQuoteBuilder";
import { AdminOperationsDashboard } from "@/components/admin/AdminOperationsDashboard";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import {
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  RotateCcw,
  Wrench
} from "lucide-react";

import {
  sampleCustomerBoard,
  sampleAdminBoard,
  syntheticReconData
} from "@/fixtures/sampleData";
import { Job } from "@/types";

const STAGES = [
  { id: 1, name: "1. Service Selection", role: "CUSTOMER" },
  { id: 2, name: "2. Guided Booking", role: "CUSTOMER" },
  { id: 3, name: "3. Booking Confirmed", role: "CUSTOMER" },
  { id: 4, name: "4. Technician Offer", role: "TECHNICIAN" },
  { id: 5, name: "5. En Route Tracking", role: "CUSTOMER" },
  { id: 6, name: "6. Technician Arrived", role: "TECHNICIAN" },
  { id: 7, name: "7. Quotation Review", role: "CUSTOMER" },
  { id: 8, name: "8. Repair Completed", role: "TECHNICIAN" },
  { id: 9, name: "9. Payment & Receipt", role: "CUSTOMER" },
  { id: 10, name: "10. Operations Console", role: "ADMIN" }
];

interface DemoClientProps {
  initialSearchParams?: Record<string, string | undefined>;
}

export function DemoClient({ initialSearchParams = {} }: DemoClientProps) {
  const getParam = (key: string): string | undefined => {
    if (initialSearchParams[key] !== undefined) return initialSearchParams[key];
    if (typeof window !== "undefined") {
      return new URLSearchParams(window.location.search).get(key) ?? undefined;
    }
    return undefined;
  };

  const [currentStage, setCurrentStage] = useState<number>(() => {
    const stageVal = getParam("stage");
    if (stageVal) {
      const s = parseInt(stageVal, 10);
      if (s >= 1 && s <= 10) return s;
    }
    return 1;
  });

  const [selectedService, setSelectedService] = useState<string>("Puncture assistance");
  const [offerExpires] = useState<string>(() => new Date(Date.now() + 118 * 1000).toISOString());

  // Dynamic synthetic state for interactive simulation
  const [demoState, setDemoState] = useState<{
    bookingId: string;
    jobState: string;
    technicianName: string;
    quoteAmount: number;
    quoteApproved: boolean;
    paid: boolean;
    paymentMethod: string;
    delayAlerted: boolean;
  }>(() => {
    const delayAlerted = getParam("delay") === "true";
    const quoteApproved = getParam("quoteApproved") === "true";
    const paid = getParam("paid") === "true" || getParam("receipt") === "open";
    const paymentMethod = getParam("paymentMethod") || "CASH";

    return {
      bookingId: "fm-demo-7821",
      jobState: "REQUESTED",
      technicianName: "Ramesh Kumar (Assigned Field Technician)",
      quoteAmount: 301,
      quoteApproved,
      paid,
      paymentMethod,
      delayAlerted
    };
  });

  const roleParam = getParam("role") || null;
  const viewParam = getParam("view") || null;
  const isCompletedParam = getParam("completed") === "true";

  const activeStage = STAGES.find(s => s.id === currentStage) || STAGES[0];

  const effectiveRole = (roleParam?.toUpperCase() === "TECHNICIAN" || roleParam?.toUpperCase() === "ADMIN" || roleParam?.toUpperCase() === "CUSTOMER")
    ? (roleParam.toUpperCase() as "CUSTOMER" | "TECHNICIAN" | "ADMIN")
    : (activeStage.role as "CUSTOMER" | "TECHNICIAN" | "ADMIN");

  const effectiveUserName =
    effectiveRole === "TECHNICIAN"
      ? "Ramesh Kumar (Field Technician)"
      : effectiveRole === "ADMIN"
      ? "Operations Control Manager"
      : "Arjun Reddy (Customer)";

  const isActuallyPaid =
    currentStage >= 9
      ? demoState.paid
      : getParam("paid") === "true";

  const syntheticJob: Job = {
    id: demoState.bookingId,
    service: selectedService,
    state:
      currentStage === 3
        ? "REQUESTED"
        : currentStage === 4
        ? "OFFERED"
        : currentStage === 5
        ? "ENROUTE"
        : currentStage === 6
        ? "ARRIVED"
        : currentStage === 7
        ? "QUOTED"
        : currentStage === 8
        ? (isCompletedParam ? "COMPLETED" : "WORKING")
        : currentStage >= 9
        ? "COMPLETED"
        : "REQUESTED",
    issue: "Flat rear tubeless tyre puncture near Cyber Towers flyover ramp, Hitec City",
    address: "Cyber Towers Junction, Hitec City, Hyderabad 500081",
    lat: 17.4504,
    lon: 78.3808,
    technician_name: currentStage >= 4 ? demoState.technicianName : null,
    quote: demoState.quoteAmount,
    quote_note: "Heavy duty puncture patch and comprehensive valve pressure calibration",
    rating: null,
    preferred: null,
    price: 250,
    tube_price: 300,
    tyre: "Tubeless",
    has_photo: true,
    paid: isActuallyPaid,
    payment_method: isActuallyPaid ? (demoState.paymentMethod || "CASH") : null,
    payment_status: isActuallyPaid ? "COLLECTED_BY_TECHNICIAN" : null,
    company_handover_status: isActuallyPaid ? "PENDING_HANDOVER" : null,
    payment_ref: isActuallyPaid ? "CASH-REC-7821" : null,
    amount_collected: isActuallyPaid ? 301 : null,
    collected_amount: isActuallyPaid ? 301 : null,
    delay_alerted: demoState.delayAlerted,
    inspection_fee: 149,
    inspection_fee_waived: demoState.quoteApproved,
    expires: offerExpires
  };

  const handleNextStage = () => {
    setCurrentStage(prev => Math.min(10, prev + 1));
  };

  const handlePrevStage = () => {
    setCurrentStage(prev => Math.max(1, prev - 1));
  };

  const resetDemo = () => {
    setCurrentStage(1);
    setDemoState({
      bookingId: "fm-demo-7821",
      jobState: "REQUESTED",
      technicianName: "Ramesh Kumar (Assigned Field Technician)",
      quoteAmount: 301,
      quoteApproved: false,
      paid: false,
      paymentMethod: "CASH",
      delayAlerted: false
    });
  };

  return (
    <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column", background: "var(--bg-page)" }}>
      {/* Explicit Design Demonstration Banner */}
      <aside
        style={{
          background: "var(--ink-900)",
          color: "#FFFFFF",
          padding: "8px 16px",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "10px",
          fontSize: "12px",
          boxSizing: "border-box"
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
          <span
            style={{
              background: "var(--brand-lime)",
              color: "var(--brand-lime-ink)",
              fontWeight: 800,
              fontSize: "10.5px",
              padding: "2px 7px",
              borderRadius: "4px"
            }}
          >
            INTERACTIVE SHOWCASE
          </span>
          <span style={{ color: "var(--ink-300)", fontSize: "11.5px" }}>
            Synthetic Simulation Mode · Zero Backend Dependencies
          </span>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={resetDemo}
          icon={<RotateCcw size={12} />}
          style={{ color: "#FFFFFF", borderColor: "rgba(255,255,255,0.25)", padding: "4px 8px", fontSize: "11.5px" }}
        >
          Reset
        </Button>
      </aside>

      <Navbar currentRole={effectiveRole} userName={effectiveUserName} />

      {/* Desktop Stage Stepper Ribbon (hidden on mobile <= 768px) */}
      <div className="demo-desktop-nav">
        <div className="demo-desktop-nav-inner">
          {STAGES.map(s => {
            const isCur = s.id === currentStage;
            const isDone = s.id < currentStage;
            const displayName =
              s.id === 5 && effectiveRole === "TECHNICIAN"
                ? "5. Technician Dispatch"
                : s.name;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => setCurrentStage(s.id)}
                className={`demo-stage-btn ${isCur ? "active" : isDone ? "done" : ""}`}
              >
                {isDone && <CheckCircle2 size={13} />}
                <span>{displayName}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Mobile Stage Selector & Progress Bar (visible on mobile <= 768px) */}
      <div className="demo-mobile-nav">
        <div className="demo-mobile-progress-row">
          <div className="demo-mobile-step-info">
            <span className="demo-mobile-step-counter">Step {currentStage} of {STAGES.length}</span>
            <Badge variant={effectiveRole === "TECHNICIAN" ? "live" : effectiveRole === "ADMIN" ? "amber" : "verified"}>
              {effectiveRole} VIEW
            </Badge>
          </div>
          <div className="demo-mobile-nav-buttons">
            <Button
              variant="outline"
              size="sm"
              disabled={currentStage <= 1}
              onClick={handlePrevStage}
              icon={<ArrowLeft size={14} />}
              style={{ padding: "4px 8px", minHeight: "32px" }}
            >
              Prev
            </Button>
            <Button
              variant="primary"
              size="sm"
              disabled={currentStage >= 10}
              onClick={handleNextStage}
              style={{ padding: "4px 8px", minHeight: "32px", gap: "4px" }}
            >
              <span>Next</span>
              <ArrowRight size={14} />
            </Button>
          </div>
        </div>

        <div className="demo-mobile-select-wrapper">
          <select
            value={currentStage}
            onChange={(e) => setCurrentStage(Number(e.target.value))}
            className="select demo-stage-dropdown"
            aria-label="Simulation Step"
          >
            {STAGES.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} ({s.role})
              </option>
            ))}
          </select>
        </div>

        <div className="demo-progress-track">
          <div
            className="demo-progress-fill"
            style={{ width: `${(currentStage / STAGES.length) * 100}%` }}
          />
        </div>
      </div>

      <main style={{ flex: 1, padding: "clamp(16px, 3.5vw, 36px) clamp(12px, 3vw, 24px) 80px", maxWidth: "1240px", margin: "0 auto", width: "100%", boxSizing: "border-box" }}>
        {/* Stage Controller Bar - Shown on desktop; on mobile the sticky compact header already displays this */}
        <div
          className="desktop-only"
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "12px",
            marginBottom: "20px",
            padding: "14px 18px",
            background: "var(--bg-card)",
            border: "1px solid var(--border-subtle)",
            borderRadius: "var(--radius-lg)",
            boxShadow: "var(--shadow-sm)"
          }}
        >
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "4px" }}>
              <Badge variant="live">{activeStage.role} EXPERIENCE</Badge>
              <h2 style={{ margin: 0, fontSize: "clamp(16px, 3vw, 19px)", color: "var(--ink-900)" }}>
                {activeStage.name}
              </h2>
            </div>
            <p style={{ margin: 0, fontSize: "12.5px", color: "var(--ink-500)" }}>
              Step through the service lifecycle from initial discovery to administrative settlement.
            </p>
          </div>

          <div style={{ display: "flex", gap: "8px" }} className="desktop-only">
            <Button
              variant="outline"
              size="md"
              disabled={currentStage <= 1}
              onClick={handlePrevStage}
              icon={<ArrowLeft size={16} />}
            >
              Previous
            </Button>

            <Button
              variant="primary"
              size="md"
              disabled={currentStage >= 10}
              onClick={handleNextStage}
            >
              <span>Next Stage</span>
              <ArrowRight size={16} />
            </Button>
          </div>
        </div>

        {/* ==========================================================================
            STAGE 1: SERVICE SELECTION
            ========================================================================== */}
        {currentStage === 1 && (
          <div>
            <ServiceSelector
              selectedService={selectedService}
              onSelect={svc => {
                setSelectedService(svc);
                setCurrentStage(2);
              }}
            />
          </div>
        )}

        {/* ==========================================================================
            STAGE 2: GUIDED BOOKING WIZARD
            ========================================================================== */}
        {currentStage === 2 && (
          <div>
            <BookingWizard
              initialStep={
                getParam("wizardStep") === "1"
                  ? 1
                  : getParam("wizardStep") === "2"
                  ? 2
                  : getParam("wizardStep") === "3"
                  ? 3
                  : getParam("wizardStep") === "4"
                  ? 4
                  : 1
              }
              initialService={selectedService}
              services={sampleCustomerBoard.services}
              inspectionFeeApproved={true}
              inspectionFees={sampleCustomerBoard.inspectionFees}
              onSubmit={async () => {
                setCurrentStage(3);
                return true;
              }}
            />
          </div>
        )}

        {/* ==========================================================================
            STAGE 3: BOOKING CONFIRMATION
            ========================================================================== */}
        {currentStage === 3 && (
          <div
            className="card"
            style={{
              padding: "clamp(24px, 5vw, 44px) clamp(16px, 4vw, 28px)",
              textAlign: "center",
              borderRadius: "var(--radius-xl)"
            }}
          >
            <div
              style={{
                width: "56px",
                height: "56px",
                borderRadius: "50%",
                background: "var(--status-success-bg)",
                color: "var(--status-success)",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                marginBottom: "16px"
              }}
            >
              <CheckCircle2 size={32} />
            </div>

            <span
              style={{
                fontSize: "12px",
                fontWeight: 700,
                color: "var(--status-success)",
                textTransform: "uppercase",
                letterSpacing: "0.06em",
                display: "block",
                marginBottom: "6px"
              }}
            >
              Order Confirmed & Logged
            </span>

            <h2 style={{ fontSize: "clamp(20px, 4vw, 24px)", color: "var(--ink-900)", margin: "0 0 10px" }}>
              Technician Dispatch Initiated
            </h2>

            <div
              style={{
                display: "inline-block",
                background: "var(--ink-100)",
                padding: "6px 14px",
                borderRadius: "var(--radius-pill)",
                fontSize: "13px",
                fontWeight: 700,
                color: "var(--ink-800)",
                marginBottom: "20px"
              }}
            >
              Booking Reference: <span style={{ fontFamily: "var(--font-mono)", color: "var(--brand-blue)" }}>{demoState.bookingId}</span>
            </div>

            <div
              style={{
                maxWidth: "480px",
                margin: "0 auto 24px",
                background: "var(--bg-subtle)",
                borderRadius: "var(--radius-md)",
                border: "1px solid var(--border-subtle)",
                padding: "14px 18px",
                textAlign: "left",
                fontSize: "13px"
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "8px" }}>
                <span style={{ color: "var(--ink-500)" }}>Service:</span>
                <strong style={{ color: "var(--ink-900)" }}>{selectedService}</strong>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "8px" }}>
                <span style={{ color: "var(--ink-500)" }}>Location:</span>
                <span style={{ color: "var(--ink-900)" }}>Hitec City, Hyderabad</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span style={{ color: "var(--ink-500)" }}>Operational Status:</span>
                <span style={{ color: "var(--brand-blue)", fontWeight: 600 }}>Broadcasting offer to nearest on-duty specialist…</span>
              </div>
            </div>

            <Button
              variant="primary"
              size="lg"
              fullWidth
              onClick={() => setCurrentStage(4)}
              icon={<ArrowRight size={18} />}
              style={{ maxWidth: "420px", margin: "0 auto" }}
            >
              Simulate Technician Receiving Offer ➔
            </Button>
          </div>
        )}

        {/* ==========================================================================
            STAGE 4: TECHNICIAN INCOMING OFFER
            ========================================================================== */}
        {currentStage === 4 && (
          <div>
            <TechnicianOfferCard
              job={syntheticJob}
              onAccept={() => setCurrentStage(5)}
              onDecline={() => alert("Simulated: Offer declined")}
            />
          </div>
        )}

        {/* ==========================================================================
            STAGE 5: LIVE EN ROUTE TRACKING
            ========================================================================== */}
        {currentStage === 5 && (
          <div>
            {roleParam?.toUpperCase() === "TECHNICIAN" ? (
              <TechnicianActiveJob
                job={{
                  ...syntheticJob,
                  state: "ENROUTE"
                }}
                csrf="demo-csrf"
                currentUserName="Ramesh Kumar"
                onAction={async () => {
                  setCurrentStage(6);
                  return true;
                }}
                onReload={async () => {}}
              />
            ) : (
              <ActiveBookingCard
                job={{
                  ...syntheticJob,
                  state: "ENROUTE"
                }}
                csrf="demo-csrf"
                currentUserName="Arjun Reddy"
                onAction={async () => true}
                onReload={async () => {}}
              />
            )}

            <div style={{ marginTop: "16px", textAlign: "center" }}>
              <Button
                variant="primary"
                size="md"
                fullWidth
                style={{ maxWidth: "380px", margin: "0 auto" }}
                onClick={() => setCurrentStage(6)}
              >
                Simulate Technician Arrival at Location ➔
              </Button>
            </div>
          </div>
        )}

        {/* ==========================================================================
            STAGE 6: TECHNICIAN ARRIVED & QUOTE CREATION
            ========================================================================== */}
        {currentStage === 6 && (
          <div>
            {viewParam === "quoteBuilder" ? (
              <div>
                <div style={{ marginBottom: "16px" }}>
                  <div style={{ display: "inline-flex", alignItems: "center", gap: "6px", background: "var(--brand-blue-subtle)", color: "var(--brand-blue)", padding: "4px 10px", borderRadius: "12px", fontSize: "12px", fontWeight: 700, marginBottom: "8px" }}>
                    <Wrench size={13} />
                    <span>FIELD DIAGNOSTIC ESTIMATE</span>
                  </div>
                  <h2 style={{ fontSize: "20px", fontWeight: 800, margin: "4px 0", color: "var(--ink-900)" }}>
                    Technician Line-Item Quotation Builder
                  </h2>
                  <p style={{ fontSize: "13.5px", color: "var(--ink-600)", margin: 0 }}>
                    Build and submit itemized parts and labor for customer in-app approval before starting repair work.
                  </p>
                </div>
                <ItemizedQuoteBuilder
                  job={syntheticJob}
                  onQuoteSubmit={async (items) => {
                    const total = items.reduce((s, it) => s + it.totalPrice, 0);
                    setDemoState(prev => ({ ...prev, quoteAmount: total }));
                    setCurrentStage(7);
                  }}
                />
              </div>
            ) : (
              <>
                <TechnicianActiveJob
                  job={{
                    ...syntheticJob,
                    state: "ARRIVED"
                  }}
                  csrf="demo-csrf"
                  currentUserName="Ramesh Kumar"
                  onAction={async () => {
                    setCurrentStage(7);
                    return true;
                  }}
                  onReload={async () => {}}
                />

                <div style={{ marginTop: "16px" }}>
                  <ItemizedQuoteBuilder
                    job={syntheticJob}
                    onQuoteSubmit={async (items) => {
                      const total = items.reduce((s, it) => s + it.totalPrice, 0);
                      setDemoState(prev => ({ ...prev, quoteAmount: total }));
                      setCurrentStage(7);
                    }}
                  />
                </div>
              </>
            )}
          </div>
        )}

        {/* ==========================================================================
            STAGE 7: CUSTOMER QUOTATION REVIEW
            ========================================================================== */}
        {currentStage === 7 && (
          <div>
            <CustomerQuoteReview
              job={{
                ...syntheticJob,
                state: "QUOTED"
              }}
              onApprove={() => {
                setDemoState(prev => ({ ...prev, quoteApproved: true }));
                setCurrentStage(8);
              }}
              onDecline={() => {
                alert("Simulated quote decline: Diagnostic visit fee is illustrative in simulation (unapproved live fees remain ₹0).");
              }}
            />
          </div>
        )}

        {/* ==========================================================================
            STAGE 8: WORK IN PROGRESS & COMPLETION
            ========================================================================== */}
        {currentStage === 8 && (
          <div>
            <TechnicianActiveJob
              job={{
                ...syntheticJob,
                state: isCompletedParam ? "COMPLETED" : "WORKING",
                paid: isCompletedParam ? true : syntheticJob.paid,
                payment_method: isCompletedParam ? "CASH" : syntheticJob.payment_method,
                payment_status: isCompletedParam ? "COLLECTED_BY_TECHNICIAN" : syntheticJob.payment_status,
                company_handover_status: isCompletedParam ? "PENDING_HANDOVER" : syntheticJob.company_handover_status,
                amount_collected: isCompletedParam ? 301 : syntheticJob.amount_collected,
                collected_amount: isCompletedParam ? 301 : syntheticJob.collected_amount
              }}
              csrf="demo-csrf"
              currentUserName="Ramesh Kumar"
              onAction={async () => {
                setCurrentStage(9);
                return true;
              }}
              onReload={async () => {}}
            />
          </div>
        )}

        {/* ==========================================================================
            STAGE 9: PAYMENT & DIGITAL RECEIPT
            ========================================================================== */}
        {currentStage === 9 && (
          <div>
            <ActiveBookingCard
              job={{
                ...syntheticJob,
                state: "COMPLETED",
                paid: demoState.paid
              }}
              csrf="demo-csrf"
              currentUserName="Arjun Reddy"
              initialReceiptOpen={getParam("receipt") === "open"}
              onAction={async () => true}
              onReload={async () => {}}
            />

            <div style={{ display: "flex", gap: "12px", justifyContent: "center", marginTop: "20px" }}>
              {!demoState.paid ? (
                <Button
                  variant="lime"
                  size="lg"
                  fullWidth
                  style={{ maxWidth: "440px" }}
                  onClick={() => setDemoState(prev => ({ ...prev, paid: true }))}
                  icon={<CheckCircle2 size={18} />}
                >
                  Simulate Cash Handover to Specialist (₹{demoState.quoteAmount})
                </Button>
              ) : (
                <Button
                  variant="primary"
                  size="lg"
                  fullWidth
                  style={{ maxWidth: "440px" }}
                  onClick={() => setCurrentStage(10)}
                  icon={<ArrowRight size={18} />}
                >
                  View Operations Reconciliation Console ➔
                </Button>
              )}
            </div>
          </div>
        )}

        {/* ==========================================================================
            STAGE 10: OPERATIONS CONSOLE
            ========================================================================== */}
        {currentStage === 10 && (
          <div>
            <AdminOperationsDashboard
              board={sampleAdminBoard}
              onAction={async () => true}
              onSend={async () => true}
              demoReconData={syntheticReconData}
              initialTab={
                getParam("tab")?.toUpperCase() === "RECOVERY"
                  ? "RECOVERY"
                  : getParam("tab")?.toUpperCase() === "STAFF"
                  ? "STAFF"
                  : getParam("tab")?.toUpperCase() === "FINANCE"
                  ? "FINANCE"
                  : "ACTIVE"
              }
            />

            <div style={{ textAlign: "center", marginTop: "28px" }}>
              <Button
                variant="outline"
                size="md"
                onClick={resetDemo}
                icon={<RotateCcw size={16} />}
                style={{ maxWidth: "100%", whiteSpace: "normal", textAlign: "center" }}
              >
                Restart Simulation from Step 1
              </Button>
            </div>
          </div>
        )}
      </main>

      <BottomNav />
    </div>
  );
}
