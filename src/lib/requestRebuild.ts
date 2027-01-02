import { supabase } from "@/lib/supabase"
import { WORKER_URL } from "@/services/storageService"

export async function requestRebuild() {
  const { data } = await supabase.auth.getSession()
  if (!data.session || !WORKER_URL) return false
  try {
    const response = await fetch(WORKER_URL + "/api/webhooks/paper-approved", {
      method: "POST",
      headers: { Authorization: "Bearer " + data.session.access_token, "Content-Type": "application/json" },
      body: JSON.stringify({ rebuild: true })
    })
    return response.ok
  } catch { return false }
}
