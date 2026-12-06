// Internal invitation gateway. No visitor Auth accounts, browser cleaner JWTs, mocks or duplicated AI engine.
// Deploy with verify_jwt=false: this endpoint validates random capability hashes itself on EVERY request.
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { sendSms, smsReady } from '../_shared/sms.ts'
import { createManagerActions } from './manager.ts'
import { createResetActions } from './reset.ts'
import { createAdminTestLaunch } from './adminLaunch.ts'
import { createDelegatedManagerActions, mergeManagerPayloads } from './delegatedManager.ts'

type Row = Record<string, any>
type Scope = { id: string; link_id: string; job_id: string; cleaner_id: string; property_id: string; home_id: string; status: string; checked_in_at: string | null; checked_out_at: string | null; updated_at: string; launch_kind?: string; launched_by?: string | null }
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const CAP = /^[A-Za-z0-9_-]{43}$/
const EMAIL = 'tenouttaten-internal@royalstr-ops.app'
const NAME = 'TenOuttaTen Internal Testing'
const PROPERTY_ID = '21a2b118-e252-4e7d-9ab0-a016c06b8d94'
const HOME_ID = 'f9a60cb1-c419-4955-886b-1579fa21e136'
const TEMPLATE_ID = '0f57e0a1-2899-42d8-b16e-ff7e360dd3ac'
const url = Deno.env.get('SUPABASE_URL') ?? ''
const anonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? ''
const svc = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '', { auth: { persistSession: false, autoRefreshToken: false } })
const origins = (Deno.env.get('TENOUTTATEN_INTERNAL_ORIGINS') ?? 'https://tenouttaten.ca,https://www.tenouttaten.ca').split(',').map(s => s.trim()).filter(Boolean)
class Refused extends Error { constructor(readonly code: string, message: string, readonly status = 400) { super(message) } }
function demand(ok: unknown, message: string, code = 'INVALID_REQUEST', status = 400): asserts ok { if (!ok) throw new Refused(code, message, status) }
function id(v: unknown): v is string { return typeof v === 'string' && UUID.test(v) }
function randomCap() { return btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '') }
async function hash(v: unknown, invitation = false) { demand(typeof v === 'string' && (invitation ? /^[0-9a-f]{64}$/i.test(v) : CAP.test(v)), 'Use the invitation or session capability.', 'SIGN_IN', 401); return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(v))), n => n.toString(16).padStart(2, '0')).join('') }
function dbError(e: Row): never {
  const status = e.code === '42501' ? 403 : e.code === '40001' ? 409 : e.code === '54000' ? 429 : 400
  throw new Refused(e.code ?? 'DATABASE', e.message ?? 'OPS could not confirm this operation.', status)
}
async function call(name: string, args: Row, client: SupabaseClient = svc): Promise<any> { const { data, error } = await client.rpc(name, args); if (error) dbError(error); return data }
async function one(table: string, fields: string, filters: Row) { let q = svc.from(table).select(fields); for (const [k,v] of Object.entries(filters)) q = v === null ? q.is(k, null) : q.eq(k,v); const r = await q.limit(1).maybeSingle(); if (r.error) dbError(r.error); return r.data as Row | null }
async function list(table: string, fields: string, filters: Row, limit = 200): Promise<Row[]> { let q = svc.from(table).select(fields); for (const [k,v] of Object.entries(filters)) q = q.eq(k,v); const r = await q.limit(limit); if (r.error) dbError(r.error); return r.data as Row[] }
async function owned(table: string, value: unknown, s: Scope, nullable = false) {
  if (nullable && value == null) return null
  demand(id(value), 'Use an actual scoped record ID.')
  const row = await one(table, table === 'rs_rooms' ? 'id,property_id' : table === 'job_items' ? 'id,job_id,job_section_id,kind' : 'id,job_id', { id: value, [table === 'rs_rooms' ? 'property_id' : 'job_id']: table === 'rs_rooms' ? s.home_id : s.job_id })
  demand(row, 'The selected record does not belong to this session.', 'NOT_YOUR_JOB', 403)
  return row
}
async function requestOwned(value: unknown, s: Scope, mayStart = false) {
  demand(id(value), 'Use an actual request ID.')
  const r = await one('cleaner_analyzer_requests', 'id,job_id,cleaner_id,property_id,home_id,state', { id: value })
  if (!r && mayStart) return null
  demand(r && r.job_id === s.job_id && r.cleaner_id === s.cleaner_id && r.property_id === s.property_id && r.home_id === s.home_id, 'The Analyzer request does not belong to this session.', 'REQUEST_NOT_FOUND', 404)
  return r
}
function active(s: Scope) { demand(['in_progress','corrections_required'].includes(s.status), 'This job is not currently editable.', 'JOB_NOT_ACTIVE', 403) }

