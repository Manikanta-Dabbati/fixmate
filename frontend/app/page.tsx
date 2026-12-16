import Link from "next/link";
import { Navbar } from "@/components/layout/Navbar";
import { BottomNav } from "@/components/layout/BottomNav";
import {
  Wrench,
  Car,
  Tv,
  Wind,
  WashingMachine,
  ArrowRight,
  ShieldCheck,
  MapPin,
  Clock,
  CheckCircle2,
  AlertCircle,
  Zap,
  Sparkles
} from "lucide-react";

const services = [
  {
    id: "puncture",
    name: "Puncture assistance",
    tag: "Emergency Roadside · Instant Dispatch",
    description: "Two, three, and four-wheeler tube & tubeless tyre puncture repairs dispatched directly to your GPS coordinates.",
    startingPrice: "₹150",
    icon: Zap,
    urgent: true,
    highlightBadge: "Priority Roadside Dispatch"
  },
  {
    id: "vehicle",
    name: "Vehicle repair",
    tag: "On-Site Diagnosis · Cars & Bikes",
    description: "Battery jumpstarts, brake adjustments, coolant overheating, and on-site mechanical inspections.",
    startingPrice: "₹250",
    icon: Car,
    urgent: false
  },
  {
    id: "ac",
    name: "AC repair",
    tag: "Home Visit · Qualified Specialists",
    description: "Cooling loss, refrigerant recharge, compressor diagnosis, coil cleaning, and leak repair.",
    startingPrice: "Diagnostic fee credited*",
    icon: Wind,
    urgent: false
  },
  {
    id: "tv",
    name: "TV repair",
    tag: "Home Visit · Display & Audio",
    description: "LED/OLED display flickering, motherboard power fault resolution, and audio output diagnosis.",
    startingPrice: "Diagnostic fee credited*",
    icon: Tv,
    urgent: false
  },
  {
    id: "washing-machine",
    name: "Washing machine repair",
    tag: "Home Visit · Front & Top Load",
    description: "Drainage failures, motor spin lock, excessive vibration, and inlet valve replacements.",
    startingPrice: "Diagnostic fee credited*",
    icon: WashingMachine,
    urgent: false
  }
];

const coverageAreas = [
  "Hitec City",
  "Gachibowli",
  "Madhapur",
  "Kondapur",
  "Jubilee Hills",
  "Banjara Hills",
  "Kukatpally",
  "Secunderabad",
  "Ameerpet",
  "Financial District"
];

const workflowSteps = [
  {
    step: "01",
    title: "Select Service & Issue",
    description: "Pick your repair category, specify your vehicle or appliance issue, and share your Hyderabad location."
  },
  {
    step: "02",
    title: "Live Technician En Route",
    description: "Watch your assigned verified technician travel toward you in real-time with an interactive map."
  },
  {
    step: "03",
    title: "Transparent Quote & Pay",
    description: "Review itemized labor and parts. Inspection fees are credited upon quote approval. Pay via Cash or UPI."
  }
];

