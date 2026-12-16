import { BufferJSON, initAuthCreds, proto } from "@whiskeysockets/baileys";

/**
 * Supabase-backed Baileys auth state (`whatsapp_auth_state` table)
 * Survives Render restarts/redeploys without losing WhatsApp session.
 */
export async function useSupabaseAuthState(supabase, sessionId = "mpc-main") {
  async function readData(keyId) {
    const { data, error } = await supabase
      .from("whatsapp_auth_state")
      .select("data")
      .eq("session_id", sessionId)
      .eq("key_id", keyId)
      .maybeSingle();

    if (error || !data?.data) return null;
    return JSON.parse(JSON.stringify(data.data), BufferJSON.reviver);
  }

  async function writeData(keyId, value) {
    const serialized = JSON.parse(JSON.stringify(value, BufferJSON.replacer));
    const { error } = await supabase.from("whatsapp_auth_state").upsert(
      {
        session_id: sessionId,
        key_id: keyId,
        data: serialized,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "session_id,key_id" }
    );
    if (error) {
      console.error(`[SupabaseAuth] Failed to write ${keyId}:`, error.message);
    }
  }

  async function removeData(keyId) {
    await supabase
      .from("whatsapp_auth_state")
      .delete()
      .eq("session_id", sessionId)
      .eq("key_id", keyId);
  }

  const creds = (await readData("creds")) || initAuthCreds();

  return {
    state: {
      creds,
      keys: {
        get: async (type, ids) => {
          const result = {};
          await Promise.all(
            ids.map(async (id) => {
              let value = await readData(`${type}-${id}`);
              if (type === "app-state-sync-key" && value) {
                value = proto.Message.AppStateSyncKeyData.fromObject(value);
              }
              result[id] = value;
            })
          );
          return result;
        },
        set: async (data) => {
          const tasks = [];
          for (const category of Object.keys(data)) {
            for (const id of Object.keys(data[category])) {
              const value = data[category][id];
              const keyId = `${category}-${id}`;
              tasks.push(value ? writeData(keyId, value) : removeData(keyId));
            }
          }
          await Promise.all(tasks);
        },
      },
    },
    saveCreds: () => writeData("creds", creds),
  };
}
