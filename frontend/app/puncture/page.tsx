"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type Job = { id: string; state: string; tech: number | null; name: string | null; minutes: number | null };
const api = "/api/v1/demo/punctures";
const pins = [
  { name: "Ameerpet", lat: 17.4375, lon: 78.4483 },
  { name: "Banjara Hills", lat: 17.414, lon: 78.448 },
  { name: "Madhapur", lat: 17.4435, lon: 78.3772 }
];
const messages: Record<string, string> = {
  OFFERED: "Finding a technician", ACCEPTED: "Technician confirmed",
  COMPLETED: "Repair completed", UNAVAILABLE: "No eligible technician available"
};

export default function Puncture() {
  const [wheels, setWheels] = useState(2);
  const [tyre, setTyre] = useState("UNKNOWN");
  const [pin, setPin] = useState(0);
  const [job, setJob] = useState<Job | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [id, setId] = useState(() => typeof window === "undefined" ? "" : sessionStorage.getItem("puncture-demo") ?? "");
  const base = wheels * 50 + 50;
  const active = job?.state === "OFFERED" || job?.state === "ACCEPTED";



  useEffect(() => {
    if (!id || busy) return;
    const controller = new AbortController();
    async function refresh() {
      try {
        const response = await fetch(api + "/" + id, { cache: "no-store", signal: controller.signal });
        if (response.status === 404) return;
        if (!response.ok) throw new Error();
        setJob(await response.json());
        setError("");
      } catch {
        if (!controller.signal.aborted) setError("Could not refresh the request. Check the local demo API.");
      }
    }
    void refresh();
    const timer = setInterval(refresh, 4000);
    return () => { controller.abort(); clearInterval(timer); };
  }, [id, busy]);

  async function submit(action?: string) {
    setBusy(true);
    setError("");
    const requestId = id || crypto.randomUUID();
    sessionStorage.setItem("puncture-demo", requestId);
    setId(requestId);
    try {
      const response = await fetch(action ? api + "/" + requestId + "/reply" : api, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(action ? { action, tech: job?.tech } :
          { id: requestId, wheels, tyre, lat: pins[pin].lat, lon: pins[pin].lon })
      });
      if (!response.ok) throw new Error();
      setJob(await response.json());
    } catch {
      setError("Could not confirm this action. Check that the demo API is running and retry.");
    } finally { setBusy(false); }
  }

  return <main className="app-shell puncture">
    <Link href="/">Back to services</Link>
    <h1>Puncture assistance</h1>
    <p>Local Hyderabad demo with sample prices, locations and technicians.</p>
    {!job ? <form onSubmit={event => { event.preventDefault(); void submit(); }}>
      <label>Vehicle<select value={wheels} onChange={e => setWheels(Number(e.target.value))}>
        <option value={2}>Two-wheeler</option><option value={3}>Three-wheeler</option><option value={4}>Four-wheeler</option>
      </select></label>
      <label>Tyre<select value={tyre} onChange={e => setTyre(e.target.value)}>
        <option value="UNKNOWN">I’m not sure</option><option value="TUBE">Tube-type</option><option value="TUBELESS">Tubeless</option>
      </select></label>
      <label>Demo pickup point<select value={pin} onChange={e => setPin(Number(e.target.value))}>
        {pins.map((p,i) => <option key={p.name} value={i}>{p.name}</option>)}
      </select></label>
      <p><strong>Standard repair including travel</strong><br/>
        {tyre !== "TUBE" && <>Tubeless ₹{base} </>}{tyre !== "TUBELESS" && <>Tube-type ₹{base+50}</>}
      </p>
      <p>Extra parts or work require your approval.</p>
      <button disabled={busy}>Request demo repair</button>
    </form> : <section aria-live="polite">
      <h2>{messages[job.state]}</h2>
      {job.state === "ACCEPTED" && <p>{job.name} · Estimated {job.minutes} minutes using demo distance.</p>}
      {active && <fieldset><legend>Technician simulator</legend><p>{job.name}</p>
        {job.state === "OFFERED" ? <><button disabled={busy} onClick={() => submit("accept")}>Accept offer</button>
          <button disabled={busy} onClick={() => submit("decline")}>Decline offer</button></> :
          <button disabled={busy} onClick={() => submit("complete")}>Mark completed</button>}
      </fieldset>}
      {!active && <button onClick={() => {sessionStorage.removeItem("puncture-demo"); setId(""); setJob(null);}}>New demo request</button>}
    </section>}
    {error && <p role="alert">{error}</p>}
  </main>;
}
