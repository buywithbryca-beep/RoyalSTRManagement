// Administrator-only projection of positively marked Calendar test launches.
// Never compose this factory into invitation manager_* actions or expose its service client.
import type { SupabaseClient } from '@supabase/supabase-js'

type Row = Record<string, any>
type Guard = (ok: unknown, message: string, code?: string, status?: number) => asserts ok
type AdminGuard = () => Promise<void>
type Scope = { id: string; link_id: string; job_id: string; cleaner_id: string; property_id: string; home_id: string; status: string; checked_in_at: string | null; checked_out_at: string | null; updated_at: string }
type Dependencies = {
  svc: SupabaseClient; call: (name: string, args: Row) => Promise<any>
  one: (table: string, fields: string, filters: Row) => Promise<Row | null>
  demand: Guard; id: (value: unknown) => value is string; dbError: (error: Row) => never
  fields: Record<string, string>
  download?: (body: Row, scope: Scope, referenceSources?: string[]) => Promise<any>
}
export type DelegatedManagerPayload = { rows: Record<string, Row[]>; internal_sessions: Row[]; analyzer_reports: Row[]; analyzer_media: Row[]; assessments: Row[]; captures: Row[]; journal: Row[] }
const COLUMNS: Record<string, string> = {
  profiles: 'id,role,full_name,email,active,is_test',
  properties: 'id,name,address,timezone,default_template_id,photo_path,lat,lng,checkin_radius_m',
  templates: 'id,kind,property_id,name',
  template_sections: 'id,template_id,position,title,instructions,mandatory,allow_na',
  template_items: 'id,section_id,position,kind,label,required,allow_gallery',
  reference_photos: 'id,section_id,property_id,storage_path,caption,position,created_at,media_kind',
  jobs: 'id,property_id,cleaner_id,status,scheduled_start,scheduled_end,next_guest_checkin_at,external_source,external_id,special_instructions,updated_at,checked_in_at,checked_out_at,checkin_lat,checkin_lng,checkin_accuracy_m,checkin_distance_m,checkout_lat,checkout_lng,checkout_accuracy_m,checkout_distance_m,checkin_verification,checkout_verification,checkin_manual_reason,checkin_reviewed_by,checkin_reviewed_at,arrival_confirmed_at,submitted_at,readiness,readiness_note,incomplete_checkout,incomplete_reason,incomplete_open_rooms,fee,pay_type,additional_charges,payment_status,paid_at,offer_status',
  job_sections: 'id,job_id,source_section_id,position,title,instructions,mandatory,allow_na,status,not_applicable,notes,completed_at,reopened_at',
  job_items: 'id,job_id,job_section_id,position,kind,label,required,allow_gallery,checked,checked_at',
  photos: 'id,property_id,job_id,job_section_id,job_item_id,issue_id,photo_type,storage_path,caption,uploaded_at',
  issues: 'id,property_id,job_id,job_section_id,section_label,category,urgency,notes,status,created_at',
  supply_items: 'id,property_id,name,par,position',
  supply_counts: 'id,job_id,supply_item_id,name,count,par,counted_at',
  supply_runs: 'id,cleaner_id,property_id,job_id,amount,store,note,item_photo_path,receipt_photo_path,status,created_at,paid_at',
  notifications: 'id,recipient_id,type,title,body,job_id,read_at,created_at',
  reservations: 'id,property_id,external_source,external_id,check_in,check_out,active',
  app_settings: 'id,late_grace_min,max_gps_accuracy_m',
}
const GPS = ['checkin_lat','checkin_lng','checkin_accuracy_m','checkin_gps_captured_at','checkout_lat','checkout_lng','checkout_accuracy_m','checkout_gps_captured_at']
const SESSION = 'id,link_id,job_id,expires_at,checked_in_at,checked_out_at,review_notes,created_at,' + GPS.join(',')
const LINK = 'id,property_id,cleaner_id,active,expires_at,launch_kind,launched_by'
const PAGE = 200, CHUNK = 80, MAX_ROWS = 10000, MAX_TOTAL = 50000, MAX_SESSIONS = 500
const MIME_EXT: Record<string, string[]> = { 'image/jpeg': ['jpg','jpeg'], 'image/png': ['png'], 'image/webp': ['webp'], 'video/mp4': ['mp4'], 'video/quicktime': ['mov'], 'video/webm': ['webm'], 'audio/webm': ['webm'], 'audio/mp4': ['m4a'], 'audio/m4a': ['m4a'], 'audio/x-m4a': ['m4a'] }
const empty = (): DelegatedManagerPayload => ({ rows: Object.fromEntries(Object.keys(COLUMNS).map(table => [table, []])), internal_sessions: [], analyzer_reports: [], analyzer_media: [], assessments: [], captures: [], journal: [] })

