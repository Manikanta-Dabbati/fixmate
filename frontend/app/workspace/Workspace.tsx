"use client";
import Link from "next/link";
import {FormEvent,useCallback,useEffect,useRef,useState} from "react";

type Member={id:number;name:string;role:string;subject?:string};
type Job={
  has_photo:boolean;paid:boolean;id:string;service:string;state:string;issue:string;address:string;
  lat:number;lon:number;technician_name:string|null;quote:number|null;quote_note:string|null;
  rating:number|null;preferred:string|null;price:number|null;tube_price:number|null;tyre:string;
  departed_at?:string|null;arrived_at?:string|null;delay_alerted?:boolean;cancel_reason?:string|null;
};
type SkillItem={id:number;service:string;wheels:number;tube:boolean;status:string;technician_name?:string;technician_id?:number};
type Board={
  user:Member;jobs:Job[];members:Member[];services:string[];csrf:string;online:boolean;
  escalationsCount?:number;delaysCount?:number;skills?:SkillItem[];pendingSkills?:SkillItem[];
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

export default function Workspace({initialService}:{initialService:string}){
  const [board,setBoard]=useState<Board|null>(null),[login,setLogin]=useState(false),[error,setError]=useState(""),[busy,setBusy]=useState(false);
  const [service,setService]=useState(initialService),[wheels,setWheels]=useState(2),[tyre,setTyre]=useState("Unknown");
  const [lat,setLat]=useState(""),[lon,setLon]=useState("");
  const [slots,setSlots]=useState<{id:string;starts:string}[]>([]);
  const slotKey=JSON.stringify([service,wheels,lat,lon]);
  const [loadedKey,setLoadedKey]=useState("");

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
    <header className="workhead"><small>{role??"CUSTOMER ACCESS"}</small><h1>{role==="TECHNICIAN"?"Technician desk":role==="ADMIN"?"Operations":"My bookings"}</h1>{board&&<p>{board.user.name}</p>}</header>
    {error&&<p className="notice" role="alert">{error} <button onClick={()=>{setError("");void load();}}>Refresh</button></p>}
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
      <p>{roadside?("Standard repair including travel · "+[tyre!=="Tube-type"&&("Tubeless ₹"+base),tyre!=="Tubeless"&&("Tube-type ₹"+(base+50))].filter(Boolean).join(" / ")):"Review the technician’s quote before work begins."}</p></>}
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
      {board.jobs.map(j=><article className="panel booking" key={j.id}><small>{labels[j.state]}</small><h3>{j.service}</h3><p>{j.issue}</p><p>{j.address} · {j.lat}, {j.lon}</p>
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
      {j.has_photo&&<a href={api+"/bookings/"+j.id+"/photo"} target="_blank" rel="noreferrer">View attached photo</a>}
      {role==="CUSTOMER"&&["REQUESTED","OFFERED","ASSIGNED","SCHEDULED","ARRIVED"].includes(j.state)&&<details><summary>{j.has_photo?"Replace photo":"Attach a photo"}</summary><form onSubmit={e=>attach(e,j.id)}><label>JPG or PNG · up to 2 MB<input required type="file" name="file" accept="image/jpeg,image/png"/></label><button disabled={busy}>Upload photo</button></form></details>}
      {j.preferred&&<p>Preferred visit · {new Date(j.preferred).toLocaleString()}</p>}
      {j.technician_name&&j.state!=="OFFERED"&&<p>Technician · {j.technician_name}</p>}
      {j.price!==null&&<p>Standard · {j.tyre!=="Tube-type"&&"Tubeless ₹"+j.price+" "}{j.tyre!=="Tubeless"&&"Tube-type ₹"+j.tube_price}</p>}
      {j.quote!==null&&<p>Quoted total · ₹{j.quote} · {j.quote_note}</p>}
      {j.state==="COMPLETED"&&<p>{j.paid?"Payment recorded":"Payment pending"} · ₹{j.quote}</p>}
      {role==="ADMIN"&&j.state==="COMPLETED"&&!j.paid&&<button disabled={busy} onClick={()=>act(j,"paid")}>Record at-location payment</button>}
      {role==="CUSTOMER"&&j.service!=="Puncture assistance"&&["SCHEDULED","ASSIGNED","REQUESTED"].includes(j.state)&&<form onSubmit={e=>{e.preventDefault();const date=new FormData(e.currentTarget).get("visit");void send("/bookings/"+j.id+"/visit",{preferred:new Date(String(date)).toISOString()},"PUT");}}><label>New preferred visit<input required type="datetime-local" name="visit"/></label><button disabled={busy}>Request new time</button></form>}
      {role==="CUSTOMER"&&<>{j.state==="QUOTED"&&<button disabled={busy} onClick={()=>act(j,"approve",{amount:j.quote,note:j.quote_note})}>Approve ₹{j.quote}</button>}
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
        {["ARRIVED","QUOTED","WORKING"].includes(j.state)&&<form onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);void act(j,"quote",{amount:Number(f.get("amount")),note:f.get("note")});}}>
        <label>Total price (₹)<input required name="amount" type="number" min="1" max="1000000"/></label><label>Work and parts included<input required maxLength={500} name="note"/></label><button disabled={busy}>Send quote for approval</button></form>}
      </>}
      {role==="ADMIN"&&j.state==="REQUESTED"&&<form onSubmit={e=>{e.preventDefault();void act(j,"assign",{technician:Number(new FormData(e.currentTarget).get("tech"))});}}><label>Technician<select required name="tech" defaultValue=""><option value="">Select technician</option>{board.members.filter(m=>m.role==="TECHNICIAN").map(m=><option key={m.id} value={m.id}>{m.name}</option>)}</select></label><button disabled={busy}>Confirm assignment</button></form>}
      {role==="ADMIN"&&j.state==="UNAVAILABLE"&&<button disabled={busy} onClick={()=>send("/admin/bookings/"+j.id+"/redispatch")}>Retry auto-dispatch</button>}
      </article>)}</section></div>}</main>;
}