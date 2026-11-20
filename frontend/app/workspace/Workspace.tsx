"use client";
import Link from "next/link";
import {FormEvent,useCallback,useEffect,useRef,useState} from "react";

type Member={id:number;name:string;role:string;subject?:string};
type Job={
  has_photo:boolean;paid:boolean;id:string;service:string;state:string;issue:string;address:string;
  lat:number;lon:number;technician_name:string|null;quote:number|null;quote_note:string|null;
  rating:number|null;preferred:string|null;price:number|null;tube_price:number|null;tyre:string;
  departed_at?:string|null;arrived_at?:string|null;delay_alerted?:boolean;cancel_reason?:string|null;
  inspection_fee?:number|null;inspection_fee_waived?:boolean;payment_method?:string|null;payment_ref?:string|null;paid_at?:string|null;
};
type SkillItem={id:number;service:string;wheels:number;tube:boolean;status:string;technician_name?:string;technician_id?:number};
type Board={
  user:Member;jobs:Job[];members:Member[];services:string[];csrf:string;online:boolean;
  escalationsCount?:number;delaysCount?:number;unverifiedPaymentsCount?:number;
  companyUpiVerified?:boolean;inspectionFeeApproved?:boolean;
  skills?:SkillItem[];pendingSkills?:SkillItem[];
};
type QuoteItemLine = {
  itemType: "DIAGNOSTIC" | "LABOR" | "PARTS";
  description: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
};
type QuoteRecord = {
  id: number;
  version: number;
  status: string;
  totalAmount: number;
  notes: string | null;
  createdAt: string;
  items: QuoteItemLine[];
};
type ChatMessage = {
  id: number;
  bookingId: string;
  sender: string;
  senderName: string;
  senderRole: string;
  message: string;
  attachmentId?: number | null;
  attachmentUrl?: string | null;
  createdAt: string;
};
type DigitalReceiptData = {
  receiptNumber: string;
  bookingId: string;
  date?: string;
  customerName: string;
  technicianName?: string;
  service: string;
  address: string;
  items: {
    description: string;
    item_type?: string;
    itemType?: string;
    quantity: number;
    unit_price?: number;
    unitPrice?: number;
    total_price?: number;
    totalPrice?: number;
  }[];
  grossAmount: number;
  inspectionFeeCredit: number;
  totalAmount: number;
  amountPaid: number;
  customerPaid?: number;
  verifiedPaid?: number;
  pendingHandover?: number;
  balanceDue: number;
  paymentStatus: "VERIFIED" | "PENDING_VERIFICATION" | "COLLECTED_BY_TECHNICIAN" | "REJECTED" | "UNPAID";
  companyHandoverStatus?: string;
  paymentMethod?: string;
  paymentRef?: string | null;
  companyName: string;
  companyAddress?: string;
};
type ReconPayment = {
  id: number;
  booking: string;
  amount: number;
  method: string;
  payment_type: string;
  status: string;
  transaction_ref?: string | null;
  notes?: string | null;
  rejection_reason?: string | null;
  recorded_at: string;
  verified_at?: string | null;
  collected_by_name: string;
  verified_by_name?: string | null;
  service: string;
  customer_name: string;
};
type ReconData = {
  summary: {
    totalCollected: number;
    cashCollected: number;
    upiCollected: number;
    pendingCashHandover: number;
    pendingUpiVerification: number;
    rejectedPaymentsCount: number;
  };
  payments: ReconPayment[];
};
type TrackingData = {
  bookingId?: string;
  state: string;
  trackingActive: boolean;
  message?: string;
  technicianName?: string;
  distanceKm?: number;
  eta?: string;
  locationAvailable?: boolean;
  destination?: {
    lat: number;
    lon: number;
    address?: string;
  };
  technicianLocation?: {
    lat: number;
    lon: number;
    accuracy?: number;
    recordedAt?: string;
    fresh?: boolean;
  };
  lat?: number | null;
  lon?: number | null;
  customerLat?: number;
  customerLon?: number;
  recordedAt?: string | null;
  stale?: boolean;
  distanceMeters?: number;
  etaMinutes?: number;
  etaStatus?: string;
};

const api = "/api/v1/work";
const labels: Record<string, string> = {
  SCHEDULED: "Slot confirmed", REQUESTED: "Awaiting review", OFFERED: "Finding a technician",
  ASSIGNED: "Technician assigned", ENROUTE: "Technician on the way", ARRIVED: "Technician arrived",
  QUOTED: "Quote awaiting approval", WORKING: "Work in progress", COMPLETED: "Completed",
  CANCELLED: "Cancelled", UNAVAILABLE: "No technician available"
};
const vehicle = ["Two-wheeler", "Three-wheeler", "Four-wheeler"];

type LeafletMapInstance = {
  setView: (center: [number, number], zoom: number) => LeafletMapInstance;
  fitBounds: (bounds: unknown, options?: unknown) => void;
  invalidateSize: () => void;
  remove: () => void;
};
type LeafletMarker = {
  addTo: (map: LeafletMapInstance) => LeafletMarker;
  bindPopup: (content: string) => LeafletMarker;
  setLatLng: (latlng: [number, number]) => LeafletMarker;
  setIcon: (icon: unknown) => LeafletMarker;
};
type LeafletPolyline = {
  addTo: (map: LeafletMapInstance) => LeafletPolyline;
  setLatLngs: (latlngs: [number, number][]) => LeafletPolyline;
};
type LeafletGlobal = {
  map: (el: HTMLElement, options?: unknown) => LeafletMapInstance;
  tileLayer: (url: string, options?: unknown) => { addTo: (map: LeafletMapInstance) => void };
  divIcon: (options: unknown) => unknown;
  marker: (latlng: [number, number], options?: unknown) => LeafletMarker;
  polyline: (latlngs: [number, number][], options?: unknown) => LeafletPolyline;
  latLngBounds: (points: [number, number][]) => unknown;
};
declare global {
  interface Window {
    L?: LeafletGlobal;
  }
}

function LeafletMap({
  customerLat,
  customerLon,
  technicianLat,
  technicianLon,
  technicianName,
  stale
}: {
  customerLat: number;
  customerLon: number;
  technicianLat: number | null;
  technicianLon: number | null;
  technicianName: string;
  stale: boolean;
}) {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<LeafletMapInstance | null>(null);
  const destMarkerRef = useRef<LeafletMarker | null>(null);
  const techMarkerRef = useRef<LeafletMarker | null>(null);
  const polylineRef = useRef<LeafletPolyline | null>(null);
  const [leafletLoaded, setLeafletLoaded] = useState(() => typeof window !== "undefined" && Boolean(window.L));

  useEffect(() => {
    if (typeof window === "undefined" || window.L) return;
    if (!document.getElementById("leaflet-css")) {
      const link = document.createElement("link");
      link.id = "leaflet-css";
      link.rel = "stylesheet";
      link.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
      document.head.appendChild(link);
    }
    let script = document.getElementById("leaflet-js") as HTMLScriptElement;
    const onLoad = () => setLeafletLoaded(true);
    if (!script) {
      script = document.createElement("script");
      script.id = "leaflet-js";
      script.src = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js";
      script.async = true;
      script.addEventListener("load", onLoad);
      document.body.appendChild(script);
    } else {
      script.addEventListener("load", onLoad);
    }
    return () => {
      script?.removeEventListener("load", onLoad);
    };
  }, []);

  useEffect(() => {
    if (!leafletLoaded || !mapContainerRef.current) return;
    const L = window.L;
    if (!L) return;

    if (!mapInstanceRef.current) {
      const initialLat = customerLat || 17.3850;
      const initialLon = customerLon || 78.4867;
      const map = L.map(mapContainerRef.current, {
        zoomControl: true,
        attributionControl: true
      }).setView([initialLat, initialLon], 13);

      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors'
      }).addTo(map);

      mapInstanceRef.current = map;
      setTimeout(() => { map.invalidateSize(); }, 250);
    }

    const map = mapInstanceRef.current;
    if (!map) return;

    // Destination Marker (Customer)
    const destIcon = L.divIcon({
      className: "fixmate-dest-pin",
      html: '<div style="background:#145945;color:white;width:30px;height:30px;border-radius:50%;display:flex;align-items:center;justify-content:center;box-shadow:0 2px 6px rgba(0,0,0,0.35);font-size:15px;border:2px solid white;font-weight:bold;">⚑</div>',
      iconSize: [30, 30],
      iconAnchor: [15, 15],
      popupAnchor: [0, -15]
    });

    if (!destMarkerRef.current) {
      destMarkerRef.current = L.marker([customerLat, customerLon], { icon: destIcon })
        .addTo(map)
        .bindPopup("<strong>Service Destination</strong><br/>Customer Location");
    } else {
      destMarkerRef.current.setLatLng([customerLat, customerLon]);
    }

    // Technician Marker
    if (technicianLat != null && technicianLon != null) {
      const pinColor = stale ? "#d97706" : "#2563eb";
      const techIcon = L.divIcon({
        className: "fixmate-tech-pin",
        html: `<div style="background:${pinColor};color:white;width:32px;height:32px;border-radius:50%;display:flex;align-items:center;justify-content:center;box-shadow:0 2px 6px rgba(0,0,0,0.35);font-size:17px;border:2px solid white;">🛵</div>`,
        iconSize: [32, 32],
        iconAnchor: [16, 16],
        popupAnchor: [0, -16]
      });

      if (!techMarkerRef.current) {
        techMarkerRef.current = L.marker([technicianLat, technicianLon], { icon: techIcon })
          .addTo(map)
          .bindPopup(`<strong>${technicianName || "Technician"}</strong><br/>${stale ? "Location stale" : "Live Enroute"}`);
      } else {
        techMarkerRef.current.setLatLng([technicianLat, technicianLon]);
        techMarkerRef.current.setIcon(techIcon);
      }

      if (!polylineRef.current) {
        polylineRef.current = L.polyline([[technicianLat, technicianLon], [customerLat, customerLon]], {
          color: "#2563eb",
          weight: 3,
          opacity: 0.75,
          dashArray: "6, 8"
        }).addTo(map);
      } else {
        polylineRef.current.setLatLngs([[technicianLat, technicianLon], [customerLat, customerLon]]);
      }

      try {
        const bounds = L.latLngBounds([
          [technicianLat, technicianLon],
          [customerLat, customerLon]
        ]);
        map.fitBounds(bounds, { padding: [40, 40], maxZoom: 15 });
      } catch {
        // fallback
      }
    } else {
      map.setView([customerLat, customerLon], 14);
    }
  }, [leafletLoaded, customerLat, customerLon, technicianLat, technicianLon, technicianName, stale]);

  useEffect(() => {
    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
        destMarkerRef.current = null;
        techMarkerRef.current = null;
        polylineRef.current = null;
      }
    };
  }, []);

  return (
    <div style={{ position: "relative", width: "100%", height: "260px", borderRadius: "8px", overflow: "hidden", background: "#e8edea", border: "1px solid #c8d5cf" }}>
      {!leafletLoaded && (
        <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", color: "#64736f", fontSize: "13px" }}>
          Loading interactive map…
        </div>
      )}
      <div ref={mapContainerRef} style={{ width: "100%", height: "100%" }} />
    </div>
  );
}

