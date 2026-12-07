// TENouttaTEN master inventory (Dec 6, 2026). One place for stock by home, shortages, purchases and counts, built on
// the existing supply records (supply_items, supply_counts, supply_runs, issues) plus supply_events, supply_run_lines
// and inventory_audits (migration 0113). Unknown quantities stay unknown.
import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { CameraIcon, DownloadSimpleIcon, PlusIcon } from "@phosphor-icons/react";
import { convertPhotoToJpeg } from "../analyzer/mediaProcessing";

type Home = { id: string; name: string };
type Item = { id: string; property_id: string; name: string; par: number | null; position: number; category: "consumable" | "asset"; unit: string | null; reorder_at: number | null; note: string | null; archived_at: string | null; photo_path?: string | null };
type Event = { id: string; property_id: string; supply_item_id: string | null; item_name: string; job_id: string | null; audit_id: string | null; run_line_id: string | null; kind: string; quantity: number | null; expected: number | null; photo_path: string | null; note: string | null; created_at: string };
type Legacy = { supply_item_id: string | null; count: number; counted_at: string };
type Shortage = { id: string; property_id: string; supply_item_id: string | null; category: string; notes: string | null; status: string; created_at: string; resolved_at: string | null };
type Line = { id: string; run_id: string; property_id: string | null; supply_item_id: string | null; name: string; quantity: number; unit_price: number | null; photo_path: string | null; delivered_qty: number | null; delivered_at: string | null };
type Run = { id: string; store: string | null; note: string | null; amount: number; receipt_photo_path: string | null; item_photo_path: string | null; status: string; created_at: string; property_id: string | null };
type Audit = { id: string; property_id: string; status: string; note: string | null; created_at: string; completed_at: string | null };
type Data = { homes: Home[]; items: Item[]; events: Event[]; legacy: Legacy[]; shortages: Shortage[]; runs: Run[]; lines: Line[]; audits: Audit[] };

const day = (iso: string) => new Date(iso).toLocaleDateString("en-CA", { month: "short", day: "numeric", year: "numeric" });
const money = (n: number | null | undefined) => (n == null ? "" : n.toLocaleString("en-CA", { style: "currency", currency: "CAD" }));
const Q = (n: number | null | undefined) => (n == null ? "Unknown" : String(n));

/** Last recorded quantity for an item: the newest count or adjustment (from the new log or older clean counts). */
function lastLevel(item: Item, d: Data): { qty: number | null; at: string | null } {
  const ev = d.events.find((e) => e.supply_item_id === item.id && (e.kind === "count" || e.kind === "adjust") && e.quantity != null);
  const old = d.legacy.filter((c) => c.supply_item_id === item.id).sort((a, b) => b.counted_at.localeCompare(a.counted_at))[0];
  if (ev && (!old || ev.created_at > old.counted_at)) return { qty: ev.quantity, at: ev.created_at };
  if (old) return { qty: old.count, at: old.counted_at };
  return { qty: null, at: null };
}
function statusOf(item: Item, d: Data): { label: string; tone: "red" | "amber" | "green" | "grey" } {
  if (d.shortages.some((s) => s.supply_item_id === item.id && s.status !== "resolved")) return { label: "Shortage reported", tone: "red" };
  const { qty } = lastLevel(item, d);
  if (qty == null) return { label: "Unknown", tone: "grey" };
  if (qty === 0) return { label: "Out", tone: "red" };
  if (item.reorder_at != null && qty <= item.reorder_at) return { label: "Reorder", tone: "amber" };
  if (item.par != null && qty < item.par) return { label: "Below expected", tone: "amber" };
  return { label: "OK", tone: "green" };
}
async function uploadPhoto(client: SupabaseClient, homeId: string, file: File) {
  const jpeg = await convertPhotoToJpeg(file).catch(() => file);
  const path = `${homeId}/${crypto.randomUUID()}.jpg`;
  const { error } = await client.storage.from("inventory").upload(path, jpeg, { contentType: "image/jpeg", upsert: false });
  if (error) throw new Error("The photo could not be uploaded.");
  return path;
}
function Thumb({ client, path }: { client: SupabaseClient; path: string | null }) {
  const [url, setUrl] = useState("");
  useEffect(() => { let live = true; if (path) void client.storage.from(path.startsWith("receipts:") ? "receipts" : "inventory").createSignedUrl(path.replace(/^receipts:/, ""), 3600).then(({ data }) => { if (live && data?.signedUrl) setUrl(data.signedUrl); }); return () => { live = false; }; }, [client, path]);
  return path && url ? <a className="tot-thumb" href={url} target="_blank" rel="noreferrer"><img src={url} alt="" /></a> : null;
}
function PhotoPick({ label, onFile }: { label: string; onFile: (f: File) => void }) {
  const ref = useRef<HTMLInputElement>(null);
  return <><button type="button" className="text-button" onClick={() => ref.current?.click()}><CameraIcon size={16} /> {label}</button><input ref={ref} type="file" hidden accept="image/*" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) onFile(f); }} /></>;
}

