"use client";

import React, { useEffect, useState } from "react";
import { Button } from "../ui/Button";
import { Skeleton } from "../ui/Skeleton";
import {
  Bike,
  Car,
  Truck,
  Clock,
  Calendar,
  CheckCircle2,
  ArrowRight,
  ArrowLeft,
  Zap,
  Check,
  Navigation
} from "lucide-react";

interface SlotOption {
  id: string;
  technician?: number;
  service?: string;
  starts: string;
  wheels?: number;
  lat?: number;
  lon?: number;
}

interface BookingWizardProps {
  initialService?: string;
  services?: string[];
  availableSlots?: SlotOption[];
  inspectionFeeApproved?: boolean;
  inspectionFees?: Record<string, number>;
  onSubmit?: (data: {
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
  }) => Promise<boolean>;
  onSubmitBooking?: (bookingPayload: {
    service: string;
    wheels: number;
    tyre: string;
    lat: number;
    lon: number;
    address: string;
    issue: string;
    mode: "immediate" | "scheduled";
    slot?: string;
    preferred?: string;
  }) => Promise<void>;
  onCancel?: () => void;
  busy?: boolean;
  apiPrefix?: string;
  onBookingCreated?: (bookingId: string) => void;
  initialStep?: 1 | 2 | 3 | 4;
}

const HYDERABAD_AREAS = [
  { name: "Hitec City / Cyber Towers", lat: 17.4504, lon: 78.3808 },
  { name: "Gachibowli / Financial Dist", lat: 17.4401, lon: 78.3489 },
  { name: "Madhapur / Mindspace", lat: 17.4392, lon: 78.3821 },
  { name: "Banjara Hills / Jubilee Hills", lat: 17.4156, lon: 78.4350 },
  { name: "Kondapur / Kothaguda", lat: 17.4622, lon: 78.3568 },
  { name: "Kukatpally / KPHB Colony", lat: 17.4849, lon: 78.4138 },
  { name: "Secunderabad / Begumpet", lat: 17.4399, lon: 78.4983 }
];