// Link validation must precede account provisioning. No reset or takeover of a conflicting existing identity.
async function provision(linkHash: string) {
  const l = await one('tenouttaten_internal_links', 'id,property_id,cleaner_id,active,expires_at', { key_hash: linkHash })
  demand(l && l.active && Date.parse(l.expires_at) > Date.now(), 'The invitation is invalid or expired.', 'SIGN_IN', 401)
  const p = await one('properties', 'id,name,notes,is_demo,make_cleans,hospitable_property_id,archived_at,rs_property_id,rs_link_verified_at,default_template_id', { id: l.property_id })
  demand(p && p.id === PROPERTY_ID && p.name.trim().toLowerCase() === 'the seton social' && p.notes?.includes('[TenOuttaTen internal testing]') && p.is_demo && !p.make_cleans && !p.hospitable_property_id && !p.archived_at && p.rs_property_id === HOME_ID && p.rs_link_verified_at && p.default_template_id === TEMPLATE_ID, 'The isolated, verified Seton property is not configured.', 'NOT_PROVISIONED', 409)
  const [home, template, room, section] = await Promise.all([
    one('rs_properties', 'id,name', { id:p.rs_property_id }), one('templates','id,property_id,archived_at',{id:p.default_template_id}),
    one('rs_rooms','id',{property_id:p.rs_property_id}), one('template_sections','id',{template_id:p.default_template_id}),
  ])
  demand(home?.name.trim().toLowerCase() === 'the seton social' && template && template.property_id === p.id && !template.archived_at && room && section, 'Seton must have its actual linked home, rooms and property checklist.', 'NOT_PROVISIONED', 409)
  let people = await list('profiles','id,email,full_name,role,active,is_test,must_change_password,phone',{email:EMAIL},2)
  demand(people.length <= 1, 'Conflicting internal service identity configuration.', 'IDENTITY_CONFLICT', 409)
  let cleanerId = people[0]?.id
  if (!cleanerId) {
    const created = await svc.auth.admin.createUser({ email:EMAIL,password:randomCap(),email_confirm:true,
      app_metadata:{tenouttaten_internal_service:true},user_metadata:{full_name:NAME} })
    if (created.error || !created.data.user) {
      // A concurrent valid bootstrap may have created it. Never reset credentials to resolve a collision.
      people = await list('profiles','id,email,full_name,role,active,is_test,must_change_password,phone',{email:EMAIL},2)
      demand(people.length === 1, 'Internal identity provisioning was not confirmed. No credentials were returned. Retry bootstrap explicitly.', 'IDENTITY_CONFLICT', 409)
      cleanerId = people[0].id
    } else {
      cleanerId = created.data.user.id
      const profile = await svc.from('profiles').upsert({id:cleanerId,email:EMAIL,full_name:NAME,role:'cleaner',active:true,is_test:false,must_change_password:false,phone:null,hourly_rate:0,minimum_hours:0},{onConflict:'id'})
      if (profile.error) dbError(profile.error)
    }
  }
  const [person, auth] = await Promise.all([
    one('profiles','id,email,full_name,role,active,is_test,must_change_password,phone',{id:cleanerId}), svc.auth.admin.getUserById(cleanerId),
  ])
  demand(!auth.error && auth.data.user?.email === EMAIL && auth.data.user.app_metadata?.tenouttaten_internal_service === true && person?.email === EMAIL && person.full_name === NAME && person.role === 'cleaner' && person.active && !person.is_test && !person.must_change_password && person.phone === null, 'The existing identity is not the marked internal service cleaner. It was not changed.', 'IDENTITY_CONFLICT', 409)
  demand(!l.cleaner_id || l.cleaner_id === cleanerId, 'The link is configured for a different identity.', 'IDENTITY_CONFLICT', 409)
  if (!l.cleaner_id) {
    const r = await svc.from('tenouttaten_internal_links').update({cleaner_id:cleanerId}).eq('id',l.id).is('cleaner_id',null)
    if (r.error) dbError(r.error)
  }
}

// Real cleaner JWT exists only in this server's memory and is never part of an endpoint response.
const jwtCache = new Map<string,{token:string;expires:number}>()
const jwtPending = new Map<string,Promise<string>>()
async function cleanerJWT(s: Scope): Promise<string> {
  const hit = jwtCache.get(s.cleaner_id); if (hit && hit.expires > Date.now()+60_000) return hit.token
  const pending = jwtPending.get(s.cleaner_id); if (pending) return pending
  const work = (async () => {
    const p = await one('profiles','id,email,full_name,role,active',{id:s.cleaner_id})
    let email = EMAIL
    if (s.launch_kind === 'admin_job') {
      // Only a freshly asserted, administrator-issued job capability reaches here.
      // Verify an EXISTING identity; never provision, reset a password or replace Auth.
      const auth = await svc.auth.admin.getUserById(s.cleaner_id)
      demand(p?.role === 'cleaner' && p.active === true && typeof p.email === 'string'
        && !auth.error && auth.data.user?.id === s.cleaner_id && auth.data.user.email === p.email
        && (!auth.data.user.banned_until || Date.parse(auth.data.user.banned_until) <= Date.now()),
      'The assigned active cleaner identity could not be verified.', 'SIGN_IN', 401)
      email = p.email
    } else demand(p?.email === EMAIL && p.full_name === NAME, 'Invalid internal service identity.', 'SIGN_IN', 401)
    const generated = await svc.auth.admin.generateLink({type:'magiclink',email})
    demand(!generated.error && generated.data.user?.id === s.cleaner_id && generated.data.properties?.hashed_token, 'The internal server identity could not be authenticated.', 'SERVER_AUTH', 502)
    const verifier = createClient(url,anonKey,{auth:{persistSession:false,autoRefreshToken:false}})
    const verified = await verifier.auth.verifyOtp({token_hash:generated.data.properties.hashed_token,type:'magiclink'})
    demand(!verified.error && verified.data.user?.id === s.cleaner_id && verified.data.session, 'The internal server identity could not be authenticated.', 'SERVER_AUTH', 502)
    const token = verified.data.session.access_token
    jwtCache.set(s.cleaner_id,{token,expires:(verified.data.session.expires_at ?? 0)*1000}); return token
  })()
  jwtPending.set(s.cleaner_id,work)
  try { return await work } finally { jwtPending.delete(s.cleaner_id) }
}
async function cleanerClient(s: Scope) { return createClient(url,anonKey,{global:{headers:{Authorization:`Bearer ${await cleanerJWT(s)}`}},auth:{persistSession:false,autoRefreshToken:false}}) }

