import type { SupabaseClient } from '@supabase/supabase-js'

type Row = Record<string, any>
type Dependencies = {
  svc: SupabaseClient
  call: (name: string, args: Row, client?: SupabaseClient) => Promise<any>
  demand: (ok: unknown, message: string, code?: string, status?: number) => void
}
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const BUCKETS = new Set(['job-photos', 'receipts', 'rs-media', 'reference-photos'])
const absent = (error: any) => ['404', 'not_found', 'NoSuchKey'].includes(String(error?.statusCode ?? error?.status ?? error?.code))

/** No client-supplied object list is deletion authority. SQL independently derives,
 * freezes and fingerprints the exact approved native scope under the caller JWT.
 * Storage is deliberately not described as atomic with database finalization. */
export function createResetActions({ svc, call, demand }: Dependencies) {
  return async function reset(body: Row, client: SupabaseClient, guard: () => Promise<void>) {
    await guard()
    if (body.action === 'admin_reset_preview') {
      const data = await call('tenouttaten_internal_reset_preview', {}, client)
      await guard()
      return { data, error: null }
    }
    demand(body.action === 'admin_reset_confirm' && body.confirmation === 'RESET INTERNAL TESTS', 'Review the exact preview and type RESET INTERNAL TESTS.', 'INVALID_REQUEST', 400)
    const manifest = body.manifest
    demand(manifest && typeof manifest === 'object' && !Array.isArray(manifest) && /^[0-9a-f]{64}$/.test(manifest.hash), 'An exact server preview is required.', 'INVALID_REQUEST', 400)
    demand(Array.isArray(manifest.inventory?.objects) && manifest.inventory.objects.length <= 500, 'This reset exceeds the bounded 500-object Storage operation. Nothing was frozen or deleted.', 'RESET_LIMIT', 413)
    // The independently derived RPC rejects all stale/forged/blocked manifests
    // before any storage call or freeze side effect.
    const frozen = await call('tenouttaten_internal_reset_freeze', { p_manifest: manifest, p_confirmation: body.confirmation }, client)
    const deleted: Row[] = [], failed: Row[] = []
    const partial = (message: string) => ({ data: { ok: false, partial: true, freeze_id: frozen?.freeze_id ?? null, manifest,
      deleted_objects: deleted, failed_objects: failed, message: `${message} Links remain frozen. No automatic retry or unfreeze was attempted; inspect the retained exact manifest before further action.` }, error: null })
    try {
      demand(frozen?.ok === true && UUID.test(frozen.freeze_id) && frozen.manifest?.hash === manifest.hash && Array.isArray(frozen.storage_objects) && frozen.storage_objects.length <= 500, 'The exact freeze receipt was not confirmed.', 'RESET_UNCERTAIN', 409)
      const seen = new Set<string>()
      for (const object of frozen.storage_objects as Row[]) {
        demand(object && BUCKETS.has(object.bucket) && typeof object.path === 'string' && object.path.length > 0 && object.path.length <= 1024 && !/[\\\u0000-\u001f]/.test(object.path) && UUID.test(object.id), 'The frozen object pointer could not be verified.', 'RESET_UNCERTAIN', 409)
        const key = `${object.bucket}/${object.path}`
        demand(!seen.has(key), 'A duplicate frozen object pointer was refused.', 'RESET_UNCERTAIN', 409)
        seen.add(key)
      }
      const started = Date.now()
      for (const object of frozen.storage_objects as Row[]) {
        await guard()
        if (Date.now() - started > 75000) {
          failed.push({ bucket: object.bucket, path: object.path, stage: 'time_limit_not_attempted' })
          return partial('The bounded Storage time limit was reached. Remaining objects were not attempted.')
        }
        const store = svc.storage.from(object.bucket)
        const before = await store.info(object.path)
        if (before.error || !before.data || before.data.id !== object.id || (object.size_bytes != null && Number(before.data.size) !== Number(object.size_bytes))) {
          failed.push({ bucket: object.bucket, path: object.path, id: object.id, stage: 'identity_changed_or_unreadable_not_deleted' })
          return partial('A planned object was missing, changed or could not be verified before deletion. No deletion of that object was attempted.')
        }
        const removed = await store.remove([object.path])
        if (removed.error) {
          failed.push({ bucket: object.bucket, path: object.path, id: object.id, stage: 'storage_remove_unconfirmed' })
          return partial('A Storage deletion was not confirmed. Its outcome is uncertain.')
        }
        const after = await store.info(object.path)
        if (!after.error || !absent(after.error)) {
          failed.push({ bucket: object.bucket, path: object.path, id: object.id, stage: 'absence_unconfirmed_after_remove' })
          return partial('Storage removal returned, but actual object absence was not confirmed.')
        }
        deleted.push({ bucket: object.bucket, path: object.path, id: object.id, confirmed_absent: true })
      }
      await guard()
      const data = await call('tenouttaten_internal_reset_commit', { p_manifest: manifest, p_freeze_id: frozen.freeze_id }, client)
      demand(data?.ok === true && data.partial === false && data.freeze_id === frozen.freeze_id && data.manifest_hash === manifest.hash, 'Database finalization acknowledgement was not confirmed.', 'RESET_UNCERTAIN', 409)
      return { data: { ...data, deleted_objects: deleted }, error: null }
    } catch {
      return partial('The reset did not receive a complete final acknowledgement. Database finalization may have rolled back or its response may be uncertain; the listed Storage outcomes are separate.')
    }
  }
}
