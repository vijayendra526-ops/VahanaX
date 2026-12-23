import React, { useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import "./styles.css";

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const anon = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
const sb: SupabaseClient | null = url && anon ? createClient(url, anon) : null;

type Row = Record<string, any>;
type Page = "dashboard" | "bookings" | "drivers" | "documents" | "farmers" | "pricing" | "payments" | "support" | "settings";
const NAV: [Page, string][] = [
  ["dashboard", "Dashboard"], ["bookings", "Bookings"], ["drivers", "Drivers"],
  ["documents", "Document review"], ["farmers", "Farmers"], ["pricing", "Pricing / commission"],
  ["payments", "Payments"], ["support", "Support"], ["settings", "Settings"],
];
const inr = (n: number) => "₹" + Math.round(n || 0).toLocaleString("en-IN");
const dt = (s?: string) => (s ? new Date(s).toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }) : "—");
const label = (s?: string) => (s || "—").replaceAll("_", " ");
const docExpired = (d: Row) => ["rc_expiry_date", "licence_expiry_date", "insurance_expiry_date"]
  .some((k) => d[k] && new Date(d[k] + "T00:00:00").getTime() < new Date().setHours(0, 0, 0, 0));

function useData(active: boolean) {
  const [data, setData] = useState<{ bookings: Row[]; drivers: Row[]; profiles: Row[]; vehicles: Row[]; rates: Row | null; tickets: Row[] }>(
    { bookings: [], drivers: [], profiles: [], vehicles: [], rates: null, tickets: [] });
  const [err, setErr] = useState("");
  const load = async () => {
    if (!sb) return;
    const [b, d, p, v, r, t] = await Promise.all([
      sb.from("bookings").select("*").order("created_at", { ascending: false }).limit(500),
      sb.from("drivers").select("*").order("created_at", { ascending: false }),
      sb.from("profiles").select("*").order("created_at", { ascending: false }),
      sb.from("vehicles").select("*"),
      sb.from("rate_config").select("*").eq("id", 1).maybeSingle(),
      sb.from("support_tickets").select("*").order("created_at", { ascending: false }),
    ]);
    const firstErr = [b, d, p, v, r].find((x) => x.error)?.error;
    if (firstErr) setErr("Something went wrong. Please refresh.");
    setData({ bookings: b.data ?? [], drivers: d.data ?? [], profiles: p.data ?? [], vehicles: v.data ?? [], rates: r.data ?? null, tickets: t.data ?? [] });
  };
  useEffect(() => { if (active) void load(); }, [active]);
  return { data, err, reload: load };
}

