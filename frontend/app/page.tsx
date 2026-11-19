import Link from "next/link";

const services = [
  ["Puncture assistance", "Roadside", "Tube-type and tubeless repairs for two-, three- and four-wheelers."],
  ["Vehicle repair", "At your location", "Describe the fault and request a mechanic visit."],
  ["AC repair", "Home visit", "Cooling, noise and other air conditioner faults."],
  ["TV repair", "Home visit", "Picture, sound and power issues."],
  ["Washing machine repair", "Home visit", "Drainage, spin and wash cycle problems."]
];
export default function Home(){
  return <main className="site"><nav><strong className="wordmark">fixmate<span>✳</span></strong><Link href="/workspace">My bookings ↗</Link></nav>
    <header className="hero"><div><small>HYDERABAD · ROADSIDE & HOME</small><h1>What needs<br/><em>fixing?</em></h1><p>Request a technician, review the repair price and follow your booking.</p></div>
    <div className="roadmark" aria-hidden="true">✳</div></header>
    <section className="shelf"><h2>Choose a service</h2><div className="tiles">{services.map(([name,tag,detail])=><Link className="tile" key={name} href={"/workspace?service="+encodeURIComponent(name)}>
    <small>{tag}</small><h3>{name}</h3><p>{detail}</p><span aria-hidden="true">↗</span></Link>)}</div></section>
  </main>;
}
