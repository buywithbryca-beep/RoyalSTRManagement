// TENouttaTEN Reports (Dec 6, 2026). Six reports built only from recorded data (cleans, reviews, supplies, purchases,
// issues, KDABRA assessments): Cleaning and attendance, Quality, Inventory, Purchases, Maintenance, Owner. Pick a period
// and filters, review and edit the preview (summary, section notes, rows to leave out), then save a PDF or Excel.
// Owner reports never include pay, margins, cleaner names, management notes or internal review notes.
import { useEffect, useMemo, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { ArrowLeftIcon, ArrowRightIcon, ClockCounterClockwiseIcon, DownloadSimpleIcon, FilePdfIcon, ShareNetworkIcon, XIcon } from "@phosphor-icons/react";
import { SAVED_ASSESSMENTS } from "../kdabra/saved";

type Kind = "cleaning" | "quality" | "inventory" | "purchases" | "maintenance" | "owner";
const KINDS: [Kind, string, string][] = [
  ["cleaning", "Cleaning and attendance", "Scheduled and actual times, working time, punctuality and completed cleans."],
  ["quality", "Quality control", "Reviews, inspections, rooms to fix, corrections and photos."],
  ["inventory", "Inventory", "Stock, shortages, replenishment, counts and trends."],
  ["purchases", "Purchases", "Supply spending by home, product and receipt photos, deliveries."],
  ["maintenance", "Maintenance", "Reported concerns and KDABRA assessments."],
  ["owner", "Owner report", "A service summary for one home's owner. No pay or internal notes."],
];
type Row = (string | number | null)[];
type Pic = { bucket: string; path: string; caption: string };
type Section = { id: string; title: string; head: string[]; rows: Row[]; widths?: number[]; photos?: Pic[]; internal?: boolean };
type Report = { title: string; subtitle: string; summary: string; sections: Section[] };
type Opt = { id: string; name: string };
const LINE = "/clean/assets/line";
const TILES: Record<Kind, { tone: string; art: string }> = {
  cleaning: { tone: "cobalt", art: `${LINE}/attendance.webp` },
  quality: { tone: "aqua", art: `${LINE}/quality.webp` },
  inventory: { tone: "aqua-soft", art: `${LINE}/inventory.webp` },
  purchases: { tone: "slate-soft", art: `${LINE}/purchases-report.webp` },
  maintenance: { tone: "slate", art: `${LINE}/maintenance.webp` },
  owner: { tone: "navy", art: `${LINE}/owner.webp` },
};
type Recent = { kind: Kind; range: string; from: string; to: string; f: { home: string; cleaner: string; company: string }; title: string; subtitle: string; at: string };
// On phone cards the first column that is not a date becomes the card title.
const lead = (head: string[]) => (/^(date|reported)$/i.test(head[0] ?? "") && head.length > 1 ? 1 : 0);
const RECENT_KEY = "tot.reports.recent.v1";
function readRecent(): Recent[] { try { const v = JSON.parse(localStorage.getItem(RECENT_KEY) ?? "[]"); return Array.isArray(v) ? v.filter((r) => r && TILES[r.kind as Kind]).slice(0, 8) : []; } catch { return []; } }
const period = (from: string, to: string) => (from === to ? day(startOf(from)) : `${day(startOf(from))} to ${day(startOf(to))}`).toUpperCase();
// Headline numbers for the preview, counted from the report's own rows (no new calculations).
function highlights(kind: Kind, r: Report): [string | number, string][] {
  const n = (id: string) => r.sections.find((s) => s.id === id)?.rows.length ?? 0;
  const rows = (id: string) => r.sections.find((s) => s.id === id)?.rows ?? [];
  if (kind === "cleaning") { const c = rows("cleans"); return [[c.length, "Cleans"], [c.filter((x) => x[5]).length, "Finished"], [c.filter((x) => typeof x[7] === "number" && (x[7] as number) <= 15).length, "On time"], [n("people"), "Cleaners"]]; }
  if (kind === "quality") return [[n("reviews"), "Reviews"], [rows("reviews").filter((x) => x[4] === "Approved" || x[4] === "Passed").length, "Approved"], [n("fixes"), "Rooms to fix"], [r.sections.find((s) => s.id === "fixes")?.photos?.length ?? 0, "Photos"]];
  if (kind === "inventory") return [[n("stock"), "Items"], [rows("stock").filter((x) => x[5] === "Unknown").length, "Never counted"], [n("shortages"), "Shortages"], [rows("activity").filter((x) => x[3] === "Restocked").length, "Restocks"]];
  if (kind === "purchases") return [[r.summary.match(/^\$[\d,.]+/)?.[0] ?? "$0.00", "Spent"], [n("lines"), "Items"], [n("runs"), "Receipts"], [r.sections.find((s) => s.id === "runs")?.photos?.length ?? 0, "Photos"]];
  if (kind === "maintenance") return [[n("issues"), "Concerns"], [rows("issues").filter((x) => !String(x[6]).startsWith("Resolved")).length, "Open"], [n("assess"), "Assessments"]];
  return [[rows("cleans").filter((x) => String(x[3]).startsWith("Completed")).length, "Cleans done"], [n("inspections"), "Inspections"], [n("maintenance"), "Concerns"], [n("supplies"), "Supply events"]];
}


const day = (iso: string, tz = "America/Edmonton") => new Date(iso).toLocaleDateString("en-CA", { month: "short", day: "numeric", year: "numeric", timeZone: tz });
const tm = (iso: string | null, tz = "America/Edmonton") => (iso ? new Date(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: tz }) : "");
const money = (n: number) => n.toLocaleString("en-CA", { style: "currency", currency: "CAD" });
const nice = (s: string | null | undefined) => (s ? s.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase()) : "");
const mins = (a: string | null, b: string | null) => (a && b ? Math.max(0, Math.round((Date.parse(b) - Date.parse(a)) / 60000)) : null);
const hm = (m: number | null) => (m == null ? "" : `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, "0")}m`);
const local = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: "America/Edmonton" });
function preset(p: string): [string, string] {
  const now = new Date(); const today = local(now);
  const d = new Date(`${today}T12:00:00`);
  if (p === "today") return [today, today];
  if (p === "yesterday") { const y = local(new Date(d.getTime() - 86400000)); return [y, y]; }
  if (p === "week") { const dow = (d.getDay() + 6) % 7; return [local(new Date(d.getTime() - dow * 86400000)), today]; }
  if (p === "lastweek") { const dow = (d.getDay() + 6) % 7; const mon = d.getTime() - (dow + 7) * 86400000; return [local(new Date(mon)), local(new Date(mon + 6 * 86400000))]; }
  if (p === "month") return [`${today.slice(0, 7)}-01`, today];
  if (p === "lastmonth") { const first = new Date(d.getFullYear(), d.getMonth() - 1, 1, 12); const last = new Date(d.getFullYear(), d.getMonth(), 0, 12); return [local(first), local(last)]; }
  return [local(new Date(d.getTime() - 29 * 86400000)), today];
}
// Start and end of the chosen days in Calgary time, as exact moments.
function zoned(date: string, clock: string, tz = "America/Edmonton") {
  const guess = Date.parse(`${date}T${clock}Z`);
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" }).formatToParts(new Date(guess)).map((x) => [x.type, x.value]));
  const shown = Date.parse(`${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:${p.second}Z`);
  return new Date(guess - (shown - guess)).toISOString();
}
const startOf = (date: string) => zoned(date, "00:00:00");
const endOf = (date: string) => zoned(date, "23:59:59");