function App() {
  const [user, setUser] = useState<Row | null>(null);
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null);
  const [page, setPage] = useState<Page>("dashboard");
  const [menuOpen, setMenuOpen] = useState(false);
  const [email, setEmail] = useState(""); const [password, setPassword] = useState("");
  const [msg, setMsg] = useState("");
  const { data, err, reload } = useData(!!user && isAdmin === true);
  const nameOf = useMemo(() => {
    const m = new Map(data.profiles.map((p) => [p.id, p]));
    return (id?: string) => (id ? m.get(id)?.full_name || m.get(id)?.phone || id.slice(0, 8) : "—");
  }, [data.profiles]);

  useEffect(() => {
    if (!sb) return;
    sb.auth.getSession().then(({ data: s }) => setUser(s.session?.user ?? null));
    const { data: sub } = sb.auth.onAuthStateChange((_e, s) => setUser(s?.user ?? null));
    return () => sub.subscription.unsubscribe();
  }, []);
  useEffect(() => {
    if (!sb || !user) { setIsAdmin(null); return; }
    sb.from("profiles").select("role").eq("id", user.id).maybeSingle()
      .then(({ data: p }) => setIsAdmin(p?.role === "admin"));
  }, [user]);

  if (!sb) return <div className="center"><div className="card login"><h1>VahanaX Admin</h1>
    <p>Service unavailable. Please try again later.</p></div></div>;

  if (!user) return <div className="center"><form className="card login" onSubmit={async (e) => {
    e.preventDefault(); setMsg("");
    const { error } = await sb.auth.signInWithPassword({ email, password });
    if (error) setMsg(error.message);
  }}>
    <div className="logo">VAHANAX</div><h1>Admin login</h1>
    <label>Email<input value={email} onChange={(e) => setEmail(e.target.value)} required type="email" /></label>
    <label>Password<input value={password} onChange={(e) => setPassword(e.target.value)} required type="password" /></label>
    {msg && <p className="err">{msg}</p>}
    <button className="primary">Login</button>
  </form></div>;

  if (isAdmin === null) return <div className="center">Checking…</div>;
  if (!isAdmin) return <div className="center"><div className="card login"><h1>No access</h1>
    <p>This account does not have admin access.</p>
    <button onClick={() => sb.auth.signOut()}>Logout</button></div></div>;

  const today = new Date().toDateString();
  const todays = data.bookings.filter((b) => new Date(b.created_at).toDateString() === today);
  const pendingDocs = data.drivers.filter((d) => d.documents_status === "pending").length;
  const online = data.drivers.filter((d) => d.is_online).length;

  return <div className="shell">
    <div className="topbar">
      <button className="hamburger" aria-label="Open menu" aria-expanded={menuOpen} onClick={() => setMenuOpen(true)}>☰</button>
      <div className="logo">VAHANAX</div><span className="topbar-sub">Admin</span>
    </div>
    {menuOpen && <div className="scrim" onClick={() => setMenuOpen(false)} />}
    <aside className={menuOpen ? "open" : ""}>
      <div className="aside-head"><div><div className="logo">VAHANAX</div><div className="sub">Admin · Krishna District</div></div>
        <button className="close-menu" aria-label="Close menu" onClick={() => setMenuOpen(false)}>✕</button></div>
      {NAV.map(([id, t]) => <button key={id} className={page === id ? "nav on" : "nav"} onClick={() => { setPage(id); setMenuOpen(false); }}>
        {t}{id === "documents" && pendingDocs > 0 && <span className="badge">{pendingDocs}</span>}</button>)}
      <button className="nav logout" onClick={() => sb.auth.signOut()}>Logout</button>
    </aside>
    <main>
      <header><h1>{NAV.find(([id]) => id === page)?.[1]}</h1>
        <span className="muted date">{new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })}</span>
        <button onClick={() => void reload()}>Refresh</button></header>
      {err && <p className="err">{err}</p>}

      {page === "dashboard" && <>
        <div className="stats">
          <Stat t="Today's bookings" v={todays.length} />
          <Stat t="Completed today" v={todays.filter((b) => b.status === "delivered").length} />
          <Stat t="Cancelled today" v={todays.filter((b) => b.status === "cancelled").length} />
          <Stat t="Today's amount" v={inr(todays.filter((b) => b.status === "delivered").reduce((s, b) => s + b.total_fare, 0))} />
          <Stat t="Online drivers" v={online} />
          <Stat t="Pending document reviews" v={pendingDocs} />
        </div>
        <div className="card"><h2>Bookings — last 7 days</h2><WeekChart bookings={data.bookings} /></div>
        <div className="card"><h2>Recent bookings</h2><BookingTable rows={data.bookings.slice(0, 8)} nameOf={nameOf} /></div>
      </>}

      {page === "bookings" && <Bookings data={data} nameOf={nameOf} reload={reload} />}
      {page === "drivers" && <Drivers data={data} nameOf={nameOf} reload={reload} />}
      {page === "documents" && <Documents data={data} nameOf={nameOf} reload={reload} />}
      {page === "farmers" && <Farmers data={data} />}
      {page === "pricing" && <Pricing rates={data.rates} reload={reload} />}
      {page === "payments" && <Payments data={data} />}
      {page === "support" && <Support tickets={data.tickets} nameOf={nameOf} reload={reload} />}
      {page === "settings" && <Settings data={data} />}
    </main>
  </div>;
}

const Stat = ({ t, v }: { t: string; v: React.ReactNode }) =>
  <div className="card stat"><div className="statv">{v}</div><div className="muted">{t}</div></div>;

