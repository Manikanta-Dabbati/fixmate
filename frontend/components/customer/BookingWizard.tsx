import React, { useEffect, useState } from "react";
import { Button } from "../ui/Button";
import { Skeleton } from "../ui/Skeleton";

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
}

const HYDERABAD_AREAS = [
  { name: "Hitech City / Madhapur", lat: 17.4435, lon: 78.3772 },
  { name: "Gachibowli / Financial Dist", lat: 17.4401, lon: 78.3489 },
  { name: "Banjara Hills / Jubilee Hills", lat: 17.4156, lon: 78.4350 },
  { name: "Kondapur / Kothaguda", lat: 17.4622, lon: 78.3568 },
  { name: "Kukatpally / KPHB", lat: 17.4849, lon: 78.4138 },
  { name: "Ameerpet / SR Nagar", lat: 17.4375, lon: 78.4483 },
  { name: "Secunderabad / Begumpet", lat: 17.4399, lon: 78.4983 },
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
}) => {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [service, setService] = useState(initialService || "Puncture assistance");
  const [wheels, setWheels] = useState<number>(2);
  const [tyre, setTyre] = useState<string>("Tubeless");
  const [issue, setIssue] = useState<string>("");
  const [selectedAreaIndex, setSelectedAreaIndex] = useState<number>(0);
  const [address, setAddress] = useState<string>("");
  const [lat, setLat] = useState<number>(HYDERABAD_AREAS[0].lat);
  const [lon, setLon] = useState<number>(HYDERABAD_AREAS[0].lon);
  const [mode, setMode] = useState<"immediate" | "scheduled">("immediate");
  const [selectedSlotId, setSelectedSlotId] = useState<string>("");
  const [customDateTime, setCustomDateTime] = useState<string>("");
  const [locating, setLocating] = useState<boolean>(false);
  const [formError, setFormError] = useState<string>("");

  // Sync service whenever initialService changes from parent (e.g. hero buttons)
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

  // Fetch real /slots when scheduled mode is chosen for home services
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
    if (!address || HYDERABAD_AREAS.some(a => a.name === address)) {
      setAddress(HYDERABAD_AREAS[idx].name + ", Hyderabad");
    }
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
        setLocating(false);
      },
      () => {
        setLocating(false);
        setFormError("Could not retrieve GPS location. You can select an area from the list.");
      },
      { timeout: 8000 }
    );
  };

  const validateStep = (currentStep: number): boolean => {
    setFormError("");
    if (currentStep === 1) {
      if (!isRoadside && (!issue || issue.trim().length < 3)) {
        setFormError("Please describe the fault or issue with your " + service.toLowerCase());
        return false;
      }
    }
    if (currentStep === 2) {
      if (!address || address.trim().length < 5) {
        setFormError("Please enter a specific address, street, or landmark");
        return false;
      }
    }
    if (currentStep === 3) {
      if (!isRoadside && mode === "scheduled" && !selectedSlotId && !customDateTime) {
        setFormError("Please select an available visit slot or specify an appointment date/time");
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

    if (onSubmit) {
      await onSubmit({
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
        preferred: preferredIso,
      });
    }
  };

  return (
    <div id="booking-wizard" className="card" style={{ padding: "20px", margin: "16px 0", border: "1.5px solid var(--border-light)" }}>
      {/* Wizard Header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px" }}>
        <div>
          <span className="eyebrow">Step {step} of 4</span>
          <h2 style={{ fontSize: "18px", margin: "2px 0 0" }}>
            {step === 1 && "Service & Details"}
            {step === 2 && "Location & Landmark"}
            {step === 3 && (isRoadside ? "Dispatch Confirmation" : "Timing & Scheduling")}
            {step === 4 && "Price Review & Confirm"}
          </h2>
        </div>
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            style={{ fontSize: "13px", color: "var(--slate-500)", fontWeight: 600, padding: "6px" }}
          >
            ✕ Cancel
          </button>
        )}
      </div>

      {/* Progress Dots */}
      <div style={{ display: "flex", gap: "6px", marginBottom: "20px" }}>
        {[1, 2, 3, 4].map((s) => (
          <div
            key={s}
            style={{
              flex: 1,
              height: "4px",
              borderRadius: "2px",
              background: s <= step ? "var(--teal-600)" : "var(--slate-200)",
              transition: "background 0.2s ease"
            }}
          />
        ))}
      </div>

      {formError && (
        <div style={{ background: "var(--danger-bg)", color: "var(--danger)", padding: "10px 14px", borderRadius: "8px", fontSize: "13px", marginBottom: "14px", border: "1px solid var(--danger-border)" }}>
          ⚠️ {formError}
        </div>
      )}

      {/* STEP 1: SERVICE & DETAILS */}
      {step === 1 && (
        <div>
          <div className="form-group">
            <label className="form-label">Service Category</label>
            <select
              className="form-select"
              value={service}
              onChange={(e) => {
                setService(e.target.value);
                if (e.target.value === "Puncture assistance") setMode("immediate");
              }}
            >
              {services.map(s => (
                <option key={s} value={s}>
                  {s} {s === "Puncture assistance" ? "(Roadside Emergency)" : s === "Vehicle repair" ? "(At your location)" : "(Home visit)"}
                </option>
              ))}
            </select>
          </div>

          {(isRoadside || service === "Vehicle repair") && (
            <div className="form-group">
              <label className="form-label">Vehicle Type</label>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "8px" }}>
                {[
                  { w: 2, label: "2-Wheeler", icon: "🛵" },
                  { w: 3, label: "3-Wheeler", icon: "🛺" },
                  { w: 4, label: "4-Wheeler", icon: "🚗" },
                ].map((v) => (
                  <button
                    key={v.w}
                    type="button"
                    onClick={() => setWheels(v.w)}
                    style={{
                      padding: "10px",
                      borderRadius: "8px",
                      border: "1.5px solid",
                      borderColor: wheels === v.w ? "var(--teal-600)" : "var(--border-light)",
                      background: wheels === v.w ? "var(--teal-50)" : "#ffffff",
                      color: wheels === v.w ? "var(--teal-800)" : "var(--slate-700)",
                      fontWeight: 600,
                      fontSize: "13px",
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      gap: "4px"
                    }}
                  >
                    <span style={{ fontSize: "20px" }}>{v.icon}</span>
                    <span>{v.label}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {isRoadside && (
            <div className="form-group">
              <label className="form-label">Tyre Construction</label>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "8px" }}>
                {["Tubeless", "Tube-type", "Unknown"].map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTyre(t)}
                    style={{
                      padding: "10px",
                      borderRadius: "8px",
                      border: "1.5px solid",
                      borderColor: tyre === t ? "var(--teal-600)" : "var(--border-light)",
                      background: tyre === t ? "var(--teal-50)" : "#ffffff",
                      color: tyre === t ? "var(--teal-800)" : "var(--slate-700)",
                      fontWeight: 600,
                      fontSize: "12px",
                    }}
                  >
                    {t === "Tubeless" && "✓ Tubeless"}
                    {t === "Tube-type" && "🛞 Tube-type (+₹50)"}
                    {t === "Unknown" && "❓ Not Sure"}
                  </button>
                ))}
              </div>
              <small className="form-hint" style={{ marginTop: "4px" }}>
                * Tubeless puncture is ₹{puncturePrice}. Tube repairs include a transparent ₹50 tube patch surcharge.
              </small>
            </div>
          )}

          <div className="form-group">
            <label className="form-label">
              <span>{isRoadside ? "Additional Fault Notes (Optional)" : "Describe the Problem"}</span>
            </label>
            <textarea
              className="form-textarea"
              placeholder={
                isRoadside
                  ? "E.g. Front right tyre is completely flat near petrol bunk"
                  : service === "AC repair"
                  ? "E.g. 1.5 ton split AC blowing warm air, making buzzing noise"
                  : "Please describe what is broken or not working…"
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
            <label className="form-label">Select Hyderabad Neighborhood</label>
            <select
              className="form-select"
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
              <span style={{ color: "var(--teal-600)", fontSize: "11px" }}>Required</span>
            </label>
            <textarea
              className="form-textarea"
              placeholder="House/Flat number, building name, road, nearby landmark in Hyderabad"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              rows={2}
            />
          </div>

          <div style={{ background: "var(--slate-50)", padding: "12px", borderRadius: "8px", border: "1px solid var(--border-light)", margin: "14px 0" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
              <span style={{ fontSize: "12px", fontWeight: 700, color: "var(--slate-700)" }}>GPS Coordinates</span>
              <button
                type="button"
                onClick={handleUseGPS}
                disabled={locating}
                style={{
                  fontSize: "12px",
                  color: "var(--teal-600)",
                  fontWeight: 700,
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "4px"
                }}
              >
                <span>📍</span>
                <span>{locating ? "Acquiring GPS…" : "Detect Current GPS"}</span>
              </button>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
              <div>
                <small style={{ color: "var(--slate-500)", fontSize: "11px" }}>Latitude</small>
                <input
                  type="number"
                  step="0.0001"
                  className="form-input"
                  style={{ padding: "6px 10px", fontSize: "13px" }}
                  value={lat}
                  onChange={(e) => setLat(Number(e.target.value))}
                />
              </div>
              <div>
                <small style={{ color: "var(--slate-500)", fontSize: "11px" }}>Longitude</small>
                <input
                  type="number"
                  step="0.0001"
                  className="form-input"
                  style={{ padding: "6px 10px", fontSize: "13px" }}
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
            <div style={{ textAlign: "center", padding: "16px 0" }}>
              <div style={{ fontSize: "40px", marginBottom: "10px" }}>⚡</div>
              <h3 style={{ fontSize: "16px", color: "var(--navy-800)", marginBottom: "6px" }}>
                Immediate Roadside Dispatch
              </h3>
              <p style={{ fontSize: "13px", color: "var(--slate-600)", maxWidth: "380px", margin: "0 auto", lineHeight: 1.5 }}>
                Puncture assistance requests are dispatched immediately to the nearest verified technician within a 15–25 km radius.
              </p>
            </div>
          ) : (
            <div>
              <div className="form-group">
                <label className="form-label">Booking Mode</label>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
                  <button
                    type="button"
                    onClick={() => { setMode("immediate"); setSelectedSlotId(""); }}
                    style={{
                      padding: "14px",
                      borderRadius: "8px",
                      border: "1.5px solid",
                      borderColor: mode === "immediate" ? "var(--teal-600)" : "var(--border-light)",
                      background: mode === "immediate" ? "var(--teal-50)" : "#ffffff",
                      textAlign: "left"
                    }}
                  >
                    <div style={{ fontSize: "14px", fontWeight: 700, color: "var(--navy-800)", marginBottom: "4px" }}>
                      ⚡ Book Now
                    </div>
                    <small style={{ color: "var(--slate-500)", fontSize: "11px", display: "block" }}>
                      Dispatch immediate available technician to your address
                    </small>
                  </button>

                  <button
                    type="button"
                    onClick={() => setMode("scheduled")}
                    style={{
                      padding: "14px",
                      borderRadius: "8px",
                      border: "1.5px solid",
                      borderColor: mode === "scheduled" ? "var(--teal-600)" : "var(--border-light)",
                      background: mode === "scheduled" ? "var(--teal-50)" : "#ffffff",
                      textAlign: "left"
                    }}
                  >
                    <div style={{ fontSize: "14px", fontWeight: 700, color: "var(--navy-800)", marginBottom: "4px" }}>
                      📅 Schedule Visit
                    </div>
                    <small style={{ color: "var(--slate-500)", fontSize: "11px", display: "block" }}>
                      Choose an upcoming appointment slot or preferred time
                    </small>
                  </button>
                </div>
              </div>

              {mode === "scheduled" && (
                <div style={{ marginTop: "16px" }}>
                  {loadingSlots ? (
                    <div style={{ padding: "8px 0", display: "grid", gap: "8px" }}>
                      <Skeleton width="180px" height="14px" />
                      <Skeleton width="100%" height="40px" borderRadius="8px" />
                    </div>
                  ) : (availableSlots.length > 0 || fetchedSlots.length > 0) ? (
                    <div className="form-group">
                      <label className="form-label">Select Pre-Configured Visit Slot</label>
                      <select
                        className="form-select"
                        value={selectedSlotId}
                        onChange={(e) => {
                          setSelectedSlotId(e.target.value);
                          setCustomDateTime("");
                        }}
                      >
                        <option value="">-- Choose an available slot --</option>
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
                    <div style={{ background: "var(--slate-50)", padding: "10px 12px", borderRadius: "6px", fontSize: "12px", color: "var(--slate-600)", marginBottom: "12px" }}>
                      No pre-scheduled openings in this neighborhood right now. Choose your preferred appointment date and time below:
                    </div>
                  )}

                  <div className="form-group">
                    <label className="form-label">Or Pick Preferred Appointment Time</label>
                    <input
                      type="datetime-local"
                      className="form-input"
                      value={customDateTime}
                      onChange={(e) => {
                        setCustomDateTime(e.target.value);
                        setSelectedSlotId("");
                      }}
                    />
                    <small className="form-hint">
                      * Standard 30-minute travel buffer is applied between appointments.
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
          <div style={{ background: "var(--slate-50)", padding: "16px", borderRadius: "10px", border: "1px solid var(--border-light)", marginBottom: "16px" }}>
            <h4 style={{ fontSize: "14px", color: "var(--navy-800)", marginBottom: "10px" }}>Order Summary</h4>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "13px", marginBottom: "6px" }}>
              <span style={{ color: "var(--slate-600)" }}>Service:</span>
              <strong>{service}</strong>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "13px", marginBottom: "6px" }}>
              <span style={{ color: "var(--slate-600)" }}>Location:</span>
              <span style={{ textAlign: "right", maxWidth: "60%" }}>{address}</span>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "13px", marginBottom: "6px" }}>
              <span style={{ color: "var(--slate-600)" }}>Timing:</span>
              <strong>{isRoadside ? "Immediate Dispatch" : mode === "immediate" ? "Immediate Dispatch" : "Scheduled Visit"}</strong>
            </div>

            <hr style={{ border: "none", borderTop: "1px solid var(--slate-200)", margin: "10px 0" }} />

            {isRoadside ? (
              <div>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: "14px", color: "var(--navy-800)", fontWeight: 700 }}>
                  <span>Fixed Transparent Rate:</span>
                  <span style={{ color: "var(--teal-700)" }}>₹{totalRoadsidePrice}</span>
                </div>
                <small style={{ color: "var(--slate-500)", fontSize: "11px", display: "block", marginTop: "4px" }}>
                  * Includes technician travel, roadside diagnostic & basic puncture fix.
                </small>
              </div>
            ) : (
              <div>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: "13px", marginBottom: "4px" }}>
                  <span>Diagnostic Inspection Charge:</span>
                  <strong>{standardInspectionFee > 0 ? `₹${standardInspectionFee}` : "₹0 (Unapproved / Complimentary)"}</strong>
                </div>
                {standardInspectionFee > 0 && (
                  <div style={{ background: "var(--teal-50)", border: "1px solid var(--teal-100)", borderRadius: "6px", padding: "8px 10px", color: "var(--teal-800)", fontSize: "12px", marginTop: "8px" }}>
                    <strong>✓ Diagnostic Fee Credit Policy:</strong> The ₹{standardInspectionFee} inspection charge is fully credited towards your repair invoice upon approval of the technician&apos;s quotation.
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Navigation Buttons */}
      <div style={{ display: "flex", justifyContent: "space-between", marginTop: "20px", gap: "10px" }}>
        {step > 1 ? (
          <Button variant="outline" size="md" onClick={handleBack} disabled={busy}>
            ← Back
          </Button>
        ) : (
          <div />
        )}

        {step < 4 ? (
          <Button variant="primary" size="md" onClick={handleNext}>
            Continue →
          </Button>
        ) : (
          <Button
            variant="amber"
            size="md"
            onClick={handleSubmit}
            loading={busy}
            icon={<span>✓</span>}
          >
            {isRoadside ? "Request Roadside Technician" : "Confirm Booking Request"}
          </Button>
        )}
      </div>
    </div>
  );
};
