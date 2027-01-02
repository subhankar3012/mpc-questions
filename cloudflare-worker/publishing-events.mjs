// A hook acknowledgement only means queued. Completion needs a verified Pages result.
export async function requestPagesBuild(env, source, send = fetch) {
  const attempt_id = crypto.randomUUID()
  const key = env.SUPABASE_SERVICE_ROLE_KEY
  const base = env.SUPABASE_URL?.replace(/\/+$/, '')
  async function record(event_type) {
    if (!key || !base) return false
    try {
      const result = await send(base + '/rest/v1/publishing_events', {
        method: 'POST', redirect: 'manual', signal: AbortSignal.timeout(4000),
        headers: { apikey: key, Authorization: 'Bearer ' + key, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
        body: JSON.stringify({ attempt_id, source, event_type }),
      })
      return result.ok
    } catch { return false }
  }
  const tracked = await record('attempted')
  let status = 'unconfirmed'
  try {
    const response = await send(env.PAGES_DEPLOY_HOOK, { method: 'POST', redirect: 'manual' })
    status = response.ok ? 'queued' : 'rejected'
  } catch {
    // Never log a hook URL or repeat a request whose outcome is unknown.
  }
  if (!tracked || !await record(status)) console.warn('Build history incomplete', attempt_id)
  return status
}