function WeekChart({ bookings }: { bookings: Row[] }) {
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(); d.setDate(d.getDate() - (6 - i));
    return { label: d.toLocaleDateString("en-IN", { weekday: "short" }),
      n: bookings.filter((b) => new Date(b.created_at).toDateString() === d.toDateString()).length };
  });
  const max = Math.max(1, ...days.map((d) => d.n));
  return <div className="chart">{days.map((d) => <div key={d.label} className="barwrap">
    <div className="barn">{d.n}</div><div className="bar" style={{ height: `${(d.n / max) * 100}%` }} /><div className="muted">{d.label}</div>
  </div>)}</div>;
}

function BookingTable({ rows, nameOf }: { rows: Row[]; nameOf: (id?: string) => string }) {
  if (!rows.length) return <p className="muted">No bookings yet.</p>;
  return <table><thead><tr><th>Date</th><th>Farmer</th><th>Pickup → Drop</th><th>Goods</th><th>Vehicle</th><th>Amount</th><th>Status</th></tr></thead>
    <tbody>{rows.map((b) => <tr key={b.id}><td>{dt(b.created_at)}</td><td>{nameOf(b.farmer_id)}</td>
      <td>{b.pickup_name} → {b.drop_name}</td><td>{label(b.goods_type)}{b.goods_detail ? ` (${b.goods_detail})` : ""}</td>
      <td>{label(b.vehicle_type)}</td><td>{inr(b.total_fare)}</td><td><span className="pill">{label(b.status)}</span></td></tr>)}</tbody></table>;
}

function Bookings({ data, nameOf, reload }: any) {
  const [filter, setFilter] = useState("all"); const [sel, setSel] = useState<Row | null>(null);
  const rows = data.bookings.filter((b: Row) => filter === "all" || b.status === filter);
  const vehType = new Map<string, string>(data.vehicles.map((v: Row) => [v.driver_id, v.type]));
  const assignable = data.drivers.filter((d: Row) => d.documents_status === "approved" && !docExpired(d)
    && (!sel || vehType.get(d.id) === sel.vehicle_type));
  const selExpired = sel?.status === "requested" && sel?.expires_at
    && new Date(sel.expires_at).getTime() <= Date.now();
  return <>
    <div className="row">{["all", "requested", "accepted", "arriving_pickup", "on_the_way", "delivered", "cancelled", "expired"].map((s) =>
      <button key={s} className={filter === s ? "chip on" : "chip"} onClick={() => setFilter(s)}>{label(s)}</button>)}</div>
    <div className="card"><table><thead><tr><th>Date</th><th>Farmer</th><th>Pickup → Drop</th><th>Goods</th><th>Amount</th><th>Payment</th><th>Status</th><th></th></tr></thead>
      <tbody>{rows.map((b: Row) => <tr key={b.id}><td>{dt(b.created_at)}</td><td>{nameOf(b.farmer_id)}</td>
        <td>{b.pickup_name} → {b.drop_name}</td><td>{label(b.goods_type)}</td><td>{inr(b.total_fare)}</td>
        <td>{label(b.payment_method)} · {label(b.payment_status)}</td><td><span className="pill">{label(b.status)}</span></td>
        <td><button onClick={() => setSel(b)}>Details</button></td></tr>)}</tbody></table>
      {!rows.length && <p className="muted">No bookings with this status.</p>}</div>
    {sel && <div className="card"><h2>Booking details</h2>
      <p>{sel.pickup_name} → {sel.drop_name} · {sel.distance_km} km · {label(sel.goods_type)} · {sel.weight_kg} kg</p>
      <p>Farmer: {nameOf(sel.farmer_id)} · Driver: {nameOf(sel.driver_id)} · Pickup OTP: {sel.pickup_otp || "—"} ·
        {sel.scheduled_at ? ` Scheduled: ${dt(sel.scheduled_at)} ·` : ""} {inr(sel.total_fare)} ({label(sel.payment_method)})</p>
      {selExpired && <p className="muted">This request has expired (no driver in time).</p>}
      {sel.status === "requested" && !sel.driver_id && !selExpired && <Assign booking={sel} drivers={assignable} nameOf={nameOf}
        done={() => { setSel(null); void reload(); }} />}
      <button onClick={() => setSel(null)}>Close</button></div>}
  </>;
}