export default function Home() {
  return (
    <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column", background: "var(--bg-page)" }}>
      <Navbar />

      <main style={{ flex: 1, paddingBottom: "72px" }}>
        {/* ==========================================================================
            HERO SECTION: Warm, confident, human, single primary action
            ========================================================================== */}
        <section
          style={{
            maxWidth: "1240px",
            margin: "0 auto",
            padding: "clamp(32px, 6vw, 64px) 24px clamp(28px, 4vw, 48px)",
            boxSizing: "border-box"
          }}
        >
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 480px), 1fr))",
              gap: "40px",
              alignItems: "center"
            }}
          >
            {/* Left Column: Core Value Proposition */}
            <div>
              {/* Context Pill */}
              <div
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "7px",
                  background: "var(--brand-lime)",
                  color: "var(--brand-lime-ink)",
                  padding: "5px 13px",
                  borderRadius: "var(--radius-pill)",
                  fontSize: "12px",
                  fontWeight: 700,
                  letterSpacing: "0.03em",
                  marginBottom: "20px"
                }}
              >
                <Sparkles size={13} />
                <span>HYDERABAD ROADSIDE & HOME REPAIRS</span>
              </div>

              {/* Main Headline */}
              <h1 className="display-title" style={{ margin: "0 0 18px", color: "var(--ink-900)" }}>
                Your everyday repairs, <br />
                <span style={{ color: "var(--brand-blue)" }}>handled with care.</span>
              </h1>

              {/* Supporting Subtitle */}
              <p
                style={{
                  fontSize: "clamp(15px, 2.5vw, 17px)",
                  color: "var(--ink-600)",
                  lineHeight: "1.6",
                  maxWidth: "520px",
                  margin: "0 0 32px"
                }}
              >
                Stranded with a flat tyre or facing a sudden AC breakdown? Fixmate dispatches verified local technicians with live GPS arrival tracking and honest, itemized quotes.
              </p>

              {/* Primary Call To Action */}
              <div className="hero-cta-group" style={{ display: "flex", gap: "12px", flexWrap: "wrap", alignItems: "center" }}>
                <Link
                  href="/workspace?service=Puncture+assistance"
                  className="btn btn-primary btn-lg"
                  style={{ gap: "10px" }}
                >
                  <Zap size={18} />
                  <span>Request Emergency Puncture Help</span>
                </Link>

                <Link
                  href="/workspace"
                  className="btn btn-outline btn-lg"
                  style={{ gap: "8px" }}
                >
                  <span>Browse All Services</span>
                  <ArrowRight size={16} />
                </Link>
              </div>

              {/* Trust Indicators */}
              <div
                style={{
                  display: "flex",
                  gap: "20px",
                  marginTop: "32px",
                  paddingTop: "24px",
                  borderTop: "1px solid var(--border-subtle)",
                  flexWrap: "wrap",
                  fontSize: "13px",
                  color: "var(--ink-700)"
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "7px" }}>
                  <ShieldCheck size={16} style={{ color: "var(--status-success)" }} />
                  <span style={{ fontWeight: 600 }}>Verified Field Technicians</span>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: "7px" }}>
                  <CheckCircle2 size={16} style={{ color: "var(--status-success)" }} />
                  <span style={{ fontWeight: 600 }}>Diagnostic Fee Credited</span>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: "7px" }}>
                  <Clock size={16} style={{ color: "var(--brand-blue)" }} />
                  <span style={{ fontWeight: 600 }}>Live En Route GPS</span>
                </div>
              </div>
            </div>

            {/* Right Column: Visual Trust & Live Dispatch Preview Card */}
            <div
              style={{
                background: "var(--bg-card)",
                border: "1px solid var(--border-subtle)",
                borderRadius: "var(--radius-xl)",
                padding: "28px",
                boxShadow: "var(--shadow-lg)",
                position: "relative"
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: "20px"
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "9px" }}>
                  <div
                    style={{
                      width: "36px",
                      height: "36px",
                      borderRadius: "10px",
                      background: "var(--brand-blue-subtle)",
                      color: "var(--brand-blue)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center"
                    }}
                  >
                    <Wrench size={18} />
                  </div>
                  <div>
                    <strong style={{ fontSize: "15px", color: "var(--ink-900)" }}>Service Commitment</strong>
                    <div style={{ fontSize: "12px", color: "var(--ink-500)" }}>Fixmate Operating Standards</div>
                  </div>
                </div>

                <span
                  style={{
                    background: "var(--status-success-bg)",
                    color: "var(--status-success)",
                    border: "1px solid var(--status-success-border)",
                    fontSize: "11px",
                    fontWeight: 700,
                    padding: "3px 9px",
                    borderRadius: "var(--radius-pill)"
                  }}
                >
                  LIVE IN HYDERABAD
                </span>
              </div>

              <div style={{ display: "grid", gap: "16px", fontSize: "13.5px" }}>
                <div
                  style={{
                    display: "flex",
                    gap: "12px",
                    padding: "14px",
                    background: "var(--bg-subtle)",
                    borderRadius: "var(--radius-md)",
                    border: "1px solid var(--border-subtle)"
                  }}
                >
                  <MapPin size={18} style={{ color: "var(--brand-blue)", flexShrink: 0, marginTop: "2px" }} />
                  <div>
                    <strong style={{ color: "var(--ink-900)" }}>Direct GPS Dispatch</strong>
                    <div style={{ color: "var(--ink-600)", marginTop: "2px", lineHeight: "1.45" }}>
                      Matched to the nearest available on-duty technician across Hitec City, Gachibowli, Madhapur, and surrounding areas.
                    </div>
                  </div>
                </div>

                <div
                  style={{
                    display: "flex",
                    gap: "12px",
                    padding: "14px",
                    background: "var(--bg-subtle)",
                    borderRadius: "var(--radius-md)",
                    border: "1px solid var(--border-subtle)"
                  }}
                >
                  <ShieldCheck size={18} style={{ color: "var(--status-success)", flexShrink: 0, marginTop: "2px" }} />
                  <div>
                    <strong style={{ color: "var(--ink-900)" }}>Upfront Itemized Quotations</strong>
                    <div style={{ color: "var(--ink-600)", marginTop: "2px", lineHeight: "1.45" }}>
                      Every part and labor charge is confirmed by you before any mechanical or appliance work begins.
                    </div>
                  </div>
                </div>

                <div
                  style={{
                    display: "flex",
                    gap: "12px",
                    padding: "14px",
                    background: "var(--bg-subtle)",
                    borderRadius: "var(--radius-md)",
                    border: "1px solid var(--border-subtle)"
                  }}
                >
                  <AlertCircle size={18} style={{ color: "var(--status-warning)", flexShrink: 0, marginTop: "2px" }} />
                  <div>
                    <strong style={{ color: "var(--ink-900)" }}>Automatic Fee Waiver</strong>
                    <div style={{ color: "var(--ink-600)", marginTop: "2px", lineHeight: "1.45" }}>
                      Your diagnostic visit fee is fully credited toward your final repair bill upon quote approval.
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ==========================================================================
            SERVICE DISCOVERY: 5 Core Categories with polished cards & clear actions
            ========================================================================== */}
        <section
          style={{
            maxWidth: "1240px",
            margin: "0 auto 56px",
            padding: "0 24px",
            boxSizing: "border-box"
          }}
        >
          <div style={{ marginBottom: "24px" }}>
            <h2 className="section-title" style={{ margin: "0 0 6px" }}>
              Explore Services
            </h2>
            <p style={{ color: "var(--ink-500)", fontSize: "14.5px", margin: 0 }}>
              Select a category to start your booking or request immediate roadside dispatch.
            </p>
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 260px), 1fr))",
              gap: "20px"
            }}
          >
            {services.map(s => {
              const IconComp = s.icon;
              return (
                <Link
                  key={s.name}
                  href={`/workspace?service=${encodeURIComponent(s.name)}`}
                  className="card card-interactive"
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    justifyContent: "space-between",
                    border: s.urgent ? "2px solid var(--brand-blue)" : "1px solid var(--border-subtle)",
                    position: "relative"
                  }}
                >
                  <div>
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "flex-start",
                        marginBottom: "16px"
                      }}
                    >
                      <div
                        style={{
                          width: "44px",
                          height: "44px",
                          borderRadius: "12px",
                          background: s.urgent ? "var(--brand-lime)" : "var(--brand-blue-subtle)",
                          color: s.urgent ? "var(--brand-lime-ink)" : "var(--brand-blue)",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center"
                        }}
                      >
                        <IconComp size={22} />
                      </div>

                      <span
                        style={{
                          fontSize: "12px",
                          fontWeight: 700,
                          color: s.urgent ? "#1D4ED8" : "var(--ink-700)",
                          background: s.urgent ? "var(--brand-blue-subtle)" : "var(--ink-100)",
                          padding: "4px 10px",
                          borderRadius: "var(--radius-pill)"
                        }}
                      >
                        From {s.startingPrice}
                      </span>
                    </div>

                    <div
                      style={{
                        color: s.urgent ? "var(--brand-blue)" : "var(--ink-500)",
                        fontWeight: 700,
                        fontSize: "11px",
                        textTransform: "uppercase",
                        letterSpacing: "0.04em",
                        marginBottom: "6px"
                      }}
                    >
                      {s.tag}
                    </div>

                    <h3
                      style={{
                        margin: "0 0 8px",
                        fontSize: "18px",
                        fontWeight: 700,
                        color: "var(--ink-900)"
                      }}
                    >
                      {s.name}
                    </h3>

                    <p
                      style={{
                        margin: 0,
                        fontSize: "13.5px",
                        color: "var(--ink-600)",
                        lineHeight: "1.5"
                      }}
                    >
                      {s.description}
                    </p>
                  </div>

                  <div
                    style={{
                      marginTop: "20px",
                      paddingTop: "14px",
                      borderTop: "1px solid var(--border-subtle)",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      fontSize: "13.5px",
                      fontWeight: 600,
                      color: "var(--brand-blue)"
                    }}
                  >
                    <span>Configure & Book</span>
                    <ArrowRight size={16} />
                  </div>
                </Link>
              );
            })}
          </div>

          <div
            style={{
              marginTop: "16px",
              textAlign: "center",
              fontSize: "12.5px",
              color: "var(--ink-500)"
            }}
          >
            * Diagnostic fee is credited toward repair costs upon quote approval. No surprise charges.
          </div>
        </section>

        {/* ==========================================================================
            HOW IT WORKS: 3 Clear Progressive Steps
            ========================================================================== */}
        <section
          style={{
            background: "var(--bg-card)",
            borderTop: "1px solid var(--border-subtle)",
            borderBottom: "1px solid var(--border-subtle)",
            padding: "clamp(48px, 6vw, 64px) 24px"
          }}
        >
          <div style={{ maxWidth: "1100px", margin: "0 auto", textAlign: "center" }}>
            <h2 className="section-title" style={{ margin: "0 0 10px" }}>
              How Fixmate Works in 3 Simple Steps
            </h2>
            <p style={{ color: "var(--ink-500)", fontSize: "15px", margin: "0 0 40px" }}>
              Rapid response, real-time tracking, and no unexpected surprises.
            </p>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 250px), 1fr))",
                gap: "24px",
                textAlign: "left"
              }}
            >
              {workflowSteps.map(st => (
                <div
                  key={st.step}
                  style={{
                    background: "var(--bg-subtle)",
                    padding: "28px",
                    borderRadius: "var(--radius-lg)",
                    border: "1px solid var(--border-subtle)"
                  }}
                >
                  <div
                    style={{
                      fontSize: "24px",
                      fontFamily: "var(--font-display)",
                      fontWeight: 800,
                      color: "var(--brand-blue)",
                      marginBottom: "14px",
                      lineHeight: 1
                    }}
                  >
                    {st.step}
                  </div>
                  <h4 style={{ margin: "0 0 8px", fontSize: "17px", color: "var(--ink-900)" }}>
                    {st.title}
                  </h4>
                  <p style={{ margin: 0, fontSize: "13.5px", color: "var(--ink-600)", lineHeight: "1.5" }}>
                    {st.description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ==========================================================================
            HYDERABAD COVERAGE ZONES
            ========================================================================== */}
        <section
          style={{
            maxWidth: "1000px",
            margin: "48px auto 0",
            padding: "0 24px",
            textAlign: "center"
          }}
        >
          <h3 style={{ fontSize: "18px", color: "var(--ink-900)", margin: "0 0 8px" }}>
            Operational Coverage Across Hyderabad
          </h3>
          <p style={{ fontSize: "13.5px", color: "var(--ink-500)", margin: "0 0 16px" }}>
            Dispatched from our distributed technician network across prime Hyderabad hubs.
          </p>
          <div style={{ display: "flex", justifyContent: "center", gap: "8px", flexWrap: "wrap" }}>
            {coverageAreas.map(area => (
              <span
                key={area}
                className="city-pill"
                style={{ fontSize: "12px", padding: "5px 12px" }}
              >
                <MapPin size={12} style={{ color: "var(--brand-blue)" }} />
                <span>{area}</span>
              </span>
            ))}
          </div>
        </section>
      </main>

      {/* ==========================================================================
          FOOTER
          ========================================================================== */}
      <footer
        style={{
          background: "var(--bg-card)",
          borderTop: "1px solid var(--border-subtle)",
          padding: "36px 24px 84px",
          fontSize: "13px",
          color: "var(--ink-500)"
        }}
      >
        <div
          style={{
            maxWidth: "1240px",
            margin: "0 auto",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "20px"
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <div className="brand-logo" style={{ fontSize: "18px" }}>
              <span>fixmate</span>
              <span className="brand-dot" />
            </div>
            <span>· Hyderabad, Telangana</span>
          </div>

          <div>
            Transparent on-demand roadside & home repairs · © OpenStreetMap contributors
          </div>
        </div>
      </footer>

      <BottomNav />
    </div>
  );
}
