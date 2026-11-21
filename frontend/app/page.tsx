import Link from "next/link";
import { Navbar } from "@/components/layout/Navbar";
import { BottomNav } from "@/components/layout/BottomNav";

const services = [
  {
    name: "Puncture assistance",
    tag: "Roadside Emergency · On-Demand Dispatch",
    description: "Two, three, and four-wheeler tube-type and tubeless repairs dispatched to your GPS location.",
    startingPrice: "₹150",
    icon: "🛵",
    urgent: true
  },
  {
    name: "Vehicle repair",
    tag: "At Your Location · Cars & Bikes",
    description: "Battery jumpstarts, brake adjustments, overheating, and on-site mechanical diagnosis.",
    startingPrice: "₹250",
    icon: "🚗",
    urgent: false
  },
  {
    name: "AC repair",
    tag: "Home Visit · Qualified Technicians",
    description: "Cooling loss, refrigerant recharge, compressor repairs, and deep filter cleaning.",
    startingPrice: "Diagnostic fee credited*",
    icon: "❄️",
    urgent: false
  },
  {
    name: "TV repair",
    tag: "Home Visit · Screen & Sound",
    description: "LED/OLED display flickering, motherboard power fault diagnosis, and sound issue resolution.",
    startingPrice: "Diagnostic fee credited*",
    icon: "📺",
    urgent: false
  },
  {
    name: "Washing machine repair",
    tag: "Home Visit · Front & Top Load",
    description: "Drainage failures, motor vibration, spin cycle lock, and inlet valve replacements.",
    startingPrice: "Diagnostic fee credited*",
    icon: "🧺",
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
  "Secunderabad"
];

export default function Home() {
  return (
    <div className="site-wrapper" style={{ minHeight: "100vh", display: "flex", flexDirection: "column" }}>
      <Navbar />

      <main style={{ flex: 1, paddingBottom: "60px" }}>
        {/* Hero Section */}
        <section
          style={{
            background: "linear-gradient(180deg, var(--color-primary-navy) 0%, #0c1a2b 100%)",
            color: "#ffffff",
            padding: "48px 20px 64px",
            position: "relative",
            overflow: "hidden"
          }}
        >
          <div
            style={{
              maxWidth: "1100px",
              margin: "0 auto",
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))",
              gap: "36px",
              alignItems: "center"
            }}
          >
            <div>
              <div
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  background: "rgba(20, 125, 131, 0.3)",
                  border: "1px solid rgba(20, 125, 131, 0.5)",
                  padding: "4px 12px",
                  borderRadius: "20px",
                  fontSize: "12px",
                  fontWeight: 600,
                  color: "#5EEAD4",
                  marginBottom: "16px"
                }}
              >
                📍 HYDERABAD ON-DEMAND ROADSIDE & HOME REPAIRS
              </div>

              <h1
                style={{
                  fontSize: "clamp(32px, 5vw, 48px)",
                  fontWeight: 800,
                  lineHeight: "1.15",
                  letterSpacing: "-1px",
                  color: "#ffffff",
                  margin: "0 0 16px"
                }}
              >
                Fast, honest repairs. <br />
                <span style={{ color: "var(--color-accent-amber)" }}>Right where you are.</span>
              </h1>

              <p
                style={{
                  fontSize: "16px",
                  color: "#94A3B8",
                  maxWidth: "520px",
                  lineHeight: "1.5",
                  margin: "0 0 28px"
                }}
              >
                Stranded with a puncture on the highway or dealing with a broken AC at home? Fixmate
                dispatches certified local technicians with live GPS arrival tracking and upfront
                itemized quotations.
              </p>

              <div style={{ display: "flex", gap: "12px", flexWrap: "wrap" }}>
                <Link
                  href="/workspace?service=Puncture+assistance"
                  style={{
                    background: "var(--color-accent-amber, #f2a34a)",
                    color: "#10243a",
                    padding: "14px 24px",
                    borderRadius: "8px",
                    fontWeight: 800,
                    fontSize: "15px",
                    textDecoration: "none",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "8px",
                    boxShadow: "0 4px 14px rgba(242, 163, 74, 0.35)",
                    transition: "transform 0.15s ease"
                  }}
                >
                  <span>🚨</span> Request Emergency Roadside Dispatch
                </Link>

                <Link
                  href="/workspace"
                  style={{
                    background: "rgba(255, 255, 255, 0.15)",
                    color: "#ffffff",
                    border: "1px solid rgba(255, 255, 255, 0.3)",
                    padding: "14px 20px",
                    borderRadius: "8px",
                    fontWeight: 600,
                    fontSize: "15px",
                    textDecoration: "none",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "6px"
                  }}
                >
                  Book Home Repair ↗
                </Link>
              </div>
            </div>

            {/* Emergency Fast Dispatch Badge Card */}
            <div
              style={{
                background: "rgba(16, 36, 58, 0.6)",
                border: "1px solid rgba(255, 255, 255, 0.2)",
                borderRadius: "16px",
                padding: "24px",
                backdropFilter: "blur(12px)"
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: "16px"
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  <span style={{ fontSize: "20px" }}>⚡</span>
                  <strong style={{ fontSize: "16px", color: "#ffffff" }}>Fixmate Service Standards</strong>
                </div>
                <span
                  style={{
                    background: "#22C55E",
                    color: "#ffffff",
                    fontSize: "11px",
                    fontWeight: 700,
                    padding: "2px 8px",
                    borderRadius: "10px"
                  }}
                >
                  ACTIVE
                </span>
              </div>

              <div style={{ display: "grid", gap: "14px", fontSize: "13px" }}>
                <div style={{ display: "flex", gap: "10px" }}>
                  <span style={{ color: "#5EEAD4", fontSize: "16px" }}>✓</span>
                  <div>
                    <strong style={{ color: "#ffffff" }}>On-Demand Emergency Dispatch:</strong>
                    <div style={{ color: "#CBD5E1" }}>
                      Direct GPS assignment to the closest available on-duty technician in Hyderabad.
                    </div>
                  </div>
                </div>

                <div style={{ display: "flex", gap: "10px" }}>
                  <span style={{ color: "#5EEAD4", fontSize: "16px" }}>✓</span>
                  <div>
                    <strong style={{ color: "#ffffff" }}>Transparent Itemized Quotes:</strong>
                    <div style={{ color: "#CBD5E1" }}>
                      Diagnostic fee credited to your bill when repair quotation is approved.
                    </div>
                  </div>
                </div>

                <div style={{ display: "flex", gap: "10px" }}>
                  <span style={{ color: "#5EEAD4", fontSize: "16px" }}>✓</span>
                  <div>
                    <strong style={{ color: "#ffffff" }}>Qualified Field Technicians:</strong>
                    <div style={{ color: "#CBD5E1" }}>
                      Equipped for roadside puncture repairs and multi-brand home appliances.
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Services Grid Section */}
        <section style={{ maxWidth: "1100px", margin: "-30px auto 40px", padding: "0 20px" }}>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
              gap: "16px"
            }}
          >
            {services.map(s => (
              <Link
                key={s.name}
                href={`/workspace?service=${encodeURIComponent(s.name)}`}
                style={{
                  background: "#ffffff",
                  border: s.urgent ? "2px solid var(--color-accent-amber)" : "1px solid var(--color-border)",
                  borderRadius: "12px",
                  padding: "20px",
                  textDecoration: "none",
                  color: "inherit",
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "space-between",
                  boxShadow: "0 4px 12px rgba(0,0,0,0.04)",
                  transition: "transform 0.15s ease, box-shadow 0.15s ease"
                }}
              >
                <div>
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      marginBottom: "12px"
                    }}
                  >
                    <span style={{ fontSize: "32px" }}>{s.icon}</span>
                    <span
                      style={{
                        fontSize: "12px",
                        fontWeight: 700,
                        color: s.urgent ? "var(--color-primary-navy)" : "var(--color-primary-teal)",
                        background: s.urgent ? "rgba(242, 163, 74, 0.2)" : "rgba(20, 125, 131, 0.1)",
                        padding: "3px 8px",
                        borderRadius: "6px"
                      }}
                    >
                      From {s.startingPrice}
                    </span>
                  </div>

                  <small
                    style={{
                      color: s.urgent ? "#D97706" : "var(--color-primary-teal)",
                      fontWeight: 600,
                      fontSize: "11px",
                      textTransform: "uppercase"
                    }}
                  >
                    {s.tag}
                  </small>

                  <h3
                    style={{
                      margin: "4px 0 8px",
                      fontSize: "18px",
                      color: "var(--color-primary-navy)"
                    }}
                  >
                    {s.name}
                  </h3>

                  <p
                    style={{
                      margin: 0,
                      fontSize: "13px",
                      color: "var(--color-text-secondary)",
                      lineHeight: "1.4"
                    }}
                  >
                    {s.description}
                  </p>
                </div>

                <div
                  style={{
                    marginTop: "16px",
                    paddingTop: "12px",
                    borderTop: "1px solid var(--color-border)",
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    fontSize: "13px",
                    fontWeight: 600,
                    color: "var(--color-primary-teal)"
                  }}
                >
                  <span>Request Booking</span>
                  <span>→</span>
                </div>
              </Link>
            ))}
          </div>

          <div
            style={{
              marginTop: "14px",
              textAlign: "center",
              fontSize: "12px",
              color: "var(--color-text-secondary)"
            }}
          >
            * Diagnostic fee is credited toward repair costs upon quote approval. No hidden charges.
          </div>
        </section>

        {/* How It Works Section */}
        <section
          style={{
            background: "var(--color-surface)",
            borderTop: "1px solid var(--color-border)",
            borderBottom: "1px solid var(--color-border)",
            padding: "48px 20px"
          }}
        >
          <div style={{ maxWidth: "1000px", margin: "0 auto", textAlign: "center" }}>
            <h2
              style={{
                fontSize: "26px",
                color: "var(--color-primary-navy)",
                margin: "0 0 10px"
              }}
            >
              How Fixmate Works in 3 Simple Steps
            </h2>
            <p style={{ color: "var(--color-text-secondary)", fontSize: "14px", margin: "0 0 36px" }}>
              Fast response, real-time tracking, and no unexpected charges.
            </p>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
                gap: "24px",
                textAlign: "left"
              }}
            >
              <div
                style={{
                  background: "#ffffff",
                  padding: "24px",
                  borderRadius: "12px",
                  border: "1px solid var(--color-border)"
                }}
              >
                <div
                  style={{
                    width: "36px",
                    height: "36px",
                    borderRadius: "50%",
                    background: "var(--color-primary-navy)",
                    color: "#ffffff",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontWeight: "bold",
                    marginBottom: "14px"
                  }}
                >
                  1
                </div>
                <h4 style={{ margin: "0 0 6px", fontSize: "16px", color: "var(--color-primary-navy)" }}>
                  Request Service
                </h4>
                <p style={{ margin: 0, fontSize: "13px", color: "var(--color-text-secondary)", lineHeight: "1.4" }}>
                  Select your vehicle or appliance, share your GPS location, and book instant emergency dispatch or a convenient time slot.
                </p>
              </div>

              <div
                style={{
                  background: "#ffffff",
                  padding: "24px",
                  borderRadius: "12px",
                  border: "1px solid var(--color-border)"
                }}
              >
                <div
                  style={{
                    width: "36px",
                    height: "36px",
                    borderRadius: "50%",
                    background: "var(--color-primary-teal)",
                    color: "#ffffff",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontWeight: "bold",
                    marginBottom: "14px"
                  }}
                >
                  2
                </div>
                <h4 style={{ margin: "0 0 6px", fontSize: "16px", color: "var(--color-primary-navy)" }}>
                  Live GPS Tracking
                </h4>
                <p style={{ margin: 0, fontSize: "13px", color: "var(--color-text-secondary)", lineHeight: "1.4" }}>
                  Follow your assigned technician en route on an interactive map with live arrival time estimates and in-app chat.
                </p>
              </div>

              <div
                style={{
                  background: "#ffffff",
                  padding: "24px",
                  borderRadius: "12px",
                  border: "1px solid var(--color-border)"
                }}
              >
                <div
                  style={{
                    width: "36px",
                    height: "36px",
                    borderRadius: "50%",
                    background: "var(--color-accent-amber)",
                    color: "var(--color-primary-navy)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontWeight: "bold",
                    marginBottom: "14px"
                  }}
                >
                  3
                </div>
                <h4 style={{ margin: "0 0 6px", fontSize: "16px", color: "var(--color-primary-navy)" }}>
                  Approve Quote & Pay
                </h4>
                <p style={{ margin: 0, fontSize: "13px", color: "var(--color-text-secondary)", lineHeight: "1.4" }}>
                  Review an itemized parts and labor quotation before work begins. Pay via Cash or Company UPI and get a digital service receipt.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Coverage Zones */}
        <section style={{ maxWidth: "1000px", margin: "40px auto 0", padding: "0 20px", textAlign: "center" }}>
          <h3 style={{ fontSize: "18px", color: "var(--color-primary-navy)", margin: "0 0 12px" }}>
            Operational Coverage Across Hyderabad
          </h3>
          <div style={{ display: "flex", justifyContent: "center", gap: "8px", flexWrap: "wrap" }}>
            {coverageAreas.map(area => (
              <span
                key={area}
                style={{
                  background: "#ffffff",
                  border: "1px solid var(--color-border)",
                  padding: "6px 14px",
                  borderRadius: "20px",
                  fontSize: "12px",
                  fontWeight: 500,
                  color: "var(--color-text)"
                }}
              >
                📍 {area}
              </span>
            ))}
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer
        style={{
          background: "var(--color-primary-navy)",
          color: "#ffffff",
          padding: "30px 20px 70px",
          borderTop: "1px solid rgba(255,255,255,0.1)",
          fontSize: "12px"
        }}
      >
        <div
          style={{
            maxWidth: "1100px",
            margin: "0 auto",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "16px"
          }}
        >
          <div>
            <div style={{ fontSize: "18px", fontWeight: "bold" }}>
              fixmate<span style={{ color: "var(--color-accent-amber)" }}>✳</span>
            </div>
            <div style={{ color: "#94A3B8", marginTop: "4px" }}>
              Fixmate · Hyderabad, Telangana
            </div>
          </div>

          <div style={{ color: "#94A3B8" }}>
            Transparent on-demand roadside & home repairs · OpenStreetMap Contributors
          </div>
        </div>
      </footer>

      <BottomNav />
    </div>
  );
}