function Assign({ booking, drivers, nameOf, done }: any) {
  const [driverId, setDriverId] = useState(""); const [msg, setMsg] = useState("");
  return <div className="row"><strong>Assign driver manually:</strong>
    <select value={driverId} onChange={(e) => setDriverId(e.target.value)}>
      <option value="">Select a driver</option>
      {drivers.map((d: Row) => <option key={d.id} value={d.id}>{nameOf(d.id)}{d.is_online ? " (online)" : ""}</option>)}
    </select>
    <button className="primary" disabled={!driverId} onClick={async () => {
      const { error } = await sb!.from("bookings").update({ driver_id: driverId, status: "accepted" })
        .eq("id", booking.id).eq("status", "requested").is("driver_id", null);
      if (error) setMsg(error.message); else done();
    }}>Assign</button>{msg && <span className="err">{msg}</span>}
    {!drivers.length && <span className="muted">No approved drivers with this vehicle type yet.</span>}</div>;
}

function Drivers({ data, nameOf, reload }: any) {
  const veh = new Map<string, Row>(data.vehicles.map((v: Row) => [v.driver_id, v]));
  const trips = (id: string) => data.bookings.filter((b: Row) => b.driver_id === id && b.status === "delivered");
  return <div className="card"><table><thead><tr><th>Driver</th><th>Phone</th><th>Vehicle</th><th>Rating</th><th>Trips</th><th>Earnings</th><th>Documents</th><th>Status</th><th></th></tr></thead>
    <tbody>{data.drivers.map((d: Row) => { const p = data.profiles.find((x: Row) => x.id === d.id); const v = veh.get(d.id); const t = trips(d.id);
      return <tr key={d.id}><td>{nameOf(d.id)}</td><td>{p?.phone || "—"}</td>
        <td>{v ? `${label(v.type)} · ${v.registration_number}` : "—"}</td><td>★ {d.rating}</td><td>{t.length}</td>
        <td>{inr(t.reduce((s: number, b: Row) => s + b.total_fare, 0))}</td>
        <td><span className="pill">{docExpired(d) ? "document expired" : label(d.documents_status)}</span></td>
        <td>{d.is_online && !docExpired(d) ? "Online" : "Offline"}</td>
        <td>{d.is_online && <button onClick={async () => { await sb!.from("drivers").update({ is_online: false }).eq("id", d.id); void reload(); }}>Set offline</button>}</td></tr>; })}
    </tbody></table>{!data.drivers.length && <p className="muted">No drivers yet.</p>}</div>;
}

