import crypto from "node:crypto";
import http from "node:http";
import { URL } from "node:url";
import { LOCAL_JWT_SECRET, bootstrapSupabaseBase, openLocalDb, signJwt, verifyJwt } from "./lib.mjs";

const PORT = Number(process.env.LOCAL_SUPABASE_PORT || 54321);
const HOST = "127.0.0.1";

const db = await openLocalDb();
await bootstrapSupabaseBase(db);

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const digest = crypto.scryptSync(password, salt, 32).toString("hex");
  return `${salt}:${digest}`;
}

function verifyPassword(password, stored) {
  const [salt, expected] = String(stored || "").split(":");
  if (!salt || !expected) return false;
  const actual = crypto.scryptSync(password, salt, 32).toString("hex");
  return crypto.timingSafeEqual(Buffer.from(actual, "hex"), Buffer.from(expected, "hex"));
}

function sendJson(res, status, data, extraHeaders = {}) {
  res.writeHead(status, {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, prefer, range",
    "Access-Control-Expose-Headers": "Content-Range",
    ...extraHeaders,
  });
  res.end(data === null ? "" : JSON.stringify(data));
}

async function readJson(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const raw = Buffer.concat(chunks).toString("utf8").trim();
  return raw ? JSON.parse(raw) : {};
}

function safeIdent(name) {
  if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(name)) {
    throw new Error(`Invalid SQL identifier: ${name}`);
  }
  return `"${name}"`;
}

function parseFilterParam(col, rawVal, params) {
  const parts = String(rawVal).split(".");
  const op = parts[0];
  const val = parts.slice(1).join(".");
  const ident = safeIdent(col);

  if (op === "eq") {
    if (val === "true" || val === "false") return `${ident} = '${val}'`;
    params.push(val);
    return `${ident} = $${params.length}`;
  }
  if (op === "neq") {
    if (val === "true" || val === "false") return `${ident} IS DISTINCT FROM '${val}'`;
    params.push(val);
    return `${ident} IS DISTINCT FROM $${params.length}`;
  }
  if (op === "ilike") {
    params.push(val.replace(/\*/g, "%"));
    return `${ident} ILIKE $${params.length}`;
  }
  if (op === "like") {
    params.push(val.replace(/\*/g, "%"));
    return `${ident} LIKE $${params.length}`;
  }
  if (op === "gt") {
    params.push(val);
    return `${ident} > $${params.length}`;
  }
  if (op === "gte") {
    params.push(val);
    return `${ident} >= $${params.length}`;
  }
  if (op === "lt") {
    params.push(val);
    return `${ident} < $${params.length}`;
  }
  if (op === "lte") {
    params.push(val);
    return `${ident} <= $${params.length}`;
  }
  if (op === "is") {
    if (val === "null") return `${ident} IS NULL`;
    if (val === "true") return `${ident} IS TRUE`;
    if (val === "false") return `${ident} IS FALSE`;
  }
  if (op === "in") {
    const inner = val.replace(/^\(/, "").replace(/\)$/, "");
    const items = inner ? inner.split(",").map((s) => s.replace(/^"|"$/g, "")) : [];
    if (items.length === 0) return "FALSE";
    const placeholders = items.map((item) => {
      params.push(item);
      return `$${params.length}`;
    });
    return `${ident} IN (${placeholders.join(", ")})`;
  }
  throw new Error(`Unsupported filter operator: ${op}`);
}

function resolveClaims(req) {
  const auth = req.headers.authorization || "";
  const apiKey = req.headers.apikey || "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : apiKey;
  const claims = verifyJwt(token, LOCAL_JWT_SECRET);
  if (!claims) return { role: "anon", claims: { role: "anon" } };
  const role = ["anon", "authenticated", "service_role"].includes(claims.role) ? claims.role : "anon";
  return { role, claims };
}

async function withPgContext(role, claims, fn) {
  await db.exec("BEGIN");
  try {
    await db.query("SELECT set_config('request.jwt.claims', $1, true)", [JSON.stringify(claims || {})]);
    await db.query("SELECT set_config('request.jwt.claim.sub', $1, true)", [String(claims?.sub || "")]);
    await db.query("SELECT set_config('request.jwt.claim.role', $1, true)", [String(role || "anon")]);
    await db.query("SELECT set_config('request.jwt.claim.email', $1, true)", [String(claims?.email || "")]);
    await db.exec(`SET LOCAL ROLE ${role};`);
    const out = await fn();
    await db.exec("COMMIT");
    return out;
  } catch (err) {
    await db.exec("ROLLBACK").catch(() => {});
    throw err;
  }
}

function buildWhereClause(searchParams, params) {
  const clauses = [];
  for (const [k, v] of searchParams.entries()) {
    if (["select", "order", "limit", "offset"].includes(k)) continue;
    clauses.push(parseFilterParam(k, v, params));
  }
  return clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : "";
}