function TrackingView({jobId}:{jobId:string}){
  const [tracking,setTracking]=useState<TrackingData|null>(null);
  const [trackError,setTrackError]=useState("");

  useEffect(()=>{
    let active=true;
    const fetchTracking=async()=>{
      try{
        const res=await fetch(api+"/bookings/"+jobId+"/tracking",{cache:"no-store"});
        if(!res.ok)throw new Error();
        const data:TrackingData=await res.json();
        if(active){setTracking(data);setTrackError("");}
      }catch{
        if(active)setTrackError("Live tracking temporarily unavailable.");
      }
    };
    void fetchTracking();
    const interval=setInterval(fetchTracking,8000);
    return()=>{active=false;clearInterval(interval);};
  },[jobId]);

  if(trackError)return <p className="notice">{trackError}</p>;
  if(!tracking)return <p><small>Connecting to technician live GPS…</small></p>;
  if(!tracking.trackingActive)return <p><small>{tracking.message||"Tracking not active."}</small></p>;

  const techLat=tracking.technicianLocation?.lat??tracking.lat??null;
  const techLon=tracking.technicianLocation?.lon??tracking.lon??null;
  const destLat=tracking.destination?.lat??tracking.customerLat??17.3850;
  const destLon=tracking.destination?.lon??tracking.customerLon??78.4867;
  const isStale=tracking.technicianLocation?(!tracking.technicianLocation.fresh):(tracking.stale??false);
  const recordedAt=tracking.technicianLocation?.recordedAt??tracking.recordedAt??null;
  const distKm=tracking.distanceKm!=null?tracking.distanceKm:(tracking.distanceMeters!=null?Number((tracking.distanceMeters/1000).toFixed(1)):null);
  const techName=tracking.technicianName||"Assigned technician";

  return (
    <div className="tracking-card">
      <div className="tracking-header">
        <strong>Live Technician Tracking</strong>
        <span className={`tracking-badge ${isStale?"badge-stale":"badge-live"}`}>
          {isStale?"Signal weak / location stale":"● Live GPS"}
        </span>
      </div>
      <p>Technician: <strong>{techName}</strong></p>
      {distKm!=null&&<p>Distance remaining: <strong>~{distKm} km</strong> (straight-line geodesic)</p>}
      <p>
        Estimated arrival: <strong>{tracking.etaMinutes!=null&&tracking.etaMinutes>=0?`~${tracking.etaMinutes} mins`:tracking.eta||"Live road routing not configured"}</strong>
      </p>

      <div style={{marginTop:"10px"}}>
        <LeafletMap
          customerLat={destLat}
          customerLon={destLon}
          technicianLat={techLat}
          technicianLon={techLon}
          technicianName={techName}
          stale={isStale}
        />
        <div style={{marginTop:"6px",display:"flex",justifyContent:"space-between",alignItems:"center",flexWrap:"wrap",gap:"6px"}}>
          <small style={{color:"#71817e"}}>
            {recordedAt?`Last GPS ping: ${new Date(recordedAt).toLocaleTimeString()}`:"Awaiting first GPS ping from technician…"}
          </small>
          <small style={{color:"#71817e"}}>
            <span style={{color:isStale?"#d97706":"#2563eb",fontWeight:"bold"}}>🛵 Technician</span> &nbsp;|&nbsp; <span style={{color:"#145945",fontWeight:"bold"}}>⚑ Destination</span>
          </small>
        </div>
      </div>
    </div>
  );
}