const DOCS: [string, string][] = [["rc", "RC"], ["licence", "Driving licence"], ["insurance", "Insurance"]];
function Documents({ data, nameOf, reload }: any) {
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState("");
  const [expiry, setExpiry] = useState<Record<string, string>>({});
  const [reason, setReason] = useState<Record<string, string>>({});
  const view = async (path: string) => {
    const { data: s, error } = await sb!.storage.from("driver-documents").createSignedUrl(path, 600);
    if (error) setMsg(error.message); else setUrls((u) => ({ ...u, [path]: s.signedUrl }));
  };
  const decide = async (d: Row, ok: boolean) => {
    const st = ok ? "approved" : "rejected";
    if (!ok && !(reason[d.id] ?? "").trim()) { setMsg("Enter a reject reason — the driver will see it."); return; }
    const exp = (key: string) => expiry[`${d.id}:${key}`] || d[`${key}_expiry_date`] || null;
    let { error } = await sb!.from("drivers").update({
      documents_status: st, rc_document_status: st, licence_document_status: st,
      insurance_document_status: st, is_verified: ok, documents_reviewed_at: new Date().toISOString(),
      rc_expiry_date: exp("rc"), licence_expiry_date: exp("licence"), insurance_expiry_date: exp("insurance"),
      documents_reject_reason: ok ? null : reason[d.id].trim(),
      ...(ok ? {} : { is_online: false }),
    }).eq("id", d.id);
    if (error && /expiry_date|reject_reason/.test(error.message)) {
      // Migration 0012 not run yet: approve/reject still works.
      ({ error } = await sb!.from("drivers").update({
        documents_status: st, rc_document_status: st, licence_document_status: st,
        insurance_document_status: st, is_verified: ok, documents_reviewed_at: new Date().toISOString(),
        ...(ok ? {} : { is_online: false }),
      }).eq("id", d.id));
      if (!error) setMsg("Saved. Expiry/reason need the latest database update to store.");
    }
    if (error) setMsg(error.message); else void reload();
  };
  const list = data.drivers.filter((d: Row) => d.documents_status !== "not_uploaded");
  return <>{msg && <p className="err">{msg}</p>}
    {!list.length && <div className="card"><p className="muted">No document reviews yet.</p></div>}
    {list.map((d: Row) => <div className="card" key={d.id}>
      <div className="row"><strong>{nameOf(d.id)}</strong>
        <span className="pill">{docExpired(d) ? "document expired" : label(d.documents_status)}</span>
        <span className="muted">{dt(d.documents_reviewed_at)}</span></div>
      {d.documents_status === "rejected" && d.documents_reject_reason &&
        <p className="err">Reject reason: {d.documents_reject_reason}</p>}
      <div className="docs">{DOCS.map(([key, title]) => { const path = d[`${key}_document_path`];
        return <div key={key} className="doc"><strong>{title}</strong>
          <span className="pill">{label(d[`${key}_document_status`])}</span>
          {path ? (urls[path] ? <a href={urls[path]} target="_blank" rel="noreferrer"><img src={urls[path]} alt={title} /></a>
            : <button onClick={() => void view(path)}>View photo</button>) : <span className="muted">Not uploaded</span>}
          <label>Expiry date<input type="date"
            value={expiry[`${d.id}:${key}`] ?? d[`${key}_expiry_date`] ?? ""}
            onChange={(e) => setExpiry((x) => ({ ...x, [`${d.id}:${key}`]: e.target.value }))} /></label>
        </div>; })}</div>
      {(d.documents_status === "pending" || docExpired(d)) && <div className="row">
        <input placeholder="Reject reason (driver sees this)" style={{ flex: 1 }}
          value={reason[d.id] ?? ""} onChange={(e) => setReason((x) => ({ ...x, [d.id]: e.target.value }))} />
        <button className="primary" onClick={() => void decide(d, true)}>Approve</button>
        <button className="danger" onClick={() => void decide(d, false)}>Reject</button></div>}
    </div>)}</>;
}

function Farmers({ data }: any) {
  const farmers = data.profiles.filter((p: Row) => p.role === "farmer");
  return <div className="card"><table><thead><tr><th>Farmer</th><th>Phone</th><th>Bookings</th><th>Last booking</th><th></th></tr></thead>
    <tbody>{farmers.map((p: Row) => { const bs = data.bookings.filter((b: Row) => b.farmer_id === p.id);
      return <tr key={p.id}><td>{p.full_name || "—"}</td><td>{p.phone}</td><td>{bs.length}</td>
        <td>{dt(bs[0]?.created_at)}</td><td>{p.phone && <a href={`tel:${p.phone}`}>Call</a>}</td></tr>; })}</tbody></table>
    {!farmers.length && <p className="muted">No farmers yet.</p>}</div>;
}

