// Shared internal-test manager projection; never a business-admin adapter.
// These plain columns exactly mirror src/manager/opsReadTypes.ts OPS_READ_SCHEMA.
// Keep this deployment-local projection independent of frontend imports.
import type { SupabaseClient } from '@supabase/supabase-js'

type Row = Record<string, any>
type Scope = { id: string; link_id: string; job_id: string; cleaner_id: string; property_id: string; home_id: string; status: string; checked_in_at: string | null; checked_out_at: string | null; updated_at: string }
type Guard = (ok: unknown, message: string, code?: string, status?: number) => asserts ok
type Dependencies = {
  svc: SupabaseClient
  call: (name: string, args: Row) => Promise<any>
  one: (table: string, fields: string, filters: Row) => Promise<Row | null>
  demand: Guard
  id: (value: unknown) => value is string
  dbError: (error: Row) => never
  currentHash: (scope: Scope) => string
  download: (body: Row, scope: Scope, referenceSources?: string[]) => Promise<any>
  fields: Record<string, string>
  propertyId: string; homeId: string; templateId: string; cleanerEmail: string; cleanerName: string
}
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
const GPS_FIELDS = ['checkin_lat','checkin_lng','checkin_accuracy_m','checkin_gps_captured_at','checkout_lat','checkout_lng','checkout_accuracy_m','checkout_gps_captured_at']
const SESSION_FIELDS = 'id,link_id,job_id,expires_at,checked_in_at,checked_out_at,review_notes,created_at,' + GPS_FIELDS.join(',')
const LINK_FIELDS = 'id,property_id,cleaner_id,active,expires_at'
const PAGE = 200, MAX_ROWS = 10000, MAX_TOTAL = 50000, MAX_SESSIONS = 500, CHUNK = 80
const BEFORE_LEAVE = 'Every clean: before you leave'
const MIME_EXT: Record<string, string[]> = { 'image/jpeg': ['jpg','jpeg'], 'image/png': ['png'], 'image/webp': ['webp'], 'video/mp4': ['mp4'], 'video/quicktime': ['mov'], 'video/webm': ['webm'], 'audio/webm': ['webm'], 'audio/mp4': ['m4a'], 'audio/m4a': ['m4a'], 'audio/x-m4a': ['m4a'] }