// No relation expressions, SQL selectors, wildcard columns, all-business profiles or notifications.
const FIELDS: Record<string,string> = {
  profiles:'id,role,full_name,email,active,is_test,must_change_password',
  properties:'id,name,address,timezone,default_template_id,photo_path,lat,lng,checkin_radius_m,is_demo,make_cleans,rs_property_id',
  templates:'id,kind,property_id,name',
  template_sections:'id,template_id,position,title,instructions,mandatory,allow_na',
  template_items:'id,section_id,position,kind,label,required,allow_gallery',
  reference_photos:'id,section_id,property_id,storage_path,caption,position,created_at,media_kind',
  jobs:'id,property_id,cleaner_id,status,scheduled_start,scheduled_end,next_guest_checkin_at,external_source,external_id,special_instructions,updated_at,checked_in_at,checked_out_at,checkin_lat,checkin_lng,checkin_accuracy_m,checkin_distance_m,checkout_lat,checkout_lng,checkout_accuracy_m,checkout_distance_m,checkin_verification,checkout_verification,checkin_manual_reason,checkin_reviewed_by,checkin_reviewed_at,arrival_confirmed_at,submitted_at,readiness,readiness_note,incomplete_checkout,incomplete_reason,incomplete_open_rooms,fee,pay_type,additional_charges,payment_status,paid_at,offer_status,require_arrival_photo,final_checklist',
  job_sections:'id,job_id,source_section_id,position,title,instructions,mandatory,allow_na,status,not_applicable,notes,completed_at,reopened_at',
  job_items:'id,job_id,job_section_id,position,kind,label,required,allow_gallery,checked,checked_at',
  photos:'id,property_id,job_id,job_section_id,job_item_id,issue_id,photo_type,storage_path,caption,uploaded_by,uploaded_at',
  issues:'id,property_id,job_id,job_section_id,section_label,category,urgency,notes,status,reported_by,created_at',
  supply_items:'id,property_id,name,par,position',
  supply_counts:'id,job_id,supply_item_id,name,count,par,counted_at',
  supply_runs:'id,cleaner_id,property_id,job_id,amount,store,note,item_photo_path,receipt_photo_path,status,created_at,paid_at',
  cleaner_analyzer_requests:'id,job_id,cleaner_id,property_id,home_id,state,job_section_id,room_id,room_label,note,analysis,cleaner_view,analysis_model,analysis_attempts,analyzed_at,observation_id,issue_id,final,created_at,updated_at,submitted_at',
  cleaner_analyzer_media:'capture_id,request_id,kind,storage_path,content_type,size_bytes,device_time,created_at',
  rs_rooms:'id,property_id,name,floor,sort',
  rs_observations:'id,property_id,capture_id,room_id,text,data,model,created_at,kind,created_by,subject',
  rs_captures:'id,property_id,room_id,kind,storage_path,content_type,device_time,created_by,created_at',
}
async function sourceIds(s: Scope) { const rows = await list('job_sections','source_section_id',{job_id:s.job_id},1000); demand(rows.length<1000,'Too many configured sections.','READ_LIMIT',413); return [...new Set(rows.map(r=>r.source_section_id).filter(id))] }
async function scopeQuery(table: string, select: string, s: Scope) {
  // The plain-column allowlist above the caller is the runtime schema boundary. Dynamic selectors
  // otherwise trigger Supabase's recursive literal-selector type parser; never accept raw relations.
  let q: any = svc.from(table).select(select)
  if (table === 'profiles') return {query:q.eq('id',s.cleaner_id)}
  if (table === 'jobs') return {query:q.eq('id',s.job_id).eq('cleaner_id',s.cleaner_id).eq('property_id',s.property_id).eq('external_source','seed').eq('external_id',s.id)}
  if (table === 'properties') return {query:q.eq('id',s.property_id)}
  if (table === 'supply_items') return {query:q.eq('property_id',s.property_id)}
  if (table === 'rs_rooms') return {query:q.eq('property_id',s.home_id)}
  if (['templates','template_sections','template_items','reference_photos'].includes(table)) {
    const sources = await sourceIds(s)
    const sections = sources.length ? (await svc.from('template_sections').select('id,template_id').in('id',sources).limit(1000)) : {data:[],error:null}
    if (sections.error) dbError(sections.error)
    if (table === 'templates') return {query:q.in('id',[...new Set((sections.data??[]).map(r=>r.template_id))])}
    if (table === 'template_sections') return {query:q.in('id',sources)}
    q=q.in('section_id',sources)
    if (table === 'reference_photos') q=q.or(`property_id.is.null,property_id.eq.${s.property_id}`)
    return {query:q}
  }
  if (['cleaner_analyzer_media','rs_observations','rs_captures'].includes(table)) {
    const requests = await list('cleaner_analyzer_requests','id,observation_id',{job_id:s.job_id,cleaner_id:s.cleaner_id,property_id:s.property_id},200)
    demand(requests.length<200,'Too many Analyzer reports.','READ_LIMIT',413)
    if (table === 'rs_observations') return {query:q.eq('property_id',s.home_id).in('id',requests.map(r=>r.observation_id).filter(id))}
    if (table === 'cleaner_analyzer_media') return {query:q.in('request_id',requests.map(r=>r.id))}
    const media = requests.length ? await svc.from('cleaner_analyzer_media').select('capture_id').in('request_id',requests.map(r=>r.id)).limit(1400) : {data:[],error:null}
    if (media.error) dbError(media.error)
    return {query:q.eq('property_id',s.home_id).in('id',(media.data??[]).map(r=>r.capture_id))}
  }
  q=q.eq('job_id',s.job_id)
  if (['photos','issues','supply_runs','cleaner_analyzer_requests'].includes(table)) q=q.eq('property_id',s.property_id)
  if (['supply_runs','cleaner_analyzer_requests'].includes(table)) q=q.eq('cleaner_id',s.cleaner_id)
  return {query:q}
}
async function query(b: Row,s: Scope) {
  demand(typeof b.table==='string' && Object.hasOwn(FIELDS,b.table), 'This table is not exposed by the internal gateway.','NOT_ALLOWED',403)
  const allowed = new Set(FIELDS[b.table].split(','))
  const select = b.select ?? FIELDS[b.table]
  demand(typeof select==='string' && select.split(',').every((f:string)=>allowed.has(f.trim())), 'Only whitelisted plain column names can be selected.')
  let {query:q} = await scopeQuery(b.table,select,s)
  demand(b.filters==null || (Array.isArray(b.filters)&&b.filters.length<=12),'Invalid filters.')
  for (const f of b.filters??[]) { demand(f && allowed.has(f.column) && f.op==='eq' && (f.value===null || ['string','number','boolean'].includes(typeof f.value)), 'Only whitelisted equality filters are accepted.'); q=f.value===null?q.is(f.column,null):q.eq(f.column,f.value) }
  demand(b.order==null || (Array.isArray(b.order)&&b.order.length<=3),'Invalid order.')
  for (const o of b.order??[]) { demand(o&&allowed.has(o.column)&&typeof o.ascending==='boolean','Invalid ordering.'); q=q.order(o.column,{ascending:o.ascending}) }
  const offset=b.offset??0, limit=b.limit??200
  demand(Number.isInteger(offset)&&offset>=0&&offset<=10000&&Number.isInteger(limit)&&limit>=1&&limit<=200,'Use bounded pagination (1–200 rows).')
  q=q.range(offset,offset+limit-1)
  if (b.single===true || b.single==='maybeSingle') { const r=await q.maybeSingle(); return {data:r.data,error:r.error} }
  demand(b.single==null || b.single===false,'Invalid single mode.')
  const r=await q; return {data:r.data,error:r.error}
}