export function InventoryPage({ client, homeId }: { client: SupabaseClient; homeId?: string }) {
  const [d, setD] = useState<Data | null>(null);
  const [home, setHome] = useState<string>(homeId ?? "all");
  const [view, setView] = useState<"stock" | "shortages" | "purchases" | "counts">("stock");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    const [h, i, e, c, s, r, l, a] = await Promise.all([
      client.from("properties").select("id,name").is("archived_at", null).order("name"),
      client.from("supply_items").select("id,property_id,name,par,position,category,unit,reorder_at,note,archived_at,photo_path").order("position"),
      client.from("supply_events").select("*").order("created_at", { ascending: false }).limit(2000),
      client.from("supply_counts").select("supply_item_id,count,counted_at").order("counted_at", { ascending: false }).limit(2000),
      client.from("issues").select("id,property_id,supply_item_id,category,notes,status,created_at,resolved_at").not("supply_item_id", "is", null).order("created_at", { ascending: false }),
      client.from("supply_runs").select("id,store,note,amount,receipt_photo_path,item_photo_path,status,created_at,property_id").order("created_at", { ascending: false }).limit(300),
      client.from("supply_run_lines").select("*").order("created_at").order("name"),
      client.from("inventory_audits").select("*").order("created_at", { ascending: false }),
    ]);
    setD({ homes: (h.data ?? []) as Home[], items: (i.data ?? []) as Item[], events: (e.data ?? []) as Event[], legacy: (c.data ?? []) as Legacy[], shortages: (s.data ?? []) as Shortage[], runs: (r.data ?? []) as Run[], lines: (l.data ?? []) as Line[], audits: (a.data ?? []) as Audit[] });
  }, [client]);
  useEffect(() => { void load(); }, [load]);
  const run = async (fn: () => Promise<unknown>, done?: string) => {
    setBusy(true); setError(""); setNotice("");
    try { await fn(); await load(); if (done) setNotice(done); return true; } catch (e) { setError((e as Error).message || "Something went wrong."); return false; } finally { setBusy(false); }
  };
  const rpc = async (name: string, args: Record<string, unknown>) => { const { data, error } = await client.rpc(name, args); if (error) throw new Error(error.message); return data; };
  if (!d) return <p className="section-description">Loading inventory…</p>;
  const homes = home === "all" ? d.homes : d.homes.filter((h) => h.id === home).length ? d.homes.filter((h) => h.id === home) : [];
  const name = (id: string | null) => d.homes.find((h) => h.id === id)?.name ?? "No home";
  const open = d.shortages.filter((s) => s.status !== "resolved" && (home === "all" || s.property_id === home));
  const items = d.items.filter((i) => !i.archived_at && (home === "all" || i.property_id === home));
  const unknown = items.filter((i) => lastLevel(i, d).qty == null).length;
  const toOrder = items.filter((i) => ["Out", "Reorder", "Below expected"].includes(statusOf(i, d).label)).length;
  const spend = d.lines.filter((l) => home === "all" || l.property_id === home).reduce((n, l) => n + (l.unit_price ?? 0) * l.quantity, 0);
  return (
    <>
      <div className="tot-pagehead">{homeId ? <div><h2>Supplies and assets</h2></div> : <div><p className="eyebrow">INVENTORY</p><h1>Supplies and assets</h1></div>}
        <div className="tot-weeknav">
          {!homeId && <select className="inv-home" value={home} onChange={(e) => setHome(e.target.value)}><option value="all">All homes</option>{d.homes.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}</select>}
          <button type="button" className="secondary-button" onClick={() => void exportExcel(d, home)}><DownloadSimpleIcon size={18} /> Excel</button>
        </div></div>
      <div className="ops-tiles">
        <button type="button" className={`ops-tile t-${open.length ? "red" : "grey"}`} onClick={() => setView("shortages")}><strong>{open.length}</strong><span>Open shortages</span></button>
        <button type="button" className={`ops-tile t-${toOrder ? "amber" : "grey"}`} onClick={() => setView("stock")}><strong>{toOrder}</strong><span>To reorder</span></button>
        <button type="button" className="ops-tile t-grey" onClick={() => setView("stock")}><strong>{unknown}</strong><span>Never counted</span></button>
        <button type="button" className="ops-tile t-blue" onClick={() => setView("purchases")}><strong>{money(spend)}</strong><span>Spent on supplies</span></button>
      </div>
      <div className="tot-seg">{(["stock", "shortages", "purchases", "counts"] as const).map((v) => <button key={v} type="button" className={view === v ? "active" : ""} onClick={() => setView(v)}>{{ stock: "Stock", shortages: "Shortages", purchases: "Purchases", counts: "Counts" }[v]}</button>)}</div>
      {error && <p className="practice-error" role="alert">{error}</p>}{notice && <p className="room-save-state">{notice}</p>}
      {view === "stock" && homes.map((h) => <StockHome key={h.id} client={client} home={h} d={d} busy={busy} run={run} rpc={rpc} />)}
      {view === "shortages" && <Shortages d={d} list={d.shortages.filter((s) => home === "all" || s.property_id === home)} name={name} busy={busy} run={run} rpc={rpc} />}
      {view === "purchases" && <Purchases client={client} d={d} home={home} name={name} busy={busy} run={run} rpc={rpc} />}
      {view === "counts" && <Counts client={client} d={d} home={home} name={name} busy={busy} run={run} rpc={rpc} />}
    </>
  );
}
type Act = { busy: boolean; run: (fn: () => Promise<unknown>, done?: string) => Promise<boolean>; rpc: (name: string, args: Record<string, unknown>) => Promise<unknown> };