async function build(client: SupabaseClient, kind: Kind, from: string, to: string, f: { home: string; cleaner: string; company: string }, names: { homes: Opt[]; people: Opt[]; companies: Opt[] }): Promise<Report> {
  const a = startOf(from), b = endOf(to);
  const homeName = (id: string | null) => names.homes.find((h) => h.id === id)?.name ?? "";
  const scope = [f.home ? homeName(f.home) : "All homes", f.cleaner ? names.people.find((p) => p.id === f.cleaner)?.name : "", f.company ? names.companies.find((c) => c.id === f.company)?.name : ""].filter(Boolean).join(" · ");
  const period = from === to ? day(startOf(from)) : `${day(startOf(from))} to ${day(startOf(to))}`;
  const title = KINDS.find((k) => k[0] === kind)![1];
  const base = { title: kind === "owner" ? `Service report: ${homeName(f.home) || "All homes"}` : title, subtitle: `${period} · ${scope}` };

  const jobsQ = () => {
    let q = client.from("jobs").select("id,property_id,status,scheduled_start,scheduled_end,checked_in_at,checked_out_at,submitted_at,readiness,qc_note,qc_at,cleaner_id,company_id,external_source,properties(name,timezone),cleaner:profiles!jobs_cleaner_id_fkey(full_name),company:rs_contacts!jobs_company_id_fkey(full_name)")
      .neq("status", "cancelled").gte("scheduled_start", a).lte("scheduled_start", b).order("scheduled_start");
    if (f.home) q = q.eq("property_id", f.home);
    if (f.cleaner) q = q.eq("cleaner_id", f.cleaner);
    if (f.company) q = q.eq("company_id", f.company);
    return q;
  };
  type J = { id: string; property_id: string; status: string; scheduled_start: string; scheduled_end: string; checked_in_at: string | null; checked_out_at: string | null; submitted_at: string | null; readiness: string | null; qc_note: string | null; properties: { name: string; timezone: string } | null; cleaner: { full_name: string | null } | null; company: { full_name: string | null } | null };
  const reviewsQ = () => {
    let q = client.from("qc_reviews").select("id,kind,decision,cleaner_note,internal_note,created_at,job_id,property_id,cleaner_id,company_id,properties(name,timezone),cleaner:profiles!qc_reviews_cleaner_id_fkey(full_name),qc_review_rooms(title,result,note,job_section_id)")
      .eq("status", "done").gte("created_at", a).lte("created_at", b).order("created_at");
    if (f.home) q = q.eq("property_id", f.home);
    if (f.cleaner) q = q.eq("cleaner_id", f.cleaner);
    if (f.company) q = q.eq("company_id", f.company);
    return q;
  };
  type R = { id: string; kind: string; decision: string; cleaner_note: string | null; internal_note: string | null; created_at: string; job_id: string | null; property_id: string; properties: { name: string; timezone: string } | null; cleaner: { full_name: string | null } | null; qc_review_rooms: { title: string; result: string | null; note: string | null; job_section_id: string | null }[] };
  const D: Record<string, string> = { approved: "Approved", corrections: "Sent back", pass: "Passed", needs_work: "Needs work" };

  if (kind === "cleaning") {
    const jobs = ((await jobsQ()).data ?? []) as unknown as J[];
    const past = jobs.filter((j) => Date.parse(j.scheduled_start) <= Date.now());
    const started = past.filter((j) => j.checked_in_at);
    const lates = started.map((j) => Math.round((Date.parse(j.checked_in_at!) - Date.parse(j.scheduled_start)) / 60000));
    const worked = jobs.map((j) => mins(j.checked_in_at, j.checked_out_at)).filter((m): m is number => m != null);
    const done = jobs.filter((j) => j.submitted_at);
    const summary = jobs.length ? `${jobs.length} clean${jobs.length === 1 ? "" : "s"} scheduled; ${done.length} completed and submitted. ${started.length} of ${past.length} past cleans were started${lates.length ? `, ${lates.filter((m) => m <= 15).length} within 15 minutes of the planned start` : ""}. Total working time ${hm(worked.reduce((x, y) => x + y, 0))}${worked.length ? `, average ${hm(Math.round(worked.reduce((x, y) => x + y, 0) / worked.length))} per clean` : ""}.` : "No cleans were scheduled in this period.";
    const byCleaner = new Map<string, { n: number; done: number; m: number; onTime: number; started: number }>();
    for (const j of jobs) { const k = j.cleaner?.full_name ?? j.company?.full_name ?? "Not assigned"; const v = byCleaner.get(k) ?? { n: 0, done: 0, m: 0, onTime: 0, started: 0 }; v.n++; if (j.submitted_at) v.done++; v.m += mins(j.checked_in_at, j.checked_out_at) ?? 0; if (j.checked_in_at) { v.started++; if (Date.parse(j.checked_in_at) - Date.parse(j.scheduled_start) <= 15 * 60000) v.onTime++; } byCleaner.set(k, v); }
    return { ...base, summary, sections: [
      { id: "people", title: "By cleaner", head: ["Cleaner", "Cleans", "Completed", "On time", "Working time"], rows: [...byCleaner.entries()].map(([k, v]) => [k, v.n, v.done, v.started ? `${v.onTime} of ${v.started}` : "None started", hm(v.m)]) },
      { id: "cleans", title: "Cleans", head: ["Date", "Home", "Cleaner", "Planned", "Started", "Finished", "Working", "Late (min)", "Status"], widths: [16, 22, 18, 20, 12, 12, 12, 10, 18], rows: jobs.map((j) => { const tz = j.properties?.timezone; const late = j.checked_in_at ? Math.round((Date.parse(j.checked_in_at) - Date.parse(j.scheduled_start)) / 60000) : null; return [day(j.scheduled_start, tz), j.properties?.name ?? "", j.cleaner?.full_name ?? j.company?.full_name ?? "Not assigned", `${tm(j.scheduled_start, tz)} to ${tm(j.scheduled_end, tz)}`, tm(j.checked_in_at, tz) || "Not started", tm(j.checked_out_at, tz), hm(mins(j.checked_in_at, j.checked_out_at)), late, nice(j.status)]; }) },
    ] };
  }

  if (kind === "quality") {
    const reviews = ((await reviewsQ()).data ?? []) as unknown as R[];
    const cleans = reviews.filter((r) => r.kind === "clean"), insp = reviews.filter((r) => r.kind === "inspection");
    const fixes = reviews.flatMap((r) => r.qc_review_rooms.filter((x) => x.result === "fix").map((x) => ({ r, x })));
    const jobIds = [...new Set(reviews.filter((r) => r.job_id).map((r) => r.job_id!))];
    const fixSecs = fixes.map(({ x }) => x.job_section_id).filter(Boolean) as string[];
    const photos: Pic[] = [];
    if (fixSecs.length) {
      const { data } = await client.from("photos").select("storage_path,job_section_id,uploaded_at,job_id").in("job_section_id", fixSecs).order("uploaded_at");
      for (const p of (data ?? []) as { storage_path: string; job_section_id: string; uploaded_at: string; job_id: string }[]) {
        const fx = fixes.find(({ x }) => x.job_section_id === p.job_section_id)!;
        const after = p.uploaded_at > fx.r.created_at;
        photos.push({ bucket: "job-photos", path: p.storage_path, caption: `${fx.r.properties?.name ?? ""}, ${fx.x.title}: ${after ? "correction" : "original"} ${day(p.uploaded_at, fx.r.properties?.timezone)}` });
      }
    }
    const approved = cleans.filter((r) => r.decision === "approved").length;
    const summary = reviews.length ? `${cleans.length} clean review${cleans.length === 1 ? "" : "s"} (${approved} approved, ${cleans.length - approved} sent back) and ${insp.length} inspection${insp.length === 1 ? "" : "s"}. ${fixes.length} room${fixes.length === 1 ? "" : "s"} needed fixing across ${jobIds.length} clean${jobIds.length === 1 ? "" : "s"}.` : "No reviews or inspections were recorded in this period.";
    return { ...base, summary, sections: [
      { id: "reviews", title: "Reviews and inspections", head: ["Date", "Home", "Type", "Cleaner", "Result", "Rooms to fix", "Note to cleaner"], rows: reviews.map((r) => [day(r.created_at, r.properties?.timezone), r.properties?.name ?? "", r.kind === "clean" ? "Clean review" : "Inspection", r.cleaner?.full_name ?? "", D[r.decision] ?? r.decision, r.qc_review_rooms.filter((x) => x.result === "fix").map((x) => x.title).join(", "), r.cleaner_note ?? ""]) },
      { id: "fixes", title: "Deficiencies and corrections", head: ["Date", "Home", "Room", "What to fix"], rows: fixes.map(({ r, x }) => [day(r.created_at, r.properties?.timezone), r.properties?.name ?? "", x.title, x.note ?? ""]), photos: photos.slice(0, 24) },
      { id: "internal", title: "Management notes (internal)", internal: true, head: ["Date", "Home", "Note"], rows: reviews.filter((r) => r.internal_note).map((r) => [day(r.created_at, r.properties?.timezone), r.properties?.name ?? "", r.internal_note]) },
    ] };
  }

  if (kind === "inventory") {
    let iq = client.from("supply_items").select("id,property_id,name,par,reorder_at,category,unit,archived_at").is("archived_at", null).order("position");
    let eq = client.from("supply_events").select("supply_item_id,property_id,item_name,kind,quantity,expected,note,created_at,audit_id").order("created_at", { ascending: false }).limit(3000);
    let sq = client.from("issues").select("property_id,supply_item_id,notes,status,created_at,resolved_at").not("supply_item_id", "is", null).gte("created_at", a).lte("created_at", b);
    let aq = client.from("inventory_audits").select("id,property_id,created_at,note,status").gte("created_at", a).lte("created_at", b);
    if (f.home) { iq = iq.eq("property_id", f.home); eq = eq.eq("property_id", f.home); sq = sq.eq("property_id", f.home); aq = aq.eq("property_id", f.home); }
    const [it, ev, sh, au, legacy] = await Promise.all([iq, eq, sq, aq, client.from("supply_counts").select("supply_item_id,count,counted_at").order("counted_at", { ascending: false }).limit(3000)]);
    type E = { supply_item_id: string | null; property_id: string; item_name: string; kind: string; quantity: number | null; expected: number | null; note: string | null; created_at: string; audit_id: string | null };
    const items = (it.data ?? []) as { id: string; property_id: string; name: string; par: number | null; reorder_at: number | null; category: string; unit: string | null }[];
    const events = (ev.data ?? []) as E[];
    const old = (legacy.data ?? []) as { supply_item_id: string; count: number; counted_at: string }[];
    const last = (id: string) => { const e = events.find((x) => x.supply_item_id === id && (x.kind === "count" || x.kind === "adjust") && x.quantity != null); const o = old.find((x) => x.supply_item_id === id); if (e && (!o || e.created_at > o.counted_at)) return { q: e.quantity, at: e.created_at }; return o ? { q: o.count, at: o.counted_at } : { q: null, at: null }; };
    const inRange = events.filter((e) => e.created_at >= a && e.created_at <= b);
    const shortages = (sh.data ?? []) as { property_id: string; supply_item_id: string; notes: string | null; status: string; created_at: string; resolved_at: string | null }[];
    const audits = (au.data ?? []) as { id: string; property_id: string; created_at: string; note: string | null }[];
    const restocks = inRange.filter((e) => e.kind === "restock");
    const byItem = new Map<string, { restock: number; short: number }>();
    for (const e of restocks) { const v = byItem.get(e.item_name) ?? { restock: 0, short: 0 }; v.restock++; byItem.set(e.item_name, v); }
    for (const s of shortages) { const n = items.find((i) => i.id === s.supply_item_id)?.name ?? "Item"; const v = byItem.get(n) ?? { restock: 0, short: 0 }; v.short++; byItem.set(n, v); }
    const unknown = items.filter((i) => last(i.id).q == null).length;
    const summary = `${items.length} items tracked${f.home ? "" : " across all homes"}; ${unknown} have never been counted (shown as unknown, not zero). In this period: ${restocks.length} restock${restocks.length === 1 ? "" : "s"}, ${shortages.length} shortage${shortages.length === 1 ? "" : "s"} reported (${shortages.filter((s) => s.status !== "resolved").length} still open) and ${audits.length} count${audits.length === 1 ? "" : "s"}.`;
    return { ...base, summary, sections: [
      { id: "stock", title: "Stock now", head: ["Home", "Item", "Kind", "Expected", "Reorder at", "Last count", "Counted"], rows: items.map((i) => { const l = last(i.id); return [homeName(i.property_id), i.name, i.category === "asset" ? "Asset" : "Consumable", i.par, i.reorder_at, l.q == null ? "Unknown" : l.q, l.at ? day(l.at) : ""]; }) },
      { id: "shortages", title: "Shortages", head: ["Reported", "Home", "Item", "Note", "Status", "Resolved"], rows: shortages.map((s) => [day(s.created_at), homeName(s.property_id), items.find((i) => i.id === s.supply_item_id)?.name ?? "", s.notes ?? "", nice(s.status), s.resolved_at ? day(s.resolved_at) : ""]) },
      { id: "trend", title: "Trends by item", head: ["Item", "Restocks", "Shortages"], rows: [...byItem.entries()].sort((x, y) => y[1].short - x[1].short || y[1].restock - x[1].restock).map(([n, v]) => [n, v.restock, v.short]) },
      { id: "counts", title: "Counts", head: ["Date", "Home", "Item", "Counted", "Expected", "Difference"], rows: audits.flatMap((au) => events.filter((e) => e.audit_id === au.id).map((e) => [day(au.created_at), homeName(au.property_id), e.item_name, e.quantity ?? "Unknown", e.expected, e.quantity != null && e.expected != null ? e.quantity - e.expected : ""])) },
      { id: "activity", title: "Replenishment log", head: ["Date", "Home", "Item", "What", "Quantity"], rows: inRange.map((e) => [day(e.created_at), homeName(e.property_id), e.item_name, e.kind === "restock" ? "Restocked" : e.kind === "delivered" ? "Delivered" : e.note ?? nice(e.kind), e.quantity ?? (e.kind === "restock" ? "" : "Unknown")]) },
    ] };
  }

  if (kind === "purchases") {
    let lq = client.from("supply_run_lines").select("name,quantity,unit_price,photo_path,delivered_qty,delivered_at,property_id,created_at,run_id,supply_runs(store,receipt_photo_path,created_at)").gte("created_at", a).lte("created_at", b).order("created_at");
    if (f.home) lq = lq.eq("property_id", f.home);
    let rq = client.from("supply_runs").select("id,amount,store,note,item_photo_path,receipt_photo_path,property_id,created_at,cleaner_id,job_id").gte("created_at", a).lte("created_at", b).order("created_at");
    if (f.home) rq = rq.eq("property_id", f.home);
    if (f.cleaner) rq = rq.eq("cleaner_id", f.cleaner);
    const [l, r] = await Promise.all([lq, rq]);
    type L = { name: string; quantity: number; unit_price: number | null; photo_path: string | null; delivered_qty: number | null; delivered_at: string | null; property_id: string | null; created_at: string; run_id: string; supply_runs: { store: string | null; receipt_photo_path: string | null } | null };
    const lines = (l.data ?? []) as unknown as L[];
    const runs = ((r.data ?? []) as { id: string; amount: number; store: string | null; note: string | null; item_photo_path: string | null; receipt_photo_path: string | null; property_id: string | null; created_at: string }[]).filter((x) => !lines.some((y) => y.run_id === x.id));
    const byHome = new Map<string, number>();
    for (const x of lines) byHome.set(homeName(x.property_id) || "No home", (byHome.get(homeName(x.property_id) || "No home") ?? 0) + (x.unit_price ?? 0) * x.quantity);
    for (const x of runs) byHome.set(homeName(x.property_id) || "No home", (byHome.get(homeName(x.property_id) || "No home") ?? 0) + Number(x.amount));
    const total = [...byHome.values()].reduce((x, y) => x + y, 0);
    const photos: Pic[] = [
      ...lines.filter((x) => x.photo_path).map((x) => ({ bucket: "inventory", path: x.photo_path!, caption: `${x.name}, ${homeName(x.property_id)}` })),
      ...[...new Set(lines.map((x) => x.supply_runs?.receipt_photo_path).filter(Boolean) as string[])].map((p) => ({ bucket: "inventory", path: p, caption: "Receipt" })),
      ...runs.flatMap((x) => [x.item_photo_path && { bucket: "receipts", path: x.item_photo_path, caption: `Items, ${homeName(x.property_id)}` }, x.receipt_photo_path && { bucket: "receipts", path: x.receipt_photo_path, caption: `Receipt, ${homeName(x.property_id)}` }].filter(Boolean) as Pic[]),
    ];
    const summary = lines.length || runs.length ? `${money(total)} spent on supplies (${lines.length} item line${lines.length === 1 ? "" : "s"}${runs.length ? ` and ${runs.length} receipt${runs.length === 1 ? "" : "s"} from cleans` : ""}). ${lines.filter((x) => x.delivered_at).length} of ${lines.length} lines are marked delivered.` : "No purchases were recorded in this period.";
    return { ...base, summary, sections: [
      { id: "byhome", title: "Spending by home", head: ["Home", "Spent"], rows: [...byHome.entries()].map(([k, v]) => [k, money(v)]) },
      { id: "lines", title: "Items bought", head: ["Date", "Store", "Home", "Item", "Quantity", "Price each", "Total", "Delivered"], rows: lines.map((x) => [day(x.created_at), x.supply_runs?.store ?? "", homeName(x.property_id), x.name, x.quantity, x.unit_price != null ? money(x.unit_price) : "", x.unit_price != null ? money(x.unit_price * x.quantity) : "", x.delivered_at ? `${x.delivered_qty} on ${day(x.delivered_at)}` : "Not yet"]) },
      { id: "runs", title: "Receipts from cleans", head: ["Date", "Store", "Home", "Amount", "Note"], rows: runs.map((x) => [day(x.created_at), x.store ?? "", homeName(x.property_id), money(Number(x.amount)), x.note ?? ""]), photos: photos.slice(0, 24) },
    ] };
  }

  if (kind === "maintenance") {
    let iq = client.from("issues").select("category,urgency,notes,status,created_at,resolved_at,property_id,section_label,supply_item_id").is("supply_item_id", null).gte("created_at", a).lte("created_at", b).order("created_at");
    if (f.home) iq = iq.eq("property_id", f.home);
    let oq = client.from("rs_observations").select("id,created_at,data").eq("kind", "assessment").is("property_id", null).not("data->tot", "is", null).or(SAVED_ASSESSMENTS).gte("created_at", a).lte("created_at", b).order("created_at");
    if (f.home) oq = oq.eq("data->tot->>property_id", f.home);
    const [i, o] = await Promise.all([iq, oq]);
    const issues = (i.data ?? []) as { category: string; urgency: string; notes: string | null; status: string; created_at: string; resolved_at: string | null; property_id: string; section_label: string | null }[];
    type O = { id: string; created_at: string; data: { condition?: string; urgency?: string; system?: string; trade?: string; next_step?: string; cost?: { low?: number; high?: number } ; tot?: { property_id?: string; room?: string | null } } };
    const obs = (o.data ?? []) as O[];
    const summary = issues.length || obs.length ? `${issues.length} concern${issues.length === 1 ? "" : "s"} reported (${issues.filter((x) => x.status !== "resolved").length} still open) and ${obs.length} KDABRA assessment${obs.length === 1 ? "" : "s"}. KDABRA assessments are estimates from photos, not inspections by a licensed trade.` : "No maintenance concerns or assessments were recorded in this period.";
    return { ...base, summary, sections: [
      { id: "issues", title: "Reported concerns", head: ["Reported", "Home", "Kind", "Where", "Urgency", "Note", "Status"], rows: issues.map((x) => [day(x.created_at), homeName(x.property_id), nice(x.category), x.section_label ?? "", nice(x.urgency), x.notes ?? "", x.status === "resolved" ? `Resolved ${x.resolved_at ? day(x.resolved_at) : ""}` : nice(x.status)]) },
      { id: "assess", title: "KDABRA assessments", head: ["Date", "Home", "Room", "Finding", "System", "Urgency", "Next step"], rows: obs.map((x) => [day(x.created_at), homeName(x.data.tot?.property_id ?? null), x.data.tot?.room ?? "", x.data.condition ?? "", x.data.system ?? "", x.data.urgency ?? "", x.data.next_step ?? x.data.trade ?? ""]) },
    ] };
  }

  // Owner report: one home (or all), the service delivered. Nothing internal.
  const jobs = ((await jobsQ()).data ?? []) as unknown as J[];
  const reviews = ((await reviewsQ()).data ?? []) as unknown as R[];
  let iq = client.from("issues").select("category,urgency,notes,status,created_at,resolved_at,property_id,supply_item_id").gte("created_at", a).lte("created_at", b).order("created_at");
  let ev = client.from("supply_events").select("item_name,kind,property_id,created_at").eq("kind", "restock").gte("created_at", a).lte("created_at", b);
  let lq = client.from("supply_run_lines").select("name,quantity,unit_price,property_id,created_at").gte("created_at", a).lte("created_at", b);
  if (f.home) { iq = iq.eq("property_id", f.home); ev = ev.eq("property_id", f.home); lq = lq.eq("property_id", f.home); }
  const [is, es, ls] = await Promise.all([iq, ev, lq]);
  const issues = (is.data ?? []) as { category: string; urgency: string; notes: string | null; status: string; created_at: string; resolved_at: string | null; property_id: string; supply_item_id: string | null }[];
  const restocks = (es.data ?? []) as { item_name: string; property_id: string; created_at: string }[];
  const lines = (ls.data ?? []) as { name: string; quantity: number; unit_price: number | null; property_id: string; created_at: string }[];
  const done = jobs.filter((j) => j.submitted_at);
  const approved = jobs.filter((j) => j.status === "approved").length;
  const spend = lines.reduce((n, x) => n + (x.unit_price ?? 0) * x.quantity, 0);
  const jobIds = done.map((j) => j.id);
  const photos: Pic[] = [];
  if (jobIds.length) {
    const { data } = await client.from("photos").select("storage_path,job_id,job_section_id,uploaded_at,job_sections(title)").in("job_id", jobIds).is("issue_id", null).order("uploaded_at", { ascending: false }).limit(60);
    // Owners see the latest photo of each room in each clean (a corrected photo replaces the original there).
    const seen = new Set<string>();
    for (const p of (data ?? []) as unknown as { storage_path: string; job_id: string; job_section_id: string | null; uploaded_at: string; job_sections: { title: string } | null }[]) {
      const key = `${p.job_id}|${p.job_section_id ?? p.storage_path}`;
      if (seen.has(key) || photos.length >= 12) continue;
      seen.add(key);
      const j = jobs.find((x) => x.id === p.job_id);
      photos.push({ bucket: "job-photos", path: p.storage_path, caption: `${j?.properties?.name ?? ""}${p.job_sections?.title ? `, ${p.job_sections.title}` : ""}, ${day(p.uploaded_at, j?.properties?.timezone)}` });
    }
  }
  const summary = `${done.length} clean${done.length === 1 ? "" : "s"} completed in this period${approved ? `, ${approved} checked and approved by our team` : ""}. ${reviews.filter((r) => r.kind === "inspection").length ? `${reviews.filter((r) => r.kind === "inspection").length} inspection${reviews.filter((r) => r.kind === "inspection").length === 1 ? "" : "s"} carried out. ` : ""}${issues.filter((x) => !x.supply_item_id).length} maintenance concern${issues.filter((x) => !x.supply_item_id).length === 1 ? "" : "s"} noted. Supplies restocked ${restocks.length} time${restocks.length === 1 ? "" : "s"}${spend ? `; ${money(spend)} of supplies bought for the home` : ""}.`;
  return { ...base, summary, sections: [
    { id: "cleans", title: "Cleans", head: ["Date", "Home", "Time", "Result"], rows: jobs.map((j) => { const tz = j.properties?.timezone; return [day(j.scheduled_start, tz), j.properties?.name ?? "", `${tm(j.checked_in_at ?? j.scheduled_start, tz)} to ${tm(j.checked_out_at ?? j.scheduled_end, tz)}`, j.status === "approved" ? "Completed and approved" : j.submitted_at ? "Completed" : Date.parse(j.scheduled_start) > Date.now() ? "Scheduled" : j.checked_in_at ? "In progress" : "Not completed"]; }), photos: photos },
    { id: "inspections", title: "Inspections", head: ["Date", "Home", "Result"], rows: reviews.filter((r) => r.kind === "inspection").map((r) => [day(r.created_at, r.properties?.timezone), r.properties?.name ?? "", D[r.decision] ?? ""]) },
    { id: "maintenance", title: "Maintenance and repairs", head: ["Reported", "Home", "Concern", "Note", "Status"], rows: issues.filter((x) => !x.supply_item_id).map((x) => [day(x.created_at), homeName(x.property_id), nice(x.category), x.notes ?? "", x.status === "resolved" ? "Resolved" : "Open"]) },
    { id: "supplies", title: "Supplies", head: ["Date", "Home", "Item", "What"], rows: [...restocks.map((x) => [day(x.created_at), homeName(x.property_id), x.item_name, "Restocked"] as Row), ...issues.filter((x) => x.supply_item_id).map((x) => [day(x.created_at), homeName(x.property_id), x.notes ?? "", x.status === "resolved" ? "Shortage resolved" : "Shortage reported"] as Row), ...lines.map((x) => [day(x.created_at), homeName(x.property_id), `${x.quantity} x ${x.name}`, x.unit_price != null ? `Bought, ${money(x.unit_price * x.quantity)}` : "Bought"] as Row)] },
  ] };
}