const MIME_EXT: Record<string,string[]> = {'image/jpeg':['jpg','jpeg'],'image/png':['png'],'image/webp':['webp'],'video/mp4':['mp4'],'video/quicktime':['mov'],'video/webm':['webm'],'audio/webm':['webm'],'audio/mp4':['m4a'],'audio/m4a':['m4a'],'audio/x-m4a':['m4a']}
async function ledger(bucket: unknown,path: unknown,s: Scope) {
  demand(typeof bucket==='string'&&['job-photos','receipts','rs-media'].includes(bucket)&&typeof path==='string'&&path.length<=512&&!/[\\%?#\s\u0000-\u001f]/.test(path),'Invalid media pointer.')
  const r=await one('tenouttaten_internal_uploads','id,session_id,bucket,path,size_bytes,content_type,request_id',{session_id:s.id,bucket,path})
  demand(r,'That object was not reserved by this session.','NOT_ALLOWED',403)
  return r
}
async function verifiedUpload(bucket: string,path: unknown,s: Scope) {
  const r=await ledger(bucket,path,s)
  await call('tenouttaten_internal_verify_upload',{p_token_hash:await currentHash(s),p_bucket:bucket,p_path:r.path})
  return r
}
// The request capability hash is never stored in the scope or returned as data.
const scopeHashes = new WeakMap<Scope,string>()
function currentHash(s: Scope) { const h=scopeHashes.get(s); demand(h,'Session hash missing.','SIGN_IN',401); return h }
async function invitationManager(s: Scope) {
  demand(s.launch_kind === 'seton_invite','Use the authenticated Manager Dashboard for management.','NOT_ALLOWED',403)
  const original = await one('tenouttaten_internal_sessions','token_hash',{id:s.id,link_id:s.link_id,job_id:s.job_id})
  // An administrator alias on an original invitation session is still job-only.
  // Only the ORIGINAL invitation token retains invitation-wide manager authority.
  demand(original?.token_hash === currentHash(s),'This job-scoped testing link cannot perform management.','NOT_ALLOWED',403)
}
async function existingNativePhoto(body: Row,s: Scope) {
  demand(s.launch_kind === 'admin_job' && body.bucket === 'job-photos','Only an existing photo on this administrator-issued job can be read.','NOT_ALLOWED',403)
  const parts = body.path.split('/'), filename = parts[1]?.split('.')
  demand(parts.length === 2 && parts[0] === s.job_id && filename?.length === 2 && id(filename[0]),'Stored photo path does not belong to this job.','NOT_ALLOWED',403)
  const photo = await one('photos','id,job_id,property_id,storage_path',{job_id:s.job_id,property_id:s.property_id,storage_path:body.path})
  demand(photo,'The existing photo is not attached to this job.','NOT_ALLOWED',403)
  const info = await svc.storage.from('job-photos').info(body.path)
  const mime = info.data?.contentType?.toLowerCase() ?? '', size = Number(info.data?.size)
  demand(!info.error && info.data?.name === body.path && info.data?.bucketId === 'job-photos'
    && Number.isSafeInteger(size) && size > 0 && size <= 100*1048576
    && ['image/jpeg','video/mp4','video/quicktime','video/webm'].includes(mime) && MIME_EXT[mime]?.includes(filename![1]),
  'The existing stored photo is missing or has unexpected metadata. No evidence was substituted.','MEDIA_UNAVAILABLE',409)
  const unchanged = await one('photos','id',{id:photo.id,job_id:s.job_id,property_id:s.property_id,storage_path:body.path})
  const scope = await call('tenouttaten_internal_assert',{p_token_hash:currentHash(s)})
  demand(unchanged && scope.id === s.id && scope.job_id === s.job_id && scope.property_id === s.property_id && scope.cleaner_id === s.cleaner_id,
    'The job or evidence association changed. Refresh before reading this file.','NOT_ALLOWED',403)
  // Read-only legacy evidence path: no invented upload reservation or registration.
}
async function upload(b: Row,s: Scope) {
  active(s)
  demand(['job-photos','receipts','rs-media'].includes(b.bucket)&&typeof b.path==='string'&&b.path.length<=512&&!/[\\%?#\s\u0000-\u001f]/.test(b.path),'Invalid upload destination.')
  const parts=b.path.split('/'), ext=parts.at(-1)?.split('.').at(-1)
  demand(typeof b.type==='string' && typeof ext==='string' && MIME_EXT[b.type]?.includes(ext),'The media MIME type and extension must match.','MEDIA_TYPE',415)
  let requestId=null, max=100*1048576
  if (b.bucket==='rs-media') {
    demand(parts.length===5&&parts[0]==='cleaning'&&parts[1]===s.job_id&&parts[2]===s.cleaner_id&&id(parts[3])&&id(parts[4].split('.')[0])&&parts[4].split('.').length===2,'Analyzer path must belong to this session job and request.')
    const r=await requestOwned(parts[3],s); demand(r && ['open','analyzed'].includes(r.state),'The request is not accepting uploads.','WRONG_STATE',409)
    requestId=parts[3]; max=(b.type.startsWith('image/')?15:b.type==='video/mp4'||b.type==='video/quicktime'?50:10)*1048576
  } else {
    demand(parts.length===2&&parts[0]===(b.bucket==='job-photos'?s.job_id:s.cleaner_id)&&id(parts[1].split('.')[0])&&parts[1].split('.').length===2,'Native object path must belong to this job or its server cleaner.')
    demand(b.type==='image/jpeg'||(b.bucket==='job-photos'&&['video/mp4','video/quicktime','video/webm'].includes(b.type)),'Use native JPEG evidence or job video.','MEDIA_TYPE',415)
    if (b.bucket==='receipts') max=10*1048576
  }
  demand(Number.isSafeInteger(b.size)&&b.size>0&&b.size<=max,'This upload exceeds the actual bucket/media limit.','MEDIA_TOO_LARGE',413)
  await call('tenouttaten_internal_reserve_upload',{p_token_hash:currentHash(s),p_bucket:b.bucket,p_path:b.path,p_size:b.size,p_type:b.type,p_request:requestId})
  const r=await svc.storage.from(b.bucket).createSignedUploadUrl(b.path,{upsert:false})
  if (r.error) return {data:null,error:{code:'UPLOAD_UNCERTAIN',message:'The upload reservation is saved but a signed URL was not confirmed. Verify the same path before retrying.'}}
  return {data:{signedUrl:r.data.signedUrl,token:r.data.token,path:r.data.path},error:null}
}
async function download(b: Row,s: Scope,referenceSources?: string[]) {
  demand(typeof b.path==='string'&&b.path.length<=512&&!/[\\%?#\s\u0000-\u001f]/.test(b.path),'Invalid private media pointer.')
  if (b.bucket==='reference-photos') {
    // Optional sources are supplied only by the server's verified manager configuration;
    // cleaner downloads retain their existing own-job source restriction.
    const sources=referenceSources??await sourceIds(s)
    const r=sources.length ? await svc.from('reference_photos').select('id,property_id').eq('storage_path',b.path).in('section_id',sources).or(`property_id.is.null,property_id.eq.${s.property_id}`).limit(1).maybeSingle() : {data:null,error:null}
    if(r.error) dbError(r.error); demand(r.data,'Reference is not attached to the Seton checklist.','NOT_ALLOWED',403)
    // Hydrate only a fixed parent-provided Seton asset; no arbitrary URLs, redirects or overwrite.
    const config=await one('tenouttaten_internal_links','asset_sources',{id:s.link_id})
    const source=config?.asset_sources?.[b.path]
    if(source!=null) {
      const filenames=['kitchen.webp','primary-bedroom.webp','living-room.webp','exterior.webp','refrigerator.webp','bathroom.webp','bedroom-2.webp','welcome-tray.webp','linencloset.jpeg','laundry.jpeg']
      demand(typeof source==='string' && filenames.some(name=>source===`https://www.tenouttaten.ca/clean/assets/seton-social/${name}`)
        && r.data.property_id===s.property_id && b.path===`${s.property_id}/${r.data.id}.${b.path.split('.').at(-1)}`
        && /\.(webp|jpeg)$/.test(b.path) && b.path.split('.').at(-1)===source.split('.').at(-1),'The configured public reference is not an approved Seton asset.','NOT_ALLOWED',403)
      const existing=await svc.storage.from('reference-photos').createSignedUrl(b.path,120)
      if(!existing.error && existing.data) return {data:{signedUrl:existing.data.signedUrl},error:null}
      const sourceResponse=await fetch(source,{redirect:'error',signal:AbortSignal.timeout(15000)})
      demand(sourceResponse.ok && Number(sourceResponse.headers.get('Content-Length')??0)<=15*1048576,'The approved Seton reference could not be loaded.','REFERENCE_UNAVAILABLE',502)
      const mime=sourceResponse.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase()
      const expected=source.endsWith('.webp')?'image/webp':'image/jpeg'
      demand(mime===expected,'The approved reference has an unexpected MIME type.','REFERENCE_UNAVAILABLE',502)
      const bytes=new Uint8Array(await sourceResponse.arrayBuffer())
      demand(bytes.length>12 && bytes.length<=15*1048576 && (expected==='image/jpeg' ? bytes[0]===255&&bytes[1]===216&&bytes[2]===255 : new TextDecoder().decode(bytes.slice(0,4))==='RIFF'&&new TextDecoder().decode(bytes.slice(8,12))==='WEBP'),'The reference did not contain valid bounded image bytes.','REFERENCE_UNAVAILABLE',502)
      const uploaded=await svc.storage.from('reference-photos').upload(b.path,bytes,{contentType:expected,upsert:false})
      if(uploaded.error) {
        // A concurrent hydration may have won. Verify exact bytes rather than accepting a 409 blindly.
        const check=await svc.storage.from('reference-photos').download(b.path)
        demand(!check.error&&check.data&&check.data.size===bytes.length,'Reference storage was not confirmed.','REFERENCE_UNAVAILABLE',502)
        const stored=new Uint8Array(await check.data.arrayBuffer())
        demand(stored.every((value,i)=>value===bytes[i]),'Existing reference bytes differ; no overwrite was attempted.','REFERENCE_UNAVAILABLE',409)
      }
    }
  } else {
    const reserved = s.launch_kind === 'admin_job' && b.bucket === 'job-photos'
      ? await one('tenouttaten_internal_uploads','id,session_id',{bucket:b.bucket,path:b.path}) : true
    if (reserved) await verifiedUpload(b.bucket,b.path,s)
    else await existingNativePhoto(b,s)
  }
  const r=await svc.storage.from(b.bucket).createSignedUrl(b.path,120)
  return {data:r.data?{signedUrl:r.data.signedUrl}:null,error:r.error}
}

const RPC_ARGS: Record<string,string[]> = {
  toggle_job_item:['p_item_id','p_checked'],save_section_notes:['p_section_id','p_notes'],section_missing:['p_section_id'],complete_section:['p_section_id'],mark_section_na:['p_section_id','p_reason'],
  report_issue:['p_job_id','p_section_id','p_category','p_urgency','p_notes'],register_photo:['p_job_id','p_section_id','p_item_id','p_issue_id','p_type','p_path','p_caption'],
  save_supply_counts:['p_job_id','p_counts'],submit_supply_run:['p_amount','p_store','p_note','p_item_path','p_receipt_path','p_job_id','p_message_id'],
  finish_clean:['p_job_id','p_lat','p_lng','p_accuracy','p_readiness','p_note','p_checklist'],clock_out_incomplete:['p_job_id','p_lat','p_lng','p_accuracy','p_reason','p_consent'],
}
async function rpc(b: Row,s: Scope) {
  demand(typeof b.name==='string'&&Object.hasOwn(RPC_ARGS,b.name)&&b.args&&typeof b.args==='object'&&!Array.isArray(b.args),'This RPC is not exposed.','NOT_ALLOWED',403)
  const a=b.args, keys=RPC_ARGS[b.name]
  demand(Object.keys(a).every(k=>keys.includes(k)),'Unexpected RPC argument.')
  if (b.name!=='section_missing') active(s)
  if ('p_job_id' in a) demand(a.p_job_id===s.job_id,'Only this session job is permitted.','NOT_YOUR_JOB',403)
  if ('p_section_id' in a) await owned('job_sections',a.p_section_id,s,['report_issue','register_photo'].includes(b.name))
  if ('p_item_id' in a) {
    const item=await owned('job_items',a.p_item_id,s,b.name==='register_photo')
    if(item&&b.name==='register_photo') demand(item.job_section_id===a.p_section_id&&item.kind==='photo','Photo checklist item does not match its section.')
  }
  if ('p_issue_id' in a) await owned('issues',a.p_issue_id,s,true)
  for(const k of ['p_notes','p_note','p_caption','p_reason','p_store']) if(a[k]!=null) demand(typeof a[k]==='string'&&a[k].length<=6000,'Text is too long or invalid.')
  if(b.name==='toggle_job_item') demand(typeof a.p_checked==='boolean','Use an actual checked value.')
  if(b.name==='mark_section_na') demand(typeof a.p_reason==='string'&&a.p_reason.trim().length>0,'Describe why the section is not applicable.')
  if(b.name==='register_photo') await verifiedUpload('job-photos',a.p_path,s)
  if(b.name==='submit_supply_run') {
    demand(a.p_job_id===s.job_id&&a.p_message_id==null&&typeof a.p_amount==='number'&&Number.isFinite(a.p_amount)&&a.p_amount>0&&a.p_amount<100000000&&a.p_item_path!==a.p_receipt_path,'Use this job and two distinct receipt photographs, not business host messages.')
    await verifiedUpload('receipts',a.p_item_path,s); await verifiedUpload('receipts',a.p_receipt_path,s)
  }
  if(b.name==='save_supply_counts') {
    demand(Array.isArray(a.p_counts)&&a.p_counts.length<=200,'Use bounded actual supply counts.')
    const supplies=await list('supply_items','id',{property_id:s.property_id},201)
    const ids=new Set(supplies.map(r=>r.id)), seen=new Set<string>()
    for(const c of a.p_counts) { demand(c&&ids.has(c.item_id)&&!seen.has(c.item_id)&&Number.isSafeInteger(c.count)&&c.count>=0&&c.count<=2147483647,'Supply count is not valid for Seton.'); seen.add(c.item_id) }
    demand(ids.size===seen.size,'Count all configured Seton supply items; no defaults are fabricated.')
  }
  if(['finish_clean','clock_out_incomplete'].includes(b.name)) return {data:await call('tenouttaten_internal_finish',{
    p_token_hash:currentHash(s),p_incomplete:b.name==='clock_out_incomplete',p_readiness:a.p_readiness??null,p_note:a.p_note??null,p_reason:a.p_reason??null,p_consent:a.p_consent===true}),error:null}
  const r=await (await cleanerClient(s)).rpc(b.name,a)
  return {data:r.data,error:r.error}
}

async function analyzer(b: Row,s: Scope,headers: HeadersInit) {
  const a=b.body
  const actions=['context','open_issues','start','add_media','remove_media','status','receipts','discard','submit','analyze']
  demand(a&&typeof a==='object'&&!Array.isArray(a)&&actions.includes(a.action),'Use the existing cleaner-analyzer wire action.')
  if(a.job_id!=null) demand(a.job_id===s.job_id,'Analyzer job must belong to this session.','NOT_YOUR_JOB',403)
  if(['context','open_issues','start','receipts'].includes(a.action)) demand(a.job_id===s.job_id,'An actual session job ID is required.')
  if(a.request_id!=null) await requestOwned(a.request_id,s,a.action==='start')
  if(!['context','open_issues','receipts'].includes(a.action)) demand(id(a.request_id),'An actual session request ID is required.')
  if(a.action==='submit') {
    await owned('issues',a.attach_to_issue_id,s,true)
    await owned('job_sections',a.final?.job_section_id,s,true)
    await owned('rs_rooms',a.final?.room_id,s,true)
  }
  if(a.action==='analyze') {
    await owned('job_sections',a.job_section_id,s,true); await owned('rs_rooms',a.room_id,s,true)
    const media=await list('cleaner_analyzer_media','storage_path,capture_id',{request_id:a.request_id},8)
    for(const m of media) await verifiedUpload('rs-media',m.storage_path,s)
    for(const capture of Object.keys(a.frames??{})) demand(media.some(m=>m.capture_id===capture),'Video frames are not for this session request.')
  }
  if(a.action==='add_media') {
    demand(id(a.capture_id)&&MIME_EXT[a.content_type],'Use an actual capture and supported media type.')
    const ext=MIME_EXT[a.content_type][0]
    const path=`cleaning/${s.job_id}/${s.cleaner_id}/${a.request_id}/${a.capture_id}.${ext}`
    await verifiedUpload('rs-media',path,s)
  }
  if(a.action==='remove_media') {
    const m=await one('cleaner_analyzer_media','capture_id,storage_path',{request_id:a.request_id,capture_id:a.capture_id})
    demand(m,'Media is not attached to this request.','REQUEST_NOT_FOUND',404); await ledger('rs-media',m.storage_path,s)
  }
  if(a.action==='analyze') await call('tenouttaten_internal_claim',{p_token_hash:currentHash(s),p_kind:'ai',p_to:null})
  // No SDK invoke wrapping: preserve the real gateway's HTTP status, JSON envelope and retry headers.
  const r=await fetch(`${url}/functions/v1/cleaner-analyzer`,{method:'POST',headers:{'Content-Type':'application/json',apikey:anonKey,Authorization:`Bearer ${await cleanerJWT(s)}`},body:JSON.stringify(a)})
  const h=new Headers(headers); h.set('Content-Type',r.headers.get('Content-Type')??'application/json'); if(r.headers.has('Retry-After')) h.set('Retry-After',r.headers.get('Retry-After')!)
  return new Response(await r.text(),{status:r.status,headers:h})
}
async function report(s: Scope) {
  const tables={job:'jobs',sections:'job_sections',items:'job_items',photos:'photos',issues:'issues',supplies:'supply_items',counts:'supply_counts',purchases:'supply_runs',references:'reference_photos',analyzer_reports:'cleaner_analyzer_requests',analyzer_media:'cleaner_analyzer_media',assessments:'rs_observations',captures:'rs_captures'}
  const data: Row={}
  for(const [key,table] of Object.entries(tables)) {
    const rows: Row[]=[]
    for(let offset=0;offset<=10000;offset+=200) {
      const r=await query({table,offset,limit:200},s); if(r.error) dbError(r.error)
      const page=r.data as Row[]; rows.push(...page); if(page.length<200) break
      demand(offset<10000,'Report exceeds bounded pagination. No partial complete report was returned.','READ_LIMIT',413)
    }
    data[key]=key==='job'?rows[0]??null:rows
  }
  data.provenance={source:'tenouttaten_internal_test',native_external_source:'seed',session_id:s.id,property_id:s.property_id,home_id:s.home_id}
  return {data,error:null}
}

const manager = createManagerActions({svc,call,one,demand,id,dbError,currentHash,download,fields:FIELDS,
  propertyId:PROPERTY_ID,homeId:HOME_ID,templateId:TEMPLATE_ID,cleanerEmail:EMAIL,cleanerName:NAME})
const delegatedManager = createDelegatedManagerActions({svc,call,one,demand,id,dbError,download,fields:FIELDS})
const reset = createResetActions({svc,call,demand})
const openAdminTestJob = createAdminTestLaunch({call,demand,id})
// Admin extensions still require actual OPS authority, not the anonymous gateway's
// service client or an internal cleaner capability. Never infer admin from a local role.
async function managerAdmin(req: Request) {
  const header=req.headers.get('Authorization')??''
  demand(/^Bearer [^\s]+$/i.test(header),'Sign in to OPS as an active administrator.','SIGN_IN',401)
  const token=header.slice(7), client=createClient(url,anonKey,{global:{headers:{Authorization:`Bearer ${token}`}},auth:{persistSession:false,autoRefreshToken:false}})
  let expected: string | null=null
  const guard=async () => {
    const auth=await svc.auth.getUser(token), user=auth.data.user
    demand(!auth.error&&user&&id(user.id)&&(!expected||expected===user.id),'The administrator session is invalid or changed.','SIGN_IN',401)
    const person=await one('profiles','id,role,active',{id:user.id})
    demand(person?.role==='admin'&&person.active===true,'An active OPS administrator is required.','NOT_ALLOWED',403)
    const role=await client.rpc('is_admin')
    demand(!role.error&&role.data===true,'OPS did not authorize this administrator.','NOT_ALLOWED',403)
    expected=user.id
  }
  await guard()
  return guard
}

export async function handle(req: Request): Promise<Response> {
  const origin=req.headers.get('Origin')??''
  const h: HeadersInit={'Access-Control-Allow-Origin':origins.includes(origin)?origin:origins[0]??'null','Access-Control-Allow-Headers':'content-type, apikey, x-client-info, authorization','Access-Control-Allow-Methods':'POST, OPTIONS','Vary':'Origin','Cache-Control':'no-store','Referrer-Policy':'no-referrer','Content-Type':'application/json'}
  const send=(data: unknown,status=200)=>new Response(JSON.stringify(data),{status,headers:h})
  let requestedAction=''
  if(req.method==='OPTIONS') return new Response(null,{status:204,headers:h})
  try {
    demand(Deno.env.get('TENOUTTATEN_INTERNAL_ENABLED')!=='false','Internal invitation testing is disabled.','DISABLED',503)
    demand(!origin || origins.includes(origin),'This origin is not approved for internal testing.','NOT_ALLOWED',403)
    demand(req.method==='POST','Use POST.','METHOD',405)
    demand(Number(req.headers.get('Content-Length')??0)<=25000000,'The request exceeds the media frame limit.','MEDIA_TOO_LARGE',413)
    const text=await req.text(); demand(text.length<=25000000,'The request exceeds the media frame limit.','MEDIA_TOO_LARGE',413)
    let b: Row; try { b=JSON.parse(text) } catch { throw new Refused('INVALID_REQUEST','Use a JSON request.') }
    demand(b&&typeof b==='object'&&!Array.isArray(b),'Use a JSON request object.')
    requestedAction=String(b.action??'')
    if(b.action==='bootstrap') {
      const linkHash=await hash(b.link_key,true)
      await provision(linkHash)
      const token=b.session_token??randomCap(), tokenHash=await hash(token)
      const s=await call('tenouttaten_internal_bootstrap',{p_link_hash:linkHash,p_session:crypto.randomUUID(),p_token_hash:tokenHash,p_resume_hash:b.session_token?tokenHash:null}) as Scope
      return send({session:{id:s.id,token,job_id:s.job_id,cleaner_id:s.cleaner_id,property_id:s.property_id},clock:{checked_in_at:s.checked_in_at,checked_out_at:s.checked_out_at}})
    }
    if (b.action==='admin_open_job') {
      const guard = await managerAdmin(req)
      const client = createClient(url,anonKey,{global:{headers:{Authorization:req.headers.get('Authorization')!}},auth:{persistSession:false,autoRefreshToken:false}})
      const result = await openAdminTestJob(b,client,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')??'')
      await guard()
      return send(result)
    }
    if (['admin_reset_preview','admin_reset_confirm'].includes(b.action)) {
      const guard = await managerAdmin(req)
      const client = createClient(url,anonKey,{global:{headers:{Authorization:req.headers.get('Authorization')!}},auth:{persistSession:false,autoRefreshToken:false}})
      return send(await reset(b,client,guard))
    }
    if(['admin_manager_snapshot','admin_manager_download','admin_manager_review'].includes(b.action)) {
      const guard=await managerAdmin(req)
      if(b.action==='admin_manager_snapshot') {
        const legacy = await manager.snapshot(null,guard)
        const delegated = await delegatedManager.snapshot(guard)
        await guard()
        return send({data:mergeManagerPayloads(legacy.data,delegated.data),error:null})
      }
      if(b.action==='admin_manager_download') {
        const delegated = await delegatedManager.download(b,guard)
        return send(delegated ?? await manager.download(b,null,guard))
      }
      const delegated = await delegatedManager.review(b,guard)
      return send(delegated ?? await manager.review(b,null,guard))
    }
    const tokenHash=await hash(b.session_token)
    const s=await call('tenouttaten_internal_assert',{p_token_hash:tokenHash}) as Scope
    scopeHashes.set(s,tokenHash)
    if(['manager_snapshot','manager_download','manager_review','review'].includes(b.action)) await invitationManager(s)
    switch(b.action) {
      case 'resume_job': {
        demand(b.job_id == null || b.job_id === s.job_id, 'Only this testing job can be resumed.', 'NOT_YOUR_JOB', 403)
        return send({session:{id:s.id,token:b.session_token,job_id:s.job_id,cleaner_id:s.cleaner_id,property_id:s.property_id},clock:{checked_in_at:s.checked_in_at,checked_out_at:s.checked_out_at}})
      }
      case 'manager_snapshot': return send(await manager.snapshot(s))
      case 'manager_download': return send(await manager.download(b,s))
      case 'manager_review': return send(await manager.review(b,s))
      case 'auth': return send({data:{user:{id:s.cleaner_id}},error:null})
      case 'query': return send(await query(b,s))
      case 'rpc': return send(await rpc(b,s))
      case 'analyzer': return await analyzer(b,s,h)
      case 'upload': return send(await upload(b,s))
      case 'download': return send(await download(b,s))
      case 'clock': {
        demand(['in','out'].includes(b.kind),'Choose an actual clock in or clock out.')
        const recorded=b.kind==='in'?s.checked_in_at:s.checked_out_at
        if(!recorded) {
          demand(typeof b.lat==='number'&&Number.isFinite(b.lat)&&b.lat>=-90&&b.lat<=90&&typeof b.lng==='number'&&Number.isFinite(b.lng)&&b.lng>=-180&&b.lng<=180&&typeof b.accuracy_m==='number'&&Number.isFinite(b.accuracy_m)&&b.accuracy_m>=0,'A real browser GPS fix, including accuracy, is required. No location was invented.','GPS_REQUIRED',400)
          demand(typeof b.captured_at==='string'&&/^\d{4}-\d\d-\d\dT.*(?:Z|[+-]\d\d:\d\d)$/.test(b.captured_at)&&Number.isFinite(Date.parse(b.captured_at))&&Date.parse(b.captured_at)>=Date.now()-30000&&Date.parse(b.captured_at)<=Date.now()+5000,'A fresh actual browser GPS capture timestamp is required.','GPS_REQUIRED',400)
        }
        // SQL returns recorded clocks unchanged; NULL here is deliberate, never a
        // fabricated fix/backfill attached to an earlier technical timestamp.
        return send({clock:await call('tenouttaten_internal_clock',{p_token_hash:tokenHash,p_kind:b.kind,p_lat:recorded?null:b.lat,p_lng:recorded?null:b.lng,p_accuracy_m:recorded?null:b.accuracy_m,p_captured_at:recorded?null:b.captured_at})})
      }
      case 'review': return send({data:await call('tenouttaten_internal_review',{p_token_hash:tokenHash,p_job:b.job_id,p_expected:b.expected_updated_at,p_decision:b.decision,p_note:b.note??null}),error:null})
      case 'report': demand(b.job_id==null||b.job_id===s.job_id,'Only this session job can be reported.','NOT_YOUR_JOB',403); return send(await report(s))
      case 'sms': {
        demand(b.consent===true&&typeof b.to==='string'&&/^\+[1-9]\d{7,14}$/.test(b.to),'Explicit consent and an E.164 recipient are required.')
        demand(smsReady(),'The existing SMS provider is not configured. No SMS was attempted.','SMS_UNAVAILABLE',503)
        const attempt=await call('tenouttaten_internal_claim',{p_token_hash:tokenHash,p_kind:'sms',p_to:b.to})
        try {
          const r=await sendSms(b.to,'TenOuttaTen internal test. This is a test message.')
          await call('tenouttaten_internal_sms_result',{p_token_hash:tokenHash,p_attempt:attempt,p_state:r.ok?'sent':'refused'})
          return send(r.ok?{data:{ok:true,status:'accepted',to:`***${b.to.slice(-4)}`},error:null}:{data:null,error:{code:'SMS_REFUSED',message:r.error??'The provider refused the message. The attempt is retained; no automatic retry.'}},r.ok?200:502)
        } catch {
          try { await call('tenouttaten_internal_sms_result',{p_token_hash:tokenHash,p_attempt:attempt,p_state:'uncertain'}) } catch { /* claimed ledger is already durable */ }
          return send({data:null,error:{code:'SMS_UNCERTAIN',message:'SMS outcome is uncertain. The attempt is retained and will not be retried automatically.'}},502)
        }
      }
      default: throw new Refused('INVALID_REQUEST','Unknown internal action.')
    }
  } catch(e) {
    if(requestedAction==='analyzer') {
      const code=e instanceof Refused ? e.code==='54000'?'LIMIT_REACHED':e.code==='42501'?'SIGN_IN':e.code : 'SERVER'
      return send({error:{code,message:e instanceof Refused?e.message:'The real Analyzer response was not confirmed. Read the same request status before retrying.',retry_after_seconds:null,receipt:null}},e instanceof Refused?e.status:502)
    }
    if(e instanceof Refused) return send({data:null,error:{code:e.code,message:e.message}},e.status)
    // Do not log request bodies, capabilities, magic links, provider credentials or server JWTs.
    return send({data:null,error:{code:'SERVER_UNCERTAIN',message:'The server did not confirm the result. Read the saved records before retrying; no automatic retry was made.'}},502)
  }
}
Deno.serve(handle)