function StockHome({ client, home, d, busy, run }: Act & { client: SupabaseClient; home: Home; d: Data }) {
  const items = d.items.filter((i) => i.property_id === home.id && !i.archived_at);
  const [edit, setEditRaw] = useState<Partial<Item> | null>(null);
  const [pic, setPic] = useState<File | null>(null);
  const setEdit = (e: Partial<Item> | null) => { if (!e || e.id !== edit?.id) setPic(null); setEditRaw(e); };
  const picUrl = useMemo(() => (pic ? URL.createObjectURL(pic) : ""), [pic]);
  const save = () => run(async () => {
    const photo_path = pic ? await uploadPhoto(client, `items/${home.id}`, pic) : edit!.photo_path ?? null;
    const row = { photo_path, name: (edit!.name ?? "").trim(), category: edit!.category ?? "consumable", unit: edit!.unit?.trim() || null, par: edit!.par ?? 0, reorder_at: edit!.reorder_at ?? null, note: edit!.note?.trim() || null };
    if (!row.name) throw new Error("Give the item a name.");
    const r = edit!.id ? await client.from("supply_items").update(row).eq("id", edit!.id) : await client.from("supply_items").insert({ ...row, property_id: home.id, position: (items.at(-1)?.position ?? 0) + 1 });
    if (r.error) throw new Error(r.error.message);
    setEdit(null); setPic(null);
  }, "Saved.");
  const remove = (it: Item) => run(async () => {
    const used = d.events.some((e) => e.supply_item_id === it.id) || d.legacy.some((c) => c.supply_item_id === it.id) || d.lines.some((l) => l.supply_item_id === it.id);
    const r = used ? await client.from("supply_items").update({ archived_at: new Date().toISOString() }).eq("id", it.id) : await client.from("supply_items").delete().eq("id", it.id);
    if (r.error) throw new Error(r.error.message);
  }, "Removed. Its history stays in reports.");
  const num = (v: string) => (v === "" ? null : Math.max(0, Math.round(Number(v))));
  const editorRef = useRef<HTMLDivElement>(null);
  const editing = edit ? (edit.id ?? "new") : null;
  // Scroll to the editor once when it opens (not on every keystroke).
  useEffect(() => { if (editing) editorRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }); }, [editing]);
  const form = edit && (
        <div className="tot-add-room-form inv-editor" ref={editorRef}>
          <p className="eyebrow">{edit.id ? `EDIT ${String(edit.name ?? "ITEM").toUpperCase()}` : "NEW ITEM"}</p>
          <fieldset className="flow-form" disabled={busy}>
            <label>Name<input value={edit.name ?? ""} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></label>
            <div className="tot-two">
              <label>Kind<select value={edit.category ?? "consumable"} onChange={(e) => setEdit({ ...edit, category: e.target.value as Item["category"] })}><option value="consumable">Consumable (replenished)</option><option value="asset">Asset (linens, dishes, equipment)</option></select></label>
              <label>Unit<input value={edit.unit ?? ""} placeholder="rolls, sets, pods" onChange={(e) => setEdit({ ...edit, unit: e.target.value })} /></label>
            </div>
            <div className="tot-two">
              <label>Expected quantity<input type="number" min="0" value={edit.par ?? ""} onChange={(e) => setEdit({ ...edit, par: num(e.target.value) ?? 0 })} /></label>
              <label>Reorder at<input type="number" min="0" value={edit.reorder_at ?? ""} onChange={(e) => setEdit({ ...edit, reorder_at: num(e.target.value) })} /></label>
            </div>
            <div className="inv-pic">
              {picUrl ? <img src={picUrl} alt="New product photo" /> : edit.photo_path ? <Thumb client={client} path={edit.photo_path} /> : <span className="inv-pic-empty"><CameraIcon size={26} weight="duotone" /></span>}
              <div><strong>Product photo</strong><small>Show the brand or exact product to buy.</small>
                <span className="inv-pic-acts"><label className="secondary-button inv-pic-btn"><CameraIcon size={18} />{edit.photo_path || pic ? "Change photo" : "Add photo"}<input type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) setPic(f); }} /></label>
                {(edit.photo_path || pic) && <button type="button" className="text-button" onClick={() => { setPic(null); setEditRaw({ ...edit, photo_path: null }); }}>Remove photo</button>}</span>
              </div>
            </div>
            <label>Note<input value={edit.note ?? ""} onChange={(e) => setEdit({ ...edit, note: e.target.value })} /></label>
          </fieldset>
          <div className="tot-actions"><button type="button" className="primary-button" disabled={busy} onClick={() => void save()}>Save item</button><button type="button" className="text-button" onClick={() => setEdit(null)}>Cancel</button></div>
        </div>
      );
  return (
    <section className="section-preview flow-section">
      <div className="inv-head"><h2>{home.name}</h2><button type="button" className="secondary-button" onClick={() => setEdit({ category: "consumable", par: 0 })}><PlusIcon size={16} /> Item</button></div>
      {edit && !edit.id && form}
      <div className="inv-table">
        <div className="inv-row inv-th"><span>Item</span><span>Expected</span><span>Last count</span><span>Status</span><span /></div>
        {items.map((it) => { const lv = lastLevel(it, d), st = statusOf(it, d); return (
          <Fragment key={it.id}><div className="inv-row">
            <span className="inv-name">{it.photo_path && <Thumb client={client} path={it.photo_path} />}<span><strong>{it.name}</strong><small>{it.category === "asset" ? "Asset" : "Consumable"}{it.unit ? ` · ${it.unit}` : ""}{it.reorder_at != null ? ` · reorder at ${it.reorder_at}` : ""}</small></span></span>
            <span>{it.par ?? "Not set"}</span>
            <span>{Q(lv.qty)}{lv.at ? <small>{day(lv.at)}</small> : null}</span>
            <span><b className={`ops-pill p-${st.tone}`}>{st.label}</b></span>
            <span className="inv-acts"><button type="button" className="text-button" onClick={() => setEdit(edit?.id === it.id ? null : it)}>{edit?.id === it.id ? "Close" : "Edit"}</button><button type="button" className="text-button tot-danger" disabled={busy} onClick={() => void remove(it)}>Remove</button></span>
          </div>{edit?.id === it.id && form}</Fragment>); })}
        {!items.length && <p className="section-description">No items yet.</p>}
      </div>
    </section>
  );
}