function Pricing({ rates, reload }: any) {
  const [form, setForm] = useState<Row | null>(null); const [msg, setMsg] = useState("");
  useEffect(() => { if (rates) setForm(JSON.parse(JSON.stringify(rates))); }, [rates]);
  if (!form) return <div className="card"><p className="muted">Loading rates…</p></div>;
  const setRate = (veh: string, field: string, v: string) =>
    setForm({ ...form, rates: { ...form.rates, [veh]: { ...form.rates[veh], [field]: Number(v) } } });
  return <div className="card"><h2>Vehicle rates</h2>
    <table><thead><tr><th>Vehicle</th><th>Base (₹)</th><th>Per km (₹)</th><th>Per hour (₹)</th></tr></thead>
    <tbody>{Object.entries(form.rates).map(([veh, r]: any) => <tr key={veh}><td>{label(veh)}</td>
      <td><input type="number" value={r.base ?? 0} onChange={(e) => setRate(veh, "base", e.target.value)} /></td>
      <td><input type="number" value={r.per_km ?? 0} onChange={(e) => setRate(veh, "per_km", e.target.value)} /></td>
      <td>{r.per_hour !== undefined
        ? <input type="number" value={r.per_hour} onChange={(e) => setRate(veh, "per_hour", e.target.value)} /> : "—"}</td></tr>)}</tbody></table>
    <div className="grid2">
      <label>Commission %
        <input type="number" step="0.5" value={form.commission_percent ?? ""}
          onChange={(e) => setForm({ ...form, commission_percent: e.target.value === "" ? null : Number(e.target.value) })} /></label>
      <label>Loading help fee (₹)<input type="number" value={form.loading_help_fee}
        onChange={(e) => setForm({ ...form, loading_help_fee: Number(e.target.value) })} /></label>
      <label>Launch discount (₹)<input type="number" value={form.launch_discount}
        onChange={(e) => setForm({ ...form, launch_discount: Number(e.target.value) })} /></label>
    </div>
    {msg && <p>{msg}</p>}
    <button className="primary" onClick={async () => {
      if (!confirm("Update rates? The new rates will apply to new bookings.")) return;
      const { error } = await sb!.from("rate_config").update({
        rates: form.rates, commission_percent: form.commission_percent,
        loading_help_fee: form.loading_help_fee, launch_discount: form.launch_discount,
        updated_at: new Date().toISOString(),
      }).eq("id", 1);
      setMsg(error ? error.message : "Saved."); if (!error) void reload();
    }}>Save rates</button></div>;
}

function Payments({ data }: any) {
  const done = data.bookings.filter((b: Row) => b.status === "delivered");
  const sum = (rows: Row[]) => rows.reduce((s, b) => s + b.total_fare, 0);
  const commission = data.rates?.commission_percent;
  const total = sum(done);
  return <>
    <div className="stats">
      <Stat t="Total (completed trips)" v={inr(total)} />
      <Stat t="Cash" v={inr(sum(done.filter((b: Row) => b.payment_method === "cash")))} />
      <Stat t="UPI" v={inr(sum(done.filter((b: Row) => b.payment_method === "upi")))} />
      <Stat t="Our commission" v={commission == null ? "Not decided yet" : inr((total * commission) / 100)} />
      <Stat t="Payable to drivers" v={commission == null ? "—" : inr(total - (total * commission) / 100)} />
    </div>
    <div className="card"><table><thead><tr><th>Date</th><th>Route</th><th>Method</th><th>Status</th><th>Amount</th></tr></thead>
      <tbody>{done.map((b: Row) => <tr key={b.id}><td>{dt(b.created_at)}</td><td>{b.pickup_name} → {b.drop_name}</td>
        <td>{label(b.payment_method)}</td><td>{label(b.payment_status)}</td><td>{inr(b.total_fare)}</td></tr>)}</tbody></table>
      {!done.length && <p className="muted">No completed trips yet.</p>}</div>
  </>;
}

function Support({ tickets, nameOf, reload }: any) {
  return <div className="card">
    {!tickets.length && <p className="muted">No support tickets yet.</p>}
    {!!tickets.length && <table><thead><tr><th>Date</th><th>From</th><th>Problem</th><th>Status</th><th></th></tr></thead>
      <tbody>{tickets.map((t: Row) => <tr key={t.id}><td>{dt(t.created_at)}</td><td>{nameOf(t.user_id)}</td>
        <td>{t.subject}{t.message ? ` — ${t.message}` : ""}</td><td><span className="pill">{label(t.status)}</span></td>
        <td>{t.status !== "solved" && <button onClick={async () => {
          await sb!.from("support_tickets").update({ status: "solved" }).eq("id", t.id); void reload();
        }}>Solved</button>}</td></tr>)}</tbody></table>}
  </div>;
}

function Settings({ data }: any) {
  const admins = data.profiles.filter((p: Row) => p.role === "admin");
  return <div className="card">
    <p><strong>Service area:</strong> Krishna District (pickup).</p>
    <p><strong>Mandi rates:</strong> Shown on the farmer app home screen.</p>
    <h2>Admin users</h2>
    {admins.map((p: Row) => <p key={p.id}>{p.full_name || p.phone}</p>)}
    {!admins.length && <p className="muted">No admin users yet.</p>}
  </div>;
}

createRoot(document.getElementById("root")!).render(<React.StrictMode><App /></React.StrictMode>);