function BookingChatView({ jobId, csrf, currentUserName }: { jobId: string; csrf: string; currentUserName?: string }) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [msgText, setMsgText] = useState("");
  const [fileAttachment, setFileAttachment] = useState<File | null>(null);
  const [sending, setSending] = useState(false);
  const [err, setErr] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const endRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let active = true;
    const fetchMessages = async () => {
      try {
        const res = await fetch(`${api}/bookings/${jobId}/messages`, { cache: "no-store" });
        if (res.ok && active) {
          const data: ChatMessage[] = await res.json();
          setMessages(data);
        }
      } catch {
        // ignore polling errors
      }
    };
    void fetchMessages();
    const interval = setInterval(fetchMessages, 5000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [jobId, refreshKey]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  async function handleSend(e: FormEvent) {
    e.preventDefault();
    if ((!msgText.trim() && !fileAttachment) || sending) return;
    setSending(true);
    setErr("");
    try {
      let attachmentId: number | null = null;
      if (fileAttachment) {
        if (fileAttachment.size > 2097152) {
          throw new Error("File exceeds 2 MB limit.");
        }
        const fd = new FormData();
        fd.append("file", fileAttachment);
        const upRes = await fetch(`${api}/bookings/${jobId}/messages/attachment`, {
          method: "POST",
          headers: { "X-CSRF-TOKEN": csrf },
          body: fd
        });
        if (!upRes.ok) {
          const errText = await upRes.text().catch(() => "");
          throw new Error(errText || "Attachment upload failed.");
        }
        const upData = await upRes.json();
        attachmentId = upData.id;
      }

      const res = await fetch(`${api}/bookings/${jobId}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-CSRF-TOKEN": csrf },
        body: JSON.stringify({
          message: msgText.trim() || (fileAttachment ? "Sent an attachment" : ""),
          attachmentId
        })
      });
      if (!res.ok) {
        throw new Error("Could not deliver message.");
      }
      setMsgText("");
      setFileAttachment(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
      setRefreshKey(k => k + 1);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed to send");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="chat-container">
      <div className="chat-header">
        <strong>💬 Service Chat & Operational Log</strong>
        <small style={{ color: "#64748b" }}>Live messaging · Participants only</small>
      </div>
      {err && <p className="notice" style={{ padding: "6px 10px", margin: "4px 0", fontSize: "12px" }}>{err}</p>}
      <div className="chat-messages">
        {messages.length === 0 ? (
          <p style={{ color: "#94a3b8", fontSize: "12px", textAlign: "center", margin: "16px 0" }}>
            No messages yet. Send a note or attach photos.
          </p>
        ) : (
          messages.map(m => {
            const isMe = m.senderName === currentUserName;
            return (
              <div key={m.id} className={`chat-bubble ${isMe ? "bubble-mine" : "bubble-other"}`}>
                <div className="bubble-meta">
                  <strong>{m.senderName}</strong> · <span style={{ textTransform: "capitalize" }}>{m.senderRole.toLowerCase()}</span> · {new Date(m.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                </div>
                <div className="bubble-text">{m.message}</div>
                {m.attachmentUrl && (
                  <div className="bubble-attachment">
                    <a href={m.attachmentUrl} target="_blank" rel="noreferrer">📎 View attachment</a>
                  </div>
                )}
              </div>
            );
          })
        )}
        <div ref={endRef} />
      </div>
      <form className="chat-form" onSubmit={handleSend} style={{ display: "flex", gap: "6px", alignItems: "center" }}>
        <input
          value={msgText}
          onChange={e => setMsgText(e.target.value)}
          placeholder="Type a message to customer / technician…"
          maxLength={1000}
          disabled={sending}
          style={{ flex: 1 }}
        />
        <label title="Attach image or PDF (max 2 MB)" style={{ margin: 0, cursor: "pointer", fontSize: "11px", display: "flex", alignItems: "center" }}>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,application/pdf"
            disabled={sending}
            onChange={e => setFileAttachment(e.target.files?.[0] || null)}
            style={{ display: "none" }}
          />
          <span style={{ padding: "5px 8px", background: fileAttachment ? "#dcfce7" : "#f1f5f9", borderRadius: "4px", border: "1px solid #cbd5e1" }}>
            {fileAttachment ? "📎 " + fileAttachment.name.slice(0, 10) + "…" : "📎"}
          </span>
        </label>
        <button type="submit" disabled={sending || (!msgText.trim() && !fileAttachment)} className="primary">
          {sending ? "…" : "Send"}
        </button>
      </form>
    </div>
  );
}

function ItemizedQuoteBuilder({
  job,
  onQuoteSubmit,
  busy
}: {
  job: Job;
  onQuoteSubmit: (items: QuoteItemLine[], notes: string) => Promise<void>;
  busy: boolean;
}) {
  const [items, setItems] = useState<QuoteItemLine[]>([
    { itemType: "LABOR", description: "Standard repair service", quantity: 1, unitPrice: 350, totalPrice: 350 }
  ]);
  const [notes, setNotes] = useState("Estimated labor and replacement parts");
  const [quoteHistory, setQuoteHistory] = useState<QuoteRecord[]>([]);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const res = await fetch(`${api}/bookings/${job.id}/quotes`, { cache: "no-store" });
        if (res.ok && active) {
          const list: QuoteRecord[] = await res.json();
          setQuoteHistory(list);
        }
      } catch {
        // ignore
      }
    })();
    return () => { active = false; };
  }, [job.id]);

  function addItem() {
    setItems(prev => [
      ...prev,
      { itemType: "PARTS", description: "Replacement part", quantity: 1, unitPrice: 200, totalPrice: 200 }
    ]);
  }

  function removeItem(index: number) {
    if (items.length <= 1) return;
    setItems(prev => prev.filter((_, i) => i !== index));
  }

  function updateItem(index: number, field: keyof QuoteItemLine, val: string | number) {
    setItems(prev => {
      const copy = [...prev];
      const cur = { ...copy[index] };
      if (field === "itemType") cur.itemType = val as "LABOR" | "PARTS" | "DIAGNOSTIC";
      if (field === "description") cur.description = String(val);
      if (field === "quantity") {
        cur.quantity = Math.max(1, Number(val));
        cur.totalPrice = cur.quantity * cur.unitPrice;
      }
      if (field === "unitPrice") {
        cur.unitPrice = Math.max(0, Number(val));
        cur.totalPrice = cur.quantity * cur.unitPrice;
      }
      copy[index] = cur;
      return copy;
    });
  }

  const grandTotal = items.reduce((sum, it) => sum + it.totalPrice, 0);

  return (
    <div className="quote-builder-card">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <strong>📋 Itemized Repair Quotation</strong>
        <span style={{ fontSize: "12px", color: "#64748b" }}>Version {quoteHistory.length + 1}</span>
      </div>
      <p style={{ fontSize: "12px", color: "#475569", margin: "4px 0 10px" }}>
        Specify labor and replacement parts with clear transparent pricing for the customer.
      </p>

      {items.map((it, idx) => (
        <div key={idx} className="quote-row">
          <select
            value={it.itemType}
            onChange={e => updateItem(idx, "itemType", e.target.value)}
            style={{ width: "110px", fontSize: "12px" }}
          >
            <option value="LABOR">Labor</option>
            <option value="PARTS">Parts</option>
            <option value="DIAGNOSTIC">Diagnostic</option>
          </select>
          <input
            value={it.description}
            onChange={e => updateItem(idx, "description", e.target.value)}
            placeholder="Description (e.g. Capacitor, Gas refill)"
            style={{ flex: 1, minWidth: "140px", fontSize: "12px" }}
            maxLength={200}
            required
          />
          <input
            type="number"
            min="1"
            value={it.quantity}
            onChange={e => updateItem(idx, "quantity", e.target.value)}
            title="Qty"
            style={{ width: "55px", fontSize: "12px" }}
          />
          <input
            type="number"
            min="0"
            value={it.unitPrice}
            onChange={e => updateItem(idx, "unitPrice", e.target.value)}
            title="Unit Price ₹"
            style={{ width: "80px", fontSize: "12px" }}
          />
          <span style={{ fontSize: "12px", fontWeight: "bold", minWidth: "60px", textAlign: "right" }}>
            ₹{it.totalPrice}
          </span>
          {items.length > 1 && (
            <button type="button" onClick={() => removeItem(idx)} style={{ padding: "2px 8px", fontSize: "12px", background: "#fee2e2", color: "#b91c1c" }}>
              ✕
            </button>
          )}
        </div>
      ))}

      <div style={{ marginTop: "8px", display: "flex", gap: "8px" }}>
        <button type="button" onClick={addItem} style={{ fontSize: "12px", padding: "4px 10px" }}>
          + Add Line Item
        </button>
      </div>

      <div style={{ marginTop: "10px" }}>
        <label style={{ fontSize: "12px" }}>
          Scope notes / Warranty summary:
          <input
            value={notes}
            onChange={e => setNotes(e.target.value)}
            maxLength={500}
            style={{ width: "100%", fontSize: "12px", marginTop: "4px" }}
          />
        </label>
      </div>

      <div className="quote-summary">
        <div>
          <span style={{ fontSize: "14px", fontWeight: "bold" }}>Total Quote: ₹{grandTotal}</span>
        </div>
        <button
          type="button"
          disabled={busy || grandTotal <= 0}
          className="primary"
          onClick={() => void onQuoteSubmit(items, notes)}
        >
          {busy ? "Submitting…" : `Submit Quote (₹${grandTotal})`}
        </button>
      </div>
    </div>
  );
}

function QuoteReviewBanner({
  job,
  onApprove,
  onDecline,
  busy
}: {
  job: Job;
  onApprove: () => void;
  onDecline: () => void;
  busy: boolean;
}) {
  const [quotes, setQuotes] = useState<QuoteRecord[]>([]);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const res = await fetch(`${api}/bookings/${job.id}/quotes`, { cache: "no-store" });
        if (res.ok && active) {
          const list: QuoteRecord[] = await res.json();
          setQuotes(list);
        }
      } catch {
        // ignore
      }
    })();
    return () => { active = false; };
  }, [job.id]);

  const latestPending = quotes.find(q => q.status === "PENDING_APPROVAL") || quotes[quotes.length - 1];
  const inspectionFee = job.inspection_fee || 0;

  return (
    <div style={{ background: "#fefce8", border: "1px solid #fef08a", borderLeft: "4px solid #ca8a04", borderRadius: "8px", padding: "14px", margin: "10px 0" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <strong style={{ color: "#854d0e", fontSize: "15px" }}>⚠️ Service Quotation Awaiting Your Approval</strong>
        <span style={{ fontSize: "14px", fontWeight: "bold", color: "#854d0e" }}>₹{job.quote}</span>
      </div>
      <p style={{ fontSize: "13px", color: "#713f12", margin: "6px 0" }}>
        <strong>Scope:</strong> {job.quote_note || "Standard repair estimate"}
      </p>

      {latestPending?.items && latestPending.items.length > 0 && (
        <div style={{ margin: "10px 0", background: "white", borderRadius: "6px", border: "1px solid #fef08a", padding: "8px" }}>
          <table style={{ width: "100%", fontSize: "12px", borderCollapse: "collapse" }}>
            <thead>
              <tr style={{ borderBottom: "1px solid #fef08a", textAlign: "left" }}>
                <th style={{ padding: "4px" }}>Item</th>
                <th style={{ padding: "4px" }}>Type</th>
                <th style={{ padding: "4px" }}>Qty</th>
                <th style={{ padding: "4px" }}>Unit</th>
                <th style={{ padding: "4px", textAlign: "right" }}>Total</th>
              </tr>
            </thead>
            <tbody>
              {latestPending.items.map((it, i) => (
                <tr key={i} style={{ borderBottom: "1px solid #fef9c3" }}>
                  <td style={{ padding: "4px" }}>{it.description}</td>
                  <td style={{ padding: "4px", textTransform: "capitalize" }}>{it.itemType.toLowerCase()}</td>
                  <td style={{ padding: "4px" }}>{it.quantity}</td>
                  <td style={{ padding: "4px" }}>₹{it.unitPrice}</td>
                  <td style={{ padding: "4px", textAlign: "right", fontWeight: "bold" }}>₹{it.totalPrice}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div style={{ background: "#fef9c3", padding: "8px 10px", borderRadius: "6px", fontSize: "12px", color: "#854d0e", marginBottom: "10px" }}>
        💡 <strong>Transparent Pricing Guarantee:</strong>{" "}
        {inspectionFee > 0 ? (
          <>Approving this quotation waives the <strong>₹{inspectionFee}</strong> physical diagnostic inspection fee. If you decline, only the ₹{inspectionFee} inspection fee applies.</>
        ) : (
          <>Approving this quotation confirms the repair work total. Diagnostic inspection was included at ₹0 diagnostic charge.</>
        )}
      </div>

      <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
        <button disabled={busy} className="primary" onClick={onApprove}>
          Approve Quote (₹{job.quote})
        </button>
        <button disabled={busy} onClick={onDecline} style={{ background: "#fee2e2", color: "#991b1b", border: "1px solid #fecaca" }}>
          Decline Quote{inspectionFee > 0 ? ` (Pay ₹${inspectionFee} Inspection Fee)` : ""}
        </button>
      </div>
    </div>
  );
}

function PaymentPanel({
  job,
  csrf,
  role,
  onPaymentSuccess
}: {
  job: Job;
  csrf: string;
  role?: string;
  onPaymentSuccess: () => void;
}) {
  const [method, setMethod] = useState<"CASH" | "COMPANY_UPI">("COMPANY_UPI");
  const [upiIntent, setUpiIntent] = useState<{
    enabled?: boolean;
    verified?: boolean;
    vpa?: string;
    payeeName?: string;
    amount?: number;
    upiUri?: string;
    message?: string;
  } | null>(null);
  const [utr, setUtr] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const amountDue = job.quote ?? (job.tyre === "Tube-type" ? job.tube_price : job.price) ?? job.inspection_fee ?? 0;

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const res = await fetch(`${api}/bookings/${job.id}/upi-intent`, { cache: "no-store" });
        if (res.ok && active) {
          const data = await res.json();
          setUpiIntent(data);
        }
      } catch {
        // ignore
      }
    })();
    return () => { active = false; };
  }, [job.id]);

  async function handlePayment(selectedMethod: "CASH" | "COMPANY_UPI") {
    setBusy(true);
    setErr("");
    try {
      const res = await fetch(`${api}/bookings/${job.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-CSRF-TOKEN": csrf },
        body: JSON.stringify({
          action: "paid",
          amount: amountDue,
          method: selectedMethod,
          paymentRef: selectedMethod === "COMPANY_UPI" ? utr.trim() || undefined : undefined
        })
      });
      if (!res.ok) {
        const txt = await res.text().catch(() => "");
        throw new Error(txt || "Payment recording failed.");
      }
      onPaymentSuccess();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Payment failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="payment-card">
      <div className="payment-header">
        <strong>💳 Payment Settlement</strong>
        <span className="payment-amount">Due: ₹{amountDue}</span>
      </div>
      {err && <p className="notice" style={{ padding: "6px 10px", margin: "6px 0", fontSize: "12px" }}>{err}</p>}

      <div style={{ display: "flex", gap: "10px", margin: "10px 0" }}>
        <button
          type="button"
          onClick={() => setMethod("COMPANY_UPI")}
          className={method === "COMPANY_UPI" ? "primary" : ""}
          style={{ fontSize: "12px", flex: 1 }}
        >
          Company UPI (Instant / QR)
        </button>
        <button
          type="button"
          onClick={() => setMethod("CASH")}
          className={method === "CASH" ? "primary" : ""}
          style={{ fontSize: "12px", flex: 1 }}
        >
          Cash at Location
        </button>
      </div>

      {method === "COMPANY_UPI" ? (
        <div className="upi-box">
          {!upiIntent?.enabled ? (
            <div style={{ background: "#fef3c7", border: "1px solid #fde047", borderRadius: "6px", padding: "10px", color: "#92400e" }}>
              <p style={{ margin: "0 0 4px", fontSize: "13px", fontWeight: "bold" }}>
                🔒 Official Company UPI Initiation Disabled
              </p>
              <p style={{ margin: 0, fontSize: "12px" }}>
                Receiving account verification is pending founder setup. Real digital UPI collection is disabled to protect customers from unverified payment channels. Please settle via <strong>Cash at Location</strong>.
              </p>
            </div>
          ) : (
            <>
              <p style={{ fontSize: "13px", margin: "0 0 6px", color: "#166534" }}>
                <strong>Verified Fixmate Account:</strong> {upiIntent.vpa} ({upiIntent.payeeName})
              </p>
              {upiIntent.upiUri && (
                <div style={{ margin: "8px 0" }}>
                  <a
                    href={upiIntent.upiUri}
                    className="primary"
                    style={{ display: "inline-block", padding: "8px 16px", textDecoration: "none", fontSize: "13px" }}
                  >
                    📱 Open in UPI App (GPay / PhonePe / Paytm)
                  </a>
                </div>
              )}
              <div style={{ marginTop: "10px" }}>
                <label style={{ fontSize: "12px" }}>
                  12-digit UPI Reference Number / UTR:
                  <input
                    value={utr}
                    onChange={e => setUtr(e.target.value)}
                    placeholder="e.g. 432109876543"
                    maxLength={40}
                    style={{ width: "100%", fontSize: "12px", marginTop: "4px" }}
                  />
                </label>
                <small style={{ display: "block", color: "#64748b", margin: "4px 0 8px", fontSize: "11px" }}>
                  * Submitting UTR provides payment evidence. Your receipt will remain <strong>PENDING VERIFICATION</strong> until verified against company bank statements.
                </small>
                <button
                  type="button"
                  disabled={busy || !utr.trim()}
                  className="primary"
                  style={{ width: "100%" }}
                  onClick={() => void handlePayment("COMPANY_UPI")}
                >
                  {busy ? "Submitting…" : `Submit UPI Evidence (₹${amountDue})`}
                </button>
              </div>
            </>
          )}
        </div>
      ) : (
        <div className="upi-box">
          <p style={{ fontSize: "13px", margin: "0 0 8px", color: "#1e293b" }}>
            {role === "TECHNICIAN" || role === "ADMIN"
              ? `Technician collects cash of ₹${amountDue} in person. This cash must be handed over to operations for official verification.`
              : `Hand ₹${amountDue} cash directly to the technician. The technician will record cash collection on their app.`}
          </p>
          {(role === "TECHNICIAN" || role === "ADMIN") && (
            <button
              type="button"
              disabled={busy}
              className="primary"
              onClick={() => void handlePayment("CASH")}
            >
              {busy ? "Recording…" : `Confirm Cash Collection (₹${amountDue})`}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function DigitalReceiptModal({ jobId, onClose }: { jobId: string; onClose: () => void }) {
  const [receipt, setReceipt] = useState<DigitalReceiptData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const res = await fetch(`${api}/bookings/${jobId}/receipt`, { cache: "no-store" });
        if (res.ok && active) {
          const data = await res.json();
          setReceipt(data);
        }
      } catch {
        // ignore
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, [jobId]);

  const renderBadge = () => {
    if (!receipt) return null;
    switch (receipt.paymentStatus) {
      case "VERIFIED":
        return <span className="badge-paid" style={{ background: "#dcfce7", color: "#166534" }}>✓ VERIFIED PAID</span>;
      case "COLLECTED_BY_TECHNICIAN":
        return <span className="badge-paid" style={{ background: "#e0f2fe", color: "#0369a1" }}>💵 CASH COLLECTED AT LOCATION (Pending Handover)</span>;
      case "PENDING_VERIFICATION":
        return <span className="badge-paid" style={{ background: "#fef3c7", color: "#92400e" }}>⏳ PENDING VERIFICATION</span>;
      case "REJECTED":
        return <span className="badge-paid" style={{ background: "#fee2e2", color: "#991b1b" }}>✕ PAYMENT REJECTED</span>;
      default:
        return <span className="badge-paid" style={{ background: "#f1f5f9", color: "#475569" }}>UNPAID INVOICE</span>;
    }
  };

  return (
    <div className="receipt-overlay" onClick={onClose}>
      <div className="receipt-box" onClick={e => e.stopPropagation()}>
        {loading ? (
          <p>Generating digital receipt…</p>
        ) : !receipt ? (
          <div>
            <p>Receipt unavailable.</p>
            <button onClick={onClose}>Close</button>
          </div>
        ) : (
          <div>
            <div className="receipt-header">
              <div>
                <h3 style={{ margin: 0, fontSize: "20px", color: "#145945" }}>Fixmate ✳</h3>
                <small style={{ color: "#64748b" }}>Hyderabad Service Invoice & Receipt</small>
              </div>
              <div style={{ textAlign: "right" }}>
                {renderBadge()}
                <div style={{ fontSize: "11px", color: "#64748b", marginTop: "4px" }}>
                  Receipt #{receipt.receiptNumber}
                </div>
              </div>
            </div>

            <hr style={{ margin: "14px 0", border: "none", borderTop: "1px solid #e2e8f0" }} />

            <div className="receipt-grid">
              <div><strong>Customer:</strong> {receipt.customerName}</div>
              <div><strong>Technician:</strong> {receipt.technicianName || "Unassigned"}</div>
              <div><strong>Service:</strong> {receipt.service}</div>
              <div><strong>Date:</strong> {receipt.date ? new Date(receipt.date).toLocaleString() : "—"}</div>
              <div><strong>Payment Method:</strong> {receipt.paymentMethod || "Pending"}</div>
              <div><strong>Reference / UTR:</strong> {receipt.paymentRef || "N/A"}</div>
            </div>

            <p style={{ fontSize: "12px", color: "#64748b" }}>
              <strong>Location:</strong> {receipt.address}
            </p>

            {receipt.items && receipt.items.length > 0 && (
              <table className="receipt-table">
                <thead>
                  <tr>
                    <th>Item</th>
                    <th>Type</th>
                    <th>Qty</th>
                    <th>Rate</th>
                    <th style={{ textAlign: "right" }}>Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {receipt.items.map((it, idx) => (
                    <tr key={idx}>
                      <td>{it.description}</td>
                      <td style={{ textTransform: "capitalize" }}>{(it.item_type || it.itemType || "PART").toLowerCase()}</td>
                      <td>{it.quantity}</td>
                      <td>₹{it.unit_price ?? it.unitPrice}</td>
                      <td style={{ textAlign: "right", fontWeight: "bold" }}>₹{it.total_price ?? it.totalPrice}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            <div style={{ background: "#f8fafc", padding: "10px 14px", borderRadius: "8px", margin: "14px 0", fontSize: "13px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "4px" }}>
                <span>Gross Service Total:</span>
                <strong>₹{receipt.grossAmount}</strong>
              </div>
              {receipt.inspectionFeeCredit > 0 && (
                <div style={{ display: "flex", justifyContent: "space-between", color: "#166534", marginBottom: "4px" }}>
                  <span>Diagnostic Fee Credit (Waived):</span>
                  <strong>-₹{receipt.inspectionFeeCredit}</strong>
                </div>
              )}
              <div style={{ display: "flex", justifyContent: "space-between", borderTop: "1px solid #e2e8f0", paddingTop: "4px", marginBottom: "4px", fontWeight: "bold" }}>
                <span>Net Total:</span>
                <span>₹{receipt.totalAmount}</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", color: "#166534", marginBottom: "4px" }}>
                <span>Amount Paid:</span>
                <strong>₹{receipt.amountPaid}</strong>
              </div>
              {receipt.paymentStatus === "COLLECTED_BY_TECHNICIAN" && (
                <div style={{ display: "flex", justifyContent: "space-between", color: "#0369a1", fontSize: "12px", marginBottom: "4px" }}>
                  <span>Company Handover:</span>
                  <span>Pending Admin Verification (₹{receipt.pendingHandover ?? receipt.amountPaid})</span>
                </div>
              )}
              <div style={{ display: "flex", justifyContent: "space-between", color: receipt.balanceDue > 0 ? "#dc2626" : "#166534", fontWeight: "bold", fontSize: "14px" }}>
                <span>Balance Due:</span>
                <span>₹{receipt.balanceDue}</span>
              </div>
            </div>

            <div style={{ fontSize: "11px", color: "#64748b", margin: "6px 0" }}>
              <p style={{ margin: "2px 0" }}>Fixmate Technologies Private Limited · Hitech City, Hyderabad, Telangana 500081</p>
              <p style={{ margin: "2px 0" }}>* Receipts accurately state verification status. UTR submissions remain pending until bank reconciliation.</p>
            </div>

            <div className="receipt-footer">
              <button type="button" onClick={() => window.print()}>
                🖨️ Print Receipt
              </button>
              <button type="button" className="primary" onClick={onClose}>
                Close
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function AdminReconciliationDashboard({ csrf }: { csrf: string }) {
  const [data, setData] = useState<ReconData | null>(null);
  const [loading, setLoading] = useState(true);
  const [verifyingId, setVerifyingId] = useState<number | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let active = true;
    const fetchRecon = async () => {
      try {
        const res = await fetch(`${api}/admin/reconciliation`, { cache: "no-store" });
        if (res.ok && active) {
          const json: ReconData = await res.json();
          setData(json);
        }
      } catch {
        // ignore
      } finally {
        if (active) setLoading(false);
      }
    };
    void fetchRecon();
    return () => {
      active = false;
    };
  }, [refreshKey]);

  async function verifyPayment(paymentId: number) {
    setVerifyingId(paymentId);
    try {
      const res = await fetch(`${api}/admin/payments/${paymentId}/verify`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-CSRF-TOKEN": csrf },
        body: JSON.stringify({ notes: "Operations verified settlement" })
      });
      if (res.ok) {
        setRefreshKey(k => k + 1);
      }
    } catch {
      // ignore
    } finally {
      setVerifyingId(null);
    }
  }

  async function rejectPayment(paymentId: number) {
    const reason = window.prompt("Reason for rejecting payment:", "Payment not reflected in bank statement") || "Rejected by operations";
    setVerifyingId(paymentId);
    try {
      const res = await fetch(`${api}/admin/payments/${paymentId}/reject`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-CSRF-TOKEN": csrf },
        body: JSON.stringify({ reason })
      });
      if (res.ok) {
        setRefreshKey(k => k + 1);
      }
    } catch {
      // ignore
    } finally {
      setVerifyingId(null);
    }
  }

  if (loading) return <p>Loading reconciliation data…</p>;
  if (!data) return <p>Reconciliation summary unavailable.</p>;

  return (
    <div style={{ background: "#ffffff", border: "1px solid #cbd5e1", borderRadius: "10px", padding: "16px", margin: "16px 0" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <h3 style={{ margin: 0, fontSize: "16px" }}>💵 Financial Reconciliation & Settlement Audit</h3>
        <button onClick={() => setRefreshKey(k => k + 1)} style={{ fontSize: "12px", padding: "3px 8px" }}>Refresh</button>
      </div>

      <div className="recon-summary-grid">
        <div className="recon-stat">
          <small>Verified Revenue</small>
          <strong>₹{data.summary.totalCollected}</strong>
        </div>
        <div className="recon-stat">
          <small>Verified Cash</small>
          <strong style={{ color: "#d97706" }}>₹{data.summary.cashCollected}</strong>
        </div>
        <div className="recon-stat">
          <small>Verified UPI</small>
          <strong style={{ color: "#166534" }}>₹{data.summary.upiCollected}</strong>
        </div>
        <div className="recon-stat">
          <small>Cash Pending Handover</small>
          <strong style={{ color: "#dc2626" }}>₹{data.summary.pendingCashHandover}</strong>
        </div>
        <div className="recon-stat">
          <small>UPI Pending Verification</small>
          <strong style={{ color: "#ca8a04" }}>₹{data.summary.pendingUpiVerification}</strong>
        </div>
        <div className="recon-stat">
          <small>Rejected Payments</small>
          <strong style={{ color: "#64748b" }}>{data.summary.rejectedPaymentsCount}</strong>
        </div>
      </div>

      <h4 style={{ margin: "16px 0 8px", fontSize: "14px" }}>Payment Records Audit</h4>
      {data.payments.length === 0 ? (
        <p style={{ fontSize: "12px", color: "#64748b" }}>No payments recorded yet.</p>
      ) : (
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", fontSize: "12px", borderCollapse: "collapse" }}>
            <thead>
              <tr style={{ borderBottom: "1px solid #cbd5e1", textAlign: "left" }}>
                <th style={{ padding: "6px" }}>Booking</th>
                <th style={{ padding: "6px" }}>Customer</th>
                <th style={{ padding: "6px" }}>Service</th>
                <th style={{ padding: "6px" }}>Method</th>
                <th style={{ padding: "6px" }}>Amount</th>
                <th style={{ padding: "6px" }}>Collector</th>
                <th style={{ padding: "6px" }}>Ref / UTR</th>
                <th style={{ padding: "6px" }}>Status</th>
                <th style={{ padding: "6px" }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {data.payments.map(p => (
                <tr key={p.id} style={{ borderBottom: "1px solid #f1f5f9" }}>
                  <td style={{ padding: "6px", fontFamily: "monospace" }}>{p.booking.slice(0, 8)}…</td>
                  <td style={{ padding: "6px" }}>{p.customer_name}</td>
                  <td style={{ padding: "6px" }}>{p.service}</td>
                  <td style={{ padding: "6px" }}>{p.method}</td>
                  <td style={{ padding: "6px", fontWeight: "bold" }}>₹{p.amount}</td>
                  <td style={{ padding: "6px" }}>{p.collected_by_name}</td>
                  <td style={{ padding: "6px", fontSize: "11px", color: "#64748b" }}>{p.transaction_ref || "—"}</td>
                  <td style={{ padding: "6px" }}>
                    <span style={{
                      padding: "2px 6px",
                      borderRadius: "10px",
                      fontSize: "11px",
                      background: p.status === "VERIFIED" ? "#dcfce7" : p.status === "REJECTED" ? "#fee2e2" : "#fef3c7",
                      color: p.status === "VERIFIED" ? "#166534" : p.status === "REJECTED" ? "#991b1b" : "#92400e",
                      fontWeight: "bold"
                    }}>
                      {p.status}
                    </span>
                    {p.rejection_reason && (
                      <div style={{ fontSize: "10px", color: "#991b1b" }}>{p.rejection_reason}</div>
                    )}
                  </td>
                  <td style={{ padding: "6px" }}>
                    {(p.status === "COLLECTED_BY_TECHNICIAN" || p.status === "PENDING_VERIFICATION") && (
                      <div style={{ display: "flex", gap: "4px" }}>
                        <button
                          type="button"
                          disabled={verifyingId === p.id}
                          onClick={() => void verifyPayment(p.id)}
                          style={{ fontSize: "11px", padding: "2px 6px" }}
                        >
                          {verifyingId === p.id ? "…" : "Verify"}
                        </button>
                        <button
                          type="button"
                          disabled={verifyingId === p.id}
                          onClick={() => void rejectPayment(p.id)}
                          style={{ fontSize: "11px", padding: "2px 6px", background: "#fee2e2", color: "#991b1b", border: "1px solid #fecaca" }}
                        >
                          Reject
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default function Workspace({initialService}:{initialService:string}){
  const [board,setBoard]=useState<Board|null>(null),[login,setLogin]=useState(false),[error,setError]=useState(""),[busy,setBusy]=useState(false);
  const [service,setService]=useState(initialService),[wheels,setWheels]=useState(2),[tyre,setTyre]=useState("Unknown");
  const [lat,setLat]=useState(""),[lon,setLon]=useState("");
  const [slots,setSlots]=useState<{id:string;starts:string}[]>([]);
  const slotKey=JSON.stringify([service,wheels,lat,lon]);
  const [loadedKey,setLoadedKey]=useState("");
  const [activeChatJobId, setActiveChatJobId] = useState<string | null>(null);
  const [activeReceiptJobId, setActiveReceiptJobId] = useState<string | null>(null);
  const [showRecon, setShowRecon] = useState(false);

  async function findSlots(){
    try{
      const query=new URLSearchParams({service,wheels:String(wheels),lat,lon});
      const response=await fetch(api+"/slots?"+query,{cache:"no-store"});
      if(!response.ok)throw Error();
      setSlots(await response.json());setLoadedKey(slotKey);
    }catch{setError("Could not load nearby slots.");}
  }

  const requestId=useRef(""), sequence=useRef(0);
  const load=useCallback(async(signal?:AbortSignal)=>{
    const version=++sequence.current;
    try{const res=await fetch(api+"/dashboard",{cache:"no-store",signal});
      if(version!==sequence.current)return;
      if(res.status===401){setLogin(true);setBoard(null);return;}
      if(!res.ok)throw Error();
      const data:Board=await res.json();if(version===sequence.current){setBoard(data);setLogin(false);}
    }catch{if(!signal?.aborted)setError("The booking service is unavailable. Please retry.");}
  },[]);

  useEffect(()=>{const ac=new AbortController();
    const initial=setTimeout(()=>void load(ac.signal),0);const t=setInterval(()=>void load(ac.signal),6000);return()=>{ac.abort();clearTimeout(initial);clearInterval(t);};},[load]);

  useEffect(()=>{
    if(board?.user.role!=="TECHNICIAN"||!board?.online)return;
    const sendHeartbeat=()=>{
      if(!navigator.geolocation)return;
      navigator.geolocation.getCurrentPosition(
        p=>{
          void fetch(api+"/presence/location",{
            method:"POST",
            headers:{"Content-Type":"application/json","X-CSRF-TOKEN":board.csrf},
            body:JSON.stringify({lat:p.coords.latitude,lon:p.coords.longitude})
          });
        },
        ()=>{},{timeout:10000}
      );
    };
    sendHeartbeat();
    const timer=setInterval(sendHeartbeat,60000);
    return()=>clearInterval(timer);
  },[board?.user.role,board?.online,board?.csrf]);

  useEffect(()=>{
    if(board?.user.role!=="TECHNICIAN")return;
    const enrouteJob=board?.jobs?.find(j=>j.state==="ENROUTE");
    if(!enrouteJob)return;
    const sendLocation=()=>{
      if(!navigator.geolocation)return;
      navigator.geolocation.getCurrentPosition(
        p=>{
          void fetch(api+"/bookings/"+enrouteJob.id+"/location",{
            method:"POST",
            headers:{"Content-Type":"application/json","X-CSRF-TOKEN":board.csrf},
            body:JSON.stringify({lat:p.coords.latitude,lon:p.coords.longitude})
          });
        },
        ()=>{},{timeout:10000,enableHighAccuracy:true}
      );
    };
    sendLocation();
    const timer=setInterval(sendLocation,20000);
    return()=>clearInterval(timer);
  },[board?.user.role,board?.jobs,board?.csrf]);

  async function send(path:string,body?:object,method="POST"){
    if(!board||busy)return false;
    setBusy(true);setError("");
    try{
      const res=await fetch(api+path,{method,headers:{"Content-Type":"application/json","X-CSRF-TOKEN":board.csrf},body:body?JSON.stringify(body):undefined});
      if(!res.ok){
        const errText=await res.text().catch(()=>"");
        throw Error(errText||(res.status===409?"That booking changed. Check its latest status.":"Could not save. Check your inputs and sign-in."));
      }
      await load();return true;
    }catch(e){setError(e instanceof Error?e.message:"Connection lost. Retry to confirm.");await load();return false;}
    finally{setBusy(false);}
  }

  async function attach(e:FormEvent<HTMLFormElement>,id:string){
    e.preventDefault();if(!board)return;
    const data=new FormData(e.currentTarget);
    const file=data.get("file");
    if(!(file instanceof File)||file.size>2097152){setError("Choose a JPG or PNG up to 2 MB.");return;}
    setBusy(true);setError("");
    try{
      const response=await fetch(api+"/bookings/"+id+"/photo",{method:"POST",headers:{"X-CSRF-TOKEN":board.csrf},body:data});
      if(!response.ok)throw Error();
      await load();
    }catch{setError("Photo upload failed. Try a smaller JPG or PNG.");}
    finally{setBusy(false);}
  }

  function locate(){if(!navigator.geolocation){setError("Enter your coordinates manually.");return;}
    navigator.geolocation.getCurrentPosition(p=>{setLat(String(p.coords.latitude));setLon(String(p.coords.longitude));},()=>setError("Location unavailable. Enter your coordinates manually."),{timeout:12000});}

  async function submit(e:FormEvent<HTMLFormElement>){
    e.preventDefault();const form=e.currentTarget,f=new FormData(form);
    const common={service,wheels,lat:Number(lat),lon:Number(lon)};
    if(board?.user.role==="TECHNICIAN" && f.get("publish")){
      await send("/slots",{...common,starts:new Date(String(f.get("publish"))).toISOString()});return;
    }
    if(board?.user.role==="TECHNICIAN"){await send("/availability",{...common,tube:f.has("tube")},"PUT");return;}
    requestId.current ||= crypto.randomUUID();
    const isDispatch = f.get("dispatch") === "true" || roadside;
    const ok=await send("/bookings",{...common,id:requestId.current,tyre,slot:f.get("slot")||null,address:f.get("address"),issue:f.get("issue"),
      preferred:f.get("preferred")?new Date(String(f.get("preferred"))).toISOString():null,dispatch:isDispatch});
    if(ok){requestId.current="";form.reset();}
  }

  const role=board?.user.role,roadside=service==="Puncture assistance",base=50+wheels*50;
  const act=(job:Job,action:string,extra:object={})=>send("/bookings/"+job.id,{action,...extra});

  return <main className="site"><nav><Link className="wordmark" href="/">fixmate<span>✳</span></Link>{board&&<button disabled={busy} onClick={()=>send("/logout")}>Sign out</button>}</nav>
    <header className="workhead">
      <small>{role??"CUSTOMER ACCESS"}</small>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px" }}>
        <h1 style={{ margin: 0 }}>{role==="TECHNICIAN"?"Technician desk":role==="ADMIN"?"Operations":"My bookings"}</h1>
        {role === "ADMIN" && (
          <button
            type="button"
            onClick={() => setShowRecon(prev => !prev)}
            style={{ fontSize: "13px", padding: "6px 12px" }}
          >
            {showRecon ? "Hide Reconciliation" : "💵 Financial Reconciliation"}
            {(board?.unverifiedPaymentsCount ?? 0) > 0 && (
              <span style={{ marginLeft: "6px", background: "#ef4444", color: "white", padding: "2px 6px", borderRadius: "10px", fontSize: "11px", fontWeight: "bold" }}>
                {board?.unverifiedPaymentsCount}
              </span>
            )}
          </button>
        )}
      </div>
      {board&&<p>{board.user.name}</p>}
    </header>
    {error&&<p className="notice" role="alert">{error} <button onClick={()=>{setError("");void load();}}>Refresh</button></p>}
    {showRecon && role === "ADMIN" && board && <AdminReconciliationDashboard csrf={board.csrf} />}
    {login&&<section className="panel"><h2>Sign in to Fixmate</h2><p>Use your account to book a visit and track its progress.</p><a className="primary" href="/oauth2/authorization/fixmate">Continue to sign in</a></section>}
    {!login&&!board&&!error&&<p>Loading your workspace…</p>}
    {board&&<div className="desk">
      {role!=="ADMIN"?<form className="panel" onSubmit={submit}><h2>{role==="TECHNICIAN"?"Your availability":"Request a service"}</h2>
      {role==="TECHNICIAN"&&<p>{board.online?"Available for new jobs":"Offline"} · Update every 30 minutes while on duty.</p>}
      {role==="TECHNICIAN"&&board.skills&&board.skills.length>0&&<p><small>Qualifications: {board.skills.filter(s=>s.status==="APPROVED").map(s=>s.service).join(", ")||"No approved skills yet"}</small></p>}
      <label>Service<select value={service} onChange={e=>setService(e.target.value)}>{board.services.map(s=><option key={s}>{s}</option>)}</select></label>
      {(roadside||service==="Vehicle repair")&&<label>{role==="TECHNICIAN"?"Largest vehicle supported":"Vehicle"}<select value={wheels} onChange={e=>setWheels(+e.target.value)}>{vehicle.map((v,i)=><option key={v} value={2+i}>{v}</option>)}</select></label>}
      {roadside&&(role==="TECHNICIAN"?<label><input type="checkbox" name="tube"/> Equipped for tube-type and tubeless repairs</label>:<label>Tyre type<select value={tyre} onChange={e=>setTyre(e.target.value)}>{["Unknown","Tube-type","Tubeless"].map(t=><option key={t}>{t}</option>)}</select></label>)}
      <button type="button" onClick={locate}>Use my current location</button>
      <div className="coords"><label>Latitude<input required type="number" step="any" min="-90" max="90" value={lat} onChange={e=>setLat(e.target.value)}/></label>
      <label>Longitude<input required type="number" step="any" min="-180" max="180" value={lon} onChange={e=>setLon(e.target.value)}/></label></div>
      {!roadside&&role==="TECHNICIAN"&&<label>Publish a one-hour appointment (optional)<input name="publish" type="datetime-local"/><small>Leave blank to update current availability.</small></label>}
      {!roadside&&role==="CUSTOMER"&&<><button disabled={!lat||!lon} type="button" onClick={findSlots}>Find nearby time slots</button>
      {loadedKey===slotKey&&(slots.length?<label>Available appointment<select name="slot"><option value="">Request admin scheduling</option>{slots.map(s=><option key={s.id} value={s.id}>{new Date(s.starts).toLocaleString()}</option>)}</select></label>:<p>No slots nearby. You can request a preferred visit.</p>)}</>}
      {role==="CUSTOMER"&&<><label>Address or landmark<input required name="address" maxLength={200}/></label>
      <label>What needs fixing?<textarea required name="issue" maxLength={1200}/></label>
      {!roadside&&<label>Preferred visit (optional)<input name="preferred" type="datetime-local"/></label>}
      {!roadside&&role==="CUSTOMER"&&<label><input type="checkbox" name="dispatch" value="true"/> Book now (urgent technician dispatch)</label>}
      <div style={{ background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: "6px", padding: "8px 12px", margin: "8px 0", fontSize: "12px", color: "#334155" }}>
        {roadside ? (
          <>
            <strong>Transparent Fixed Pricing:</strong> Standard puncture repair including on-site travel:{" "}
            <strong>{[tyre !== "Tube-type" && `Tubeless ₹${base}`, tyre !== "Tubeless" && `Tube-type ₹${base + 50}`].filter(Boolean).join(" / ")}</strong>. No inspection fee.
          </>
        ) : (
          <>
            <strong>Pricing Transparency:</strong>{" "}
            {board?.inspectionFeeApproved ? (
              <span>On-site diagnostic inspection fee is disclosed upfront and credited toward repair if quotation is approved. Review technician’s quote before work begins.</span>
            ) : (
              <span>Diagnostic inspection is currently included at ₹0 diagnostic charge until fee schedule is approved. Review technician’s quote before work begins.</span>
            )}
          </>
        )}
      </div></>}
      <button className="primary" disabled={busy}>{role==="TECHNICIAN"?"Save availability":"Request technician"}</button>
      {role==="TECHNICIAN"&&board.online&&<button type="button" disabled={busy} onClick={()=>{
        const hasActiveWork=board.jobs.some(j=>["ASSIGNED","SCHEDULED","ENROUTE"].includes(j.state));
        if(hasActiveWork&&!window.confirm("You have active assigned or en-route bookings. Going offline will not cancel your current commitments. Are you sure?")){
          return;
        }
        void send("/availability",undefined,"DELETE");
      }}>Go offline</button>}
      {role==="TECHNICIAN"&&<section><h3>My qualifications</h3>
        {board.skills&&board.skills.length>0?<p>{board.skills.map(s=><span key={s.id}>{s.service} ({s.wheels}W{s.tube?", Tube":""}) · <strong>{s.status}</strong> </span>)}</p>:<p>No qualifications recorded yet.</p>}
        <div><label>Request skill<select name="skillService" id="skillService">{board.services.map(s=><option key={s}>{s}</option>)}</select></label>
        <label>Wheels<select name="skillWheels" id="skillWheels">{vehicle.map((v,i)=><option key={v} value={2+i}>{v}</option>)}</select></label>
        <label><input type="checkbox" name="skillTube" id="skillTube"/> Tube repairs</label>
        <button type="button" disabled={busy} onClick={()=>{
          const sel=(id:string)=>(document.getElementById(id) as HTMLSelectElement|HTMLInputElement);
          void send("/skills",{service:sel("skillService").value,wheels:Number(sel("skillWheels").value),tube:(sel("skillTube") as HTMLInputElement).checked});
        }}>Submit qualification request</button></div>
      </section>}</form>:
      <section className="panel"><h2>Team access</h2>{Boolean(board.escalationsCount&&board.escalationsCount>0)&&<p className="notice">⚠️ {board.escalationsCount} unallocated booking(s) require operational attention.</p>}
      {Boolean(board.delaysCount&&board.delaysCount>0)&&<p className="notice" style={{borderLeft:"4px solid #dc2626",background:"#fee2e2"}}>⚠️ {board.delaysCount} delayed or at-risk booking(s) require operational attention.</p>}
      {board.pendingSkills&&board.pendingSkills.length>0&&<div><h3>Pending qualification requests</h3>{board.pendingSkills.map(ps=><p key={ps.id}>{ps.technician_name} · {ps.service} ({ps.wheels}W{ps.tube?", Tube":""}) <button disabled={busy} onClick={()=>send("/admin/skills/"+ps.id+"/review",{action:"approve"})}>Approve</button> <button disabled={busy} onClick={()=>send("/admin/skills/"+ps.id+"/review",{action:"reject"})}>Reject</button></p>)}</div>}
      {board.members.filter(m=>m.role!=="ADMIN").map(m=><p key={m.id}>{m.name} · #{m.id} · {m.subject} <button disabled={busy} onClick={()=>send("/technicians/"+m.id,undefined,m.role==="CUSTOMER"?"POST":"DELETE")}>{m.role==="CUSTOMER"?"Make technician":"Remove staff access"}</button></p>)}</section>}
      <section><h2>{role==="TECHNICIAN"?"Assigned work":"Bookings"}</h2>{!board.jobs.length&&<p className="empty">No bookings yet.</p>}
      {board.jobs.map(j=><article className="panel booking" key={j.id}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "6px" }}>
          <small>{labels[j.state]}</small>
          <button
            type="button"
            onClick={() => setActiveChatJobId(activeChatJobId === j.id ? null : j.id)}
            style={{ fontSize: "12px", padding: "3px 8px" }}
          >
            💬 {activeChatJobId === j.id ? "Close Chat" : "Chat"}
          </button>
        </div>
        <h3>{j.service}</h3><p>{j.issue}</p><p>{j.address} · {j.lat}, {j.lon}</p>
        {activeChatJobId === j.id && (
          <BookingChatView
            jobId={j.id}
            csrf={board.csrf}
            currentUserName={board.user.name}
          />
        )}
      {j.delay_alerted&&role==="CUSTOMER"&&(
        <div className="delay-banner">
          <strong>⚠️ Delay Notice: Technician running behind schedule</strong>
          <p>Your service is taking longer than expected to begin. Choose how you would like to proceed:</p>
          <div className="delay-actions">
            <button disabled={busy} onClick={()=>act(j,"wait")}>Wait for technician</button>
            <button disabled={busy} className="primary" onClick={()=>act(j,"replace")}>Find another technician</button>
            <button disabled={busy} onClick={()=>{
              const reason=window.prompt("Reason for cancellation:","Technician delayed")||"Technician delayed";
              void act(j,"cancel",{reason});
            }}>Cancel booking</button>
          </div>
        </div>
      )}
      {j.delay_alerted&&role==="ADMIN"&&(
        <div className="delay-banner">
          <strong>⚠️ Operational Delay Alert</strong>
          <p>This booking exceeded operational delay thresholds.</p>
          <div className="delay-actions">
            <button disabled={busy} onClick={()=>send("/admin/bookings/"+j.id+"/resolve-delay")}>Resolve delay alert</button>
            <button disabled={busy} onClick={()=>act(j,"replace")}>Reassign technician</button>
            <button disabled={busy} onClick={()=>act(j,"cancel",{reason:"Admin cancelled due to operational delay"})}>Cancel booking</button>
          </div>
        </div>
      )}
      {j.state==="ENROUTE"&&(role==="CUSTOMER"||role==="ADMIN")&&<TrackingView jobId={j.id}/>}
      {j.departed_at&&<p><small>Departed: {new Date(j.departed_at).toLocaleTimeString()}</small></p>}
      {j.arrived_at&&<p><small>Arrived: {new Date(j.arrived_at).toLocaleTimeString()}</small></p>}
      {j.cancel_reason&&<p><small>Cancellation reason: {j.cancel_reason}</small></p>}
      {j.inspection_fee!=null&&<p><small>Diagnostic inspection fee: ₹{j.inspection_fee} {j.inspection_fee_waived?"(waived on repair approval)":""}</small></p>}
      {j.has_photo&&<a href={api+"/bookings/"+j.id+"/photo"} target="_blank" rel="noreferrer">View attached photo</a>}
      {role==="CUSTOMER"&&["REQUESTED","OFFERED","ASSIGNED","SCHEDULED","ARRIVED"].includes(j.state)&&<details><summary>{j.has_photo?"Replace photo":"Attach a photo"}</summary><form onSubmit={e=>attach(e,j.id)}><label>JPG or PNG · up to 2 MB<input required type="file" name="file" accept="image/jpeg,image/png"/></label><button disabled={busy}>Upload photo</button></form></details>}
      {j.preferred&&<p>Preferred visit · {new Date(j.preferred).toLocaleString()}</p>}
      {j.technician_name&&j.state!=="OFFERED"&&<p>Technician · {j.technician_name}</p>}
      {j.price!==null&&<p>Standard · {j.tyre!=="Tube-type"&&"Tubeless ₹"+j.price+" "}{j.tyre!=="Tubeless"&&"Tube-type ₹"+j.tube_price}</p>}
      {j.quote!==null&&<p>Quoted total · ₹{j.quote} · {j.quote_note}</p>}
      {j.state==="COMPLETED"&&<p>{j.paid?"Payment recorded":"Payment pending"} · ₹{j.quote??(j.tyre==="Tube-type"?j.tube_price:j.price)??j.inspection_fee}</p>}
      {role==="ADMIN"&&j.state==="COMPLETED"&&!j.paid&&<button disabled={busy} onClick={()=>act(j,"paid")}>Record at-location payment</button>}
      {role==="CUSTOMER"&&j.service!=="Puncture assistance"&&["SCHEDULED","ASSIGNED","REQUESTED"].includes(j.state)&&<form onSubmit={e=>{e.preventDefault();const date=new FormData(e.currentTarget).get("visit");void send("/bookings/"+j.id+"/visit",{preferred:new Date(String(date)).toISOString()},"PUT");}}><label>New preferred visit<input required type="datetime-local" name="visit"/></label><button disabled={busy}>Request new time</button></form>}
      {role==="CUSTOMER"&&<>
        {j.state==="QUOTED"&&(
          <QuoteReviewBanner
            job={j}
            onApprove={()=>void act(j,"approve",{amount:j.quote,note:j.quote_note})}
            onDecline={()=>void act(j,"decline_quote")}
            busy={busy}
          />
        )}
      {["SCHEDULED","REQUESTED","OFFERED","ASSIGNED","ENROUTE","ARRIVED","QUOTED"].includes(j.state)&&<button disabled={busy} onClick={()=>{
        const reason=window.prompt("Reason for cancellation (optional):","")||"";
        void act(j,"cancel",reason?{reason}:{});
      }}>Cancel request</button>}
      {j.state==="COMPLETED"&&<label>Rating<select disabled={busy||j.rating!==null} value={j.rating??""} onChange={e=>act(j,"rate",{amount:+e.target.value})}><option value="">Rate this repair</option>{[1,2,3,4,5].map(n=><option key={n}>{n}</option>)}</select></label>}</>}
      {role==="TECHNICIAN"&&<>
        {j.state==="OFFERED"&&<>
          <button disabled={busy} className="primary" onClick={()=>act(j,"accept")}>Accept</button>
          <button disabled={busy} onClick={()=>act(j,"decline")}>Decline</button>
        </>}
        {["SCHEDULED","ASSIGNED"].includes(j.state)&&<>
          <button disabled={busy} className="primary" onClick={()=>act(j,"enroute")}>On the Way</button>
          <button disabled={busy} onClick={()=>act(j,"arrive")}>Arrive</button>
        </>}
        {j.state==="ENROUTE"&&<button disabled={busy} className="primary" onClick={()=>act(j,"arrive")}>Mark Arrived</button>}
        {j.state==="WORKING"&&<button disabled={busy} className="primary" onClick={()=>act(j,"complete")}>Complete</button>}
        {["ARRIVED","QUOTED","WORKING"].includes(j.state)&&(
          <ItemizedQuoteBuilder
            job={j}
            onQuoteSubmit={async (items, notes) => {
              const total = items.reduce((s, it) => s + it.totalPrice, 0);
              await act(j, "quote", { amount: total, note: notes, items });
            }}
            busy={busy}
          />
        )}
      </>}
      {((j.state==="COMPLETED"&&!j.paid)||(["ARRIVED","QUOTED"].includes(j.state)&&j.inspection_fee&&!j.inspection_fee_waived&&!j.paid))&&(
        <PaymentPanel
          job={j}
          csrf={board.csrf}
          role={role}
          onPaymentSuccess={()=>void load()}
        />
      )}
      {j.paid ? (
        <div style={{display:"flex",alignItems:"center",gap:"8px",margin:"8px 0"}}>
          <span className="badge-paid" style={{background: "#dcfce7", color: "#166534"}}>✓ Verified Paid ({j.payment_method||"Recorded"})</span>
          <button type="button" onClick={()=>setActiveReceiptJobId(j.id)} style={{fontSize:"12px",padding:"4px 10px"}}>
            🧾 View Digital Receipt
          </button>
        </div>
      ) : j.payment_method ? (
        <div style={{display:"flex",alignItems:"center",gap:"8px",margin:"8px 0"}}>
          <span className="badge-paid" style={{background: "#fef3c7", color: "#92400e"}}>
            {j.payment_method === "COMPANY_UPI" ? "⏳ UPI Evidence Submitted (Pending Bank Verification)" : "💵 Cash Collected at Location (Pending Operations Handover)"}
          </span>
          <button type="button" onClick={()=>setActiveReceiptJobId(j.id)} style={{fontSize:"12px",padding:"4px 10px"}}>
            🧾 View Provisional Receipt
          </button>
        </div>
      ) : null}
      {role==="ADMIN"&&j.state==="REQUESTED"&&<form onSubmit={e=>{e.preventDefault();void act(j,"assign",{technician:Number(new FormData(e.currentTarget).get("tech"))});}}><label>Technician<select required name="tech" defaultValue=""><option value="">Select technician</option>{board.members.filter(m=>m.role==="TECHNICIAN").map(m=><option key={m.id} value={m.id}>{m.name}</option>)}</select></label><button disabled={busy}>Confirm assignment</button></form>}
      {role==="ADMIN"&&j.state==="UNAVAILABLE"&&<button disabled={busy} onClick={()=>send("/admin/bookings/"+j.id+"/redispatch")}>Retry auto-dispatch</button>}
      </article>)}</section></div>}
      {activeReceiptJobId&&(
        <DigitalReceiptModal
          jobId={activeReceiptJobId}
          onClose={()=>setActiveReceiptJobId(null)}
        />
      )}
    </main>;
}