function Shortages({ d, list, name, busy, run, rpc }: Act & { d: Data; list: Shortage[]; name: (id: string | null) => string }) {
  const [note, setNote] = useState<Record<string, string>>({});
  const item = (id: string | null) => d.items.find((i) => i.id === id)?.name ?? "Item";
  return (
    <section className="tot-section">
      {list.length ? <div className="tot-rows">{list.map((s) => (
        <div className="tot-row tot-row-edit inv-short" key={s.id}>
          <span><strong>{item(s.supply_item_id)} · {name(s.property_id)}</strong><small>{s.notes} · {day(s.created_at)}{s.resolved_at ? ` · resolved ${day(s.resolved_at)}` : ""}</small></span>
          {s.status !== "resolved" ? <span className="inv-acts"><input placeholder="What was done" value={note[s.id] ?? ""} onChange={(e) => setNote({ ...note, [s.id]: e.target.value })} /><button type="button" className="secondary-button" disabled={busy} onClick={() => void run(() => rpc("tot_resolve_shortage", { p_issue: s.id, p_note: note[s.id] ?? "" }), "Resolved.")}>Resolved</button></span>
            : <b className="ops-pill p-green">Resolved</b>}
        </div>
      ))}</div> : <p className="section-description">No shortages reported.</p>}
    </section>
  );
}