export const BookingWizard: React.FC<BookingWizardProps> = ({
  initialService = "Puncture assistance",
  services = ["Puncture assistance", "Vehicle repair", "AC repair", "TV repair", "Washing machine repair"],
  availableSlots = [],
  inspectionFeeApproved = false,
  inspectionFees,
  onSubmit,
  onSubmitBooking,
  onCancel,
  busy = false,
  apiPrefix = "/api/v1/work",
  onBookingCreated,
  initialStep
}) => {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(() => {
    if (initialStep) return initialStep;
    if (typeof window !== "undefined") {
      const sp = new URLSearchParams(window.location.search);
      const ws = sp.get("wizardStep");
      if (ws === "1" || ws === "2" || ws === "3" || ws === "4") {
        return parseInt(ws, 10) as 1 | 2 | 3 | 4;
      }
    }
    return 1;
  });
  const [confirmedBookingId, setConfirmedBookingId] = useState<string | null>(null);

  const [service, setService] = useState(initialService || "Puncture assistance");
  const [wheels, setWheels] = useState<number>(2);
  const [tyre, setTyre] = useState<string>("Tubeless");
  const [issue, setIssue] = useState<string>("");
  const [selectedAreaIndex, setSelectedAreaIndex] = useState<number>(0);
  const [address, setAddress] = useState<string>(HYDERABAD_AREAS[0].name + ", Hyderabad");
  const [lat, setLat] = useState<number>(HYDERABAD_AREAS[0].lat);
  const [lon, setLon] = useState<number>(HYDERABAD_AREAS[0].lon);
  const [mode, setMode] = useState<"immediate" | "scheduled">("immediate");
  const [selectedSlotId, setSelectedSlotId] = useState<string>("");
  const [customDateTime, setCustomDateTime] = useState<string>("");
  const [locating, setLocating] = useState<boolean>(false);
  const [formError, setFormError] = useState<string>("");

  // Sync service whenever initialService changes from parent
  const [prevInitial, setPrevInitial] = useState(initialService);
  if (initialService !== prevInitial) {
    setPrevInitial(initialService);
    setService(initialService);
  }

  const isRoadside = service === "Puncture assistance";

  // Price calculations based on server inspection fee configuration
  const puncturePrice = 50 + wheels * 50;
  const tubeSurcharge = tyre === "Tube-type" ? 50 : 0;
  const totalRoadsidePrice = puncturePrice + tubeSurcharge;

  const getInspectionFee = (srv: string): number => {
    if (!inspectionFeeApproved || !inspectionFees) return 0;
    const configKey =
      srv === "AC repair" ? "inspection_fee_ac" :
      srv === "TV repair" ? "inspection_fee_tv" :
      srv === "Washing machine repair" ? "inspection_fee_washing_machine" :
      srv === "Vehicle repair" ? "inspection_fee_vehicle" :
      "inspection_fee_default";
    return inspectionFees[configKey] ?? 0;
  };

  const standardInspectionFee = getInspectionFee(service);

  // Slots fetching
  const [fetchedSlots, setFetchedSlots] = useState<SlotOption[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);

  useEffect(() => {
    if (mode !== "scheduled" || isRoadside) return;
    let active = true;
    Promise.resolve().then(() => {
      if (active) setLoadingSlots(true);
    });
    fetch(`${apiPrefix}/slots?service=${encodeURIComponent(service)}&wheels=${wheels}&lat=${lat}&lon=${lon}`)
      .then(res => (res.ok ? res.json() : []))
      .then((data: SlotOption[]) => {
        if (active) {
          setFetchedSlots(Array.isArray(data) ? data : []);
          setLoadingSlots(false);
        }
      })
      .catch(() => {
        if (active) {
          setFetchedSlots([]);
          setLoadingSlots(false);
        }
      });
    return () => {
      active = false;
    };
  }, [service, wheels, lat, lon, mode, isRoadside, apiPrefix]);

  const handleAreaChange = (idx: number) => {
    setSelectedAreaIndex(idx);
    setLat(HYDERABAD_AREAS[idx].lat);
    setLon(HYDERABAD_AREAS[idx].lon);
    setAddress(HYDERABAD_AREAS[idx].name + ", Hyderabad");
  };

  const handleUseGPS = () => {
    if (!navigator.geolocation) {
      setFormError("Geolocation is not supported by your browser");
      return;
    }
    setLocating(true);
    setFormError("");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLat(Math.round(pos.coords.latitude * 10000) / 10000);
        setLon(Math.round(pos.coords.longitude * 10000) / 10000);
        setAddress("Detected GPS: " + pos.coords.latitude.toFixed(4) + ", " + pos.coords.longitude.toFixed(4));
        setLocating(false);
      },
      () => {
        setLocating(false);
        setFormError("Could not retrieve GPS coordinates. Please pick a Hyderabad area.");
      },
      { timeout: 8000 }
    );
  };

  const validateStep = (currentStep: number): boolean => {
    setFormError("");
    if (currentStep === 1) {
      if (!isRoadside && (!issue || issue.trim().length < 3)) {
        setFormError("Please provide a short description of the issue or symptoms.");
        return false;
      }
    }
    if (currentStep === 2) {
      if (!address || address.trim().length < 4) {
        setFormError("Please enter a specific address, road or nearby landmark.");
        return false;
      }
    }
    if (currentStep === 3) {
      if (!isRoadside && mode === "scheduled" && !selectedSlotId && !customDateTime) {
        setFormError("Please choose an available appointment slot or preferred time.");
        return false;
      }
    }
    return true;
  };

  const handleNext = () => {
    if (validateStep(step)) {
      setStep((prev) => (Math.min(4, prev + 1) as 1 | 2 | 3 | 4));
    }
  };

  const handleBack = () => {
    setFormError("");
    setStep((prev) => (Math.max(1, prev - 1) as 1 | 2 | 3 | 4));
  };

  const handleSubmit = async () => {
    if (!validateStep(step)) return;

    let preferredIso: string | undefined = undefined;
    if (customDateTime) {
      try {
        preferredIso = new Date(customDateTime).toISOString();
      } catch {
        // fallback
      }
    }

    const generatedId = "fm-" + (isRoadside ? "punc-" : "srv-") + Math.floor(1000 + Math.random() * 9000);

    if (onSubmit) {
      const ok = await onSubmit({
        service,
        wheels,
        tyre,
        lat,
        lon,
        address: address.trim(),
        issue: isRoadside
          ? issue.trim() || `Flat tyre repair for ${wheels}-wheeler (${tyre})`
          : issue.trim(),
        preferred: preferredIso || null,
        slot: selectedSlotId || null,
        dispatch: isRoadside || mode === "immediate"
      });
      if (ok) {
        setConfirmedBookingId(generatedId);
        onBookingCreated?.(generatedId);
      }
    } else if (onSubmitBooking) {
      await onSubmitBooking({
        service,
        wheels,
        tyre,
        lat,
        lon,
        address: address.trim(),
        issue: isRoadside
          ? issue.trim() || `Flat tyre repair for ${wheels}-wheeler (${tyre})`
          : issue.trim(),
        mode: isRoadside ? "immediate" : mode,
        slot: selectedSlotId || undefined,
        preferred: preferredIso
      });
      setConfirmedBookingId(generatedId);
      onBookingCreated?.(generatedId);
    }
  };

  // If booking is confirmed, render the dedicated confirmation experience
  if (confirmedBookingId) {
    return (
      <div
        id="booking-wizard"
        style={{
          background: "var(--bg-card)",
          border: "2px solid var(--status-success-border)",
          borderRadius: "var(--radius-xl)",
          padding: "clamp(24px, 5vw, 40px)",
          margin: "20px 0",
          boxShadow: "var(--shadow-lg)",
          textAlign: "center"
        }}
      >
        <div
          style={{
            width: "60px",
            height: "60px",
            borderRadius: "50%",
            background: "var(--status-success-bg)",
            color: "var(--status-success)",
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            marginBottom: "18px"
          }}
        >
          <CheckCircle2 size={34} />
        </div>

        <span
          style={{
            display: "block",
            fontSize: "12px",
            fontWeight: 700,
            color: "var(--status-success)",
            textTransform: "uppercase",
            letterSpacing: "0.06em",
            marginBottom: "6px"
          }}
        >
          Booking Confirmed
        </span>

        <h2 style={{ fontSize: "24px", color: "var(--ink-900)", margin: "0 0 10px" }}>
          Your Request Has Been Dispatched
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
          Reference: <span style={{ fontFamily: "var(--font-mono)", color: "var(--brand-blue)" }}>{confirmedBookingId}</span>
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
            <strong style={{ color: "var(--ink-900)" }}>{service}</strong>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "8px" }}>
            <span style={{ color: "var(--ink-500)" }}>Location:</span>
            <span style={{ color: "var(--ink-900)", textAlign: "right", maxWidth: "65%" }}>{address}</span>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <span style={{ color: "var(--ink-500)" }}>Next Step:</span>
            <span style={{ color: "var(--brand-blue)", fontWeight: 600 }}>Matching closest technician…</span>
          </div>
        </div>

        <div style={{ display: "flex", justifyContent: "center", gap: "12px", flexWrap: "wrap" }}>
          <Button
            variant="primary"
            size="lg"
            onClick={() => {
              const el = document.getElementById("active-booking-section");
              if (el) el.scrollIntoView({ behavior: "smooth" });
              else window.location.reload();
            }}
            icon={<Navigation size={18} />}
          >
            Track Active Booking
          </Button>

          <Button
            variant="outline"
            size="lg"
            onClick={() => {
              setConfirmedBookingId(null);
              setStep(1);
            }}
          >
            Book Another Service
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div
      id="booking-wizard"
      style={{
        background: "var(--bg-card)",
        border: "1px solid var(--border-subtle)",
        borderRadius: "var(--radius-xl)",
        padding: "clamp(20px, 4vw, 32px)",
        margin: "20px 0",
        boxShadow: "var(--shadow-md)"
      }}
    >
      {/* Wizard Header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "20px" }}>
        <div>
          <span style={{ fontSize: "11.5px", fontWeight: 700, textTransform: "uppercase", color: "var(--brand-blue)", letterSpacing: "0.04em" }}>
            Step {step} of 4
          </span>
          <h2 style={{ fontSize: "20px", fontWeight: 700, margin: "2px 0 0", color: "var(--ink-900)" }}>
            {step === 1 && "Service & Problem Specification"}
            {step === 2 && "Service Location & Address"}
            {step === 3 && (isRoadside ? "Immediate Roadside Dispatch" : "Appointment Timing & Scheduling")}
            {step === 4 && "Price Review & Order Confirmation"}
          </h2>
        </div>
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            style={{ fontSize: "13px", color: "var(--ink-500)", fontWeight: 600, padding: "6px 10px" }}
          >
            Cancel
          </button>
        )}
      </div>

      {/* Progress Bar */}
      <div style={{ display: "flex", gap: "8px", marginBottom: "24px" }}>
        {[1, 2, 3, 4].map((s) => (
          <div
            key={s}
            style={{
              flex: 1,
              height: "4px",
              borderRadius: "2px",
              background: s <= step ? "var(--brand-blue)" : "var(--ink-200)",
              transition: "background 0.2s ease"
            }}
          />
        ))}
      </div>

      {formError && (
        <div
          role="alert"
          style={{
            background: "var(--status-danger-bg)",
            color: "var(--status-danger)",
            padding: "12px 16px",
            borderRadius: "var(--radius-sm)",
            fontSize: "13.5px",
            marginBottom: "18px",
            border: "1px solid var(--status-danger-border)"
          }}
        >
          {formError}
        </div>
      )}

      {/* STEP 1: SERVICE & DETAILS */}
      {step === 1 && (
        <div>
          <div className="form-group">
            <label className="form-label">Service Category</label>
            <select
              className="select"
              value={service}
              onChange={(e) => {
                setService(e.target.value);
                if (e.target.value === "Puncture assistance") setMode("immediate");
              }}
            >
              {services.map(s => (
                <option key={s} value={s}>
                  {s} {s === "Puncture assistance" ? "(Roadside Emergency)" : s === "Vehicle repair" ? "(Mechanic at location)" : "(Home Visit)"}
                </option>
              ))}
            </select>
          </div>

          {(isRoadside || service === "Vehicle repair") && (
            <div className="form-group">
              <label className="form-label">Vehicle Type</label>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "10px" }}>
                {[
                  { w: 2, label: "2-Wheeler (Bike)", icon: Bike },
                  { w: 3, label: "3-Wheeler (Auto)", icon: Truck },
                  { w: 4, label: "4-Wheeler (Car)", icon: Car }
                ].map((v) => {
                  const Icon = v.icon;
                  const isSel = wheels === v.w;
                  return (
                    <button
                      key={v.w}
                      type="button"
                      onClick={() => setWheels(v.w)}
                      style={{
                        padding: "14px 10px",
                        borderRadius: "var(--radius-md)",
                        border: isSel ? "2px solid var(--brand-blue)" : "1px solid var(--border-subtle)",
                        background: isSel ? "var(--brand-blue-subtle)" : "var(--bg-card)",
                        color: isSel ? "var(--brand-blue)" : "var(--ink-700)",
                        fontWeight: 600,
                        fontSize: "13px",
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "center",
                        gap: "6px",
                        cursor: "pointer",
                        transition: "all 0.15s ease"
                      }}
                    >
                      <Icon size={24} />
                      <span>{v.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {isRoadside && (
            <div className="form-group">
              <label className="form-label">Tyre Construction</label>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "10px" }}>
                {[
                  { t: "Tubeless", label: "Tubeless", desc: `₹${puncturePrice} flat` },
                  { t: "Tube-type", label: "Tube-type", desc: `₹${puncturePrice + 50} (+₹50 patch)` },
                  { t: "Unknown", label: "Not Sure", desc: "Technician inspects" }
                ].map((item) => {
                  const isSel = tyre === item.t;
                  return (
                    <button
                      key={item.t}
                      type="button"
                      onClick={() => setTyre(item.t)}
                      style={{
                        padding: "12px",
                        borderRadius: "var(--radius-md)",
                        border: isSel ? "2px solid var(--brand-blue)" : "1px solid var(--border-subtle)",
                        background: isSel ? "var(--brand-blue-subtle)" : "var(--bg-card)",
                        color: isSel ? "var(--brand-blue)" : "var(--ink-700)",
                        fontWeight: 600,
                        fontSize: "13px",
                        textAlign: "center",
                        cursor: "pointer",
                        transition: "all 0.15s ease"
                      }}
                    >
                      <div>{item.label}</div>
                      <div style={{ fontSize: "11px", color: "var(--ink-500)", marginTop: "2px" }}>{item.desc}</div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="form-group">
            <label className="form-label">
              <span>{isRoadside ? "Location Landmark or Details (Optional)" : "Describe the Problem"}</span>
              {!isRoadside && <span style={{ color: "var(--brand-blue)", fontSize: "11px", marginLeft: "6px" }}>*Required</span>}
            </label>
            <textarea
              className="textarea"
              placeholder={
                isRoadside
                  ? "E.g. Front tyre completely deflated near Cyber Towers flyover ramp"
                  : service === "AC repair"
                  ? "E.g. 1.5 ton split AC blowing warm air, outdoor unit buzzing"
                  : "Please describe the symptoms or fault…"
              }
              value={issue}
              onChange={(e) => setIssue(e.target.value)}
              rows={3}
            />
          </div>
        </div>
      )}

      {/* STEP 2: LOCATION & ADDRESS */}
      {step === 2 && (
        <div>
          <div className="form-group">
            <label className="form-label">Select Hyderabad Area</label>
            <select
              className="select"
              value={selectedAreaIndex}
              onChange={(e) => handleAreaChange(Number(e.target.value))}
            >
              {HYDERABAD_AREAS.map((area, i) => (
                <option key={area.name} value={i}>
                  {area.name}
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label className="form-label">
              <span>Detailed Service Address / Street / Landmark</span>
              <span style={{ color: "var(--brand-blue)", fontSize: "11px", marginLeft: "6px" }}>*Required</span>
            </label>
            <textarea
              className="textarea"
              placeholder="Building name, flat number, street name, or nearby landmark in Hyderabad"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              rows={2}
            />
          </div>

          {/* GPS Coordinate Display & Detect */}
          <div
            style={{
              background: "var(--bg-subtle)",
              padding: "16px",
              borderRadius: "var(--radius-md)",
              border: "1px solid var(--border-subtle)",
              margin: "16px 0"
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "10px" }}>
              <span style={{ fontSize: "13px", fontWeight: 700, color: "var(--ink-800)" }}>GPS Verification</span>
              <button
                type="button"
                onClick={handleUseGPS}
                disabled={locating}
                style={{
                  fontSize: "12.5px",
                  color: "var(--brand-blue)",
                  fontWeight: 700,
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "5px",
                  cursor: "pointer"
                }}
              >
                <Navigation size={14} />
                <span>{locating ? "Acquiring GPS…" : "Detect Current GPS"}</span>
              </button>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
              <div>
                <small style={{ color: "var(--ink-500)", fontSize: "11px" }}>Latitude</small>
                <input
                  type="number"
                  step="0.0001"
                  className="input"
                  style={{ padding: "8px 12px", fontSize: "13px", minHeight: "38px" }}
                  value={lat}
                  onChange={(e) => setLat(Number(e.target.value))}
                />
              </div>
              <div>
                <small style={{ color: "var(--ink-500)", fontSize: "11px" }}>Longitude</small>
                <input
                  type="number"
                  step="0.0001"
                  className="input"
                  style={{ padding: "8px 12px", fontSize: "13px", minHeight: "38px" }}
                  value={lon}
                  onChange={(e) => setLon(Number(e.target.value))}
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* STEP 3: DISPATCH & SCHEDULING */}
      {step === 3 && (
        <div>
          {isRoadside ? (
            <div style={{ textAlign: "center", padding: "24px 0" }}>
              <div
                style={{
                  width: "56px",
                  height: "56px",
                  borderRadius: "50%",
                  background: "var(--brand-lime)",
                  color: "var(--brand-lime-ink)",
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  marginBottom: "14px"
                }}
              >
                <Zap size={28} />
              </div>
              <h3 style={{ fontSize: "18px", color: "var(--ink-900)", marginBottom: "8px" }}>
                Immediate Roadside Emergency Dispatch
              </h3>
              <p style={{ fontSize: "14px", color: "var(--ink-600)", maxWidth: "420px", margin: "0 auto", lineHeight: "1.5" }}>
                Puncture assistance requests are dispatched immediately to the closest on-duty technician in your Hyderabad sector.
              </p>
            </div>
          ) : (
            <div>
              <div className="form-group">
                <label className="form-label">Booking Timing Mode</label>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
                  <button
                    type="button"
                    onClick={() => { setMode("immediate"); setSelectedSlotId(""); }}
                    style={{
                      padding: "16px",
                      borderRadius: "var(--radius-md)",
                      border: mode === "immediate" ? "2px solid var(--brand-blue)" : "1px solid var(--border-subtle)",
                      background: mode === "immediate" ? "var(--brand-blue-subtle)" : "var(--bg-card)",
                      textAlign: "left",
                      cursor: "pointer",
                      transition: "all 0.15s ease"
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "14.5px", fontWeight: 700, color: "var(--ink-900)", marginBottom: "4px" }}>
                      <Clock size={16} style={{ color: "var(--brand-blue)" }} />
                      <span>Immediate Dispatch</span>
                    </div>
                    <small style={{ color: "var(--ink-600)", fontSize: "12px", display: "block" }}>
                      Dispatch the next available verified field specialist today
                    </small>
                  </button>

                  <button
                    type="button"
                    onClick={() => setMode("scheduled")}
                    style={{
                      padding: "16px",
                      borderRadius: "var(--radius-md)",
                      border: mode === "scheduled" ? "2px solid var(--brand-blue)" : "1px solid var(--border-subtle)",
                      background: mode === "scheduled" ? "var(--brand-blue-subtle)" : "var(--bg-card)",
                      textAlign: "left",
                      cursor: "pointer",
                      transition: "all 0.15s ease"
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "14.5px", fontWeight: 700, color: "var(--ink-900)", marginBottom: "4px" }}>
                      <Calendar size={16} style={{ color: "var(--brand-blue)" }} />
                      <span>Schedule Visit</span>
                    </div>
                    <small style={{ color: "var(--ink-600)", fontSize: "12px", display: "block" }}>
                      Pick a specific convenient date & time slot
                    </small>
                  </button>
                </div>
              </div>

              {mode === "scheduled" && (
                <div style={{ marginTop: "18px" }}>
                  {loadingSlots ? (
                    <div style={{ padding: "8px 0", display: "grid", gap: "8px" }}>
                      <Skeleton width="180px" height="14px" />
                      <Skeleton width="100%" height="40px" borderRadius="8px" />
                    </div>
                  ) : (availableSlots.length > 0 || fetchedSlots.length > 0) ? (
                    <div className="form-group">
                      <label className="form-label">Available Time Slots</label>
                      <select
                        className="select"
                        value={selectedSlotId}
                        onChange={(e) => {
                          setSelectedSlotId(e.target.value);
                          setCustomDateTime("");
                        }}
                      >
                        <option value="">-- Choose an available visit slot --</option>
                        {(availableSlots.length > 0 ? availableSlots : fetchedSlots)
                          .filter(s => !s.service || s.service === service)
                          .map((s) => (
                            <option key={s.id} value={s.id}>
                              {new Date(s.starts).toLocaleDateString()} at {new Date(s.starts).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                            </option>
                          ))}
                      </select>
                    </div>
                  ) : (
                    <div style={{ background: "var(--bg-subtle)", padding: "12px 14px", borderRadius: "var(--radius-sm)", fontSize: "13px", color: "var(--ink-600)", marginBottom: "14px" }}>
                      Pick your preferred visit date and appointment window below:
                    </div>
                  )}

                  <div className="form-group">
                    <label className="form-label">Preferred Appointment Date & Time</label>
                    <input
                      type="datetime-local"
                      className="input"
                      value={customDateTime}
                      onChange={(e) => {
                        setCustomDateTime(e.target.value);
                        setSelectedSlotId("");
                      }}
                    />
                    <small style={{ color: "var(--ink-500)", fontSize: "11.5px", marginTop: "4px" }}>
                      * Standard 30-minute arrival window is coordinated upon booking.
                    </small>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* STEP 4: PRICE REVIEW & CONFIRM */}
      {step === 4 && (
        <div>
          <div
            style={{
              background: "var(--bg-subtle)",
              padding: "20px",
              borderRadius: "var(--radius-md)",
              border: "1px solid var(--border-subtle)",
              marginBottom: "20px"
            }}
          >
            <h4 style={{ fontSize: "15px", fontWeight: 700, color: "var(--ink-900)", marginBottom: "14px" }}>
              Order & Pricing Summary
            </h4>

            <div style={{ display: "grid", gap: "8px", fontSize: "13.5px" }}>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span style={{ color: "var(--ink-600)" }}>Service:</span>
                <strong style={{ color: "var(--ink-900)" }}>{service}</strong>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span style={{ color: "var(--ink-600)" }}>Location:</span>
                <span style={{ color: "var(--ink-900)", textAlign: "right", maxWidth: "60%" }}>{address}</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span style={{ color: "var(--ink-600)" }}>Timing:</span>
                <strong style={{ color: "var(--ink-900)" }}>
                  {isRoadside || mode === "immediate" ? "Immediate Dispatch" : "Scheduled Appointment"}
                </strong>
              </div>
            </div>

            <hr style={{ border: "none", borderTop: "1px solid var(--border-subtle)", margin: "14px 0" }} />

            {isRoadside ? (
              <div>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: "16px", fontWeight: 800 }}>
                  <span style={{ color: "var(--ink-900)" }}>Total Roadside Fare:</span>
                  <span style={{ color: "var(--brand-blue)" }}>₹{totalRoadsidePrice}</span>
                </div>
                <small style={{ color: "var(--ink-500)", fontSize: "12px", display: "block", marginTop: "4px" }}>
                  * Includes technician travel, roadside puncture diagnostics & complete tyre repair.
                </small>
              </div>
            ) : (
              <div>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: "15px", fontWeight: 700 }}>
                  <span style={{ color: "var(--ink-900)" }}>Diagnostic Inspection Fee:</span>
                  <span style={{ color: "var(--brand-blue)" }}>
                    {standardInspectionFee > 0 ? `₹${standardInspectionFee}` : "₹0 (Complimentary / Promo)"}
                  </span>
                </div>
                {standardInspectionFee > 0 && (
                  <div
                    style={{
                      background: "var(--brand-blue-subtle)",
                      border: "1px solid var(--brand-blue-border)",
                      borderRadius: "var(--radius-sm)",
                      padding: "10px 14px",
                      color: "var(--ink-800)",
                      fontSize: "12.5px",
                      marginTop: "12px",
                      display: "flex",
                      alignItems: "center",
                      gap: "8px"
                    }}
                  >
                    <CheckCircle2 size={16} style={{ color: "var(--brand-blue)", flexShrink: 0 }} />
                    <span>
                      <strong>Diagnostic Fee Credit Policy:</strong> Your ₹{standardInspectionFee} inspection charge will be fully credited towards your repair invoice when you approve the technician&apos;s quote.
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Navigation Buttons */}
      <div style={{ display: "flex", justifyContent: "space-between", marginTop: "24px", gap: "12px" }}>
        {step > 1 ? (
          <Button variant="outline" size="md" onClick={handleBack} disabled={busy} icon={<ArrowLeft size={16} />}>
            Back
          </Button>
        ) : (
          <div />
        )}

        {step < 4 ? (
          <Button variant="primary" size="md" onClick={handleNext}>
            <span>Continue</span>
            <ArrowRight size={16} />
          </Button>
        ) : (
          <Button
            variant="lime"
            size="lg"
            onClick={handleSubmit}
            loading={busy}
            icon={<Check size={18} />}
          >
            {isRoadside ? "Request Roadside Dispatch Now" : "Confirm Booking Request"}
          </Button>
        )}
      </div>
    </div>
  );
};