async function toDataUrl(client: SupabaseClient, p: Pic) {
  const { data } = await client.storage.from(p.bucket).createSignedUrl(p.path, 600);
  if (!data?.signedUrl) return null;
  const blob = await fetch(data.signedUrl).then((r) => (r.ok ? r.blob() : null)).catch(() => null);
  if (!blob) return null;
  const bmp = await createImageBitmap(blob).catch(() => null);
  if (!bmp) return null;
  const scale = Math.min(1, 900 / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas"); c.width = Math.round(bmp.width * scale); c.height = Math.round(bmp.height * scale);
  c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
  return { url: c.toDataURL("image/jpeg", 0.8), w: c.width, h: c.height };
}

async function makePdf(client: SupabaseClient, r: Report, sections: Section[], notes: Record<string, string>) {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "mm", format: "letter" });
  const W = 216, M = 14, CW = W - 2 * M, H = 279;
  let y = 0;
  const header = () => { doc.setFillColor(17, 21, 27); doc.rect(0, 0, W, 16, "F"); doc.setTextColor(255); doc.setFont("helvetica", "bold"); doc.setFontSize(12); doc.text("TENouttaTEN", M, 10.5); doc.setFont("helvetica", "normal"); doc.setFontSize(9); doc.text(r.title, W - M, 10.5, { align: "right" }); doc.setTextColor(17, 21, 27); y = 24; };
  const need = (h: number) => { if (y + h > H - 14) { doc.addPage(); header(); } };
  header();
  doc.setFont("helvetica", "bold"); doc.setFontSize(18); doc.text(doc.splitTextToSize(r.title, CW), M, y + 4); y += 11;
  doc.setFont("helvetica", "normal"); doc.setFontSize(10); doc.setTextColor(90); doc.text(r.subtitle, M, y); y += 8; doc.setTextColor(17, 21, 27);
  doc.setFontSize(10.5); for (const line of doc.splitTextToSize(r.summary, CW)) { need(6); doc.text(line, M, y); y += 5.2; } y += 4;
  for (const s of sections) {
    need(18);
    doc.setFont("helvetica", "bold"); doc.setFontSize(13); doc.text(s.title, M, y); y += 6; doc.setFont("helvetica", "normal");
    if (notes[s.id]) { doc.setFontSize(10); for (const line of doc.splitTextToSize(notes[s.id], CW)) { need(6); doc.text(line, M, y); y += 5; } y += 2; }
    if (s.rows.length) {
      const total = (s.widths ?? s.head.map(() => 1)).reduce((x, y2) => x + y2, 0);
      const cols = (s.widths ?? s.head.map(() => 1)).map((w) => (w / total) * CW);
      const drawRow = (cells: string[], bold: boolean) => {
        doc.setFont("helvetica", bold ? "bold" : "normal"); doc.setFontSize(8.5);
        const wrapped = cells.map((c, i) => doc.splitTextToSize(c, cols[i] - 2) as string[]);
        const h = Math.max(...wrapped.map((w) => w.length)) * 3.8 + 2.4;
        need(h + 1);
        if (bold) { doc.setFillColor(238, 242, 248); doc.rect(M, y - 3.4, CW, h, "F"); }
        let x = M; wrapped.forEach((w, i) => { doc.text(w, x + 1, y); x += cols[i]; });
        y += h; doc.setDrawColor(225, 230, 238); doc.line(M, y - 3.2, M + CW, y - 3.2);
      };
      drawRow(s.head, true);
      for (const row of s.rows) drawRow(row.map((c) => (c == null ? "" : String(c))), false);
    } else { doc.setFontSize(10); doc.setTextColor(110); need(6); doc.text("Nothing recorded in this period.", M, y); doc.setTextColor(17, 21, 27); y += 6; }
    if (s.photos?.length) {
      y += 2; const cw = (CW - 6) / 3; let col = 0;
      for (const p of s.photos) {
        const img = await toDataUrl(client, p); if (!img) continue;
        const ih = Math.min(cw * (img.h / img.w), 60);
        if (col === 0) need(ih + 9);
        doc.addImage(img.url, "JPEG", M + col * (cw + 3), y, cw, ih);
        doc.setFontSize(7.5); doc.setTextColor(90); doc.text(doc.splitTextToSize(p.caption, cw), M + col * (cw + 3), y + ih + 3.4); doc.setTextColor(17, 21, 27);
        col++; if (col === 3) { col = 0; y += ih + 10; }
      }
      if (col) y += 64;
    }
    y += 5;
  }
  const pages = doc.getNumberOfPages();
  for (let i = 1; i <= pages; i++) { doc.setPage(i); doc.setFontSize(8); doc.setTextColor(120); doc.text(`Prepared ${new Date().toLocaleDateString("en-CA")} from TENouttaTEN records · Page ${i} of ${pages}`, M, H - 7); }
  return doc.output("blob");
}