/** Merge payloads, not RemoteResult envelopes. Later actual rows win by their stable identity. */
export function mergeManagerPayloads(...payloads: DelegatedManagerPayload[]): DelegatedManagerPayload {
  const result = empty()
  let total = 0
  const merge = (lists: Row[][], key: string): Row[] => {
    const mapped = new Map<string | number, Row>()
    for (const list of lists) for (const row of list) {
      if (row[key] == null) throw new Error('Manager payload has no stable identity.')
      mapped.set(row[key], row)
    }
    total += mapped.size
    if (mapped.size > MAX_ROWS || total > MAX_TOTAL) throw new Error('Merged manager payload exceeds its bounded read; no partial result was returned.')
    return [...mapped.values()]
  }
  for (const table of Object.keys(COLUMNS)) result.rows[table] = merge(payloads.map(p => p.rows[table]), 'id')
  for (const field of ['internal_sessions','analyzer_reports','analyzer_media','assessments','captures'] as const) result[field] = merge(payloads.map(p => p[field]), field === 'internal_sessions' ? 'job_id' : field === 'analyzer_media' ? 'capture_id' : 'id')
  // Both internal projections deliberately have no business/capability activity journal.
  return result
}

export function createDelegatedManagerActions(d: Dependencies) {
  const { svc, call, id, dbError } = d
  const demand: Guard = d.demand
  type Budget = { total: number; tables: Map<string, number>; deadline: number }
  type Context = { links: Row[]; sessions: Row[]; jobs: Row[]; properties: Row[]; profiles: Row[]; guard: AdminGuard }
  const budget = (): Budget => ({ total: 0, tables: new Map(), deadline: Date.now() + 90000 })
  function complete(ok: unknown) { demand(ok, 'Delegated manager records changed or were incomplete. Refresh; no partial snapshot was returned.', 'READ_INCOMPLETE', 409) }
  function requireGuard(guard: AdminGuard): AdminGuard { demand(typeof guard === 'function', 'Fresh administrator authentication is required.', 'SIGN_IN', 401); return guard }
  async function read(table: string, columns: string, configure: (q: any) => any, b: Budget, guard: AdminGuard, max = MAX_ROWS, key = 'id'): Promise<Row[]> {
    const rows: Row[] = []; let count: number | null = null
    for (let offset = 0; ; offset += PAGE) {
      demand(Date.now() < b.deadline, 'Delegated manager read exceeded its time bound. No partial result was returned.', 'READ_LIMIT', 413)
      await guard()
      const r = await configure(svc.from(table).select(columns, { count: 'exact' })).order(key, { ascending: true }).range(offset, offset + PAGE - 1).abortSignal(AbortSignal.timeout(Math.max(1, b.deadline - Date.now())))
      await guard()
      if (r.error) dbError(r.error)
      complete(Number.isSafeInteger(r.count) && r.count >= 0 && Array.isArray(r.data))
      demand(r.count <= max, 'Delegated manager records exceed the bounded read. No partial result was returned.', 'READ_LIMIT', 413)
      complete(count === null || count === r.count); count = r.count
      complete(r.data.length === Math.min(PAGE, Math.max(0, (count as number) - offset)))
      rows.push(...r.data)
      if (rows.length === count) break
    }
    complete(new Set(rows.map(row => row[key])).size === rows.length)
    b.total += rows.length; b.tables.set(table, (b.tables.get(table) ?? 0) + rows.length)
    demand(b.total <= MAX_TOTAL && b.tables.get(table)! <= MAX_ROWS, 'Delegated manager records exceed the bounded read. No partial result was returned.', 'READ_LIMIT', 413)
    return rows
  }
  async function readIds(table: string, columns: string, column: string, values: string[], b: Budget, guard: AdminGuard, configure = (q: any): any => q, key = 'id'): Promise<Row[]> {
    const rows: Row[] = [], ids = [...new Set(values)]
    for (let offset = 0; offset < ids.length; offset += CHUNK) rows.push(...await read(table, columns, q => configure(q.in(column, ids.slice(offset, offset + CHUNK))), b, guard, MAX_ROWS, key))
    complete(new Set(rows.map(row => row[key])).size === rows.length)
    return rows
  }
  async function one(table: string, columns: string, filters: Row, guard: AdminGuard) { await guard(); const row = await d.one(table, columns, filters); await guard(); return row }
  async function context(guard: AdminGuard, b: Budget): Promise<Context> {
    requireGuard(guard); await guard()
    const links = await read('tenouttaten_internal_links', LINK, q => q.eq('launch_kind', 'admin_job'), b, guard, MAX_SESSIONS)
    for (const link of links) complete(id(link.id) && id(link.property_id) && id(link.cleaner_id) && id(link.launched_by) && link.launch_kind === 'admin_job')
    const sessions = await readIds('tenouttaten_internal_sessions', SESSION, 'link_id', links.map(l => l.id), b, guard)
    demand(sessions.length <= MAX_SESSIONS, 'At most 500 delegated sessions can be read. No partial result was returned.', 'READ_LIMIT', 413)
    const jobs = await readIds('jobs', COLUMNS.jobs, 'id', sessions.map(s => s.job_id), b, guard)
    const linked = new Map(links.map(l => [l.id, l])), jobMap = new Map(jobs.map(j => [j.id, j]))
    complete(jobs.length === sessions.length)
    for (const session of sessions) {
      const job = jobMap.get(session.job_id), link = linked.get(session.link_id)
      complete(id(session.id) && id(session.job_id) && job && link && job.property_id === link.property_id && (job.cleaner_id === link.cleaner_id || link.active === false) && job.external_source === 'seed' && job.external_id === session.id)
    }
    complete(new Set(sessions.map(s => s.job_id)).size === sessions.length)
    const properties = await readIds('properties', COLUMNS.properties + ',rs_property_id,rs_link_verified_at', 'id', jobs.map(j => j.property_id), b, guard)
    const profiles = await readIds('profiles', COLUMNS.profiles, 'id', [...jobs.map(j => j.cleaner_id),...links.map(l => l.cleaner_id)].filter(id), b, guard)
    const homes = await readIds('rs_properties', 'id', 'id', properties.map(p => p.rs_property_id).filter(id), b, guard)
    const propertyMap = new Map(properties.map(p => [p.id, p])), profileMap = new Map(profiles.map(p => [p.id, p])), homeIds = new Set(homes.map(h => h.id))
    for (const job of jobs) {
      const property = propertyMap.get(job.property_id), session = sessions.find(s => s.job_id === job.id)!, link = linked.get(session.link_id)!, cleaner = profileMap.get(link.cleaner_id)
      // A practice-profile exception is limited to the exact admin-issued mapping above.
      // Missing Analyzer configuration stays explicitly null; it is not a Seton fallback
      // and must not hide the native job from the authenticated Manager Dashboard.
      // Issuer/cleaner deactivation revokes the capability, not saved admin history.
      complete(property && (property.rs_property_id === null || id(property.rs_property_id) && homeIds.has(property.rs_property_id)) && cleaner && (!job.cleaner_id || profileMap.has(job.cleaner_id)))
    }
    await guard()
    return { links, sessions, jobs, properties, profiles, guard }
  }
  const fingerprint = (c: Context) => JSON.stringify([c.links.map(l => [l.id,l.property_id,l.cleaner_id,l.launch_kind,l.launched_by,l.active,l.expires_at]), c.sessions.map(s => [s.id,s.link_id,s.job_id,s.expires_at]), c.jobs.map(j => [j.id,j.property_id,j.cleaner_id,j.external_source,j.external_id,j.status,j.updated_at]), c.properties.map(p => [p.id,p.rs_property_id,p.rs_link_verified_at,p.default_template_id]), c.profiles.map(p => [p.id,p.role,p.active,p.is_test])])
  function target(c: Context, session: Row): Scope {
    const job = c.jobs.find(j => j.id === session.job_id)!, link = c.links.find(l => l.id === session.link_id)!, property = c.properties.find(p => p.id === link.property_id)!
    return { id: session.id, link_id: session.link_id, job_id: job.id, cleaner_id: link.cleaner_id, property_id: link.property_id, home_id: property.rs_property_id, status: job.status, checked_in_at: session.checked_in_at, checked_out_at: session.checked_out_at, updated_at: job.updated_at }
  }
  async function payload(c: Context, b: Budget): Promise<DelegatedManagerPayload> {
    const result = empty(), rows = result.rows, guard = c.guard, jobIds = c.jobs.map(j => j.id)
    if (!jobIds.length) return result
    rows.jobs = c.jobs; rows.profiles = c.profiles
    rows.properties = c.properties.map(row => Object.fromEntries(COLUMNS.properties.split(',').map(field => [field,row[field]])))
    const jobs = new Map(c.jobs.map(j => [j.id,j]))
    for (const table of ['job_sections','job_items','photos','issues','supply_counts','supply_runs']) rows[table] = await readIds(table, COLUMNS[table], 'job_id', jobIds, b, guard)
    const originalSources = await readIds('template_sections', COLUMNS.template_sections, 'id', rows.job_sections.map(s => s.source_section_id).filter(id), b, guard)
    const templateIds = [...new Set([...c.properties.map(p => p.default_template_id).filter(id), ...originalSources.map(s => s.template_id)])]
    rows.templates = await readIds('templates', COLUMNS.templates, 'id', templateIds, b, guard)
    rows.template_sections = await readIds('template_sections', COLUMNS.template_sections, 'template_id', templateIds, b, guard)
    rows.template_items = await readIds('template_items', COLUMNS.template_items, 'section_id', rows.template_sections.map(s => s.id), b, guard)
    const propertyIds = c.properties.map(p => p.id)
    rows.reference_photos = await readIds('reference_photos', COLUMNS.reference_photos, 'section_id', rows.template_sections.map(s => s.id), b, guard, q => q.or(`property_id.is.null,property_id.in.(${propertyIds.join(',')})`))
    rows.supply_items = await readIds('supply_items', COLUMNS.supply_items, 'property_id', propertyIds, b, guard)
    rows.app_settings = await read('app_settings', COLUMNS.app_settings, q => q.eq('id', 1), b, guard)
    complete(rows.app_settings.length === 1)
    const templates = new Map(rows.templates.map(t => [t.id,t])), sources = new Map(rows.template_sections.map(s => [s.id,s])), sections = new Map(rows.job_sections.map(s => [s.id,s])), items = new Map(rows.job_items.map(i => [i.id,i])), issues = new Map(rows.issues.map(i => [i.id,i])), supplies = new Map(rows.supply_items.map(s => [s.id,s]))
    for (const property of c.properties) if (property.default_template_id) complete(templates.get(property.default_template_id)?.property_id === property.id && templates.get(property.default_template_id)?.kind === 'cleaning')
    for (const section of rows.job_sections) if (section.source_section_id) {
      const source = sources.get(section.source_section_id), template = source && templates.get(source.template_id)
      complete(template?.kind === 'cleaning' && (template.property_id === null || template.property_id === jobs.get(section.job_id)?.property_id))
    }
    for (const item of rows.job_items) complete(sections.get(item.job_section_id)?.job_id === item.job_id)
    for (const issue of rows.issues) complete(jobs.get(issue.job_id)?.property_id === issue.property_id && (!issue.job_section_id || sections.get(issue.job_section_id)?.job_id === issue.job_id))
    for (const photo of rows.photos) {
      const section = photo.job_section_id ? sections.get(photo.job_section_id) : null, item = photo.job_item_id ? items.get(photo.job_item_id) : null, issue = photo.issue_id ? issues.get(photo.issue_id) : null
      complete(jobs.get(photo.job_id)?.property_id === photo.property_id && (!photo.job_section_id || section?.job_id === photo.job_id) && (!photo.job_item_id || item?.job_id === photo.job_id && item?.kind === 'photo' && (!section || item.job_section_id === section.id)) && (!photo.issue_id || issue?.job_id === photo.job_id && (!(section || item) || !issue?.job_section_id || issue?.job_section_id === (section?.id ?? item?.job_section_id))))
    }
    for (const count of rows.supply_counts) complete(!count.supply_item_id || supplies.get(count.supply_item_id)?.property_id === jobs.get(count.job_id)?.property_id)
    for (const run of rows.supply_runs) complete(jobs.get(run.job_id)?.property_id === run.property_id && target(c,c.sessions.find(s => s.job_id === run.job_id)!).cleaner_id === run.cleaner_id)
    result.analyzer_reports = await readIds('cleaner_analyzer_requests', d.fields.cleaner_analyzer_requests + ',media_version,analyzed_version,attached_to_existing', 'job_id', jobIds, b, guard)
    result.analyzer_media = await readIds('cleaner_analyzer_media', d.fields.cleaner_analyzer_media, 'request_id', result.analyzer_reports.map(r => r.id), b, guard, q => q, 'capture_id')
    result.assessments = await readIds('rs_observations', d.fields.rs_observations, 'id', result.analyzer_reports.map(r => r.observation_id).filter(id), b, guard)
    result.captures = await readIds('rs_captures', d.fields.rs_captures, 'id', result.analyzer_media.map(m => m.capture_id), b, guard)
    for (const request of result.analyzer_reports) {
      const job = jobs.get(request.job_id)!, issued = target(c,c.sessions.find(s => s.job_id === job.id)!), home = issued.home_id
      complete(request.cleaner_id === issued.cleaner_id && request.property_id === issued.property_id && request.home_id === home && (!request.job_section_id || sections.get(request.job_section_id)?.job_id === job.id) && (!request.issue_id || issues.get(request.issue_id)?.job_id === job.id))
      const media = result.analyzer_media.filter(m => m.request_id === request.id), assessment = result.assessments.find(a => a.id === request.observation_id)
      complete(!request.observation_id || assessment && assessment.property_id === home && assessment.created_by === issued.cleaner_id && (!assessment.capture_id || media.some(m => m.capture_id === assessment.capture_id)))
      for (const m of media) {
        pointer('rs-media',m.storage_path); complete(m.storage_path.startsWith(`cleaning/${job.id}/${issued.cleaner_id}/${request.id}/`))
        const capture = result.captures.find(cap => cap.id === m.capture_id)
        if (capture) complete(capture.property_id === home && capture.created_by === issued.cleaner_id && capture.storage_path === m.storage_path && capture.kind === m.kind && capture.content_type === m.content_type)
        if (request.state === 'submitted') complete(capture)
      }
      request.receipt = { request_id: request.id, job_id: job.id, state: request.state, media: media.map(m => ({ capture_id: m.capture_id, kind: m.kind })), analysis_current: request.state === 'analyzed' && request.analyzed_version === request.media_version, analysis_attempts: request.analysis_attempts, assessment_id: request.observation_id, issue_id: request.issue_id, attached_to_existing: request.attached_to_existing, created_at: request.created_at, updated_at: request.updated_at, submitted_at: request.submitted_at }
    }
    return result
  }
  function sessions(c: Context): Row[] {
    return c.sessions.map(s => {
      const scope = target(c,s), link = c.links.find(l => l.id === s.link_id)!, job = c.jobs.find(j => j.id === s.job_id)!
      return { id: s.id, link_id: s.link_id, job_id: s.job_id, property_id: job.property_id, cleaner_id: job.cleaner_id,
        issued_cleaner_id: scope.cleaner_id, scope_active: link.active,
        reviewable: link.active === true && Date.parse(link.expires_at) > Date.now() && Date.parse(s.expires_at) > Date.now(),
        home_id: scope.home_id, launch_kind: 'admin_job', launched_by: link.launched_by,
        checked_in_at: s.checked_in_at, checked_out_at: s.checked_out_at, review_notes: s.review_notes,
        created_at: s.created_at, submitted_at: job.submitted_at, ...Object.fromEntries(GPS.map(field => [field,s[field]])) }
    })
  }
  async function stable(c: Context, b: Budget): Promise<Context> { const latest = await context(c.guard,b); complete(fingerprint(latest) === fingerprint(c)); await c.guard(); return latest }
  async function snapshot(adminGuard: AdminGuard) {
    const b = budget(), c = await context(adminGuard,b), data = await payload(c,b), latest = await stable(c,b)
    data.internal_sessions = sessions(latest)
    return { data, error: null }
  }
  function pointer(bucket: unknown, path: unknown): asserts path is string { demand(typeof bucket === 'string' && ['job-photos','receipts','rs-media','reference-photos'].includes(bucket) && typeof path === 'string' && path.length > 0 && path.length <= 512 && !/[\\%?#\s\u0000-\u001f]/.test(path) && !path.includes('://') && path.split('/').every(part => part && part !== '.' && part !== '..'), 'Invalid private media pointer.') }
  async function download(body: Row, adminGuard: AdminGuard) {
    requireGuard(adminGuard); await adminGuard(); pointer(body.bucket,body.path)
    const b = budget(), c = await context(adminGuard,b), data = await payload(c,b)
    const reference = body.bucket === 'reference-photos' ? data.rows.reference_photos.find(r => r.storage_path === body.path) : null
    const photo = body.bucket === 'job-photos' ? data.rows.photos.find(p => p.storage_path === body.path) : null
    const run = body.bucket === 'receipts' ? data.rows.supply_runs.find(r => r.item_photo_path === body.path || r.receipt_photo_path === body.path) : null
    const media = body.bucket === 'rs-media' ? data.analyzer_media.find(m => m.storage_path === body.path) : null
    const hero = body.bucket === 'reference-photos' ? c.properties.find(p => p.photo_path === body.path) : null
    const request = media && data.analyzer_reports.find(r => r.id === media.request_id)
    const job = c.jobs.find(j => j.id === (photo?.job_id ?? run?.job_id ?? request?.job_id))
    const referenceSession = reference && c.sessions.find(s => { const j = c.jobs.find(j => j.id === s.job_id)!; return (!reference.property_id || reference.property_id === j.property_id) && data.rows.job_sections.some(js => js.job_id === j.id && js.source_section_id === reference.section_id) })
    const session = referenceSession || (hero && c.sessions.find(s => c.jobs.find(j => j.id === s.job_id)?.property_id === hero.id)) || (job && c.sessions.find(s => s.job_id === job.id))
    if (!session) { await adminGuard(); return null }
    const scope = target(c,session)
    if (reference || hero) {
      demand(body.path.startsWith(`${scope.property_id}/`), 'Reference storage is not mapped to its actual property.', 'NOT_ALLOWED', 403)
      await stable(c,b); await adminGuard()
      const delegatedHydration = reference && d.download
      const signed = delegatedHydration ? await d.download!(body,scope,[reference!.section_id]) : await svc.storage.from('reference-photos').createSignedUrl(body.path,120)
      await adminGuard()
      if (delegatedHydration) return signed
      if (signed.error) dbError(signed.error)
      demand(signed.data?.signedUrl, 'The actual private reference is unavailable.', 'MEDIA_UNAVAILABLE', 409)
      return { data: { signedUrl: signed.data.signedUrl }, error: null }
    }
    demand(job && (body.bucket === 'rs-media' ? body.path.startsWith(`cleaning/${job.id}/${scope.cleaner_id}/${request?.id}/`) : body.path.split('/').length === 2 && body.path.startsWith(`${body.bucket === 'job-photos' ? job.id : scope.cleaner_id}/`)), 'Stored file is not mapped to this job.', 'NOT_ALLOWED', 403)
    const upload = await one('tenouttaten_internal_uploads', 'id,session_id,bucket,path,size_bytes,content_type,request_id', { bucket: body.bucket, path: body.path },adminGuard)
    if (body.bucket === 'rs-media') demand(upload && request && media && upload.session_id === session.id && upload.request_id === request.id && Number(upload.size_bytes) === Number(media.size_bytes) && upload.content_type === media.content_type, 'Analyzer file is not reserved by its actual session/request.', 'NOT_ALLOWED', 403)
    if (upload) demand(upload.session_id === session.id && (body.bucket === 'rs-media' || upload.request_id === null), 'Stored file reservation belongs to a different session.', 'NOT_ALLOWED', 403)
    await adminGuard(); const info = await svc.storage.from(body.bucket).info(body.path); await adminGuard()
    const mime = info.data?.contentType?.toLowerCase() ?? '', size = Number(info.data?.size), ext = body.path.split('.').at(-1)
    demand(!info.error && info.data?.name === body.path && info.data?.bucketId === body.bucket && Number.isSafeInteger(size) && size > 0 && size <= (body.bucket === 'receipts' ? 10 : 100) * 1048576 && MIME_EXT[mime]?.includes(ext!) && (body.bucket !== 'receipts' || mime === 'image/jpeg') && (body.bucket !== 'job-photos' || ['image/jpeg','video/mp4','video/quicktime','video/webm'].includes(mime)) && (!upload || size === Number(upload.size_bytes) && mime === upload.content_type), 'Stored object is missing or differs from its actual metadata. No file was substituted.', 'MEDIA_UNAVAILABLE', 409)
    // Re-read the exact association as well as the entire selected provenance before signing.
    const associated = media ? await one('cleaner_analyzer_media','capture_id',{ capture_id:media.capture_id,request_id:request!.id,storage_path:body.path },adminGuard) : photo ? await one('photos','id',{ id:photo.id,job_id:job.id,property_id:job.property_id,storage_path:body.path },adminGuard) : await one('supply_runs','id',{ id:run!.id,job_id:job.id,property_id:job.property_id,cleaner_id:scope.cleaner_id,[run!.item_photo_path === body.path ? 'item_photo_path' : 'receipt_photo_path']:body.path },adminGuard)
    demand(associated, 'Stored media association changed. Refresh before downloading.', 'NOT_ALLOWED', 403)
    await stable(c,b); await adminGuard()
    const signed = await svc.storage.from(body.bucket).createSignedUrl(body.path,120)
    await adminGuard()
    if (signed.error) dbError(signed.error)
    demand(signed.data?.signedUrl, 'The actual private file is unavailable.', 'MEDIA_UNAVAILABLE', 409)
    return { data: { signedUrl: signed.data.signedUrl }, error: null }
  }
  async function review(body: Row, adminGuard: AdminGuard) {
    requireGuard(adminGuard); await adminGuard(); demand(id(body.job_id), 'Use an actual internal job ID.')
    const b = budget(), c = await context(adminGuard,b), session = c.sessions.find(s => s.job_id === body.job_id)
    if (!session) { await adminGuard(); return null }
    demand(typeof body.expected_updated_at === 'string' && /^\d{4}-\d\d-\d\dT.*(?:Z|[+-]\d\d:\d\d)$/.test(body.expected_updated_at) && Number.isFinite(Date.parse(body.expected_updated_at)), 'Use the actual native updated_at timestamp.')
    demand(['approve','corrections'].includes(body.decision) && (body.note == null || typeof body.note === 'string' && body.note.length <= 3000) && (body.decision !== 'corrections' || typeof body.note === 'string' && body.note.trim()), 'Use a valid decision and describe requested corrections.')
    const link = c.links.find(l => l.id === session.link_id)!
    demand(link.active === true && Date.parse(link.expires_at) > Date.now() && Date.parse(session.expires_at) > Date.now(), 'Earlier reports remain readable, but an expired or inactive capability cannot be revived for review.', 'SESSION_EXPIRED', 403)
    const selected = await one('tenouttaten_internal_sessions','token_hash',{ id:session.id,link_id:session.link_id,job_id:body.job_id },adminGuard)
    demand(selected && typeof selected.token_hash === 'string' && /^[0-9a-f]{64}$/.test(selected.token_hash), 'The selected test session cannot be authorized.', 'SIGN_IN', 401)
    await stable(c,b); await adminGuard()
    // The capability hash is server-local only. Native SQL asserts current mapping, expiry and CAS.
    const saved = await call('tenouttaten_internal_review',{ p_token_hash:selected.token_hash,p_job:body.job_id,p_expected:body.expected_updated_at,p_decision:body.decision,p_note:body.note ?? null })
    await adminGuard()
    return { data: { ok:saved.ok,job_id:saved.job_id,status:saved.status,updated_at:saved.updated_at }, error:null }
  }
  return { snapshot, download, review }
}