type Draft = { item_id: string; property_id: string; name: string; quantity: string; unit_price: string; file: File | null };
function Purchases({ client, d, home, name, busy, run, rpc }: Act & { client: SupabaseClient; d: Data; home: string; name: (id: string | null) => string }) {
  const [form, setForm] = useState<{ store: string; note: string; receipt: File | null; lines: Draft[] } | null>(null);
  const [deliver, setDeliver] = useState<Record<string, string>>({});
  const blank = (): Draft => ({ item_id: "", property_id: home !== "all" ? home : d.homes[0]?.id ?? "", name: "", quantity: "1", unit_price: "", file: null });
  const runs = d.runs.filter((r) => home === "all" || r.property_id === home || d.lines.some((l) => l.run_id === r.id && l.property_id === home));
  const save = () => run(async () => {
    const f = form!;
    const receipt = f.receipt ? await uploadPhoto(client, f.lines[0]?.property_id || "general", f.receipt) : null;
    const lines = [];
    for (const l of f.lines) lines.push({ item_id: l.item_id || null, property_id: l.property_id || null, name: l.name, quantity: Number(l.quantity), unit_price: l.unit_price === "" ? null : Number(l.unit_price), photo: l.file ? await uploadPhoto(client, l.property_id || "general", l.file) : null });
    await rpc("tot_save_purchase", { p_store: f.store, p_note: f.note, p_receipt: receipt, p_lines: lines });
    setForm(null);
  }, "Purchase saved.");
  const del = (r: Run) => run(async () => { const x = await client.from("supply_runs").delete().eq("id", r.id); if (x.error) throw new Error(x.error.message); }, "Purchase deleted.");
  return (
    <section className="tot-section">
      {!form && <button type="button" className="primary-button tot-new" onClick={() => setForm({ store: "", note: "", receipt: null, lines: [blank()] })}><PlusIcon size={18} />Record a purchase</button>}
      {form && (
        <div className="tot-add-room-form">
          <fieldset className="flow-form" disabled={busy}>
            <div className="tot-two"><label>Store<input value={form.store} onChange={(e) => setForm({ ...form, store: e.target.value })} /></label><label>Note<input value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} /></label></div>
          </fieldset>
          {form.lines.map((l, i) => { const opts = d.items.filter((it) => it.property_id === l.property_id && !it.archived_at); const set = (p: Partial<Draft>) => setForm({ ...form, lines: form.lines.map((x, k) => (k === i ? { ...x, ...p } : x)) }); return (
            <div className="inv-line" key={i}>
              <select value={l.property_id} onChange={(e) => set({ property_id: e.target.value, item_id: "" })}>{d.homes.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}</select>
              <select value={l.item_id} onChange={(e) => set({ item_id: e.target.value })}><option value="">Other item</option>{opts.map((it) => <option key={it.id} value={it.id}>{it.name}</option>)}</select>
              {!l.item_id && <input placeholder="Item name" value={l.name} onChange={(e) => set({ name: e.target.value })} />}
              <input type="number" min="0" step="any" placeholder="Qty" value={l.quantity} onChange={(e) => set({ quantity: e.target.value })} />
              <input type="number" min="0" step="0.01" placeholder="Price each" value={l.unit_price} onChange={(e) => set({ unit_price: e.target.value })} />
              <PhotoPick label={l.file ? "Photo ready" : "Photo"} onFile={(f) => set({ file: f })} />
              {form.lines.length > 1 && <button type="button" className="text-button tot-danger" onClick={() => setForm({ ...form, lines: form.lines.filter((_, k) => k !== i) })}>Remove</button>}
            </div>); })}
          <div className="tot-actions">
            <button type="button" className="secondary-button" onClick={() => setForm({ ...form, lines: [...form.lines, blank()] })}><PlusIcon size={16} /> Line</button>
            <PhotoPick label={form.receipt ? "Receipt ready" : "Receipt photo"} onFile={(f) => setForm({ ...form, receipt: f })} />
          </div>
          <p className="section-description">Total: {money(form.lines.reduce((n, l) => n + (Number(l.quantity) || 0) * (Number(l.unit_price) || 0), 0))}. Split one receipt between homes by choosing a home on each line.</p>
          <div className="tot-actions"><button type="button" className="primary-button" disabled={busy || form.lines.some((l) => !(Number(l.quantity) > 0) || (!l.item_id && !l.name.trim()))} onClick={() => void save()}>Save purchase</button><button type="button" className="text-button" onClick={() => setForm(null)}>Cancel</button></div>
        </div>
      )}
      <div className="tot-rows">{runs.map((r) => { const lines = d.lines.filter((l) => l.run_id === r.id); return (
        <div className="section-preview flow-section inv-run" key={r.id}>
          <div className="inv-head"><div><strong>{r.store || "Purchase"} · {money(Number(r.amount))}</strong><small> {day(r.created_at)}{r.note ? ` · ${r.note}` : ""}</small></div>
            <span className="inv-acts"><Thumb client={client} path={r.receipt_photo_path ? (r.receipt_photo_path.includes("/") && !lines.length ? `receipts:${r.receipt_photo_path}` : r.receipt_photo_path) : null} /><ConfirmDel busy={busy} onConfirm={() => void del(r)} /></span></div>
          {lines.length ? lines.map((l) => (
            <div className="inv-row inv-lrow" key={l.id}>
              <span><strong>{l.name}</strong><small>{name(l.property_id)}</small></span>
              <span>{l.quantity} bought{l.unit_price != null ? ` at ${money(l.unit_price)}` : ""}</span>
              <span>{l.delivered_at ? <b className="ops-pill p-green">{l.delivered_qty} delivered {day(l.delivered_at)}</b> : <span className="inv-acts"><input type="number" min="0" placeholder={String(l.quantity)} value={deliver[l.id] ?? ""} onChange={(e) => setDeliver({ ...deliver, [l.id]: e.target.value })} /><button type="button" className="secondary-button" disabled={busy} onClick={() => void run(() => rpc("tot_deliver_line", { p_line: l.id, p_quantity: Number(deliver[l.id] || l.quantity) }), "Delivery recorded.")}>Delivered</button></span>}</span>
              <span><Thumb client={client} path={l.photo_path} /></span>
            </div>)) : <p className="section-description">Recorded during a clean{r.item_photo_path ? ", with item and receipt photos" : ""}.</p>}
        </div>); })}</div>
    </section>
  );
}
function ConfirmDel({ busy, onConfirm }: { busy: boolean; onConfirm: () => void }) {
  const [armed, setArmed] = useState(false);
  useEffect(() => { if (!armed) return; const t = window.setTimeout(() => setArmed(false), 4000); return () => window.clearTimeout(t); }, [armed]);
  return <button type="button" className="text-button tot-danger" disabled={busy} onClick={() => (armed ? (setArmed(false), onConfirm()) : setArmed(true))}>{armed ? "Tap again" : "Delete"}</button>;
}