const server = http.createServer(async (req, res) => {
  if (req.method === "OPTIONS") {
    return sendJson(res, 204, null);
  }

  try {
    const url = new URL(req.url || "/", `http://${HOST}:${PORT}`);

    if (url.pathname === "/health" || url.pathname === "/auth/v1/health") {
      await db.query("SELECT 1");
      return sendJson(res, 200, { ok: true, mode: "local-pglite", port: PORT });
    }

    // --- Auth v1 endpoints ---
    if (url.pathname === "/auth/v1/signup" && req.method === "POST") {
      const { email, password, data: meta } = await readJson(req);
      if (!email || !password) return sendJson(res, 400, { error: "Email and password required" });
      const cleanEmail = String(email).trim().toLowerCase();
      const hashed = hashPassword(password);
      const { rows } = await db.query(
        `INSERT INTO auth.users (email, encrypted_password, raw_user_meta_data)
         VALUES ($1, $2, $3::jsonb) RETURNING id, email, raw_user_meta_data, created_at`,
        [cleanEmail, hashed, JSON.stringify(meta || {})]
      );
      const user = rows[0];
      const nowSec = Math.floor(Date.now() / 1000);
      const accessToken = signJwt({
        aud: "authenticated",
        exp: nowSec + 3600 * 12,
        sub: user.id,
        email: user.email,
        role: "authenticated",
        aal: "aal1",
      });
      return sendJson(res, 200, { access_token: accessToken, token_type: "bearer", expires_in: 43200, user });
    }

    if (url.pathname === "/auth/v1/token" && req.method === "POST") {
      const grantType = url.searchParams.get("grant_type") || "password";
      const body = await readJson(req);
      if (grantType === "password") {
        const cleanEmail = String(body.email || "").trim().toLowerCase();
        const { rows } = await db.query(
          "SELECT id, email, encrypted_password, raw_user_meta_data FROM auth.users WHERE email = $1",
          [cleanEmail]
        );
        const user = rows[0];
        if (!user || !verifyPassword(body.password || "", user.encrypted_password)) {
          return sendJson(res, 400, { error: "invalid_grant", error_description: "Invalid login credentials" });
        }
        const nowSec = Math.floor(Date.now() / 1000);
        const accessToken = signJwt({
          aud: "authenticated",
          exp: nowSec + 3600 * 12,
          sub: user.id,
          email: user.email,
          role: "authenticated",
          aal: "aal1",
        });
        return sendJson(res, 200, {
          access_token: accessToken,
          refresh_token: accessToken,
          token_type: "bearer",
          expires_in: 43200,
          user: { id: user.id, email: user.email, role: "authenticated", user_metadata: user.raw_user_meta_data },
        });
      }
      return sendJson(res, 400, { error: "unsupported_grant_type" });
    }

    if (url.pathname === "/auth/v1/user" && req.method === "GET") {
      const { claims } = resolveClaims(req);
      if (!claims?.sub) return sendJson(res, 401, { error: "not_authenticated" });
      const { rows } = await db.query("SELECT id, email, raw_user_meta_data, created_at FROM auth.users WHERE id = $1", [
        claims.sub,
      ]);
      if (!rows[0]) return sendJson(res, 401, { error: "user_not_found" });
      return sendJson(res, 200, { ...rows[0], role: "authenticated" });
    }

    if (url.pathname === "/auth/v1/logout" && req.method === "POST") {
      return sendJson(res, 204, null);
    }

    if (url.pathname === "/auth/v1/factors" && req.method === "GET") {
      return sendJson(res, 200, { totp: [], all: [] });
    }

    // --- PostgREST v1 RPC ---
    if (url.pathname.startsWith("/rest/v1/rpc/")) {
      const fnName = url.pathname.replace("/rest/v1/rpc/", "").replace(/[^a-zA-Z0-9_]/g, "");
      const body = req.method === "GET" ? Object.fromEntries(url.searchParams.entries()) : await readJson(req);
      const { role, claims } = resolveClaims(req);

      const keys = Object.keys(body || {});
      const params = keys.map((k) => {
        const v = body[k];
        return v !== null && typeof v === "object" ? JSON.stringify(v) : v;
      });
      const namedArgs = keys.map((k, idx) => `${safeIdent(k)} => $${idx + 1}`).join(", ");
      const result = await withPgContext(role, claims, () =>
        db.query(`SELECT * FROM public.${safeIdent(fnName)}(${namedArgs});`, params)
      );
      if (result.rows.length === 1 && Object.keys(result.rows[0]).length === 1 && fnName in result.rows[0]) {
        return sendJson(res, 200, result.rows[0][fnName]);
      }
      return sendJson(res, 200, result.rows);
    }

    // --- PostgREST v1 Table CRUD ---
    if (url.pathname.startsWith("/rest/v1/")) {
      const table = url.pathname.replace("/rest/v1/", "").split("/")[0];
      const tableIdent = safeIdent(table);
      const { role, claims } = resolveClaims(req);
      const prefer = String(req.headers.prefer || "");
      const wantSingle = String(req.headers.accept || "").includes("application/vnd.pgrst.object+json");

      if (req.method === "GET" || req.method === "HEAD") {
        const params = [];
        const selectRaw = url.searchParams.get("select") || "*";
        const cols =
          selectRaw.trim() === "*"
            ? "*"
            : selectRaw
                .split(",")
                .map((c) => c.trim())
                .filter((c) => c && !c.includes("("))
                .map((c) => safeIdent(c))
                .join(", ") || "*";
        const whereSql = buildWhereClause(url.searchParams, params);
        const orderParam = url.searchParams.get("order");
        const orderSql = orderParam
          ? `ORDER BY ${orderParam
              .split(",")
              .map((o) => {
                const segs = o.split(".");
                const colIdent = safeIdent(segs[0]);
                const dirSql = segs[1] === "desc" ? "DESC" : "ASC";
                const nullsSql = segs[2] === "nullslast" ? " NULLS LAST" : segs[2] === "nullsfirst" ? " NULLS FIRST" : "";
                return `${colIdent} ${dirSql}${nullsSql}`;
              })
              .join(", ")}`
          : "";
        const limitVal = url.searchParams.get("limit");
        const offsetVal = url.searchParams.get("offset");
        const limitSql = limitVal ? `LIMIT ${Number(limitVal)}` : "";
        const offsetSql = offsetVal ? `OFFSET ${Number(offsetVal)}` : "";

        const data = await withPgContext(role, claims, async () => {
          const r = await db.query(`SELECT ${cols} FROM public.${tableIdent} ${whereSql} ${orderSql} ${limitSql} ${offsetSql};`, params);
          return r.rows;
        });

        const headers = prefer.includes("count=exact") ? { "Content-Range": `0-${Math.max(0, data.length - 1)}/${data.length}` } : {};
        if (req.method === "HEAD") {
          res.writeHead(200, { "Access-Control-Allow-Origin": "*", ...headers });
          return res.end();
        }
        if (wantSingle) {
          if (data.length === 0) return sendJson(res, 406, { code: "PGRST116", message: "0 rows returned" });
          return sendJson(res, 200, data[0], headers);
        }
        return sendJson(res, 200, data, headers);
      }

      if (req.method === "POST") {
        const body = await readJson(req);
        const rowsIn = Array.isArray(body) ? body : [body];
        if (rowsIn.length === 0) return sendJson(res, 400, { message: "Empty insert payload" });
        const keys = Object.keys(rowsIn[0]);
        const colSql = keys.map(safeIdent).join(", ");
        const params = [];
        const valuesSql = rowsIn
          .map((row) => {
            const ph = keys.map((k) => {
              const v = row[k];
              params.push(v !== null && typeof v === "object" ? JSON.stringify(v) : v);
              return `$${params.length}`;
            });
            return `(${ph.join(", ")})`;
          })
          .join(", ");
        const returning = prefer.includes("return=representation") ? "RETURNING *" : "";
        const inserted = await withPgContext(role, claims, () =>
          db.query(`INSERT INTO public.${tableIdent} (${colSql}) VALUES ${valuesSql} ${returning};`, params)
        );
        if (!returning) return sendJson(res, 201, null);
        return sendJson(res, 201, wantSingle ? inserted.rows[0] : inserted.rows);
      }

      if (req.method === "PATCH") {
        const body = await readJson(req);
        const keys = Object.keys(body || {});
        if (keys.length === 0) return sendJson(res, 400, { message: "Empty update payload" });
        const params = [];
        const setSql = keys
          .map((k) => {
            const v = body[k];
            params.push(v !== null && typeof v === "object" ? JSON.stringify(v) : v);
            return `${safeIdent(k)} = $${params.length}`;
          })
          .join(", ");
        const whereSql = buildWhereClause(url.searchParams, params);
        if (!whereSql) return sendJson(res, 400, { message: "PATCH requires filter" });
        const returning = prefer.includes("return=representation") ? "RETURNING *" : "";
        const updated = await withPgContext(role, claims, () =>
          db.query(`UPDATE public.${tableIdent} SET ${setSql} ${whereSql} ${returning};`, params)
        );
        if (!returning) return sendJson(res, 204, null);
        return sendJson(res, 200, wantSingle ? updated.rows[0] : updated.rows);
      }

      if (req.method === "DELETE") {
        const params = [];
        const whereSql = buildWhereClause(url.searchParams, params);
        if (!whereSql) return sendJson(res, 400, { message: "DELETE requires filter" });
        const deleted = await withPgContext(role, claims, () =>
          db.query(`DELETE FROM public.${tableIdent} ${whereSql} RETURNING *;`, params)
        );
        return sendJson(res, 200, deleted.rows);
      }
    }

    return sendJson(res, 404, { error: "Not found" });
  } catch (err) {
    const code = err?.code || "500";
    const status = code === "42501" ? 403 : code === "23505" ? 409 : 400;
    return sendJson(res, status, { error: err?.message || "Local Supabase error", code });
  }
});

server.listen(PORT, HOST, () => {
  console.log(`[local-supabase] Listening on http://${HOST}:${PORT} (PostgreSQL 17 PGlite)`);
});