export function createManagerActions(d: Dependencies) {
  const { svc, call, one, id, dbError } = d
  const demand: Guard = d.demand
  type Context = { sessions: Row[]; jobs: Row[]; cleanerId: string; links: Row[]; guard: () => Promise<void> }
  type ReadBudget = { total: number; tables: Map<string, number>; deadline: number }
  const budget = (): ReadBudget => ({ total: 0, tables: new Map(), deadline: Date.now() + 90000 })
  function incomplete(ok: unknown, message = 'The internal manager read was incomplete or changed. Refresh; no partial snapshot was returned.') {
    demand(ok, message, 'READ_INCOMPLETE', 409)
  }
  // Exact counts distinguish a short/capped page from a complete page. Stable PK ordering,
  // count-change and duplicate checks refuse incomplete pagination, not successful empties.
  async function read(table: string, columns: string, configure: (query: any) => any, b: ReadBudget, max = MAX_ROWS, key = 'id'): Promise<Row[]> {
    const rows: Row[] = []
    let count: number | null = null
    for (let offset = 0; ; offset += PAGE) {
      demand(Date.now() < b.deadline, 'Internal manager read exceeded its time bound. No partial result was returned.', 'READ_LIMIT', 413)
      const r = await configure(svc.from(table).select(columns, { count: 'exact' })).order(key, { ascending: true }).range(offset, offset + PAGE - 1).abortSignal(AbortSignal.timeout(Math.max(1, b.deadline - Date.now())))
      if (r.error) dbError(r.error)
      incomplete(Number.isSafeInteger(r.count) && r.count >= 0 && Array.isArray(r.data))
      demand(r.count <= max, 'Internal manager records exceed the bounded read. No partial result was returned.', 'READ_LIMIT', 413)
      incomplete(count === null || count === r.count)
      count = r.count
      incomplete(r.data.length === Math.min(PAGE, Math.max(0, (count as number) - offset)))
      rows.push(...r.data)
      if (rows.length === count) break
    }
    incomplete(new Set(rows.map(row => row[key])).size === rows.length)
    b.total += rows.length
    const tableTotal = (b.tables.get(table) ?? 0) + rows.length
    b.tables.set(table, tableTotal)
    demand(b.total <= MAX_TOTAL && tableTotal <= MAX_ROWS, 'Internal manager records exceed the bounded read. No partial result was returned.', 'READ_LIMIT', 413)
    return rows
  }
  async function readIds(table: string, columns: string, column: string, values: string[], configure: (q: any) => any, b: ReadBudget, key = 'id') {
    const rows: Row[] = [], ids = [...new Set(values)]
    for (let offset = 0; offset < ids.length; offset += CHUNK) rows.push(...await read(table, columns, q => configure(q.in(column, ids.slice(offset, offset + CHUNK))), b, MAX_ROWS, key))
    incomplete(new Set(rows.map(row => row[key])).size === rows.length)
    return rows
  }
  function scope(c: Context, session: Row, job: Row): Scope {
    return { id: session.id, link_id: session.link_id, job_id: job.id, cleaner_id: c.cleanerId, property_id: d.propertyId, home_id: d.homeId, status: job.status, checked_in_at: session.checked_in_at, checked_out_at: session.checked_out_at, updated_at: job.updated_at }
  }
  async function context(s: Scope | null, adminGuard?: () => Promise<void>): Promise<Context> {
    const guard = s ? async () => {
      const latest = await call('tenouttaten_internal_assert', { p_token_hash: d.currentHash(s) })
      demand(latest.id === s.id && latest.link_id === s.link_id && latest.job_id === s.job_id && latest.property_id === d.propertyId && latest.home_id === d.homeId && latest.cleaner_id === s.cleaner_id, 'The current internal capability changed.', 'SIGN_IN', 401)
    } : adminGuard
    demand(guard, 'Fresh administrator authentication is required.', 'SIGN_IN', 401)
    await guard()
    // Reset removes test properties/links, not the ordinary manager's business data.
    // Discover exact saved reports before requiring the service account. An unbound
    // invitation alone is empty, but clearing a retired link's cleaner does not erase
    // its saved session -> seeded job provenance. Never infer scope from seed alone.
    if (!s) {
      const b = budget()
      const links = await read('tenouttaten_internal_links', LINK_FIELDS, q => q.eq('property_id', d.propertyId).eq('launch_kind', 'seton_invite'), b, MAX_SESSIONS)
      const sessions = await readIds('tenouttaten_internal_sessions', SESSION_FIELDS, 'link_id', links.map(link => link.id), q => q, b)
      demand(sessions.length <= MAX_SESSIONS, 'At most 500 internal sessions can be read. No partial snapshot was returned.', 'READ_LIMIT', 413)
      const candidates = await readIds('jobs', COLUMNS.jobs, 'id', sessions.map(row => row.job_id), q => q.eq('property_id', d.propertyId).eq('external_source', 'seed'), b)
      const byJob = new Map(candidates.map(job => [job.id, job])), byLink = new Map(links.map(link => [link.id, link]))
      const mapped = sessions.filter(row => {
        const job = byJob.get(row.job_id), link = byLink.get(row.link_id)
        return id(row.id) && id(row.job_id) && job?.external_id === row.id && id(job.cleaner_id)
          && link && (link.cleaner_id === null || link.cleaner_id === job.cleaner_id)
      })
      if (!mapped.length) {
        await guard()
        return { sessions: [], jobs: [], cleanerId: '', links: [], guard }
      }
      const person = await one('profiles', 'id,email,full_name,role,active,is_test', { email: d.cleanerEmail, full_name: d.cleanerName })
      demand(person && id(person.id) && person.role === 'cleaner' && person.active && !person.is_test, 'The designated internal cleaner is not configured.', 'NOT_PROVISIONED', 409)
      demand(await call('tenouttaten_internal_property_ok', { p_property: d.propertyId, p_cleaner: person.id }) === true, 'The verified isolated Seton property is not configured.', 'NOT_PROVISIONED', 409)
      const authorized = mapped.filter(row => byJob.get(row.job_id)!.cleaner_id === person.id)
      return { sessions: authorized, jobs: authorized.map(row => byJob.get(row.job_id)!), cleanerId: person.id,
        links: links.filter(link => link.cleaner_id === null || link.cleaner_id === person.id), guard }
    }
    const person = await one('profiles', 'id,email,full_name,role,active,is_test', { email: d.cleanerEmail, full_name: d.cleanerName })
    demand(person && id(person.id) && person.role === 'cleaner' && person.active && !person.is_test && (!s || s.cleaner_id === person.id), 'The designated internal cleaner is not configured.', 'NOT_PROVISIONED', 409)
    demand(await call('tenouttaten_internal_property_ok', { p_property: d.propertyId, p_cleaner: person.id }) === true, 'The verified isolated Seton property is not configured.', 'NOT_PROVISIONED', 409)
    const b = budget()
    const links = await read('tenouttaten_internal_links', LINK_FIELDS, q => {
      q = q.eq('property_id', d.propertyId).eq('cleaner_id', person.id).eq('launch_kind', 'seton_invite')
      return s ? q.eq('id', s.link_id) : q
    }, b, MAX_SESSIONS)
    if (s) demand(links.length === 1 && links[0].active && Date.parse(links[0].expires_at) > Date.now(), 'The current invitation is inactive or expired.', 'SIGN_IN', 401)
    const sessions = await readIds('tenouttaten_internal_sessions', SESSION_FIELDS, 'link_id', links.map(l => l.id), q => q, b)
    demand(sessions.length <= MAX_SESSIONS, 'At most 500 internal sessions can be read. No partial snapshot was returned.', 'READ_LIMIT', 413)
    const candidates = await readIds('jobs', COLUMNS.jobs, 'id', sessions.map(row => row.job_id), q => q.eq('property_id', d.propertyId).eq('cleaner_id', person.id).eq('external_source', 'seed'), b)
    const byJob = new Map(candidates.map(job => [job.id, job]))
    // Expiry does not erase saved reports. Read only positive provenance: exact native
    // job -> session -> authorized link -> pinned property + marked service cleaner.
    const mapped = sessions.filter(row => id(row.id) && id(row.job_id) && byJob.get(row.job_id)?.external_id === row.id)
    const jobs = mapped.map(row => byJob.get(row.job_id)!)
    if (s) demand(mapped.some(row => row.id === s.id && row.job_id === s.job_id), 'The current job is no longer positively mapped.', 'SIGN_IN', 401)
    return { sessions: mapped, jobs, cleanerId: person.id, links, guard }
  }
  async function configuration(c: Context, b: ReadBudget) {
    const [properties, profiles, seton, global] = await Promise.all([
      read('properties', COLUMNS.properties, q => q.eq('id', d.propertyId), b),
      read('profiles', COLUMNS.profiles, q => q.eq('id', c.cleanerId), b),
      read('templates', COLUMNS.templates, q => q.eq('id', d.templateId).eq('property_id', d.propertyId).eq('kind', 'cleaning').is('archived_at', null), b),
      read('templates', COLUMNS.templates, q => q.is('property_id', null).eq('name', BEFORE_LEAVE).eq('kind', 'cleaning').is('archived_at', null), b),
    ])
    demand(properties.length === 1 && profiles.length === 1 && seton.length === 1 && properties[0].default_template_id === d.templateId && global.length === 1, 'Seton and its actual global BeforeLeave checklist must be configured unambiguously.', 'NOT_PROVISIONED', 409)
    const templates = [...seton, ...global]
    const template_sections = await readIds('template_sections', COLUMNS.template_sections, 'template_id', templates.map(t => t.id), q => q, b)
    demand(template_sections.some(s => s.template_id === d.templateId) && template_sections.some(s => s.template_id === global[0].id), 'Required actual checklist sections are missing.', 'NOT_PROVISIONED', 409)
    const sectionIds = template_sections.map(s => s.id)
    const [template_items, reference_photos, supply_items, app_settings] = await Promise.all([
      readIds('template_items', COLUMNS.template_items, 'section_id', sectionIds, q => q, b),
      readIds('reference_photos', COLUMNS.reference_photos, 'section_id', sectionIds, q => q.or(`property_id.is.null,property_id.eq.${d.propertyId}`), b),
      read('supply_items', COLUMNS.supply_items, q => q.eq('property_id', d.propertyId), b),
      read('app_settings', COLUMNS.app_settings, q => q.eq('id', 1), b),
    ])
    demand(app_settings.length === 1, 'Actual attendance-display settings are missing; no defaults were fabricated.', 'NOT_PROVISIONED', 409)
    return { properties, profiles, templates, template_sections, template_items, reference_photos, supply_items, app_settings }
  }
  async function snapshot(s: Scope | null, adminGuard?: () => Promise<void>) {
    const c = await context(s, adminGuard)
    if (!s && c.sessions.length === 0) {
      await c.guard()
      return { data: { rows: Object.fromEntries(Object.keys(COLUMNS).map(table => [table, []])), internal_sessions: [], analyzer_reports: [], analyzer_media: [], assessments: [], captures: [], journal: [] }, error: null }
    }
    const b = budget(), config = await configuration(c, b)
    const jobs = c.jobs, jobIds = jobs.map(job => job.id)
    const rows: Record<string, Row[]> = Object.fromEntries(Object.keys(COLUMNS).map(table => [table, []]))
    Object.assign(rows, config, { jobs })
    for (const table of ['job_sections','job_items','photos','issues','supply_counts','supply_runs']) {
      rows[table] = await readIds(table, COLUMNS[table], 'job_id', jobIds, q => {
        if (['photos','issues','supply_runs'].includes(table)) q = q.eq('property_id', d.propertyId)
        if (table === 'supply_runs') q = q.eq('cleaner_id', c.cleanerId)
        return q
      }, b)
    }
    const sections = new Map(rows.job_sections.map(row => [row.id, row])), items = new Map(rows.job_items.map(row => [row.id, row])), issues = new Map(rows.issues.map(row => [row.id, row]))
    const sources = new Set(config.template_sections.map(row => row.id))
    const supplies = new Set(config.supply_items.map(row => row.id))
    for (const row of rows.job_sections) incomplete(row.source_section_id === null || sources.has(row.source_section_id), 'A mapped job references a checklist outside the designated Seton configuration. No snapshot was returned.')
    for (const row of rows.job_items) incomplete(sections.get(row.job_section_id)?.job_id === row.job_id)
    for (const row of rows.issues) incomplete(!row.job_section_id || sections.get(row.job_section_id)?.job_id === row.job_id)
    for (const row of rows.photos) {
      const section = row.job_section_id ? sections.get(row.job_section_id) : null, item = row.job_item_id ? items.get(row.job_item_id) : null, issue = row.issue_id ? issues.get(row.issue_id) : null
      incomplete((!row.job_section_id || section?.job_id === row.job_id) && (!row.job_item_id || (item?.job_id === row.job_id && item?.kind === 'photo' && (!section || item?.job_section_id === section.id))) && (!row.issue_id || (issue?.job_id === row.job_id && (!issue?.job_section_id || !(section || item) || issue?.job_section_id === (section?.id ?? item?.job_section_id)))))
    }
    for (const row of rows.supply_counts) incomplete(!row.supply_item_id || supplies.has(row.supply_item_id))
    // ca_receipt is the existing SQL projection of these fields. Read stored versions,
    // not ca_status/ca_receipts, so earlier expired sessions remain readable without
    // taking locks, invoking AI, or turning a read into another action.
    const analyzer_reports = await readIds('cleaner_analyzer_requests', d.fields.cleaner_analyzer_requests + ',media_version,analyzed_version,attached_to_existing', 'job_id', jobIds, q => q.eq('cleaner_id', c.cleanerId).eq('property_id', d.propertyId).eq('home_id', d.homeId), b)
    const analyzer_media = await readIds('cleaner_analyzer_media', d.fields.cleaner_analyzer_media, 'request_id', analyzer_reports.map(row => row.id), q => q, b, 'capture_id')
    const assessments = await readIds('rs_observations', d.fields.rs_observations, 'id', analyzer_reports.map(row => row.observation_id).filter(id), q => q.eq('property_id', d.homeId).eq('created_by', c.cleanerId), b)
    const captures = await readIds('rs_captures', d.fields.rs_captures, 'id', analyzer_media.map(row => row.capture_id), q => q.eq('property_id', d.homeId).eq('created_by', c.cleanerId), b)
    const assessmentIds = new Set(assessments.map(row => row.id)), captureById = new Map(captures.map(row => [row.id, row]))
    for (const request of analyzer_reports) {
      incomplete(!request.job_section_id || sections.get(request.job_section_id)?.job_id === request.job_id)
      incomplete(!request.issue_id || issues.get(request.issue_id)?.job_id === request.job_id)
      incomplete(!request.observation_id || assessmentIds.has(request.observation_id))
      const media = analyzer_media.filter(row => row.request_id === request.id)
      for (const m of media) {
        validatePointer('rs-media', m.storage_path)
        incomplete(m.storage_path.startsWith(`cleaning/${request.job_id}/${c.cleanerId}/${request.id}/`))
        const capture = captureById.get(m.capture_id)
        if (request.state === 'submitted') incomplete(capture && capture.storage_path === m.storage_path && capture.kind === m.kind && capture.content_type === m.content_type)
      }
      const assessment = assessments.find(row => row.id === request.observation_id)
      if (assessment) incomplete(!assessment.capture_id || media.some(m => m.capture_id === assessment.capture_id))
      request.receipt = {
        request_id: request.id, job_id: request.job_id, state: request.state,
        media: media.map(m => ({ capture_id: m.capture_id, kind: m.kind })),
        analysis_current: request.state === 'analyzed' && request.analyzed_version === request.media_version,
        analysis_attempts: request.analysis_attempts, assessment_id: request.observation_id, issue_id: request.issue_id,
        attached_to_existing: request.attached_to_existing, created_at: request.created_at, updated_at: request.updated_at, submitted_at: request.submitted_at,
      }
    }
    // Prepare every actual reference through the existing strict hydration path,
    // sequentially (never fabricate a missing image or hydrate arbitrary URLs).
    const preferred = s ? c.sessions.find(row => row.id === s.id) : c.sessions[0]
    if (config.reference_photos.length) {
      demand(preferred, 'A mapped internal session is required to prepare reference media.', 'NOT_PROVISIONED', 409)
      const target = scope(c, preferred, c.jobs.find(job => job.id === preferred.job_id)!)
      for (const path of new Set(config.reference_photos.map(row => row.storage_path))) {
        demand(Date.now() < b.deadline, 'Reference preparation exceeded its time bound. No partial snapshot was returned.', 'READ_LIMIT', 413)
        await c.guard()
        const result = await d.download({ bucket: 'reference-photos', path }, target, config.template_sections.map(row => row.id))
        demand(!result.error && result.data?.signedUrl, 'An actual configured reference is unavailable. No substitute was returned.', 'REFERENCE_UNAVAILABLE', 502)
      }
    }
    // Recheck authorization and provenance at the end; this is a paginated current
    // read, not a transaction or an immutable submission-history claim.
    const latest = await context(s, adminGuard)
    incomplete(JSON.stringify(latest.sessions.map(row => [row.id, row.job_id])) === JSON.stringify(c.sessions.map(row => [row.id, row.job_id])))
    incomplete(JSON.stringify(latest.jobs.map(row => [row.id, row.updated_at, row.status])) === JSON.stringify(c.jobs.map(row => [row.id, row.updated_at, row.status])))
    await c.guard()
    const latestSessions = new Map(latest.sessions.map(row => [row.id, row]))
    return { data: {
      rows,
      internal_sessions: c.sessions.map(row => {
        const saved = latestSessions.get(row.id)!
        return { job_id: row.job_id, checked_in_at: saved.checked_in_at, checked_out_at: saved.checked_out_at, review_notes: saved.review_notes, created_at: saved.created_at, submitted_at: c.jobs.find(job => job.id === row.job_id)!.submitted_at,
          ...Object.fromEntries(GPS_FIELDS.map(field => [field, saved[field]])) }
      }),
      analyzer_reports, analyzer_media, assessments, captures, journal: [],
    }, error: null }
  }
  function validatePointer(bucket: unknown, path: unknown): asserts path is string {
    demand(typeof bucket === 'string' && ['job-photos','receipts','rs-media','reference-photos'].includes(bucket) && typeof path === 'string' && path.length > 0 && path.length <= 512 && !/[\\%?#\s\u0000-\u001f]/.test(path) && !path.includes('://') && path.split('/').every(part => part && part !== '.' && part !== '..'), 'Invalid private media pointer.')
  }
  async function download(body: Row, s: Scope | null, adminGuard?: () => Promise<void>) {
    validatePointer(body.bucket, body.path)
    const c = await context(s, adminGuard)
    if (body.bucket === 'reference-photos') {
      const config = await configuration(c, budget())
      const reference = config.reference_photos.find(row => row.storage_path === body.path)
      demand(reference, 'The reference is not attached to the designated Seton checklist.', 'NOT_ALLOWED', 403)
      // Existing strict source whitelist, bounded byte validation and no-overwrite
      // hydration. Use a real same-scope link with the configured source, never a URL
      // from the caller. References are not upload-ledger objects.
      const preferred = s ? c.sessions.find(row => row.id === s.id) : c.sessions[0]
      demand(preferred, 'A positively mapped internal session is required for reference access.', 'NOT_ALLOWED', 403)
      const target = scope(c, preferred, c.jobs.find(job => job.id === preferred.job_id)!)
      await c.guard()
      const result = await d.download(body, target, config.template_sections.map(row => row.id))
      await c.guard()
      return result
    }
    const upload = await one('tenouttaten_internal_uploads', 'id,session_id,bucket,path,size_bytes,content_type,request_id', { bucket: body.bucket, path: body.path })
    const session = upload ? c.sessions.find(row => row.id === upload.session_id) : null
    demand(upload && session, 'This object is not reserved by a positively mapped session in the authorized internal scope.', 'NOT_ALLOWED', 403)
    const job = c.jobs.find(row => row.id === session.job_id)!
    const parts = body.path.split('/'), file = parts.at(-1)!.split('.'), ext = file.at(-1)
    demand(file.length === 2 && id(file[0]) && MIME_EXT[upload.content_type]?.includes(ext!), 'Stored path and reserved MIME type do not match.', 'MEDIA_TYPE', 415)
    if (body.bucket === 'rs-media') {
      demand(parts.length === 5 && parts[0] === 'cleaning' && parts[1] === job.id && parts[2] === c.cleanerId && id(parts[3]) && parts[3] === upload.request_id, 'Analyzer path is not mapped to its upload session.', 'NOT_ALLOWED', 403)
      const request = await one('cleaner_analyzer_requests', 'id,job_id,cleaner_id,property_id,home_id', { id: upload.request_id, job_id: job.id, cleaner_id: c.cleanerId, property_id: d.propertyId, home_id: d.homeId })
      demand(request, 'The upload request is not in the authorized internal scope.', 'NOT_ALLOWED', 403)
    } else {
      demand(parts.length === 2 && parts[0] === (body.bucket === 'job-photos' ? job.id : c.cleanerId) && upload.request_id === null, 'Native path is not mapped to its upload session.', 'NOT_ALLOWED', 403)
      demand(body.bucket === 'receipts' ? upload.content_type === 'image/jpeg' : ['image/jpeg','video/mp4','video/quicktime','video/webm'].includes(upload.content_type), 'Native media does not match the existing upload policy.', 'MEDIA_TYPE', 415)
    }
    // Same validation as tenouttaten_internal_verify_upload, using the SDK's actual
    // Storage metadata endpoint: the target's expired capability cannot be used by
    // that RPC for historical downloads. Never accept same cleaner/home as ownership.
    const info = await svc.storage.from(body.bucket).info(body.path)
    demand(!info.error && info.data && info.data.name === body.path && info.data.bucketId === body.bucket && Number.isSafeInteger(Number(info.data.size)) && Number(info.data.size) === Number(upload.size_bytes) && info.data.contentType?.toLowerCase() === upload.content_type, 'Stored object is missing or differs from the reserved size or MIME type. No download was substituted.', 'MEDIA_UNAVAILABLE', 409)
    await c.guard()
    const [mappedSession, mappedJob, mappedLink] = await Promise.all([
      one('tenouttaten_internal_sessions', 'id', { id: session.id, link_id: session.link_id, job_id: job.id }),
      one('jobs', 'id', { id: job.id, property_id: d.propertyId, cleaner_id: c.cleanerId, external_source: 'seed', external_id: session.id }),
      one('tenouttaten_internal_links', 'id,cleaner_id', { id: session.link_id, property_id: d.propertyId, ...(s ? { cleaner_id: c.cleanerId } : { launch_kind: 'seton_invite' }) }),
    ])
    demand(mappedSession && mappedJob && mappedLink && (mappedLink.cleaner_id === c.cleanerId || !s && mappedLink.cleaner_id === null), 'The stored media job mapping changed. Refresh before downloading.', 'NOT_ALLOWED', 403)
    const signed = await svc.storage.from(body.bucket).createSignedUrl(body.path, 120)
    await c.guard()
    return { data: signed.data ? { signedUrl: signed.data.signedUrl } : null, error: signed.error }
  }
  async function review(body: Row, s: Scope | null, adminGuard?: () => Promise<void>) {
    demand(id(body.job_id), 'Use an actual internal job ID.')
    demand(typeof body.expected_updated_at === 'string' && /^\d{4}-\d\d-\d\dT.*(?:Z|[+-]\d\d:\d\d)$/.test(body.expected_updated_at) && Number.isFinite(Date.parse(body.expected_updated_at)), 'Use the actual native updated_at timestamp, not a display revision.')
    demand(['approve','corrections'].includes(body.decision) && (body.note == null || typeof body.note === 'string' && body.note.length <= 3000), 'Use approve or corrections and a note of at most 3000 characters.')
    demand(body.decision !== 'corrections' || typeof body.note === 'string' && body.note.trim().length > 0, 'Describe the internal test corrections.')
    const c = await context(s, adminGuard), session = c.sessions.find(row => row.job_id === body.job_id)
    demand(session, 'Only a positively mapped internal test job in the authorized scope may be reviewed.', 'NOT_YOUR_JOB', 403)
    demand(Date.parse(session.expires_at) > Date.now(), 'This earlier report remains readable, but its session has expired and cannot be reviewed.', 'SESSION_EXPIRED', 403)
    const link = c.links.find(row => row.id === session.link_id)
    demand(link && link.cleaner_id === c.cleanerId && link.active && Date.parse(link.expires_at) > Date.now(), 'This earlier report remains readable, but its invitation is inactive, unbound or expired and cannot be reviewed.', 'SIGN_IN', 401)
    // Retrieve only the selected session's hash after positive mapping. It remains
    // server-local and is never merged into any response, scope or log.
    const target = await one('tenouttaten_internal_sessions', 'token_hash', { id: session.id, link_id: session.link_id, job_id: body.job_id })
    demand(target && typeof target.token_hash === 'string' && /^[0-9a-f]{64}$/.test(target.token_hash), 'The selected session could not be authorized.', 'SIGN_IN', 401)
    await c.guard()
    const saved = await call('tenouttaten_internal_review', { p_token_hash: target.token_hash, p_job: body.job_id, p_expected: body.expected_updated_at, p_decision: body.decision, p_note: body.note ?? null })
    return { data: { ok: saved.ok, job_id: saved.job_id, status: saved.status, updated_at: saved.updated_at }, error: null }
  }
  return { snapshot, download, review }
}