function Counts({ client, d, home, name, busy, run }: Act & { client: SupabaseClient; d: Data; home: string; name: (id: string | null) => string }) {
  const [counting, setCounting] = useState<{ home: string; note: string; qty: Record<string, string>; files: Record<string, File | null> } | null>(null);
  const audits = d.audits.filter((a) => home === "all" || a.property_id === home);
  const startHome = home !== "all" ? home : d.homes[0]?.id ?? "";
  const save = () => run(async () => {
    const c = counting!;
    const a = await client.from("inventory_audits").insert({ property_id: c.home, note: c.note.trim() || null }).select("id").single();
    if (a.error) throw new Error(a.error.message);
    for (const it of d.items.filter((i) => i.property_id === c.home && !i.archived_at)) {
      const v = c.qty[it.id];
      if (v === undefined || v === "") continue; // not counted stays unknown
      const photo = c.files[it.id] ? await uploadPhoto(client, c.home, c.files[it.id]!) : null;
      const { error } = await client.rpc("tot_inv_event", { p_item: it.id, p_kind: "count", p_quantity: Number(v), p_audit: a.data.id, p_photo: photo });
      if (error) throw new Error(error.message);
    }
    const done = await client.from("inventory_audits").update({ status: "done", completed_at: new Date().toISOString() }).eq("id", a.data.id);
    if (done.error) throw new Error(done.error.message);
    setCounting(null);
  }, "Count saved.");
  const del = (a: Audit) => run(async () => { const r = await client.from("inventory_audits").delete().eq("id", a.id); if (r.error) throw new Error(r.error.message); }, "Count deleted.");
  return (
    <section className="tot-section">
      {!counting && <button type="button" className="primary-button tot-new" onClick={() => setCounting({ home: startHome, note: "", qty: {}, files: {} })}><PlusIcon size={18} />Start a count</button>}
      {counting && (
        <div className="tot-add-room-form">
          <fieldset className="flow-form" disabled={busy}>
            <label>Home<select value={counting.home} onChange={(e) => setCounting({ ...counting, home: e.target.value, qty: {}, files: {} })}>{d.homes.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}</select></label>
          </fieldset>
          <p className="section-description">Leave an item blank if you did not count it. It stays unknown, not zero.</p>
          {d.items.filter((i) => i.property_id === counting.home && !i.archived_at).map((it) => (
            <div className="inv-line" key={it.id}>
              <span className="inv-name"><strong>{it.name}</strong><small>expected {it.par ?? "not set"}</small></span>
              <input type="number" min="0" placeholder="Count" value={counting.qty[it.id] ?? ""} onChange={(e) => setCounting({ ...counting, qty: { ...counting.qty, [it.id]: e.target.value } })} />
              <PhotoPick label={counting.files[it.id] ? "Photo ready" : "Photo"} onFile={(f) => setCounting({ ...counting, files: { ...counting.files, [it.id]: f } })} />
            </div>
          ))}
          <fieldset className="flow-form"><label>Notes<textarea rows={2} value={counting.note} onChange={(e) => setCounting({ ...counting, note: e.target.value })} /></label></fieldset>
          <div className="tot-actions"><button type="button" className="primary-button" disabled={busy} onClick={() => void save()}>Save count</button><button type="button" className="text-button" onClick={() => setCounting(null)}>Cancel</button></div>
        </div>
      )}
      <div className="tot-rows">{audits.map((a) => { const ev = d.events.filter((e) => e.audit_id === a.id); const off = ev.filter((e) => e.expected != null && e.quantity != null && e.quantity !== e.expected); return (
        <div className="section-preview flow-section" key={a.id}>
          <div className="inv-head"><div><strong>{name(a.property_id)} · {day(a.created_at)}</strong><small> {ev.length} counted · {off.length} different from expected{a.note ? ` · ${a.note}` : ""}</small></div><ConfirmDel busy={busy} onConfirm={() => void del(a)} /></div>
          {ev.map((e) => <div className="inv-row inv-lrow" key={e.id}><span><strong>{e.item_name}</strong></span><span>{Q(e.quantity)} counted</span><span>{e.expected != null ? `expected ${e.expected}` : ""}{e.expected != null && e.quantity != null && e.quantity !== e.expected ? <b className={`ops-pill p-${e.quantity < e.expected ? "amber" : "blue"}`}> {e.quantity - e.expected > 0 ? "+" : ""}{e.quantity - e.expected}</b> : null}</span><span><Thumb client={client} path={e.photo_path} /></span></div>)}
        </div>); })}</div>
    </section>
  );
}

