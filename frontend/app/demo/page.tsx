"use client";

import { useState } from "react";
import { notFound } from "next/navigation";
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
  sampleAdminBoard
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

export default function DemoPage() {
  // Strict production isolation: demo route is disabled in production
  if (process.env.NODE_ENV === "production") {
    notFound();
  }

  const [currentStage, setCurrentStage] = useState<number>(() => {
    if (typeof window !== "undefined") {
      const sp = new URLSearchParams(window.location.search);
      const stageParam = sp.get("stage");
      if (stageParam) {
        const s = parseInt(stageParam, 10);
        if (s >= 1 && s <= 10) return s;
      }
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
    let delayAlerted = false;
    let quoteApproved = false;
    let paid = false;
    let paymentMethod = "CASH";
    if (typeof window !== "undefined") {
      const sp = new URLSearchParams(window.location.search);
      if (sp.get("delay") === "true") delayAlerted = true;
      if (sp.get("quoteApproved") === "true") quoteApproved = true;
      if (sp.get("paid") === "true" || sp.get("receipt") === "open") paid = true;
      if (sp.get("paymentMethod")) paymentMethod = sp.get("paymentMethod")!;
    }
    return {
      bookingId: "fm-demo-7821",
      jobState: "REQUESTED",
      technicianName: "Ramesh Kumar (Certified Specialist)",
      quoteAmount: 450,
      quoteApproved,
      paid,
      paymentMethod,
      delayAlerted
    };
  });

  const [roleParam] = useState<string | null>(() => {
    if (typeof window !== "undefined") {
      return new URLSearchParams(window.location.search).get("role");
    }
    return null;
  });

  const [viewParam] = useState<string | null>(() => {
    if (typeof window !== "undefined") {
      return new URLSearchParams(window.location.search).get("view");
    }
    return null;
  });

  const [isCompletedParam] = useState<boolean>(() => {
    if (typeof window !== "undefined") {
      return new URLSearchParams(window.location.search).get("completed") === "true";
    }
    return false;
  });

  const activeStage = STAGES.find(s => s.id === currentStage) || STAGES[0];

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
        ? "WORKING"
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
    paid: demoState.paid,
    payment_method: demoState.paid ? demoState.paymentMethod : "CASH",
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
      technicianName: "Ramesh Kumar (Certified Specialist)",
      quoteAmount: 450,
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
          padding: "10px 24px",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "12px",
          fontSize: "12.5px"
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <span
            style={{
              background: "var(--brand-lime)",
              color: "var(--brand-lime-ink)",
              fontWeight: 800,
              fontSize: "11px",
              padding: "2px 8px",
              borderRadius: "4px"
            }}
          >
            INTERACTIVE SHOWCASE
          </span>
          <span style={{ color: "var(--ink-300)" }}>
            Demonstration Mode with Deterministic Synthetic Fixtures (Zero Live Backend Dependencies)
          </span>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={resetDemo}
          icon={<RotateCcw size={13} />}
          style={{ color: "#FFFFFF", borderColor: "rgba(255,255,255,0.2)", padding: "4px 10px", fontSize: "12px" }}
        >
          Reset Simulation
        </Button>
      </aside>

      <Navbar currentRole={activeStage.role} userName="Showcase Reviewer" />

      {/* Stage Stepper Ribbon */}
      <div
        style={{
          background: "var(--bg-card)",
          borderBottom: "1px solid var(--border-subtle)",
          padding: "12px 24px",
          overflowX: "auto",
          scrollbarWidth: "none"
        }}
      >
        <div style={{ maxWidth: "1240px", margin: "0 auto", display: "flex", gap: "8px", alignItems: "center" }}>
          {STAGES.map(s => {
            const isCur = s.id === currentStage;
            const isDone = s.id < currentStage;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => setCurrentStage(s.id)}
                style={{
                  padding: "6px 14px",
                  borderRadius: "var(--radius-pill)",
                  border: isCur ? "1.5px solid var(--brand-blue)" : "1px solid var(--border-subtle)",
                  background: isCur ? "var(--brand-blue)" : isDone ? "var(--brand-blue-subtle)" : "transparent",
                  color: isCur ? "#FFFFFF" : isDone ? "var(--brand-blue)" : "var(--ink-600)",
                  fontWeight: isCur ? 700 : 500,
                  fontSize: "12px",
                  cursor: "pointer",
                  whiteSpace: "nowrap",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  transition: "all 0.15s ease"
                }}
              >
                {isDone && <CheckCircle2 size={13} />}
                <span>{s.name}</span>
              </button>
            );
          })}
        </div>
      </div>

      <main style={{ flex: 1, padding: "clamp(20px, 4vw, 36px) 24px 80px", maxWidth: "1240px", margin: "0 auto", width: "100%", boxSizing: "border-box" }}>
        {/* Stage Controller Bar */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "14px",
            marginBottom: "28px",
            padding: "16px 20px",
            background: "var(--bg-card)",
            border: "1px solid var(--border-subtle)",
            borderRadius: "var(--radius-lg)",
            boxShadow: "var(--shadow-sm)"
          }}
        >
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "4px" }}>
              <Badge variant="live">{activeStage.role} EXPERIENCE</Badge>
              <h2 style={{ margin: 0, fontSize: "19px", color: "var(--ink-900)" }}>
                {activeStage.name}
              </h2>
            </div>
            <p style={{ margin: 0, fontSize: "13px", color: "var(--ink-500)" }}>
              Step through the complete end-to-end service lifecycle from initial discovery to administrative settlement.
            </p>
          </div>

          <div style={{ display: "flex", gap: "10px" }}>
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
              padding: "44px 28px",
              textAlign: "center",
              borderRadius: "var(--radius-xl)"
            }}
          >
            <div
              style={{
                width: "64px",
                height: "64px",
                borderRadius: "50%",
                background: "var(--status-success-bg)",
                color: "var(--status-success)",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                marginBottom: "18px"
              }}
            >
              <CheckCircle2 size={36} />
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

            <h2 style={{ fontSize: "24px", color: "var(--ink-900)", margin: "0 0 10px" }}>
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
                marginBottom: "24px"
              }}
            >
              Booking Reference: <span style={{ fontFamily: "var(--font-mono)", color: "var(--brand-blue)" }}>{demoState.bookingId}</span>
            </div>

            <div
              style={{
                maxWidth: "480px",
                margin: "0 auto 28px",
                background: "var(--bg-subtle)",
                borderRadius: "var(--radius-md)",
                border: "1px solid var(--border-subtle)",
                padding: "16px 20px",
                textAlign: "left",
                fontSize: "13.5px"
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
              onClick={() => setCurrentStage(4)}
              icon={<ArrowRight size={18} />}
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
                alert("Simulated quote decline: Diagnostic fee applies.");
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
                paid: isCompletedParam ? true : demoState.paid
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
              onAction={async () => true}
              onReload={async () => {}}
            />

            <div style={{ display: "flex", gap: "12px", justifyContent: "center", marginTop: "20px" }}>
              {!demoState.paid ? (
                <Button
                  variant="lime"
                  size="lg"
                  onClick={() => setDemoState(prev => ({ ...prev, paid: true }))}
                  icon={<CheckCircle2 size={18} />}
                >
                  Simulate Cash Handover to Technician (₹{demoState.quoteAmount})
                </Button>
              ) : (
                <Button
                  variant="primary"
                  size="lg"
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
            />

            <div style={{ textAlign: "center", marginTop: "28px" }}>
              <Button
                variant="outline"
                size="md"
                onClick={resetDemo}
                icon={<RotateCcw size={16} />}
              >
                Restart Interactive Demonstration from Step 1
              </Button>
            </div>
          </div>
        )}
      </main>

      <BottomNav />
    </div>
  );
}