export function ReportsHub({ client }: { client: SupabaseClient }) {
  const qs = new URLSearchParams(window.location.search);
  const [kind, setKind] = useState<Kind>((qs.get("type") as Kind) || "cleaning");
  const [range, setRange] = useState(qs.get("from") ? "custom" : "month");
  const [[from, to], setDates] = useState<[string, string]>(qs.get("from") && qs.get("to") ? [qs.get("from")!, qs.get("to")!] : preset("month"));
  const [f, setF] = useState({ home: qs.get("home") ?? "", cleaner: qs.get("cleaner") ?? "", company: qs.get("company") ?? "" });
  const [names, setNames] = useState<{ homes: Opt[]; people: Opt[]; companies: Opt[] }>({ homes: [], people: [], companies: [] });
  const [report, setReport] = useState<Report | null>(null);
  const [summary, setSummary] = useState("");
  const [off, setOff] = useState<Record<string, boolean>>({});
  const [dropped, setDropped] = useState<Record<string, number[]>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [photosOn, setPhotosOn] = useState(true);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [step, setStep] = useState<0 | 1 | 2 | 3>(qs.get("type") ? 1 : 0);
  const [recent, setRecent] = useState<Recent[]>(readRecent);
  useEffect(() => {
    void Promise.all([
      client.from("properties").select("id,name").order("name"),
      client.from("profiles").select("id,full_name").eq("role", "cleaner").eq("tot_open", false).order("full_name"),
      client.from("rs_contacts").select("id,full_name").eq("cleaning_company", true).order("full_name"),
    ]).then(([h, p, c]) => setNames({ homes: ((h.data ?? []) as { id: string; name: string }[]).map((x) => ({ id: x.id, name: x.name })), people: ((p.data ?? []) as { id: string; full_name: string | null }[]).map((x) => ({ id: x.id, name: x.full_name ?? "Cleaner" })), companies: ((c.data ?? []) as { id: string; full_name: string | null }[]).map((x) => ({ id: x.id, name: x.full_name ?? "Company" })) }));
  }, [client]);
  useEffect(() => { if (range !== "custom") setDates(preset(range)); }, [range]);
  const owner = kind === "owner";
  useEffect(() => {
    if (!names.homes.length || step === 0) return;
    let live = true; setBusy("Building the report…"); setError("");
    void build(client, kind, from, to, owner ? { ...f, cleaner: "", company: "" } : f, names).then((r) => {
      if (!live) return;
      // Internal sections never go to an owner.
      setReport(r); setSummary(r.summary); setOff(Object.fromEntries(r.sections.filter((s) => s.internal).map((s) => [s.id, true]))); setDropped({}); setNotes({}); setBusy("");
    }).catch((e: Error) => { if (live) { setError(e.message); setBusy(""); } });
    return () => { live = false; };
  }, [client, kind, from, to, f, names, owner, step === 0]);
  const sections = useMemo(() => (report?.sections ?? []).filter((s) => !off[s.id] && !(owner && s.internal)).map((s) => ({ ...s, rows: s.rows.filter((_, i) => !(dropped[s.id] ?? []).includes(i)), photos: photosOn ? s.photos : undefined })), [report, off, dropped, photosOn, owner]);
  const remember = () => {
    if (!report) return;
    const entry: Recent = { kind, range, from, to, f, title: report.title, subtitle: report.subtitle, at: new Date().toISOString() };
    const next = [entry, ...recent.filter((r) => !(r.kind === kind && r.from === from && r.to === to && JSON.stringify(r.f) === JSON.stringify(f)))].slice(0, 8);
    setRecent(next); try { localStorage.setItem(RECENT_KEY, JSON.stringify(next)); } catch { /* private mode */ }
  };
  const open = (k: Kind) => { setKind(k); setStep(1); window.scrollTo({ top: 0 }); };
  const reopen = (r: Recent) => { setKind(r.kind); setRange(r.range); setDates([r.from, r.to]); setF(r.f); setStep(2); window.scrollTo({ top: 0 }); };
  const go = (n: 0 | 1 | 2 | 3) => { setStep(n); window.scrollTo({ top: 0 }); };
  const tile = TILES[kind];
  const file = (ext: string) => `${report?.title ?? "Report"} ${from}${from === to ? "" : ` to ${to}`}.${ext}`.replace(/[^\p{L}\p{N} ._-]/gu, "");
  const save = async (share: boolean) => {
    if (!report) return;
    remember();
    setBusy("Making the PDF…"); setError("");
    try {
      const blob = await makePdf(client, { ...report, summary }, sections, notes);
      const pdf = new File([blob], file("pdf"), { type: "application/pdf" });
      if (share && navigator.canShare?.({ files: [pdf] })) await navigator.share({ files: [pdf], title: report.title });
      else { const a = document.createElement("a"); a.href = URL.createObjectURL(pdf); a.download = pdf.name; a.click(); }
    } catch (e) { if ((e as Error).name !== "AbortError") setError((e as Error).message || "The PDF could not be made."); } finally { setBusy(""); }
  };
  const excel = async () => {
    if (!report) return;
    remember();
    const { default: write } = await import("write-excel-file/browser");
    const H = (x: string[]) => x.map((value) => ({ value, fontWeight: "bold" as const }));
    const sheets = [{ sheet: "Summary", data: [H([report.title]), [{ value: report.subtitle }], [], [{ value: summary }]] },
      ...sections.map((s) => ({ sheet: s.title.slice(0, 31).replace(/[\\/?*[\]:]/g, " "), data: [H(s.head), ...s.rows.map((r) => r.map((c) => ({ value: c ?? "" })))] }))];
    await write(sheets as never).toFile(file("xlsx"));
  };
  return (
    <div className="rc">
      {step === 0 ? <>
        <div className="tot-pagehead"><div><p className="eyebrow">REPORT CENTRE</p><h1>Reports</h1><p className="section-description">Built only from what was recorded. Choose a report, set the period, review it, then save or share.</p></div></div>
        <div className="rc-tiles">{KINDS.map(([k, label, hint]) => (
          <button key={k} type="button" className={`rc-tile tone-${TILES[k].tone}`} onClick={() => open(k)}>
            <span className="rc-tile-art" style={{ ["--art" as string]: `url(${TILES[k].art})` }} aria-hidden="true" />
            <span className="rc-tile-text"><strong>{label}</strong><small>{hint}</small></span>
          </button>
        ))}</div>
        <section className="rc-recent">
          <h2><ClockCounterClockwiseIcon size={20} weight="duotone" />Recent reports</h2>
          {recent.length ? <ul>{recent.map((r, i) => (
            <li key={i}><button type="button" onClick={() => reopen(r)}>
              <span className={`rc-dot tone-${TILES[r.kind].tone}`} aria-hidden="true" />
              <span className="rc-recent-text"><strong>{r.title}</strong><small>{r.subtitle}</small></span>
              <small className="rc-when">{day(r.at)}</small>
            </button></li>
          ))}</ul> : <p className="section-description">Reports you save or share appear here on this device, ready to open again with the same filters.</p>}
        </section>
      </> : <>
        <div className="rc-top">
          <button type="button" className="text-button rc-back" onClick={() => go(step === 1 ? 0 : (step - 1) as 0 | 1 | 2)}><ArrowLeftIcon size={18} />{step === 1 ? "Report Centre" : "Back"}</button>
          <div className={`rc-head tone-${tile.tone}`}>
            <span className="rc-head-art" style={{ ["--art" as string]: `url(${tile.art})` }} aria-hidden="true" />
            <div><p className="eyebrow">{owner ? "FOR THE OWNER" : "INTERNAL REPORT"}</p><h1>{KINDS.find((k) => k[0] === kind)![1]}</h1></div>
          </div>
          <ol className="rc-steps">{["Report", "Filters", "Review and edit", "Save or share"].map((label, i) => (
            <li key={label} className={i === step ? "now" : i < step ? "done" : ""}><button type="button" disabled={i > step && !report} onClick={() => go(i as 0 | 1 | 2 | 3)}><span>{i + 1}</span>{label}</button></li>
          ))}</ol>
        </div>
        {error && <p className="practice-error" role="alert">{error}</p>}

        {step === 1 && <section className="section-preview flow-section rc-card">
          <h2>Period</h2>
          <div className="rc-chips">{[["today", "Today"], ["week", "This week"], ["lastweek", "Last week"], ["month", "This month"], ["lastmonth", "Last month"], ["custom", "Custom"]].map(([k, l]) => <button key={k} type="button" className={range === k ? "on" : ""} onClick={() => setRange(k)}>{l}</button>)}</div>
          {range === "custom" && <div className="rc-dates"><label>From<input type="date" value={from} onChange={(e) => setDates([e.target.value, to])} /></label><label>To<input type="date" value={to} onChange={(e) => setDates([from, e.target.value])} /></label></div>}
          <h2>{owner ? "Home" : "Who and where"}</h2>
          <div className="rc-filters">
            <label>Home<select value={f.home} onChange={(e) => setF({ ...f, home: e.target.value })}><option value="">{owner ? "Whole portfolio" : "All homes"}</option>{names.homes.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}</select></label>
            {!owner && <label>Cleaner<select value={f.cleaner} onChange={(e) => setF({ ...f, cleaner: e.target.value })}><option value="">All cleaners</option>{names.people.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}</select></label>}
            {!owner && names.companies.length > 0 && <label>Company<select value={f.company} onChange={(e) => setF({ ...f, company: e.target.value })}><option value="">All companies</option>{names.companies.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}</select></label>}
          </div>
          {owner && <p className="section-description">Owner reports leave out cleaner pay, margins, cleaner names, management notes and internal review notes.</p>}
          <button type="button" className="primary-button rc-next" onClick={() => go(2)}>Review the report<ArrowRightIcon size={18} /></button>
        </section>}

        {step >= 2 && busy && <p className="room-save-state">{busy}</p>}

        {step === 2 && report && <>
          <section className="section-preview flow-section rc-card">
            <p className="eyebrow">{period(from, to)}</p>
            <h2 className="rc-title">{report.title}</h2>
            <p className="section-description">{report.subtitle}</p>
            <div className="rc-stats">{highlights(kind, report).map(([n, l]) => <div key={l}><b>{n}</b><span>{l}</span></div>)}</div>
            <label className="tot-field rc-summary">Summary (edit freely)<textarea rows={5} value={summary} onChange={(e) => setSummary(e.target.value)} /></label>
            {report.sections.some((s) => s.photos?.length) && <label className="team-check"><input type="checkbox" checked={photosOn} onChange={(e) => setPhotosOn(e.target.checked)} />Include photos</label>}
          </section>
          {report.sections.filter((s) => !(owner && s.internal)).map((s) => (
            <section key={s.id} className={`section-preview flow-section rc-card rc-sec${off[s.id] ? " off" : ""}`}>
              <div className="rc-sec-head"><label className="team-check"><input type="checkbox" checked={!off[s.id]} onChange={(e) => setOff({ ...off, [s.id]: !e.target.checked })} /><strong>{s.title}</strong></label><small>{s.rows.length - (dropped[s.id]?.length ?? 0)} {s.rows.length - (dropped[s.id]?.length ?? 0) === 1 ? "row" : "rows"}{s.photos?.length ? ` · ${s.photos.length} photos` : ""}{s.internal ? " · internal only" : ""}</small></div>
              {!off[s.id] && <>
                <textarea className="rep-note" rows={2} placeholder="Add a note for this section (optional)" value={notes[s.id] ?? ""} onChange={(e) => setNotes({ ...notes, [s.id]: e.target.value })} />
                {s.photos?.length && photosOn ? <Photos client={client} pics={s.photos} /> : null}
                {s.rows.length ? <>
                  <div className="rc-table" role="region" aria-label={`${s.title} table`} tabIndex={0}><table><thead><tr>{s.head.map((h) => <th key={h}>{h}</th>)}<th aria-label="Leave out" /></tr></thead><tbody>{s.rows.map((row, i) => (dropped[s.id] ?? []).includes(i) ? null : (
                    <tr key={i}>{row.map((c, k) => <td key={k}>{c ?? ""}</td>)}<td><button type="button" className="rep-x" aria-label="Leave this row out" onClick={() => setDropped({ ...dropped, [s.id]: [...(dropped[s.id] ?? []), i] })}><XIcon size={14} /></button></td></tr>
                  ))}</tbody></table></div>
                  <ul className="rc-cards">{s.rows.map((row, i) => (dropped[s.id] ?? []).includes(i) ? null : (
                    <li key={i}>
                      <div className="rc-card-top"><strong>{String(row[lead(s.head)] ?? "")}</strong><button type="button" className="rep-x" aria-label="Leave this row out" onClick={() => setDropped({ ...dropped, [s.id]: [...(dropped[s.id] ?? []), i] })}><XIcon size={14} /></button></div>
                      <dl>{row.map((c, k) => k === lead(s.head) || c == null || c === "" ? null : <div key={k}><dt>{s.head[k]}</dt><dd>{c}</dd></div>)}</dl>
                    </li>
                  ))}</ul>
                </> : <p className="section-description">Nothing recorded in this period.</p>}
                {(dropped[s.id]?.length ?? 0) > 0 && <button type="button" className="text-button" onClick={() => setDropped({ ...dropped, [s.id]: [] })}>Put back {dropped[s.id].length} row{dropped[s.id].length === 1 ? "" : "s"}</button>}
              </>}
            </section>
          ))}
          <div className="rc-bar"><button type="button" className="primary-button rc-next" onClick={() => go(3)}>Continue to save or share<ArrowRightIcon size={18} /></button></div>
        </>}

        {step === 3 && report && <section className="section-preview flow-section rc-card rc-export">
          <h2 className="rc-title">{report.title}</h2>
          <p className="section-description">{report.subtitle}</p>
          <p className="rc-export-meta">{sections.length} section{sections.length === 1 ? "" : "s"} · {sections.reduce((n, s) => n + s.rows.length, 0)} rows{photosOn && sections.some((s) => s.photos?.length) ? ` · ${sections.reduce((n, s) => n + (s.photos?.length ?? 0), 0)} photos` : ""}</p>
          <div className="rc-exports">
            <button type="button" className="rc-export-btn primary" disabled={!!busy} onClick={() => void save(false)}><FilePdfIcon size={22} weight="duotone" /><span>Save PDF</span></button>
            <button type="button" className="rc-export-btn" disabled={!!busy} onClick={() => void save(true)}><ShareNetworkIcon size={22} weight="duotone" /><span>Share</span></button>
            <button type="button" className="rc-export-btn" disabled={!!busy} onClick={() => void excel()}><DownloadSimpleIcon size={22} weight="duotone" /><span>Excel</span></button>
          </div>
          {owner && <p className="section-description">This owner report leaves out cleaner pay, margins, cleaner names, management notes and internal review notes.</p>}
        </section>}
      </>}
    </div>
  );
}

function Photos({ client, pics }: { client: SupabaseClient; pics: Pic[] }) {
  const [urls, setUrls] = useState<Record<string, string>>({});
  useEffect(() => {
    let live = true;
    void Promise.all(pics.slice(0, 12).map(async (p) => [p.path, (await client.storage.from(p.bucket).createSignedUrl(p.path, 600)).data?.signedUrl ?? ""] as const))
      .then((list) => { if (live) setUrls(Object.fromEntries(list)); });
    return () => { live = false; };
  }, [client, pics]);
  return <div className="rc-photos">{pics.slice(0, 12).map((p) => <figure key={p.path}>{urls[p.path] ? <img src={urls[p.path]} alt={p.caption} loading="lazy" /> : <span className="rc-photo-wait" />}<figcaption>{p.caption}</figcaption></figure>)}{pics.length > 12 && <p className="section-description">{pics.length - 12} more in the PDF.</p>}</div>;
}