// Excel: one workbook for one home or the whole portfolio.
async function exportExcel(d: Data, home: string) {
  const { default: writeXlsxFile } = await import("write-excel-file/browser");
  const H = (s: string[]) => s.map((value) => ({ value, fontWeight: "bold" as const }));
  const name = (id: string | null) => d.homes.find((h) => h.id === id)?.name ?? "";
  const inHome = (id: string | null) => home === "all" || id === home;
  const items = d.items.filter((i) => inHome(i.property_id));
  const stock = [H(["Home", "Item", "Kind", "Unit", "Expected", "Reorder at", "Last count", "Counted on", "Status", "Archived"]),
    ...items.map((i) => { const lv = lastLevel(i, d); return [name(i.property_id), i.name, i.category, i.unit ?? "", i.par ?? "", i.reorder_at ?? "", lv.qty == null ? "Unknown" : lv.qty, lv.at ? day(lv.at) : "", statusOf(i, d).label, i.archived_at ? day(i.archived_at) : ""].map((value) => ({ value })); })];
  const shortages = [H(["Home", "Item", "Reported", "Note", "Status", "Resolved"]), ...d.shortages.filter((s) => inHome(s.property_id)).map((s) => [name(s.property_id), d.items.find((i) => i.id === s.supply_item_id)?.name ?? "", day(s.created_at), s.notes ?? "", s.status, s.resolved_at ? day(s.resolved_at) : ""].map((value) => ({ value })))];
  const history = [H(["Date", "Home", "Item", "What", "Quantity", "Expected", "Note"]), ...d.events.filter((e) => inHome(e.property_id)).map((e) => [day(e.created_at), name(e.property_id), e.item_name, e.kind, e.quantity == null ? "Unknown" : e.quantity, e.expected ?? "", e.note ?? ""].map((value) => ({ value })))];
  const lines = d.lines.filter((l) => inHome(l.property_id));
  const purchases = [H(["Date", "Store", "Home", "Item", "Quantity", "Price each", "Line total", "Delivered", "Delivered on"]), ...lines.map((l) => { const r = d.runs.find((x) => x.id === l.run_id); return [r ? day(r.created_at) : "", r?.store ?? "", name(l.property_id), l.name, l.quantity, l.unit_price ?? "", l.unit_price != null ? Math.round(l.unit_price * l.quantity * 100) / 100 : "", l.delivered_qty ?? "", l.delivered_at ? day(l.delivered_at) : ""].map((value) => ({ value })); })];
  const counts = [H(["Count date", "Home", "Item", "Counted", "Expected", "Difference", "Notes"]), ...d.audits.filter((a) => inHome(a.property_id)).flatMap((a) => d.events.filter((e) => e.audit_id === a.id).map((e) => [day(a.created_at), name(a.property_id), e.item_name, e.quantity ?? "Unknown", e.expected ?? "", e.quantity != null && e.expected != null ? e.quantity - e.expected : "", a.note ?? ""].map((value) => ({ value }))))];
  const byMonth = new Map<string, number>();
  for (const l of lines) { const r = d.runs.find((x) => x.id === l.run_id); if (!r || l.unit_price == null) continue; const k = `${r.created_at.slice(0, 7)}|${name(l.property_id)}`; byMonth.set(k, (byMonth.get(k) ?? 0) + l.unit_price * l.quantity); }
  const costs = [H(["Month", "Home", "Spent (CAD)"]), ...[...byMonth.entries()].sort().map(([k, v]) => [...k.split("|"), Math.round(v * 100) / 100].map((value) => ({ value })))];
  const file = `TENouttaTEN inventory ${home === "all" ? "portfolio" : name(home)} ${new Date().toLocaleDateString("en-CA")}.xlsx`;
  await writeXlsxFile([
    { sheet: "Stock", data: stock }, { sheet: "Shortages", data: shortages }, { sheet: "Replenishment", data: history },
    { sheet: "Purchases", data: purchases }, { sheet: "Counts", data: counts }, { sheet: "Costs by month", data: costs },
  ] as never).toFile(file);
}

