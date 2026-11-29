import {
  getManifestJson,
  getServiceWorkerJs,
  renderDashboardHtml,
  ICON_PNG_B64,
  BADGE_PNG_B64,
} from "./dashboard";

function base64ToUint8Array(base64: string): Uint8Array {
  const binaryString = atob(base64);
  const bytes = new Uint8Array(binaryString.length);
  for (let i = 0; i < binaryString.length; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

export interface Env {
  DB: D1Database;
  SCHEDULE_EMAIL?: string;
  SCHEDULE_PASSWORD?: string;
  SUPABASE_ANON_KEY?: string;
  NTFY_TOPIC?: string;
  TEST_MODE?: string;
  VAPID_PUBLIC_KEY?: string;
  VAPID_PRIVATE_KEY?: string;
  VAPID_SUBJECT?: string;
  GITHUB_TOKEN?: string;
  NOTION_TOKEN?: string;
  NOTION_INTEGRATION_TOKEN?: string;
  NOTION_CLIENT_ID?: string;
  NOTION_CLIENT_SECRET?: string;
  NOTION_REDIRECT_URI?: string;
}

const SUPABASE_AUTH_URL = "https://YOUR_SUPABASE_PROJECT.supabase.co/auth/v1/token?grant_type=password";
const SCHEDULE_URL = "https://YOUR_SCHEDULE_SITE";
const COOKIE_NAME = "sb-YOUR_SUPABASE_PROJECT-auth-token";
// Llave pública anónima del frontend de Work Schedule (no es un secreto nuestro, es la API key pública del sitio)
const WORK_SCHEDULE_PUBLIC_ANON_KEY = "YOUR_SUPABASE_ANON_KEY";

const USER_SESSION_COOKIE = "work_schedule_session";

async function hashToken(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, "0")).join("");
}

function cookieValue(request: Request, name: string): string | null {
  return request.headers.get("Cookie")?.split(";").map(x => x.trim()).find(x => x.startsWith(name + "="))?.slice(name.length + 1) || null;
}

const LOGIN_HTML = `<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#07170f"><link rel="icon" href="/icon.png"><title>Acceso | WORK SCHEDULE MONITOR</title><style>*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;padding:24px;background:radial-gradient(ellipse at 50% 0,#163522,#040d08 65%);color:#f0fdf4;font:16px system-ui,sans-serif}.card{width:min(100%,430px);padding:36px;border:1px solid #34d39938;border-radius:24px;background:#091e14e8;box-shadow:0 24px 80px #0008}.mark{color:#bef264;font-size:12px;letter-spacing:.18em;font-weight:800}.dot{display:inline-block;width:9px;height:9px;border-radius:50%;background:#a3e635;margin-right:9px}h1{font-size:28px;margin:20px 0 8px}p{color:#a7f3d0a8;line-height:1.55;margin:0 0 26px}.field{display:block;margin:18px 0 0;color:#a7f3d0;font-size:13px}input{display:block;width:100%;margin-top:8px;border:1px solid #34d39942;border-radius:12px;background:#05130c;color:white;padding:14px;font:inherit;outline:none}input:focus{border-color:#a3e635;box-shadow:0 0 0 3px #a3e63522}button{width:100%;margin-top:24px;border:0;border-radius:12px;background:#a3e635;color:#071009;font-weight:800;padding:14px;font-size:15px;cursor:pointer}button:disabled{opacity:.6;cursor:wait}.hint{font-size:12px;margin-top:18px;color:#6ee7b7a8;text-align:center}.error{min-height:20px;margin-top:14px;color:#fda4af;font-size:13px;text-align:center}.apk-link{margin-top:16px;text-align:center}.apk-link a{color:#bef264;font-size:13px;text-decoration:none;font-weight:600}.apk-link a:hover{text-decoration:underline}</style><main class="card"><div class="mark"><span class="dot"></span>WORK SCHEDULE MONITOR</div><h1>Inicia sesión</h1><p>Usa tu cuenta de trabajador de Work Schedule. Tu contraseña se valida con Work Schedule y no se guarda en este sistema.</p><form id="login"><label class="field">Usuario o Correo Work Schedule<input name="email" type="text" autocomplete="username" placeholder="jorge o jorge@..." required></label><label class="field">Contraseña<input name="password" type="password" autocomplete="current-password" required></label><button id="submit">Continuar</button><div class="error" id="error" role="alert"></div></form><div class="apk-link"><a href="/apk"> Descargar APK para Android (v1.1.0)</a></div><div class="hint">Los accesos y el navegador de este dispositivo se registran para administrar sesiones.</div></main><script>document.querySelector('#login').addEventListener('submit',async e=>{e.preventDefault();const b=document.querySelector('#submit'),m=document.querySelector('#error');b.disabled=true;b.textContent='Validando…';m.textContent='';try{const r=await fetch('/api/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(Object.fromEntries(new FormData(e.target)))});const d=await r.json();if(!r.ok)throw Error(d.error||'No se pudo iniciar sesión');location.replace('/')}catch(x){m.textContent=x.message}finally{b.disabled=false;b.textContent='Continuar'}});</script></html>`;

// Claves para system_cache en Cloudflare D1
const CACHE_KEY_SESSION = "supabase_session";
const CACHE_KEY_LAST_ALERT_AT = "last_alert_at";
const CACHE_KEY_LAST_REG_OPEN = "last_registration_open";

interface CachedSessionData {
  session: any;
  expiresAt: number; // timestamp epoch en milisegundos
}

interface AlertCooldownResult {
  cooldownMs: number;
  intervalDesc: string;
}

// Helper: base64url encode utf-8 string
function base64UrlEncode(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

// Build Supabase session cookie header
function buildCookieHeader(sessionData: unknown): string {
  const rawJson = JSON.stringify(sessionData);
  const b64 = base64UrlEncode(rawJson);
  const value = `base64-${b64}`;
  const chunkSize = 3180;

  if (value.length <= chunkSize) {
    return `${COOKIE_NAME}=${value}`;
  }

  const chunks: string[] = [];
  for (let i = 0; i < value.length; i += chunkSize) {
    chunks.push(value.slice(i, i + chunkSize));
  }
  return chunks.map((chunk, idx) => `${COOKIE_NAME}.${idx}=${chunk}`).join("; ");
}

// D1 Cache Helpers (system_cache)
async function getCacheValue(db: D1Database | undefined, key: string): Promise<string | null> {
  if (!db) return null;
  try {
    const row = await db.prepare("SELECT value FROM system_cache WHERE key = ?").bind(key).first<{ value: string }>();
    return row?.value ?? null;
  } catch {
    return null;
  }
}

async function setCacheValue(db: D1Database | undefined, key: string, value: string): Promise<void> {
  if (!db) return;
  try {
    await db.prepare(`
      INSERT INTO system_cache (key, value, updated_at)
      VALUES (?, ?, datetime('now'))
      ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at
    `).bind(key, value).run();
  } catch (err) {
    console.error("Error guardando valor en system_cache D1:", err);
  }
}

// Authenticate against Work Schedule's Supabase backend
async function loginSupabase(email: string, pass: string, anonKey: string): Promise<any> {
  const resp = await fetch(SUPABASE_AUTH_URL, {
    method: "POST",
    headers: {
      apikey: anonKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ email, password: pass }),
  });

  if (!resp.ok) {
    const errText = await resp.text();
    throw new Error(`Error HTTP ${resp.status} en Supabase: ${errText}`);
  }

  return await resp.json();
}

// Get cached session or perform login if expired / forced
async function getOrRefreshSession(
  db: D1Database | undefined,
  email: string,
  pass: string,
  anonKey: string,
  forceRefresh = false
): Promise<{ session: any; cookieHeader: string; fromCache: boolean }> {
  const now = Date.now();

  if (db && !forceRefresh) {
    try {
      const raw = await getCacheValue(db, CACHE_KEY_SESSION);
      if (raw) {
        const cached: CachedSessionData = JSON.parse(raw);
        // La sesión es válida si le quedan al menos 5 minutos antes de expirar
        if (cached.expiresAt && cached.expiresAt > now + 5 * 60 * 1000) {
          return {
            session: cached.session,
            cookieHeader: buildCookieHeader(cached.session),
            fromCache: true,
          };
        }
      }
    } catch (err) {
      console.warn("Fallo leyendo cache de sesión en D1:", err);
    }
  }

  // Si no hay cache, está vencida o se forzó refresh:
  const session = await loginSupabase(email, pass, anonKey);
  const cookieHeader = buildCookieHeader(session);

  // Calcular expiración: session.expires_at en Supabase es timestamp UNIX en segundos
  let expiresAt = now + 3600 * 1000;
  if (typeof session.expires_at === "number") {
    expiresAt = session.expires_at > 1e11 ? session.expires_at : session.expires_at * 1000;
  } else if (typeof session.expires_in === "number") {
    expiresAt = now + session.expires_in * 1000;
  }

  if (db) {
    try {
      const payload: CachedSessionData = { session, expiresAt };
      await setCacheValue(db, CACHE_KEY_SESSION, JSON.stringify(payload));
    } catch (err) {
      console.warn("Fallo persistiendo cache de sesión en D1:", err);
    }
  }

  return { session, cookieHeader, fromCache: false };
}

export interface UserAuthContext {
  userId: string;
  email: string;
  userName: string;
  userRole: string;
  workerId?: string;
  cookieHeader: string;
  isCustomSession: boolean;
}

export async function resolveAuthContext(
  request: Request,
  env: Env,
  allowMasterFallback = false
): Promise<UserAuthContext | null> {
  // 1. Verificar sesión activa del usuario autenticado en user_sessions
  const token = cookieValue(request, USER_SESSION_COOKIE);
  if (token && env.DB) {
    try {
      const tokenHash = await hashToken(token);
      const row = await env.DB.prepare(
        "SELECT user_id, email, user_name, user_role, worker_id, work_schedule_session_json FROM user_sessions WHERE token_hash = ? AND expires_at > datetime('now')"
      ).bind(tokenHash).first<{
        user_id: string;
        email: string;
        user_name?: string;
        user_role?: string;
        worker_id?: string;
        work_schedule_session_json?: string;
      }>();

      if (row) {
        let cookieHeader = "";
        if (row.work_schedule_session_json) {
          try {
            const sessionObj = JSON.parse(row.work_schedule_session_json);
            const nowSec = Math.floor(Date.now() / 1000);
            if (sessionObj.expires_at && sessionObj.expires_at < nowSec + 300 && sessionObj.refresh_token) {
              try {
                const refreshRes = await fetch("https://YOUR_SUPABASE_PROJECT.supabase.co/auth/v1/token?grant_type=refresh_token", {
                  method: "POST",
                  headers: { apikey: WORK_SCHEDULE_PUBLIC_ANON_KEY, "Content-Type": "application/json" },
                  body: JSON.stringify({ refresh_token: sessionObj.refresh_token })
                });
                if (refreshRes.ok) {
                  const refreshed = await refreshRes.json() as any;
                  if (refreshed.access_token) {
                    Object.assign(sessionObj, refreshed);
                    await env.DB.prepare(
                      "UPDATE user_sessions SET work_schedule_session_json = ? WHERE token_hash = ?"
                    ).bind(JSON.stringify(sessionObj), tokenHash).run();
                  }
                }
              } catch (refErr) {
                console.warn("Fallo renovando token Supabase:", refErr);
              }
            }
            cookieHeader = buildCookieHeader(sessionObj);
          } catch (pErr) {
            console.warn("Fallo deserializando sesión de usuario:", pErr);
          }
        }

        if (cookieHeader) {
          return {
            userId: row.user_id,
            email: row.email,
            userName: row.user_name || row.email.replace(/@login\.work-schedule\.local$/i, ""),
            userRole: row.user_role || "Host",
            workerId: row.worker_id,
            cookieHeader,
            isCustomSession: true,
          };
        }
      }
    } catch (dbErr) {
      console.warn("Error resolviendo sesión de usuario en D1:", dbErr);
    }
  }

  // 2. Solo si se solicita explícitamente (ej: tareas de sistema sin cookie), usar credenciales maestras
  if (allowMasterFallback) {
    const masterEmail = env.SCHEDULE_EMAIL?.trim();
    const masterPassword = env.SCHEDULE_PASSWORD?.trim();
    if (masterEmail && masterPassword) {
      try {
        const authData = await getOrRefreshSession(env.DB, masterEmail, masterPassword, WORK_SCHEDULE_PUBLIC_ANON_KEY);
        return {
          userId: authData.session?.user?.id || "master",
          email: masterEmail,
          userName: "YOUR_NAME",
          userRole: "Host",
          workerId: "YOUR_WORKER_ID",
          cookieHeader: authData.cookieHeader,
          isCustomSession: false,
        };
      } catch (masterErr) {
        console.warn("Error en fallback maestro:", masterErr);
      }
    }
  }

  return null;
}

// Fetch availability RSC payload
async function fetchAvailabilityRsc(cookieHeader: string, startDate: string, dayDate: string): Promise<string> {
  const url = `${SCHEDULE_URL}/availability?start=${startDate}&day=${dayDate}&_rsc=1`;
  const resp = await fetch(url, {
    method: "GET",
    headers: {
      RSC: "1",
      Cookie: cookieHeader,
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/130.0.0.0",
    },
  });

  if (!resp.ok) {
    throw new Error(`Error HTTP ${resp.status} consultando Work Schedule availability.`);
  }

  return await resp.text();
}

// --- FASE 4: WEB PUSH (VAPID RFC 8292) & CALENDAR MODULE ---

export const DEFAULT_VAPID_PUBLIC_KEY = "YOUR_VAPID_PUBLIC_KEY";
export const DEFAULT_VAPID_PRIVATE_KEY = "YOUR_VAPID_PRIVATE_KEY";
export const DEFAULT_VAPID_SUBJECT = "YOUR_VAPID_SUBJECT";

// Helper: base64url string from Uint8Array or ArrayBuffer
function arrayBufferToBase64Url(buffer: ArrayBuffer | Uint8Array): string {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

// Helper: base64url to Uint8Array
function base64UrlToUint8Array(b64url: string): Uint8Array {
  const b64 = b64url.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (b64url.length % 4)) % 4);
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

// Genera cabecera de autenticación VAPID (RFC 8292) usando Web Crypto nativo
export async function createVapidAuthHeader(
  endpoint: string,
  subject: string,
  pubKeyB64Url: string,
  privKeyB64Url: string
): Promise<{ authorization: string; cryptoKeyHeader: string }> {
  const aud = new URL(endpoint).origin;
  const exp = Math.floor(Date.now() / 1000) + 12 * 3600; // 12 horas

  const headerObj = { typ: "JWT", alg: "ES256" };
  const claimsObj = { aud, exp, sub: subject };

  const headerPart = base64UrlEncode(JSON.stringify(headerObj));
  const claimsPart = base64UrlEncode(JSON.stringify(claimsObj));
  const unsignedToken = `${headerPart}.${claimsPart}`;

  // Coordenadas X e Y de la clave pública P-256 no comprimida (65 bytes)
  const pubBytes = base64UrlToUint8Array(pubKeyB64Url);
  const x = arrayBufferToBase64Url(pubBytes.subarray(1, 33));
  const y = arrayBufferToBase64Url(pubBytes.subarray(33, 65));

  const jwk = {
    kty: "EC",
    crv: "P-256",
    x,
    y,
    d: privKeyB64Url,
  };

  const cryptoKey = await crypto.subtle.importKey(
    "jwk",
    jwk,
    { name: "ECDSA", namedCurve: "P-256" },
    false,
    ["sign"]
  );

  const sigBuf = await crypto.subtle.sign(
    { name: "ECDSA", hash: "SHA-256" },
    cryptoKey,
    new TextEncoder().encode(unsignedToken)
  );

  const sigPart = arrayBufferToBase64Url(sigBuf);
  const jwt = `${unsignedToken}.${sigPart}`;

  return {
    authorization: `vapid t=${jwt}, k=${pubKeyB64Url}`,
    cryptoKeyHeader: `p256ecdsa=${pubKeyB64Url}`,
  };
}

// Dispara notificación Web Push a los dispositivos suscritos registrados en D1
export async function sendWebPushToSubscribers(
  db: D1Database | undefined,
  payload: { title: string; body: string; url?: string },
  env: Env
): Promise<{ sent: number; failed: number; total: number }> {
  if (!db) return { sent: 0, failed: 0, total: 0 };

  const pubKey = env.VAPID_PUBLIC_KEY || DEFAULT_VAPID_PUBLIC_KEY;
  const privKey = env.VAPID_PRIVATE_KEY || DEFAULT_VAPID_PRIVATE_KEY;
  const subject = env.VAPID_SUBJECT || DEFAULT_VAPID_SUBJECT;

  try {
    const { results } = await db.prepare("SELECT id, endpoint FROM push_subscriptions").all<{ id: number; endpoint: string }>();
    if (!results || results.length === 0) return { sent: 0, failed: 0, total: 0 };

    let sent = 0;
    let failed = 0;

    for (const sub of results) {
      try {
        const { authorization, cryptoKeyHeader } = await createVapidAuthHeader(sub.endpoint, subject, pubKey, privKey);
        
        const resp = await fetch(sub.endpoint, {
          method: "POST",
          headers: {
            TTL: "86400",
            Urgency: "high",
            Authorization: authorization,
            "Crypto-Key": cryptoKeyHeader,
            "Content-Length": "0",
          },
        });

        if (resp.status === 201 || resp.status === 200 || resp.status === 202) {
          sent++;
        } else if (resp.status === 404 || resp.status === 410) {
          await db.prepare("DELETE FROM push_subscriptions WHERE id = ?").bind(sub.id).run();
          failed++;
        } else {
          failed++;
        }
      } catch (err) {
        failed++;
      }
    }

    return { sent, failed, total: results.length };
  } catch (err) {
    console.error("Error consultando push_subscriptions en D1:", err);
    return { sent: 0, failed: 0, total: 0 };
  }
}

// Fetch calendar RSC payload
export async function fetchCalendarRsc(cookieHeader: string): Promise<string> {
  const url = `${SCHEDULE_URL}/calendar?_rsc=1`;
  const resp = await fetch(url, {
    method: "GET",
    headers: {
      RSC: "1",
      Cookie: cookieHeader,
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/130.0.0.0",
    },
  });

  if (!resp.ok) {
    throw new Error(`Error HTTP ${resp.status} consultando Work Schedule Calendar.`);
  }

  return await resp.text();
}

export interface CalendarData {
  totalShifts: number;
  confirmedShifts: number;
  pendingShifts: number;
  shifts: Array<{ id?: string; date?: string; time?: string; status?: string; isConfirmed?: boolean }>;
  checkedAt: string;
}

export function parseCalendarData(rscText: string): CalendarData {
  const entries: any[] = extractJsonAfterKey(rscText, "entries") || extractJsonAfterKey(rscText, "sessions") || extractJsonAfterKey(rscText, "schedules") || [];
  
  let totalShifts = 0;
  let confirmedShifts = 0;
  let pendingShifts = 0;
  const shifts: Array<{ id?: string; date?: string; time?: string; status?: string; isConfirmed?: boolean }> = [];

  for (const item of entries) {
    totalShifts++;
    const isPending = item.status === "pending" || item.is_confirmed === false || item.needs_confirmation === true;
    if (isPending) {
      pendingShifts++;
    } else {
      confirmedShifts++;
    }
    shifts.push({
      id: item.id || String(totalShifts),
      date: item.work_date || item.date || "",
      time: item.time || item.slot || "",
      status: item.status || (isPending ? "PENDIENTE" : "CONFIRMADO"),
      isConfirmed: !isPending,
    });
  }

  return {
    totalShifts,
    confirmedShifts,
    pendingShifts,
    shifts,
    checkedAt: new Date().toISOString(),
  };
}

// Extract JSON object starting after "{key}":
function extractJsonAfterKey(text: string, key: string): any {
  const marker = `"${key}":`;
  const pos = text.indexOf(marker);
  if (pos === -1) return null;

  const start = pos + marker.length;
  let balance = 0;
  let inString = false;
  let escape = false;
  let jsonStart = -1;

  for (let i = start; i < text.length; i++) {
    const char = text[i];
    if (jsonStart === -1) {
      if (char === "{" || char === "[") {
        jsonStart = i;
        balance = 1;
      }
      continue;
    }

    if (escape) {
      escape = false;
      continue;
    }
    if (char === "\\") {
      escape = true;
      continue;
    }
    if (char === '"') {
      inString = !inString;
      continue;
    }
    if (!inString) {
      if (char === "{" || char === "[") balance++;
      else if (char === "}" || char === "]") {
        balance--;
        if (balance === 0) {
          const slice = text.slice(jsonStart, i + 1);
          try {
            return JSON.parse(slice);
          } catch {
            return null;
          }
        }
      }
    }
  }
  return null;
}

// Send alert to ntfy.sh
async function sendNtfy(topic: string, title: string, message: string, priority = "high"): Promise<void> {
  await fetch(`https://ntfy.sh/${topic}`, {
    method: "POST",
    headers: {
      Title: title,
      Priority: priority,
      Click: `${SCHEDULE_URL}/availability`,
    },
    body: message,
  });
}

// Modelo de Cadencia Dinámica para Alertas según tiempo restante
function computeAlertCooldownMs(daysLeft: number, diffMs?: number): AlertCooldownResult {
  if (diffMs !== undefined && diffMs > 0) {
    const hoursLeft = diffMs / (1000 * 60 * 60);

    // Recta final inminente (< 6 horas antes del cierre): cada 30 minutos
    if (hoursLeft <= 6) {
      return { cooldownMs: 30 * 60 * 1000, intervalDesc: "cada 30 min (cierre inminente)" };
    }
    // Últimas 24 horas (entre 6h y 24h restantes): cada 1 hora
    if (hoursLeft <= 24) {
      return { cooldownMs: 60 * 60 * 1000, intervalDesc: "cada 1 hora (último día)" };
    }
    // Penúltimo día (entre 24h y 48h restantes): cada 2 horas
    if (hoursLeft <= 48) {
      return { cooldownMs: 2 * 60 * 60 * 1000, intervalDesc: "cada 2 horas (últimas 48h)" };
    }
    // Fase cercana (entre 2 y 3 días / 48h a 72h): cada 4 horas
    if (hoursLeft <= 72) {
      return { cooldownMs: 4 * 60 * 60 * 1000, intervalDesc: "cada 4 horas (D-2 / D-3)" };
    }
    // Fase media (entre 4 y 7 días restantes): cada 8 horas (3 veces al día)
    if (hoursLeft <= 168) {
      return { cooldownMs: 8 * 60 * 60 * 1000, intervalDesc: "3 veces al día (cada 8h)" };
    }
    // Fase previa (entre 8 y 14 días restantes / 1 a 2 semanas): cada 12 horas (2 veces al día)
    if (hoursLeft <= 336) {
      return { cooldownMs: 12 * 60 * 60 * 1000, intervalDesc: "2 veces al día (cada 12h)" };
    }
    // Semanas de anticipación (> 14 días restantes / > 2 semanas): 1 vez al día (cada 24 horas)
    return { cooldownMs: 24 * 60 * 60 * 1000, intervalDesc: "1 vez al día (semanas antes)" };
  }

  // Fallback si no hay diffMs exacto:
  if (daysLeft <= 0) return { cooldownMs: 30 * 60 * 1000, intervalDesc: "cada 30 min (cierre inminente)" };
  if (daysLeft === 1) return { cooldownMs: 60 * 60 * 1000, intervalDesc: "cada 1 hora (último día)" };
  if (daysLeft === 2) return { cooldownMs: 2 * 60 * 60 * 1000, intervalDesc: "cada 2 horas (últimas 48h)" };
  if (daysLeft <= 3) return { cooldownMs: 4 * 60 * 60 * 1000, intervalDesc: "cada 4 horas (D-2 / D-3)" };
  if (daysLeft <= 7) return { cooldownMs: 8 * 60 * 60 * 1000, intervalDesc: "3 veces al día (cada 8h)" };
  if (daysLeft <= 14) return { cooldownMs: 12 * 60 * 60 * 1000, intervalDesc: "2 veces al día (cada 12h)" };
  return { cooldownMs: 24 * 60 * 60 * 1000, intervalDesc: "1 vez al día (semanas antes)" };
}

// Main execution function
async function checkWorkSchedule(
  env: Env,
  options?: { forceSnapshot?: boolean }
): Promise<{
  registrationOpen: boolean;
  periodComplete: boolean;
  markedSlots: number;
  workDaysRequired: number;
  missingDays: string[];
  ptoDays: string[];
  cierreTxt: string;
  alertSent: boolean;
  alertReason: string;
  fromAuthCache: boolean;
  calendar?: CalendarData | null;
}> {
  const email = env.SCHEDULE_EMAIL?.trim();
  const password = env.SCHEDULE_PASSWORD?.trim();
  const anonKey = env.SUPABASE_ANON_KEY?.trim() || WORK_SCHEDULE_PUBLIC_ANON_KEY;
  const ntfyTopic = env.NTFY_TOPIC?.trim();
  const testMode = env.TEST_MODE?.toLowerCase() === "true";

  if (!email || !password) {
    throw new Error("Faltan variables de entorno requeridas (SCHEDULE_EMAIL, SCHEDULE_PASSWORD)");
  }

  // Obtener sesión autenticada con caché
  let authData = await getOrRefreshSession(env.DB, email, password, anonKey);

  // Time handling: UTC+9 (KST), UTC-5 (ECT)
  const now = new Date();
  const kstOffsetMs = 9 * 60 * 60 * 1000;
  const ectOffsetMs = -5 * 60 * 60 * 1000;
  const nowKst = new Date(now.getTime() + now.getTimezoneOffset() * 60000 + kstOffsetMs);
  const nowEct = new Date(now.getTime() + now.getTimezoneOffset() * 60000 + ectOffsetMs);

  const pad = (n: number) => n.toString().padStart(2, "0");
  const monthStart = `${nowKst.getFullYear()}-${pad(nowKst.getMonth() + 1)}-01`;
  const todayKst = `${nowKst.getFullYear()}-${pad(nowKst.getMonth() + 1)}-${pad(nowKst.getDate())}`;

  let rscText: string;
  try {
    rscText = await fetchAvailabilityRsc(authData.cookieHeader, monthStart, todayKst);
  } catch (fetchErr: any) {
    // Si la sesión cached falló con 401/403, forzamos re-login y reintentamos una vez
    if (fetchErr.message?.includes("401") || fetchErr.message?.includes("403")) {
      console.warn("Sesión caducada o rechazada en Work Schedule, renovando sesión...");
      authData = await getOrRefreshSession(env.DB, email, password, anonKey, true);
      rscText = await fetchAvailabilityRsc(authData.cookieHeader, monthStart, todayKst);
    } else {
      throw fetchErr;
    }
  }

  const regMatch = rscText.match(/"registrationOpen":(true|false)/);
  const compMatch = rscText.match(/"periodComplete":(true|false)/);
  if (!regMatch) {
    throw new Error("No se encontró 'registrationOpen' en la respuesta RSC.");
  }

  const registrationOpen = regMatch[1] === "true";
  const periodComplete = compMatch ? compMatch[1] === "true" : false;
  const deadline = extractJsonAfterKey(rscText, "deadline") || {};

  const collectionFriday: string = deadline.collectionFriday || "";
  const markingStart: string = deadline.markingStart || "";
  const markingEnd: string = deadline.markingEnd || "";
  const daysLeft: number = deadline.daysUntilDeadline ?? 99;

  let cierreTxt = "Desconocido";
  let restanteTxt = `D-${daysLeft}`;
  let diffMs = 0;

  if (collectionFriday) {
    // 23:59 KST = 09:59 AM Ecuador del mismo día
    const [cYear, cMonth, cDay] = collectionFriday.split("-").map(Number);
    const deadlineUtc = Date.UTC(cYear, cMonth - 1, cDay, 14, 59, 0); // 23:59 KST is 14:59 UTC
    const deadlineEct = new Date(deadlineUtc + ectOffsetMs);
    diffMs = deadlineUtc - now.getTime();
    const remD = Math.max(0, Math.floor(diffMs / (24 * 60 * 60 * 1000)));
    const remH = Math.max(0, Math.floor((diffMs % (24 * 60 * 60 * 1000)) / (60 * 60 * 1000)));

    cierreTxt = `${pad(deadlineEct.getDate())}/${pad(deadlineEct.getMonth() + 1)}/${deadlineEct.getFullYear()} ${pad(deadlineEct.getHours())}:${pad(deadlineEct.getMinutes())} Ecuador`;
    restanteTxt = `${remD} días y ${remH} h`;
  }

  let markedSlots = 0;
  const missingDays: string[] = [];
  const ptoDays: string[] = [];
  let totalDays = 0;

  // Consultar períodos de descanso / PTO registrados en D1
  let ptoRanges: Array<{ start_date: string; end_date: string; reason: string }> = [];
  if (env.DB) {
    try {
      const { results } = await env.DB.prepare(
        "SELECT start_date, end_date, reason FROM pto_ranges ORDER BY start_date ASC"
      ).all<{ start_date: string; end_date: string; reason: string }>();
      ptoRanges = results || [];
    } catch (err) {
      console.warn("Fallo leyendo pto_ranges en D1:", err);
    }
  }

  if (markingStart && markingEnd) {
    const targetMonthStart = `${markingStart.slice(0, 7)}-01`;
    const targetRsc = targetMonthStart !== monthStart
      ? await fetchAvailabilityRsc(authData.cookieHeader, targetMonthStart, markingStart)
      : rscText;

    const entries: Array<{ work_date?: string }> = extractJsonAfterKey(targetRsc, "entries") || [];
    const counts: Record<string, number> = {};
    for (const e of entries) {
      if (e.work_date && e.work_date >= markingStart && e.work_date <= markingEnd) {
        counts[e.work_date] = (counts[e.work_date] || 0) + 1;
        markedSlots++;
      }
    }

    const cur = new Date(`${markingStart}T00:00:00Z`);
    const end = new Date(`${markingEnd}T00:00:00Z`);
    while (cur <= end) {
      const dStr = cur.toISOString().slice(0, 10);
      const dayKey = `${pad(cur.getUTCDate())}/${pad(cur.getUTCMonth() + 1)}`;
      totalDays++;

      const isPto = ptoRanges.some((r) => dStr >= r.start_date && dStr <= r.end_date);

      if (counts[dStr]) {
        // Día con turnos marcados
      } else if (isPto) {
        // Día cubierto por PTO / vacaciones (no requiere turno)
        ptoDays.push(dayKey);
      } else {
        // Día laboral pendiente de marcar turno
        missingDays.push(dayKey);
      }
      cur.setUTCDate(cur.getUTCDate() + 1);
    }
  }

  const workDaysRequired = totalDays - ptoDays.length;

  let faltanTxt = "Ninguno (todos cubiertos)";
  if (missingDays.length > 0) {
    faltanTxt = `${missingDays.length} días: ${missingDays.join(", ")}`;
    if (ptoDays.length > 0) {
      faltanTxt += ` (${ptoDays.length} días en PTO)`;
    }
  } else if (ptoDays.length > 0) {
    faltanTxt = `Ninguno requerido (${ptoDays.length} días en PTO, resto cubierto)`;
  }

  // --- LÓGICA DE ALERTAS ADAPTATIVAS ---
  // Si todos los días laborables están cubiertos (o todo el período está en PTO), se considera satisfecho
  const isPeriodSatisfied = (workDaysRequired > 0 && missingDays.length === 0) || (workDaysRequired === 0 && totalDays > 0);
  const debeAvisar = testMode || (registrationOpen && (!isPeriodSatisfied || markedSlots === 0));
  let alertSent = false;
  let alertReason = "sin_alerta";

  const lastRegOpenVal = await getCacheValue(env.DB, CACHE_KEY_LAST_REG_OPEN);
  const wasRegistrationOpen = lastRegOpenVal === "1";

  if (debeAvisar && ntfyTopic) {
    const isOpeningTransition = !wasRegistrationOpen && registrationOpen;
    const { cooldownMs, intervalDesc } = computeAlertCooldownMs(daysLeft, diffMs);

    const lastAlertAtVal = await getCacheValue(env.DB, CACHE_KEY_LAST_ALERT_AT);
    const lastAlertMs = lastAlertAtVal ? new Date(lastAlertAtVal).getTime() : 0;
    const timeSinceLastAlert = now.getTime() - lastAlertMs;
    const isCooldownExpired = timeSinceLastAlert >= cooldownMs;

    // Disparar alerta si:
    // 1. Es modo de prueba manual (TEST_MODE).
    // 2. Acaba de abrir la inscripción (transición cerrado -> abierto) -> ¡Inmediata en 2 min!
    // 3. Ya estaba abierto y transcurrió el intervalo adaptativo según el cierre.
    if (testMode || isOpeningTransition || isCooldownExpired) {
      const prefijo = testMode && !registrationOpen ? "[PRUEBA] " : "";
      const priority = (daysLeft <= 1 || (diffMs > 0 && diffMs <= 24 * 60 * 60 * 1000)) ? "urgent" : "high";
      const estadoTxt = registrationOpen ? "ABIERTO" : "CERRADO (simulación)";
      const avisoTipo = isOpeningTransition
        ? "¡Inscripción recién abierta! (Detección en tiempo real)"
        : `Recordatorio (${intervalDesc})`;

      const title = `${prefijo}Work Schedule: faltan ${restanteTxt}`;
      const msg = [
        `Estado: ${estadoTxt}`,
        `Aviso: ${avisoTipo}`,
        `Período: ${markingStart} al ${markingEnd}`,
        `Cierre: ${cierreTxt}`,
        `Tiempo restante: ${restanteTxt}`,
        `Turnos marcados: ${markedSlots} / ${workDaysRequired} requeridos | Pendientes: ${faltanTxt}`,
      ].join("\n");

      await sendNtfy(ntfyTopic, title, msg, priority);
      alertSent = true;
      alertReason = isOpeningTransition ? "transicion_apertura" : "cooldown_cumplido";

      await setCacheValue(env.DB, CACHE_KEY_LAST_ALERT_AT, now.toISOString());

      // Fase 4: Disparar notificaciones Web Push automáticas a dispositivos suscritos
      if (isOpeningTransition || priority === "urgent") {
        await sendWebPushToSubscribers(
          env.DB,
          {
            title: `Work Schedule: ${avisoTipo}`,
            body: `Período: ${markingStart} al ${markingEnd}. Cierre: ${cierreTxt}.`,
            url: "/",
          },
          env
        );
      }
    } else {
      const minsPassed = Math.round(timeSinceLastAlert / 60000);
      alertReason = `en_cooldown (${intervalDesc}, pasaron ${minsPassed}m)`;
    }
  }

  // Guardar estado de apertura para la siguiente comparación
  await setCacheValue(env.DB, CACHE_KEY_LAST_REG_OPEN, registrationOpen ? "1" : "0");

  // --- PERSISTENCIA EN D1 ---
  // Evita saturar con 720 filas clones diarias. Inserta solo ante cambios de estado, alertas, forzado manual o latido horario.
  if (env.DB) {
    try {
      let shouldInsertSnapshot = options?.forceSnapshot || alertSent;

      if (!shouldInsertSnapshot) {
        const lastSnap = await env.DB.prepare(`
          SELECT checked_at, registration_open, period_complete, marked_slots, collection_friday
          FROM availability_snapshots ORDER BY id DESC LIMIT 1
        `).first<{
          checked_at: string;
          registration_open: number;
          period_complete: number;
          marked_slots: number;
          collection_friday: string | null;
        }>();

        if (!lastSnap) {
          shouldInsertSnapshot = true;
        } else {
          const stateChanged =
            lastSnap.registration_open !== (registrationOpen ? 1 : 0) ||
            lastSnap.period_complete !== (periodComplete ? 1 : 0) ||
            lastSnap.marked_slots !== markedSlots ||
            (lastSnap.collection_friday || "") !== (collectionFriday || "");

          const lastCheckedMs = new Date(lastSnap.checked_at).getTime();
          // Latido de 60 minutos: guardar al menos 1 snapshot por hora para el timeline
          const hourPassed = (now.getTime() - lastCheckedMs) >= 60 * 60 * 1000;

          if (stateChanged || hourPassed) {
            shouldInsertSnapshot = true;
          }
        }
      }

      if (shouldInsertSnapshot) {
        await env.DB.prepare(`
          INSERT INTO availability_snapshots (
            checked_at, registration_open, period_complete, collection_friday,
            marking_start, marking_end, days_until_deadline, marked_slots,
            missing_days, deadline_ect, alert_sent, pto_days
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).bind(
          now.toISOString(),
          registrationOpen ? 1 : 0,
          periodComplete ? 1 : 0,
          collectionFriday || null,
          markingStart || null,
          markingEnd || null,
          daysLeft,
          markedSlots,
          JSON.stringify(missingDays),
          cierreTxt,
          alertSent ? 1 : 0,
          JSON.stringify(ptoDays)
        ).run();
      }
    } catch (d1Err) {
      console.error("Error gestionando snapshot en D1:", d1Err);
    }
  }

  // --- FASE 4: MONITOREO DE CALENDARIO (/calendar) ---
  let calendarData: CalendarData | null = null;
  try {
    const calendarRsc = await fetchCalendarRsc(authData.cookieHeader);
    calendarData = parseCalendarData(calendarRsc);
    if (env.DB) {
      await setCacheValue(env.DB, "calendar_data", JSON.stringify(calendarData));
    }

    if (calendarData.pendingShifts > 0) {
      const lastPendingStr = await getCacheValue(env.DB, "last_calendar_pending");
      const lastPending = Number(lastPendingStr || 0);
      if (calendarData.pendingShifts !== lastPending) {
        if (ntfyTopic) {
          await sendNtfy(
            ntfyTopic,
            "Turnos Pendientes en Calendario",
            `Tienes ${calendarData.pendingShifts} turno(s) pendientes de confirmar en tu calendario de Work Schedule.`,
            "high"
          );
        }
        if (env.DB) {
          await sendWebPushToSubscribers(
            env.DB,
            {
              title: "Turnos Pendientes — Work Schedule Calendar",
              body: `Tienes ${calendarData.pendingShifts} turno(s) pendientes de confirmar en tu calendario.`,
              url: "/calendar",
            },
            env
          );
        }
        await setCacheValue(env.DB, "last_calendar_pending", String(calendarData.pendingShifts));

        // Auto-confirmación de turnos si está habilitada por el usuario
        const autoConfirm = await getCacheValue(env.DB, "auto_confirm_shifts");
        if (autoConfirm === "true") {
          for (const s of calendarData.shifts) {
            if (!s.isConfirmed && s.id) {
              try {
                await fetch(`${SCHEDULE_URL}/api/shifts/respond`, {
                  method: "POST",
                  headers: {
                    "Content-Type": "application/json",
                    Cookie: authData.cookieHeader,
                    "User-Agent": "WorkScheduleMonitor/1.1",
                  },
                  body: JSON.stringify({ shiftId: s.id, action: "confirm" }),
                });
              } catch (acErr) {
                console.warn("Fallo en auto-confirmación de turno:", acErr);
              }
            }
          }
        }
      }
    }

    // Radar de Horas Extras & Turnos Vacíos (/api/calendar/empty-shift-alert)
    try {
      const today = new Date();
      const sunday = new Date(today);
      sunday.setDate(today.getDate() - today.getDay());
      const weekStartStr = sunday.toISOString().slice(0, 10);
      const emptyAlertResp = await fetch(`${SCHEDULE_URL}/api/calendar/empty-shift-alert?weekStart=${weekStartStr}`, {
        headers: { Cookie: authData.cookieHeader, "User-Agent": "WorkScheduleMonitor/1.1" },
      });
      if (emptyAlertResp.ok) {
        const emptyAlert = (await emptyAlertResp.json()) as any;
        if (env.DB) {
          await setCacheValue(env.DB, "empty_shift_alert_cache", JSON.stringify(emptyAlert));
        }
        if (emptyAlert.active && emptyAlert.message) {
          const lastAlertTime = Number((await getCacheValue(env.DB, "last_empty_alert_sent")) || 0);
          if (Date.now() - lastAlertTime > 6 * 60 * 60 * 1000) {
            if (ntfyTopic) {
              await sendNtfy(ntfyTopic, "¡Horas Extras Disponibles!", emptyAlert.message, "high");
            }
            if (env.DB) {
              await sendWebPushToSubscribers(
                env.DB,
                {
                  title: "¡Horas Extras en Work Schedule!",
                  body: `Se requieren voluntarios: ${emptyAlert.message}`,
                  url: "/",
                },
                env
              );
              await setCacheValue(env.DB, "last_empty_alert_sent", String(Date.now()));
            }
          }
        }
      }
    } catch (emptyErr) {
      console.warn("Aviso: no se pudo verificar radar de turnos vacíos:", emptyErr);
    }
  } catch (calErr: any) {
    console.warn("Aviso: no se pudo sincronizar /calendar:", calErr?.message || calErr);
  }

  return {
    registrationOpen,
    periodComplete,
    markedSlots,
    workDaysRequired,
    missingDays,
    ptoDays,
    cierreTxt,
    alertSent,
    alertReason,
    fromAuthCache: authData.fromCache,
    calendar: calendarData,
  };
}

// Genera payload estructurado optimizado para widgets de Android (Countdown, Missing Days, Telemetría)
export function buildWidgetPayload(snapshot: any, now: Date = new Date(), engagement?: any) {
  const isRegistrationOpen = Boolean(snapshot?.registration_open);
  const isPeriodComplete = Boolean(snapshot?.period_complete);
  const collectionFriday = snapshot?.collection_friday || "";
  const markingStart = snapshot?.marking_start || "";
  const markingEnd = snapshot?.marking_end || "";
  const markedSlots = Number(snapshot?.marked_slots || 0);

  let missingDays: string[] = [];
  try {
    if (typeof snapshot?.missing_days === "string") {
      missingDays = JSON.parse(snapshot.missing_days);
    } else if (Array.isArray(snapshot?.missing_days)) {
      missingDays = snapshot.missing_days;
    }
  } catch {
    missingDays = [];
  }

  // Cuenta atrás al cierre en Ecuador (23:59 KST = 14:59 UTC)
  let deadlineUtcMs = 0;
  let days = 0;
  let hours = 0;
  let minutes = 0;
  let seconds = 0;
  let isExpired = false;

  if (collectionFriday) {
    const [cYear, cMonth, cDay] = collectionFriday.split("-").map(Number);
    deadlineUtcMs = Date.UTC(cYear, cMonth - 1, cDay, 14, 59, 0);
    const diffMs = deadlineUtcMs - now.getTime();
    if (diffMs > 0) {
      days = Math.floor(diffMs / (24 * 60 * 60 * 1000));
      hours = Math.floor((diffMs % (24 * 60 * 60 * 1000)) / (60 * 60 * 1000));
      minutes = Math.floor((diffMs % (60 * 60 * 1000)) / (60 * 1000));
      seconds = Math.floor((diffMs % (60 * 1000)) / 1000);
    } else {
      isExpired = true;
    }
  }

  // Cuadrícula detallada de días del período para el widget
  const daysDetail: Array<{ date: string; label: string; dayName: string; isMissing: boolean }> = [];
  const dayNamesEs = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
  if (markingStart && markingEnd) {
    const cur = new Date(`${markingStart}T00:00:00Z`);
    const end = new Date(`${markingEnd}T00:00:00Z`);
    while (cur <= end) {
      const dStr = cur.toISOString().slice(0, 10);
      const padNum = (n: number) => String(n).padStart(2, "0");
      const label = `${padNum(cur.getUTCDate())}/${padNum(cur.getUTCMonth() + 1)}`;
      const dayName = dayNamesEs[cur.getUTCDay()];
      const isMiss = missingDays.includes(label);
      daysDetail.push({
        date: dStr,
        label,
        dayName,
        isMissing: isMiss,
      });
      cur.setUTCDate(cur.getUTCDate() + 1);
    }
  }

  // Tiempo relativo transcurrido desde el último chequeo
  const checkedAtDate = snapshot?.checked_at ? new Date(snapshot.checked_at) : now;
  const elapsedSec = Math.max(0, Math.floor((now.getTime() - checkedAtDate.getTime()) / 1000));
  let lastRefreshRelative = "Hace un momento";
  if (elapsedSec >= 60 && elapsedSec < 3600) {
    lastRefreshRelative = `Hace ${Math.floor(elapsedSec / 60)} min`;
  } else if (elapsedSec >= 3600 && elapsedSec < 86400) {
    lastRefreshRelative = `Hace ${Math.floor(elapsedSec / 3600)} h`;
  } else if (elapsedSec >= 86400) {
    lastRefreshRelative = `Hace ${Math.floor(elapsedSec / 86400)} d`;
  }

  const nextCheckMs = checkedAtDate.getTime() + 30 * 60 * 1000;
  const nextCheckEstimated = new Date(nextCheckMs).toISOString();

  return {
    status: "ok",
    snapshot_id: snapshot?.id || null,
    registration_open: isRegistrationOpen,
    period_complete: isPeriodComplete,
    collection_friday: collectionFriday,
    marking_start: markingStart,
    marking_end: markingEnd,
    deadline_ect: snapshot?.deadline_ect || "",
    deadline_utc_ms: deadlineUtcMs,
    countdown: {
      days,
      hours,
      minutes,
      seconds,
      formatted: `${days}d ${hours}h ${minutes}m`,
      is_expired: isExpired,
    },
    marked_slots: markedSlots,
    missing_days: missingDays,
    missing_count: missingDays.length,
    total_days: daysDetail.length || missingDays.length,
    days_detail: daysDetail,
    checked_at: snapshot?.checked_at || now.toISOString(),
    last_refresh_relative: lastRefreshRelative,
    next_check_estimated: nextCheckEstimated,
    cron_interval_minutes: 30,
    worker_status: "ONLINE",
    session_engagement: engagement
      ? {
          week_key: engagement.week_key,
          column_name: engagement.column_name,
          status: engagement.status,
          deadline_ect: engagement.deadline_at,
          deadline_utc_ms: new Date(engagement.deadline_at).getTime(),
          hours_remaining: Math.max(
            0,
            Math.round((new Date(engagement.deadline_at).getTime() - now.getTime()) / (1000 * 3600))
          ),
          is_urgent:
            engagement.status === "PENDING" &&
            new Date(engagement.deadline_at).getTime() - now.getTime() < 12 * 3600 * 1000,
          story_summary: engagement.full_report || null,
        }
      : null,
  };
}

// =========================================================================
// NOTION SESSION ENGAGEMENT SUBSYSTEM (Auditoría, Sincronización y Alertas)
// =========================================================================

export const NOTION_PAGE_ID = "YOUR_NOTION_PAGE_ID";
export const NOTION_COLLECTION_ID = "YOUR_NOTION_COLLECTION_ID";
export const NOTION_COLLECTION_VIEW_ID = "YOUR_NOTION_COLLECTION_VIEW_ID";
export const NOTION_SPACE_ID = "YOUR_NOTION_SPACE_ID";
export const NOTION_JORGE_BLOCK_ID = "YOUR_NOTION_BLOCK_ID";

export interface ParsedEngagementColumn {
  propId: string;
  name: string;
  startDate: Date;
  deadlineDate: Date;
  deadlineIso: string;
}

export function parseNotionWeeklyColumns(
  schema: Record<string, any>,
  tableProperties?: Array<{ property: string; visible?: boolean }>,
  currentYear: number = new Date().getFullYear()
): ParsedEngagementColumn[] {
  const result: ParsedEngagementColumn[] = [];
  if (!schema) return result;

  // Si se proveen tableProperties del collection_view, priorizamos el orden visual del gestor
  const propList = (tableProperties && tableProperties.length > 0)
    ? tableProperties
        .filter((tp) => tp.visible !== false && tp.property !== "title")
        .map((tp) => ({ propId: tp.property, prop: schema[tp.property] }))
        .filter((item) => Boolean(item.prop))
    : Object.entries(schema).map(([propId, prop]) => ({ propId, prop }));

  for (const { propId, prop } of propList) {
    if (propId === "title" || !prop?.name) continue;
    const rawName = String(prop.name).trim();

    // Match patterns like "11/9-", "11/9 - 11/15", "11/16 - 11/22", "10/26 - 11/1"
    const m = rawName.match(/^(\d{1,2})\/(\d{1,2})\s*-\s*(?:(\d{1,2})\/)?(\d{1,2})?$/);
    if (!m) continue;

    const startMonth = parseInt(m[1], 10);
    const startDay = parseInt(m[2], 10);
    let endMonth = m[3] ? parseInt(m[3], 10) : startMonth;
    let endDay = m[4] ? parseInt(m[4], 10) : startDay + 6;

    if (startDay > endDay && !m[3]) {
      endMonth = (startMonth % 12) + 1;
    }

    const startDate = new Date(Date.UTC(currentYear, startMonth - 1, startDay));

    // Deadline: Domingo al cierre de semana a las 19:00 ECT (00:00 UTC del lunes siguiente).
    // Tomamos el domingo que caiga a partir de startDate + 6 días.
    const minEndMs = startDate.getTime() + 6 * 24 * 3600 * 1000;
    const minEndDate = new Date(minEndMs);
    const daysUntilNextSunday = (7 - minEndDate.getUTCDay()) % 7;
    const sundayUtc = new Date(minEndMs + daysUntilNextSunday * 24 * 3600 * 1000);
    const deadlineDate = new Date(Date.UTC(sundayUtc.getUTCFullYear(), sundayUtc.getUTCMonth(), sundayUtc.getUTCDate() + 1, 0, 0, 0));

    result.push({
      propId,
      name: rawName,
      startDate,
      deadlineDate,
      deadlineIso: deadlineDate.toISOString(),
    });
  }

  // Si no se pasaron tableProperties, ordenar por fecha descendente
  if (!tableProperties || tableProperties.length === 0) {
    result.sort((a, b) => b.startDate.getTime() - a.startDate.getTime());
  }

  return result;
}

function cleanNotionToken(token: string): string {
  let t = (token || "").trim();
  if ((t.startsWith('"') && t.endsWith('"')) || (t.startsWith("'") && t.endsWith("'"))) {
    t = t.slice(1, -1).trim();
  }
  return decodeURIComponent(t);
}

export async function fetchNotionPageChunk(token: string): Promise<any> {
  const clean = cleanNotionToken(token);
  const res = await fetch("https://www.notion.so/api/v3/loadPageChunk", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Cookie: `token_v2=${clean}`,
      "User-Agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36",
    },
    body: JSON.stringify({
      pageId: NOTION_PAGE_ID,
      chunkNumber: 0,
      limit: 100,
      verticalColumns: false,
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Notion loadPageChunk error (${res.status}): ${errText}`);
  }

  return await res.json();
}

export async function fetchNotionBlock(token: string, blockId: string): Promise<any> {
  const clean = cleanNotionToken(token);
  const res = await fetch("https://www.notion.so/api/v3/syncRecordValues", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Cookie: `token_v2=${clean}`,
      "User-Agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36",
    },
    body: JSON.stringify({
      requests: [
        {
          table: "block",
          id: blockId,
          version: -1,
        },
      ],
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Notion syncRecordValues error (${res.status}): ${errText}`);
  }

  const data = (await res.json()) as any;
  const b = data.recordMap?.block?.[blockId];
  return (b?.value?.value || b?.value) as any;
}

export async function fetchNotionJorgeBlock(token: string): Promise<any> {
  return fetchNotionBlock(token, NOTION_JORGE_BLOCK_ID);
}

export interface NotionWorkerItem {
  id: string;
  name: string;
  icon?: string;
}

export function createCrdtPayload(text: string) {
  const crdtId = crypto.randomUUID().replace(/-/g, "").slice(0, 22);
  const key = `${crdtId},"start","end"`;
  return {
    r: key,
    n: {
      [key]: {
        s: {
          x: crdtId,
          i: [
            { t: "s" },
            {
              t: "t",
              i: [crypto.randomUUID().slice(0, 12), 1],
              o: "start",
              l: text.length,
              c: text,
            },
            { t: "e" },
          ],
          l: "",
        },
        c: [],
      },
    },
  };
}

export async function fetchNotionCollectionWorkers(token: string): Promise<NotionWorkerItem[]> {
  const clean = cleanNotionToken(token);
  const map = new Map<string, { name: string; icon?: string }>();

  // 1. Consultar collection con queryCollection usando el reducer exacto de Notion
  try {
    const res = await fetch("https://www.notion.so/api/v3/queryCollection", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: `token_v2=${clean}`,
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36",
      },
      body: JSON.stringify({
        collection: { id: NOTION_COLLECTION_ID },
        collectionView: { id: NOTION_COLLECTION_VIEW_ID },
        loader: {
          type: "reducer",
          reducers: {
            collection_group_results: {
              type: "results",
              limit: 100,
            },
          },
          searchQuery: "",
          userTimeZone: "America/New_York",
        },
      }),
    });

    if (res.ok) {
      const data = (await res.json()) as any;
      const blocks = data.recordMap?.block || {};
      for (const [id, wrapper] of Object.entries<any>(blocks)) {
        const val = wrapper?.value?.value || wrapper?.value;
        if (!val) continue;
        if (val.type === "page" && id !== NOTION_PAGE_ID) {
          const titleArr = val.properties?.title;
          if (Array.isArray(titleArr) && titleArr.length > 0) {
            const name = titleArr.map((t: any) => t[0]).join("").trim();
            if (name && !name.toLowerCase().includes("session engagement")) {
              const icon = val.format?.page_icon;
              map.set(id, { name, icon });
            }
          }
        }
      }
    }
  } catch (e) {
    console.warn("queryCollection error:", e);
  }

  // 2. Fallback a loadPageChunk si queryCollection no arrojó resultados
  if (map.size === 0) {
    try {
      const pageChunk = await fetchNotionPageChunk(token);
      const blocks = pageChunk?.recordMap?.block || {};
      for (const [id, wrapper] of Object.entries<any>(blocks)) {
        const val = wrapper?.value?.value || wrapper?.value;
        if (!val) continue;
        if (val.type === "page" && id !== NOTION_PAGE_ID) {
          const titleArr = val.properties?.title;
          if (Array.isArray(titleArr) && titleArr.length > 0) {
            const name = titleArr.map((t: any) => t[0]).join("").trim();
            if (name && !name.toLowerCase().includes("session engagement")) {
              const icon = val.format?.page_icon;
              map.set(id, { name, icon });
            }
          }
        }
      }
    } catch (e) {
      console.warn("loadPageChunk fallback error:", e);
    }
  }

  // Asegurar siempre la fila de Jorge
  if (!map.has(NOTION_JORGE_BLOCK_ID)) {
    map.set(NOTION_JORGE_BLOCK_ID, { name: "Jorge", icon: "" });
  }

  const result: NotionWorkerItem[] = [];
  for (const [id, info] of map.entries()) {
    result.push({ id, name: info.name, icon: info.icon });
  }

  result.sort((a, b) => a.name.localeCompare(b.name));
  return result;
}

export function matchWorkerName(userName: string, workers: NotionWorkerItem[]): NotionWorkerItem | null {
  if (!userName || !workers.length) return null;

  const normalize = (s: string) =>
    s
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]/g, " ")
      .replace(/\s+/g, " ")
      .trim();

  const target = normalize(userName);
  if (!target) return null;

  // Coincidencia exacta
  for (const w of workers) {
    if (normalize(w.name) === target) return w;
  }

  // Coincidencia parcial (subcadena)
  for (const w of workers) {
    const wn = normalize(w.name);
    if (wn.includes(target) || target.includes(wn)) return w;
  }

  // Coincidencia por palabras clave (al menos 2 palabras iguales)
  const targetTokens = target.split(" ").filter((t) => t.length > 2);
  for (const w of workers) {
    const wn = normalize(w.name);
    const matches = targetTokens.filter((tok) => wn.includes(tok));
    if (matches.length >= 2) return w;
  }

  return null;
}

export async function saveNotionSessionEngagementOfficial(
  token: string,
  pageId: string,
  propId: string,
  text: string,
  propName?: string
): Promise<boolean> {
  const formattedPageId = pageId.includes("-")
    ? pageId
    : `${pageId.slice(0, 8)}-${pageId.slice(8, 12)}-${pageId.slice(12, 16)}-${pageId.slice(16, 20)}-${pageId.slice(20)}`;

  // Intento 1: usar propId de Notion (ej: "RzIb")
  let res = await fetch(`https://api.notion.com/v1/pages/${formattedPageId}`, {
    method: "PATCH",
    headers: {
      Authorization: `Bearer ${token}`,
      "Notion-Version": "2022-06-28",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      properties: {
        [propId]: {
          rich_text: [
            {
              type: "text",
              text: { content: text },
            },
          ],
        },
      },
    }),
  });

  if (res.ok) return true;

  // Intento 2: si falló con propId y tenemos el nombre de la columna (ej: "11/9-"), reintentar con el nombre
  if (propName && propName !== propId) {
    res = await fetch(`https://api.notion.com/v1/pages/${formattedPageId}`, {
      method: "PATCH",
      headers: {
        Authorization: `Bearer ${token}`,
        "Notion-Version": "2022-06-28",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        properties: {
          [propName]: {
            rich_text: [
              {
                type: "text",
                text: { content: text },
              },
            ],
          },
        },
      }),
    });
    if (res.ok) return true;
  }

  const errText = await res.text();
  throw new Error(`Notion Official API error (${res.status}): ${errText}`);
}

export async function saveNotionSessionEngagement(
  token: string,
  blockId: string,
  propId: string,
  text: string,
  env?: Env,
  propName?: string
): Promise<boolean> {
  const targetBlockId = blockId || NOTION_JORGE_BLOCK_ID;

  // 1. Si existe NOTION_INTEGRATION_TOKEN oficial, intentamos la API oficial de Notion
  if (env?.NOTION_INTEGRATION_TOKEN) {
    try {
      return await saveNotionSessionEngagementOfficial(
        env.NOTION_INTEGRATION_TOKEN,
        targetBlockId,
        propId,
        text,
        propName
      );
    } catch (officialErr: any) {
      console.warn("Fallo con Notion Integration Token oficial:", officialErr.message);
    }
  }

  // 2. Con token_v2 (sesión de invitado):
  // Notion protege las celdas de bases de datos mediante Peritext CRDT (crdt_format_version: 1)
  // y rechaza transacciones no oficiales ("Block property value updates must use high-level property operations").
  // Por tanto, la escritura directa está restringida a nivel plataforma por Notion para cuentas invitadas.
  return false;
}

export async function checkNotionSessionEngagement(env: Env): Promise<{
  status: string;
  activeColumn?: string;
  message?: string;
  hoursRemaining?: number;
}> {
  if (!env.NOTION_TOKEN || !env.DB) {
    return { status: "skipped", message: "NOTION_TOKEN or DB missing" };
  }

  try {
    const pageChunk = await fetchNotionPageChunk(env.NOTION_TOKEN);
    const rawCol = pageChunk.recordMap?.collection?.[NOTION_COLLECTION_ID];
    const colVal = rawCol?.value?.value || rawCol?.value;
    const schema = colVal?.schema || {};

    const rawView = pageChunk.recordMap?.collection_view?.[NOTION_COLLECTION_VIEW_ID];
    const viewVal = rawView?.value?.value || rawView?.value;
    const tableProperties = viewVal?.format?.table_properties;

    const columns = parseNotionWeeklyColumns(schema, tableProperties);
    if (!columns.length) {
      return {
        status: "no_columns",
        message: `Schema props: ${Object.keys(schema).length}, rawCol: ${!!rawCol}, colVal: ${!!colVal}`,
      };
    }

    const now = new Date();
    // La primera columna en el orden visual de la tabla es la semana activa del manager
    const activeCol = columns[0];

    if (!activeCol) {
      return { status: "no_active_column" };
    }

    // Check if this week already exists in D1
    const existing = await env.DB.prepare(
      "SELECT * FROM session_engagements WHERE week_key = ? OR column_name = ?"
    )
      .bind(activeCol.name, activeCol.name)
      .first<any>();

    // CASE 1: Brand new column detected! (Manager just created it in Notion)
    if (!existing) {
      await env.DB.prepare(
        `INSERT INTO session_engagements (week_key, column_name, prop_id, deadline_at, status, last_notified_at)
         VALUES (?, ?, ?, ?, 'PENDING', datetime('now'))`
      )
        .bind(activeCol.name, activeCol.name, activeCol.propId, activeCol.deadlineIso)
        .run();

      // Dispatch opening notification to Web Push and Ntfy
      const title = `Nuevo Session Engagement abierto: ${activeCol.name}`;
      const body = `El manager habilitó el reporte semanal en Notion. Recuerda tus 5 sesiones antes del domingo 7:00 PM ECT.`;

      await sendWebPushToSubscribers(env.DB, { title, body, url: "/#tab-engagement" }, env);
      if (env.NTFY_TOPIC) {
        await sendNtfy(env.NTFY_TOPIC, title, body, "high");
      }

      return { status: "new_column_opened", activeColumn: activeCol.name };
    }

    // CASE 2: Column already exists. If COMPLETED or PTO, no further alerts needed.
    if (existing.status === "COMPLETED" || existing.status === "PTO") {
      return { status: "already_completed", activeColumn: activeCol.name };
    }

    // CASE 3: Status is PENDING.
    // Check if Jorge filled it directly in Notion without using our app:
    try {
      const jorgeBlock = await fetchNotionJorgeBlock(env.NOTION_TOKEN);
      const cellContent = jorgeBlock?.properties?.[activeCol.propId];
      if (cellContent && Array.isArray(cellContent) && cellContent.length > 0) {
        const textVal = cellContent.map((item: any) => item[0]).join("").trim();
        if (textVal) {
          const isPto = textVal.toUpperCase().includes("PTO");
          const newStatus = isPto ? "PTO" : "COMPLETED";
          await env.DB.prepare(
            `UPDATE session_engagements SET status = ?, full_report = ?, submitted_at = datetime('now') WHERE week_key = ?`
          )
            .bind(newStatus, textVal, existing.week_key)
            .run();

          return { status: "auto_completed_from_notion", activeColumn: activeCol.name };
        }
      }
    } catch (e) {
      // Notion sync check failed, continue with local cadence evaluation
    }

    // Evaluate reminder cadence
    const deadlineMs = new Date(existing.deadline_at).getTime();
    const msRemaining = deadlineMs - now.getTime();
    const hoursRemaining = msRemaining / (1000 * 3600);

    const lastNotifiedMs = existing.last_notified_at
      ? new Date(existing.last_notified_at).getTime()
      : 0;
    const msSinceNotification = now.getTime() - lastNotifiedMs;

    let shouldAlert = false;
    let alertTitle = "";
    let alertBody = "";
    let priority = "default";

    if (hoursRemaining <= 0) {
      // Overdue! Sunday 19:00 ECT passed. Alert every 4 hours.
      if (msSinceNotification >= 4 * 3600 * 1000) {
        shouldAlert = true;
        alertTitle = `Session Engagement VENCIDO (${activeCol.name})`;
        alertBody = `El límite de las 7:00 PM ECT ya venció. Slack Operation Bot auditará en breve. ¡Reporta o marca PTO de inmediato!`;
        priority = "urgent";
      }
    } else if (hoursRemaining <= 6) {
      // Critical: Final 6 hours (Sunday afternoon). Insistent alerts every 30-40 minutes!
      if (msSinceNotification >= 35 * 60 * 1000) {
        shouldAlert = true;
        const h = Math.max(1, Math.round(hoursRemaining * 10) / 10);
        alertTitle = `URGENTE: ${h}h para cierre de Session Engagement`;
        alertBody = `Semana ${activeCol.name}. El bot de Slack penalizará con -10 puntos a las 7:00 PM. Completa tus 3 líneas o marca PTO.`;
        priority = "urgent";
      }
    } else if (hoursRemaining <= 12) {
      // Urgent: Final 12 hours (Sunday morning). Alert every 2 hours.
      if (msSinceNotification >= 2 * 3600 * 1000) {
        shouldAlert = true;
        alertTitle = `Hoy vence Session Engagement (${activeCol.name})`;
        alertBody = `Límite: Hoy domingo a las 7:00 PM ECT. Registra tu historia de 3 líneas con un usuario para evitar penalizaciones.`;
        priority = "high";
      }
    } else if (hoursRemaining <= 24) {
      // Warning: Saturday night / Sunday eve (< 24h). Alert every 6 hours.
      if (msSinceNotification >= 6 * 3600 * 1000) {
        shouldAlert = true;
        alertTitle = `Mañana vence Session Engagement (${activeCol.name})`;
        alertBody = `Quedan menos de 24 horas para registrar el reporte semanal en Notion.`;
        priority = "high";
      }
    } else if (hoursRemaining <= 48) {
      // Heads-up: Friday / Saturday (< 48h). Alert every 12 hours.
      if (msSinceNotification >= 12 * 3600 * 1000) {
        shouldAlert = true;
        alertTitle = `Recordatorio: Session Engagement (${activeCol.name})`;
        alertBody = `Este domingo a las 7:00 PM ECT vence el reporte semanal. Recuerda completar tus 5 sesiones mínimas.`;
        priority = "default";
      }
    } else {
      // Mid-week (Mon-Thu): Gentle daily reminder every 24 hours.
      if (msSinceNotification >= 24 * 3600 * 1000) {
        shouldAlert = true;
        alertTitle = `Session Engagement (${activeCol.name})`;
        alertBody = `Recuerda avanzar en tus 5 sesiones semanales en Work Schedule para tener lista tu historia.`;
        priority = "low";
      }
    }

    if (shouldAlert) {
      await sendWebPushToSubscribers(env.DB, { title: alertTitle, body: alertBody, url: "/#tab-engagement" }, env);
      if (env.NTFY_TOPIC) {
        await sendNtfy(env.NTFY_TOPIC, alertTitle, alertBody, priority);
      }
      await env.DB.prepare(
        "UPDATE session_engagements SET last_notified_at = datetime('now') WHERE week_key = ?"
      )
        .bind(existing.week_key)
        .run();

      return { status: "alert_dispatched", activeColumn: activeCol.name };
    }

    return { status: "pending_silent", activeColumn: activeCol.name, hoursRemaining };
  } catch (err: any) {
    return { status: "error", message: err.message };
  }
}

export default {
  // Cron handler (sin trigger automático; el trigger programado fue eliminado)
  async scheduled(event: ScheduledEvent, env: Env, ctx: ExecutionContext): Promise<void> {
    ctx.waitUntil(checkWorkSchedule(env));
    ctx.waitUntil(checkNotionSessionEngagement(env));
  },

  // HTTP handler
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);

    // Cabeceras CORS universales para consumo desde app Android, widgets y previsualizador
    const corsHeaders = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
      "Content-Type": "application/json; charset=utf-8",
    };

    if (request.method === "OPTIONS") {
      return new Response(null, { headers: corsHeaders });
    }

    // Rutas de autenticación de usuario
    if (url.pathname === "/api/auth/login" && request.method === "POST") {
      if (!env.DB) return Response.json({ error: "El servicio de sesiones no está disponible." }, { status: 503 });
      try {
        const body = await request.json() as { email?: string; password?: string };
        const rawEmail = body.email?.trim().toLowerCase();
        if (!rawEmail || !body.password || body.password.length > 256) {
          return Response.json({ error: "Ingresa un usuario o correo y contraseña válidos." }, { status: 400 });
        }
        const email = rawEmail.includes("@") ? rawEmail : `${rawEmail}@login.work-schedule.local`;
        const auth = await fetch(SUPABASE_AUTH_URL, {
          method: "POST",
          headers: { apikey: WORK_SCHEDULE_PUBLIC_ANON_KEY, "Content-Type": "application/json" },
          body: JSON.stringify({ email, password: body.password }),
        });
        if (!auth.ok) return Response.json({ error: "Credenciales incorrectas o cuenta no disponible." }, { status: 401 });
        const account = await auth.json() as any;
        if (!account.user?.id) return Response.json({ error: "Work Schedule no devolvió una cuenta válida." }, { status: 401 });
        const token = crypto.randomUUID() + crypto.randomUUID();
        const tokenHash = await hashToken(token);
        const ua = (request.headers.get("User-Agent") || "Desconocido").slice(0, 500);
        const device = /android/i.test(ua) ? "Android" : /iphone|ipad/i.test(ua) ? "iOS" : /windows/i.test(ua) ? "Windows" : /macintosh/i.test(ua) ? "macOS" : /linux/i.test(ua) ? "Linux" : "Navegador";
        const meta = account.user?.user_metadata || {};
        const userName = meta.full_name || meta.name || meta.login_id || rawEmail;
        const userRole = meta.role || "Host";
        const workerId = meta.worker_id || account.user.id;
        const sessionJson = JSON.stringify(account);

        await env.DB.prepare(`
          INSERT INTO user_sessions (
            token_hash, user_id, email, device_label, user_agent, expires_at,
            work_schedule_session_json, user_name, user_role, worker_id
          ) VALUES (?, ?, ?, ?, ?, datetime('now', '+7 days'), ?, ?, ?, ?)
        `).bind(
          tokenHash, account.user.id, rawEmail, device, ua,
          sessionJson, userName, userRole, workerId
        ).run();
        return Response.json({ ok: true, name: userName, role: userRole }, { headers: { "Set-Cookie": `${USER_SESSION_COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=604800`, "Cache-Control": "no-store" } });
      } catch (error) {
        console.error("Error de inicio de sesión:", error);
        return Response.json({ error: "No fue posible completar el inicio de sesión. Intenta de nuevo." }, { status: 502 });
      }
    }

    if (url.pathname === "/api/auth/logout" || url.pathname === "/logout") {
      const token = cookieValue(request, USER_SESSION_COOKIE);
      if (env.DB && token) {
        await env.DB.prepare("DELETE FROM user_sessions WHERE token_hash = ?").bind(await hashToken(token)).run();
      }
      const expiredCookie = `${USER_SESSION_COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT`;
      if (url.pathname === "/logout" || request.method === "GET") {
        return new Response(null, {
          status: 302,
          headers: {
            Location: "/",
            "Set-Cookie": expiredCookie,
            "Cache-Control": "no-store",
          },
        });
      }
      return Response.json(
        { ok: true, message: "Sesión cerrada con éxito" },
        {
          status: 200,
          headers: {
            "Set-Cookie": expiredCookie,
            "Cache-Control": "no-store",
          },
        }
      );
    }

    // Perfil del usuario activo en sesión
    if (url.pathname === "/api/user/me") {
      const authCtx = await resolveAuthContext(request, env);
      if (!authCtx) return new Response(JSON.stringify({ error: "No autorizado" }), { status: 401, headers: corsHeaders });
      return new Response(JSON.stringify({
        userId: authCtx.userId,
        email: authCtx.email,
        name: authCtx.userName,
        role: authCtx.userRole,
        workerId: authCtx.workerId,
        isJorge: authCtx.email.toLowerCase().includes("jorge")
      }), { headers: corsHeaders });
    }

    // Dashboard PWA (interfaz web móvil)
    if (url.pathname === "/") {
      const authCtx = await resolveAuthContext(request, env);
      if (!authCtx) {
        return new Response(LOGIN_HTML, {
          status: 200,
          headers: {
            "Content-Type": "text/html; charset=utf-8",
            "Cache-Control": "no-store",
          },
        });
      }
      const token = cookieValue(request, USER_SESSION_COOKIE);
      if (token && env.DB) {
        await env.DB.prepare("UPDATE user_sessions SET last_seen_at = datetime('now') WHERE token_hash = ?").bind(await hashToken(token)).run();
      }
      return new Response(renderDashboardHtml({
        name: authCtx.userName,
        role: authCtx.userRole,
        email: authCtx.email,
        workerId: authCtx.workerId
      }), {
        headers: {
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "no-cache, no-store, must-revalidate",
          "Pragma": "no-cache",
          "Expires": "0",
        },
      });
    }

    // Lista de rutas públicas (no requieren sesión)
    const PUBLIC_PATHS = new Set([
      "/manifest.json",
      "/sw.js",
      "/icon.png",
      "/badge.png",
      "/apk",
      "/android-apk",
      "/download/apk",
      "/api/app-update",
      "/api/app-update/download",
      "/api/widget",
      "/api/widget/refresh",
      "/api/health",
      "/api/notion/workers",
    ]);

    // Para el resto de rutas protegidas de API, verificar sesión válida en D1
    if (!PUBLIC_PATHS.has(url.pathname)) {
      const token = cookieValue(request, USER_SESSION_COOKIE);
      const session = token && env.DB ? await env.DB.prepare("SELECT id FROM user_sessions WHERE token_hash = ? AND expires_at > datetime('now')").bind(await hashToken(token)).first<{ id: number }>() : null;
      if (!session) {
        return Response.json({ error: "Inicia sesión para continuar." }, { status: 401, headers: { "Cache-Control": "no-store" } });
      }
      await env.DB.prepare("UPDATE user_sessions SET last_seen_at = datetime('now') WHERE id = ?").bind(session.id).run();
    }

    if (url.pathname === "/manifest.json") {
      return new Response(getManifestJson(), {
        headers: {
          "Content-Type": "application/manifest+json; charset=utf-8",
          "Cache-Control": "no-cache, no-store, must-revalidate",
        },
      });
    }

    if (url.pathname === "/sw.js") {
      return new Response(getServiceWorkerJs(), {
        headers: {
          "Content-Type": "application/javascript; charset=utf-8",
          "Cache-Control": "no-cache, no-store, must-revalidate",
        },
      });
    }

    // Icono PNG de alta fidelidad para Android Web Push y PWA
    if (url.pathname === "/icon.png") {
      return new Response(base64ToUint8Array(ICON_PNG_B64), {
        headers: {
          "Content-Type": "image/png",
          "Cache-Control": "public, max-age=604800, immutable",
        },
      });
    }

    // Badge monocromático para la barra de estado de Android
    if (url.pathname === "/badge.png") {
      return new Response(base64ToUint8Array(BADGE_PNG_B64), {
        headers: {
          "Content-Type": "image/png",
          "Cache-Control": "public, max-age=604800, immutable",
        },
      });
    }

    // Enlace directo de descarga para la APK Android v1.1.0
    if (url.pathname === "/apk" || url.pathname === "/android-apk") {
      return Response.redirect("https://YOUR_WORKER.workers.dev/download/apk", 302);
    }

    // Descarga directa autorizada del APK sin requerir login en GitHub (Proxy firmado para repos privados)
    if (url.pathname === "/download/apk" || url.pathname === "/api/app-update/download") {
      try {
        if (!env.GITHUB_TOKEN) {
          return Response.redirect("https://github.com/MisterYorch/work-schedule-monitor/releases/tag/v1.1.1-android", 302);
        }

        // Probar primero el tag v1.1.1-android, y si aún no existe o falla, fallback a v1.1.0-android
        let releaseRes = await fetch("https://api.github.com/repos/MisterYorch/work-schedule-monitor/releases/tags/v1.1.1-android", {
          headers: {
            Authorization: `Bearer ${env.GITHUB_TOKEN}`,
            Accept: "application/vnd.github.v3+json",
            "User-Agent": "WorkScheduleMonitor-Worker/1.1.1",
          },
        });

        if (!releaseRes.ok) {
          releaseRes = await fetch("https://api.github.com/repos/MisterYorch/work-schedule-monitor/releases/tags/v1.1.0-android", {
            headers: {
              Authorization: `Bearer ${env.GITHUB_TOKEN}`,
              Accept: "application/vnd.github.v3+json",
              "User-Agent": "WorkScheduleMonitor-Worker/1.1.1",
            },
          });
        }

        if (!releaseRes.ok) {
          return Response.redirect("https://github.com/MisterYorch/work-schedule-monitor/releases/tag/v1.1.1-android", 302);
        }

        const releaseData: any = await releaseRes.json();
        const apkAsset = releaseData.assets?.find((a: any) => a.name.endsWith(".apk"));

        if (!apkAsset) {
          return Response.redirect("https://github.com/MisterYorch/work-schedule-monitor/releases/tag/v1.1.1-android", 302);
        }

        // Solicitar la URL firmada de descarga del asset
        const assetRes = await fetch(apkAsset.url, {
          method: "GET",
          headers: {
            Authorization: `Bearer ${env.GITHUB_TOKEN}`,
            Accept: "application/octet-stream",
            "User-Agent": "WorkScheduleMonitor-Worker/1.1.1",
          },
          redirect: "manual",
        });

        const location = assetRes.headers.get("location");
        if (location) {
          return Response.redirect(location, 302);
        }

        return new Response(assetRes.body, {
          headers: {
            "Content-Type": "application/vnd.android.package-archive",
            "Content-Disposition": `attachment; filename="${apkAsset.name}"`,
          },
        });
      } catch (err: any) {
        return Response.redirect("https://github.com/MisterYorch/work-schedule-monitor/releases/tag/v1.1.1-android", 302);
      }
    }

    // Endpoint de telemetría y metadatos para auto-actualizaciones in-app (OTA) del APK
    if (url.pathname === "/api/app-update") {
      return new Response(
        JSON.stringify(
          {
            version_code: 3,
            version_name: "1.1.1",
            min_supported_version: 1,
            apk_url: "https://YOUR_WORKER.workers.dev/download/apk",
            release_tag: "v1.1.1-android",
            changelog: [
              "Botón Unificado de Alertas: Al pulsar probar en cualquier dispositivo o app, suena en PC y APK simultáneamente.",
              "Streaming SSE en tiempo real para recibir alertas instantáneas en el APK sin abrir Ntfy.",
              "Barra de navegación optimizada con accesos directos a Actualizar y Widgets.",
              "Compatibilidad total con auto-actualizador in-app y firma de release persistente."
            ],
            published_at: "2026-11-18T16:50:00Z"
          },
          null,
          2
        ),
        {
          headers: corsHeaders,
        }
      );
    }

    // Endpoint de salud
    if (url.pathname === "/health") {
      return new Response(JSON.stringify({ status: "ok", time: new Date().toISOString() }), {
        headers: corsHeaders,
      });
    }

    // Endpoint dedicado para Widgets de Android (Countdown, Missing Days, Telemetry)
    if (url.pathname === "/api/widget" || url.pathname === "/api/widget/refresh") {
      try {
        const wantsRefresh = url.pathname.includes("refresh") || url.searchParams.get("refresh") === "1" || request.method === "POST";
        
        let row: any = null;
        if (wantsRefresh) {
          await checkWorkSchedule(env, { forceSnapshot: true });
        }

        if (env.DB) {
          row = await env.DB.prepare(
            "SELECT * FROM availability_snapshots ORDER BY id DESC LIMIT 1"
          ).first();
        }

        if (!row && !wantsRefresh) {
          await checkWorkSchedule(env, { forceSnapshot: true });
          if (env.DB) {
            row = await env.DB.prepare(
              "SELECT * FROM availability_snapshots ORDER BY id DESC LIMIT 1"
            ).first();
          }
        }

        let engRow: any = null;
        if (env.DB) {
          try {
            engRow = await env.DB.prepare(
              "SELECT * FROM session_engagements ORDER BY deadline_at DESC LIMIT 1"
            ).first();
          } catch (e) {}
        }

        const payload = buildWidgetPayload(row, new Date(), engRow);
        return new Response(JSON.stringify(payload, null, 2), {
          headers: corsHeaders,
        });
      } catch (err: any) {
        return new Response(JSON.stringify({ error: err.message, status: "error" }), {
          status: 500,
          headers: corsHeaders,
        });
      }
    }

    // Endpoint para disparar un chequeo manual en vivo (fuerza snapshot para actualización en UI)
    if (url.pathname === "/check") {
      try {
        const result = await checkWorkSchedule(env, { forceSnapshot: true });
        return new Response(JSON.stringify(result, null, 2), {
          headers: corsHeaders,
        });
      } catch (err: any) {
        return new Response(JSON.stringify({ error: err.message }), {
          status: 500,
          headers: corsHeaders,
        });
      }
    }

    // Endpoint para ver los últimos snapshots desde D1
    if (url.pathname === "/snapshots" && env.DB) {
      try {
        const { results } = await env.DB.prepare(
          "SELECT * FROM availability_snapshots ORDER BY id DESC LIMIT 20"
        ).all();
        return new Response(JSON.stringify(results, null, 2), {
          headers: corsHeaders,
        });
      } catch (err: any) {
        return new Response(JSON.stringify({ error: err.message }), {
          status: 500,
          headers: corsHeaders,
        });
      }
    }

    // --- FASE 4: ENDPOINTS WEB PUSH & CALENDARIO ---

    // Obtener clave pública VAPID para suscripción en frontend
    if (url.pathname === "/api/vapid-public-key") {
      const pubKey = env.VAPID_PUBLIC_KEY || DEFAULT_VAPID_PUBLIC_KEY;
      return new Response(JSON.stringify({ publicKey: pubKey }), { headers: corsHeaders });
    }

    // Suscribir dispositivo a notificaciones Web Push
    if (url.pathname === "/api/subscribe" && request.method === "POST") {
      try {
        const body = (await request.json()) as any;
        const endpoint = body.endpoint;
        const p256dh = body.keys?.p256dh || "";
        const auth = body.keys?.auth || "";

        if (!endpoint || !p256dh || !auth) {
          return new Response(
            JSON.stringify({ error: "Faltan parámetros requeridos (endpoint, keys.p256dh, keys.auth)" }),
            { status: 400, headers: corsHeaders }
          );
        }

        if (env.DB) {
          await env.DB.prepare(`
            INSERT INTO push_subscriptions (endpoint, p256dh, auth, created_at)
            VALUES (?, ?, ?, datetime('now'))
            ON CONFLICT(endpoint) DO UPDATE SET p256dh = excluded.p256dh, auth = excluded.auth
          `).bind(endpoint, p256dh, auth).run();
        }

        return new Response(
          JSON.stringify({ status: "ok", message: "Suscripción Web Push registrada exitosamente en Cloudflare D1" }),
          { headers: corsHeaders }
        );
      } catch (err: any) {
        return new Response(JSON.stringify({ error: err.message }), { status: 500, headers: corsHeaders });
      }
    }

    // Cancelar suscripción Web Push
    if (url.pathname === "/api/unsubscribe" && request.method === "POST") {
      try {
        const body = (await request.json()) as any;
        const endpoint = body.endpoint;
        if (endpoint && env.DB) {
          await env.DB.prepare("DELETE FROM push_subscriptions WHERE endpoint = ?").bind(endpoint).run();
        }
        return new Response(JSON.stringify({ status: "ok", message: "Suscripción eliminada" }), { headers: corsHeaders });
      } catch (err: any) {
        return new Response(JSON.stringify({ error: err.message }), { status: 500, headers: corsHeaders });
      }
    }

    // Disparar Web Push y alerta de prueba a todos los canales unificados (PC, Móvil y APK)
    if (url.pathname === "/api/test-push" || url.pathname === "/api/test-notifications") {
      try {
        const result = await sendWebPushToSubscribers(
          env.DB,
          {
            title: "WORK SCHEDULE MONITOR — Alerta Unificada",
            body: `Notificación de prueba recibida en todos tus dispositivos (PC, Navegador y APK).`,
            url: "/",
          },
          env
        );

        if (env.NTFY_TOPIC) {
          try {
            await sendNtfy(
              env.NTFY_TOPIC,
              "WORK SCHEDULE MONITOR — Alerta Unificada",
              "Notificación de prueba recibida en tu teléfono Android.",
              "high"
            );
          } catch (e) {}
        }

        return new Response(JSON.stringify({ status: "ok", result }), { headers: corsHeaders });
      } catch (err: any) {
        return new Response(JSON.stringify({ error: err.message }), { status: 500, headers: corsHeaders });
      }
    }

    // Consultar estado de turnos en /calendar
    if (url.pathname === "/api/calendar") {
      try {
        const authCtx = await resolveAuthContext(request, env);
        if (!authCtx) {
          return new Response(JSON.stringify({ error: "No autorizado" }), { status: 401, headers: corsHeaders });
        }
        const cacheKey = `calendar_data_${authCtx.userId}`;
        let cached = await getCacheValue(env.DB, cacheKey);
        if (!cached) {
          const rsc = await fetchCalendarRsc(authCtx.cookieHeader);
          const parsed = parseCalendarData(rsc);
          cached = JSON.stringify(parsed);
          await setCacheValue(env.DB, cacheKey, cached);
        }
        return new Response(cached, { headers: corsHeaders });
      } catch (err: any) {
        return new Response(JSON.stringify({ error: err.message }), { status: 500, headers: corsHeaders });
      }
    }

    // Cantidad de suscriptores Web Push
    if (url.pathname === "/api/push-subscribers" && env.DB) {
      try {
        const row = await env.DB.prepare("SELECT COUNT(*) as count FROM push_subscriptions").first<{ count: number }>();
        return new Response(JSON.stringify({ count: row?.count || 0 }), { headers: corsHeaders });
      } catch (err: any) {
        return new Response(JSON.stringify({ error: err.message }), { status: 500, headers: corsHeaders });
      }
    }

    // Endpoint para confirmar o rechazar turnos asignados en 1-Click (/api/shifts/respond)
    if ((url.pathname === "/api/shifts/respond" || url.pathname === "/api/shifts/confirm") && request.method === "POST") {
      try {
        const authCtx = await resolveAuthContext(request, env);
        if (!authCtx) {
          return new Response(JSON.stringify({ error: "No autorizado" }), { status: 401, headers: corsHeaders });
        }
        const body = (await request.json()) as { shiftId: string; action?: string; reason?: string };
        const action = body.action || "confirm";
        const epResp = await fetch(`${SCHEDULE_URL}/api/shifts/respond`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Cookie: authCtx.cookieHeader,
            "User-Agent": "WorkScheduleMonitor/1.1",
          },
          body: JSON.stringify({ shiftId: body.shiftId, action, ...(body.reason ? { reason: body.reason } : {}) }),
        });
        const epJson: any = await epResp.json().catch(() => ({}));
        if (!epResp.ok) {
          return new Response(JSON.stringify({ error: epJson.error || "Work Schedule rechazó la confirmación del turno" }), { status: epResp.status, headers: corsHeaders });
        }
        if (env.DB) {
          await setCacheValue(env.DB, `calendar_data_${authCtx.userId}`, "");
        }
        return new Response(JSON.stringify({ success: true, message: `Turno ${action === "confirm" ? "confirmado" : "rechazado"} con éxito`, result: epJson }), { headers: corsHeaders });
      } catch (err: any) {
        return new Response(JSON.stringify({ error: err.message }), { status: 500, headers: corsHeaders });
      }
    }

    // Endpoint para consultar Radar de Turnos Vacíos y Horas Extras
    if (url.pathname === "/api/calendar/empty-shift-alert" && request.method === "GET") {
      try {
        const authCtx = await resolveAuthContext(request, env);
        if (!authCtx) {
          return new Response(JSON.stringify({ error: "No autorizado" }), { status: 401, headers: corsHeaders });
        }
        const today = new Date();
        const sunday = new Date(today);
        sunday.setDate(today.getDate() - today.getDay());
        const weekStart = url.searchParams.get("weekStart") || sunday.toISOString().slice(0, 10);
        const epResp = await fetch(`${SCHEDULE_URL}/api/calendar/empty-shift-alert?weekStart=${weekStart}`, {
          headers: { Cookie: authCtx.cookieHeader, "User-Agent": "WorkScheduleMonitor/1.1" },
        });
        const data = await epResp.json().catch(() => ({ ready: false, active: false }));
        return new Response(JSON.stringify(data), { headers: corsHeaders });
      } catch (err: any) {
        return new Response(JSON.stringify({ error: err.message }), { status: 500, headers: corsHeaders });
      }
    }

    // Endpoint para consultar estado de liquidación salarial de fin de mes
    if (url.pathname === "/api/settlement/me" && request.method === "GET") {
      try {
        const authCtx = await resolveAuthContext(request, env);
        if (!authCtx) {
          return new Response(JSON.stringify({ error: "No autorizado" }), { status: 401, headers: corsHeaders });
        }
        const now = new Date();
        const monthStart = url.searchParams.get("monthStart") || `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-01`;
        const epResp = await fetch(`${SCHEDULE_URL}/api/settlement/me?monthStart=${monthStart}`, {
          headers: { Cookie: authCtx.cookieHeader, "User-Agent": "WorkScheduleMonitor/1.1" },
        });
        const data = await epResp.json().catch(() => ({ settlement: null }));
        return new Response(JSON.stringify(data), { headers: corsHeaders });
      } catch (err: any) {
        return new Response(JSON.stringify({ error: err.message }), { status: 500, headers: corsHeaders });
      }
    }

    // Endpoint para responder al acuerdo salarial mensual (agree / object)
    if (url.pathname === "/api/settlement/respond" && request.method === "POST") {
      try {
        const authCtx = await resolveAuthContext(request, env);
        if (!authCtx) {
          return new Response(JSON.stringify({ error: "No autorizado" }), { status: 401, headers: corsHeaders });
        }
        const body = (await request.json()) as any;
        const epResp = await fetch(`${SCHEDULE_URL}/api/settlement/respond`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Cookie: authCtx.cookieHeader,
            "User-Agent": "WorkScheduleMonitor/1.1",
          },
          body: JSON.stringify(body),
        });
        const data: any = await epResp.json().catch(() => ({}));
        if (!epResp.ok) {
          return new Response(JSON.stringify({ error: data.error || "Work Schedule rechazó el acuerdo salarial" }), { status: epResp.status, headers: corsHeaders });
        }
        return new Response(JSON.stringify({ success: true, data }), { headers: corsHeaders });
      } catch (err: any) {
        return new Response(JSON.stringify({ error: err.message }), { status: 500, headers: corsHeaders });
      }
    }

    // Endpoints para gestión de la Regla de Disponibilidad Recurrente (Auto-Fill Rule)
    if (url.pathname === "/api/availability/rule") {
      const authCtx = await resolveAuthContext(request, env);
      if (!authCtx) {
        return new Response(JSON.stringify({ error: "No autorizado" }), { status: 401, headers: corsHeaders });
      }
      if (request.method === "GET") {
        try {
          let rule = null;
          if (env.DB) {
            const row = await env.DB.prepare("SELECT rule_json FROM user_availability_rules WHERE user_id = ?").bind(authCtx.userId).first<{ rule_json: string }>();
            if (row?.rule_json) rule = JSON.parse(row.rule_json);
          }
          if (!rule) {
            rule = {
              daysOfWeek: [1, 2, 3, 4, 5],
              startHourEct: 10,
              durationHours: 4,
              role: "guide2",
              autoSubmit: false
            };
          }
          return new Response(JSON.stringify(rule), { headers: corsHeaders });
        } catch (err: any) {
          return new Response(JSON.stringify({ error: err.message }), { status: 500, headers: corsHeaders });
        }
      }
      if (request.method === "POST") {
        try {
          const body = await request.json();
          if (env.DB) {
            await env.DB.prepare(`
              INSERT INTO user_availability_rules (user_id, rule_json, updated_at)
              VALUES (?, ?, datetime('now'))
              ON CONFLICT(user_id) DO UPDATE SET rule_json = excluded.rule_json, updated_at = excluded.updated_at
            `).bind(authCtx.userId, JSON.stringify(body)).run();
          }
          return new Response(JSON.stringify({ success: true, message: "Regla de disponibilidad guardada" }), { headers: corsHeaders });
        } catch (err: any) {
          return new Response(JSON.stringify({ error: err.message }), { status: 500, headers: corsHeaders });
        }
      }
    }

    // Endpoint ejecutor del Auto-Fill de Disponibilidad en Work Schedule
    if (url.pathname === "/api/availability/auto-fill" && request.method === "POST") {
      try {
        const authCtx = await resolveAuthContext(request, env);
        if (!authCtx) {
          return new Response(JSON.stringify({ error: "No autorizado" }), { status: 401, headers: corsHeaders });
        }
        const body = (await request.json()) as {
          startDate: string;
          endDate: string;
          daysOfWeek: number[];
          startHourEct: number;
          durationHours: number;
          role?: string;
          autoSubmit?: boolean;
        };

        const role = body.role || "guide2";
        const startHour = Number(body.startHourEct) || 10;
        const duration = Math.min(12, Math.max(1, Number(body.durationHours) || 4));
        const days = new Set(body.daysOfWeek || [1, 2, 3, 4, 5]);

        const start = new Date(body.startDate + "T12:00:00Z");
        const end = new Date(body.endDate + "T12:00:00Z");

        if (isNaN(start.getTime()) || isNaN(end.getTime()) || end < start) {
          return new Response(JSON.stringify({ error: "Rango de fechas inválido (startDate y endDate)" }), { status: 400, headers: corsHeaders });
        }

        // Guardar la regla para la próxima vez
        if (env.DB) {
          await env.DB.prepare(`
            INSERT INTO user_availability_rules (user_id, rule_json, updated_at)
            VALUES (?, ?, datetime('now'))
            ON CONFLICT(user_id) DO UPDATE SET rule_json = excluded.rule_json, updated_at = excluded.updated_at
          `).bind(authCtx.userId, JSON.stringify({
            startDate: body.startDate,
            endDate: body.endDate,
            daysOfWeek: body.daysOfWeek,
            startHourEct: startHour,
            durationHours: duration,
            role,
            autoSubmit: Boolean(body.autoSubmit)
          })).run();
        }

        const slotsToCreate: Array<{ workDate: string; hour: number; role: string }> = [];
        const cur = new Date(start);

        while (cur <= end) {
          const jsDay = cur.getUTCDay();
          const dayNum = jsDay === 0 ? 7 : jsDay;

          if (days.has(dayNum) || days.has(jsDay)) {
            for (let h = 0; h < duration; h++) {
              const hourEct = startHour + h;
              // Conversión de hora ECT (UTC-5) a KST (UTC+9) -> KST = ECT + 14 horas
              const ectUtcMs = Date.UTC(cur.getUTCFullYear(), cur.getUTCMonth(), cur.getUTCDate(), hourEct, 0, 0);
              const kstDateObj = new Date(ectUtcMs + 14 * 60 * 60 * 1000);
              const kstWorkDate = kstDateObj.toISOString().slice(0, 10);
              const kstHour = kstDateObj.getUTCHours();

              slotsToCreate.push({
                workDate: kstWorkDate,
                hour: kstHour,
                role
              });
            }
          }
          cur.setUTCDate(cur.getUTCDate() + 1);
        }

        let successCount = 0;
        const errors: string[] = [];

        for (const slot of slotsToCreate) {
          try {
            const r = await fetch(`${SCHEDULE_URL}/api/availability`, {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                Cookie: authCtx.cookieHeader,
                "User-Agent": "WorkScheduleMonitor/1.1",
              },
              body: JSON.stringify(slot),
            });
            if (r.ok) {
              successCount++;
            } else {
              const err: any = await r.json().catch(() => ({}));
              errors.push(`${slot.workDate} ${slot.hour}h: ${err.error || r.statusText}`);
            }
          } catch (e: any) {
            errors.push(`${slot.workDate} ${slot.hour}h: ${e.message}`);
          }
        }

        let periodCompleted = false;
        if (body.autoSubmit) {
          try {
            const compResp = await fetch(`${SCHEDULE_URL}/api/availability/period-complete`, {
              method: "POST",
              headers: {
                Cookie: authCtx.cookieHeader,
                "User-Agent": "WorkScheduleMonitor/1.1",
              },
            });
            periodCompleted = compResp.ok;
          } catch (e) {}
        }

        return new Response(JSON.stringify({
          success: true,
          slotsGenerated: slotsToCreate.length,
          slotsCreated: successCount,
          periodCompleted,
          errors: errors.slice(0, 5),
          message: `¡${successCount} slots de disponibilidad subidos a Work Schedule con éxito!`
        }), { headers: corsHeaders });

      } catch (err: any) {
        return new Response(JSON.stringify({ error: err.message }), { status: 500, headers: corsHeaders });
      }
    }

    // Endpoint para confirmar formalmente el período de disponibilidad
    if (url.pathname === "/api/availability/period-complete" && request.method === "POST") {
      try {
        const authCtx = await resolveAuthContext(request, env);
        if (!authCtx) {
          return new Response(JSON.stringify({ error: "No autorizado" }), { status: 401, headers: corsHeaders });
        }
        const compResp = await fetch(`${SCHEDULE_URL}/api/availability/period-complete`, {
          method: "POST",
          headers: {
            Cookie: authCtx.cookieHeader,
            "User-Agent": "WorkScheduleMonitor/1.1",
          },
        });
        return new Response(JSON.stringify({ success: compResp.ok }), { headers: corsHeaders });
      } catch (err: any) {
        return new Response(JSON.stringify({ error: err.message }), { status: 500, headers: corsHeaders });
      }
    }
    // Endpoint para listar y gestionar rangos de descanso / PTO
    if (url.pathname === "/pto" && env.DB) {
      if (request.method === "GET") {
        try {
          const { results } = await env.DB.prepare(
            "SELECT * FROM pto_ranges ORDER BY start_date ASC"
          ).all();
          return new Response(JSON.stringify(results, null, 2), {
            headers: { "Content-Type": "application/json" },
          });
        } catch (err: any) {
          return new Response(JSON.stringify({ error: err.message }), {
            status: 500,
            headers: { "Content-Type": "application/json" },
          });
        }
      }

      if (request.method === "POST") {
        try {
          const body: any = await request.json();
          if (!body.start_date || !body.end_date) {
            return new Response(JSON.stringify({ error: "start_date y end_date requeridos (YYYY-MM-DD)" }), {
              status: 400,
              headers: { "Content-Type": "application/json" },
            });
          }
          await env.DB.prepare(
            "INSERT INTO pto_ranges (start_date, end_date, reason, source) VALUES (?, ?, ?, ?)"
          ).bind(body.start_date, body.end_date, body.reason || "PTO", body.source || "manual").run();

          return new Response(JSON.stringify({ success: true, message: "PTO guardado correctamente" }), {
            headers: { "Content-Type": "application/json" },
          });
        } catch (err: any) {
          return new Response(JSON.stringify({ error: err.message }), {
            status: 500,
            headers: { "Content-Type": "application/json" },
          });
        }
      }

      if (request.method === "DELETE") {
        try {
          const id = url.searchParams.get("id");
          if (!id) {
            return new Response(JSON.stringify({ error: "Parámetro id requerido" }), {
              status: 400,
              headers: { "Content-Type": "application/json" },
            });
          }
          await env.DB.prepare("DELETE FROM pto_ranges WHERE id = ?").bind(id).run();
          return new Response(JSON.stringify({ success: true, message: "PTO eliminado correctamente" }), {
            headers: { "Content-Type": "application/json" },
          });
        } catch (err: any) {
          return new Response(JSON.stringify({ error: err.message }), {
            status: 500,
            headers: { "Content-Type": "application/json" },
          });
        }
      }
    }

    // --- SESSION ENGAGEMENT & NOTION API ENDPOINTS ---

    // Obtener estado actual de Session Engagement y últimas semanas (aislado por trabajador)
    if (url.pathname === "/api/session-engagement" && request.method === "GET") {
      try {
        const authCtx = await resolveAuthContext(request, env);
        let activeRow: any = null;
        let recentHistory: any[] = [];
        if (env.DB) {
          activeRow = await env.DB.prepare(
            "SELECT * FROM session_engagements ORDER BY deadline_at DESC LIMIT 1"
          ).first();
        }

        // Si no hay fila en D1 o queremos asegurar sincronización inicial
        if (!activeRow && env.NOTION_TOKEN) {
          await checkNotionSessionEngagement(env);
          if (env.DB) {
            activeRow = await env.DB.prepare(
              "SELECT * FROM session_engagements ORDER BY deadline_at DESC LIMIT 1"
            ).first();
          }
        }

        const isJorge = !authCtx || authCtx.email?.toLowerCase().includes("jorge") || authCtx.userId === "YOUR_USER_ID";
        let userSub: any = null;
        if (env.DB && authCtx && activeRow?.week_key) {
          userSub = await env.DB.prepare(
            "SELECT * FROM user_session_engagements WHERE user_id = ? AND week_key = ?"
          ).bind(authCtx.userId, activeRow.week_key).first();

          const { results } = await env.DB.prepare(`
            SELECT se.column_name, se.deadline_at,
                   COALESCE(use.status, 'PENDING') as status,
                   use.full_report, use.submitted_at
            FROM session_engagements se
            LEFT JOIN user_session_engagements use ON se.week_key = use.week_key AND use.user_id = ?
            ORDER BY se.deadline_at DESC LIMIT 10
          `).bind(authCtx.userId).all();
          recentHistory = results || [];
        } else if (env.DB) {
          const { results } = await env.DB.prepare(
            "SELECT column_name, deadline_at, status, full_report, submitted_at FROM session_engagements ORDER BY deadline_at DESC LIMIT 10"
          ).all();
          recentHistory = results || [];
        }

        const now = new Date();
        const deadlineMs = activeRow?.deadline_at ? new Date(activeRow.deadline_at).getTime() : 0;
        const msRemaining = Math.max(0, deadlineMs - now.getTime());
        const hoursRemaining = Math.round(msRemaining / (1000 * 3600));

        // Determinar estado y reporte para el usuario actual
        const currentStatus = userSub?.status || (isJorge ? activeRow?.status : "PENDING") || "PENDING";
        const currentWho = userSub ? userSub.story_who : (isJorge ? activeRow?.story_who : null);
        const currentSaid = userSub ? userSub.story_said : (isJorge ? activeRow?.story_said : null);
        const currentSurprised = userSub ? userSub.story_surprised : (isJorge ? activeRow?.story_surprised : null);
        const currentFullReport = userSub ? userSub.full_report : (isJorge ? activeRow?.full_report : null);
        const currentSubmittedAt = userSub ? userSub.submitted_at : (isJorge ? activeRow?.submitted_at : null);

        // Determinar fila vinculada en Notion para este usuario
        let workerRowId = isJorge ? NOTION_JORGE_BLOCK_ID : null;
        if (env.DB && authCtx) {
          const conn = await env.DB.prepare(
            "SELECT matched_row_id FROM user_notion_connections WHERE user_id = ?"
          ).bind(authCtx.userId).first<any>();
          if (conn?.matched_row_id) {
            workerRowId = conn.matched_row_id;
          }
        }

        const cleanPageId = NOTION_PAGE_ID.replace(/-/g, "");
        const baseNotionUrl = `https://www.notion.so/work-schedule/Session-Engagement-${cleanPageId}`;
        const notionRowUrl = workerRowId
          ? `${baseNotionUrl}?p=${workerRowId.replace(/-/g, "")}&pm=s`
          : baseNotionUrl;

        return new Response(
          JSON.stringify({
            status: "ok",
            active_week: activeRow
              ? {
                  week_key: activeRow.week_key,
                  column_name: activeRow.column_name,
                  prop_id: activeRow.prop_id,
                  deadline_at: activeRow.deadline_at,
                  deadline_utc_ms: deadlineMs,
                  hours_remaining: hoursRemaining,
                  status: currentStatus,
                  story_who: currentWho,
                  story_said: currentSaid,
                  story_surprised: currentSurprised,
                  full_report: currentFullReport,
                  submitted_at: currentSubmittedAt,
                  notion_url: baseNotionUrl,
                  notion_row_url: notionRowUrl,
                }
              : null,
            recent_history: recentHistory,
          }),
          { headers: corsHeaders }
        );
      } catch (err: any) {
        return new Response(JSON.stringify({ error: err.message }), { status: 500, headers: corsHeaders });
      }
    }

    // Publicar o actualizar reporte semanal en D1 y Notion (Multi-inquilino)
    if (url.pathname === "/api/session-engagement/submit" && request.method === "POST") {
      try {
        const body: any = await request.json();
        const weekKey = body.week_key;
        const isPto = Boolean(body.is_pto);
        const storyWho = body.story_who?.trim() || "";
        const storySaid = body.story_said?.trim() || "";
        const storySurprised = body.story_surprised?.trim() || "";
        let fullReport = body.custom_text?.trim() || "";

        if (isPto) {
          fullReport = "PTO";
        } else if (!fullReport) {
          fullReport = `Who: ${storyWho}\nSaid: "${storySaid}"\nSurprised: ${storySurprised}`;
        }

        const status = isPto ? "PTO" : "COMPLETED";

        let propId = body.prop_id;
        if (!propId && env.DB) {
          const row = await env.DB.prepare(
            "SELECT prop_id FROM session_engagements WHERE week_key = ?"
          ).bind(weekKey).first<any>();
          propId = row?.prop_id;
        }

        const authCtx = await resolveAuthContext(request, env);
        const isJorge = !authCtx || authCtx.email?.toLowerCase().includes("jorge") || authCtx.userId === "YOUR_USER_ID";

        // 1. Guardar en user_session_engagements para el trabajador actual
        if (env.DB && authCtx) {
          await env.DB.prepare(`
            INSERT INTO user_session_engagements (
              user_id, week_key, status, story_who, story_said, story_surprised, full_report, submitted_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, datetime('now'))
            ON CONFLICT(user_id, week_key) DO UPDATE SET
              status = excluded.status,
              story_who = excluded.story_who,
              story_said = excluded.story_said,
              story_surprised = excluded.story_surprised,
              full_report = excluded.full_report,
              submitted_at = excluded.submitted_at
          `).bind(authCtx.userId, weekKey, status, storyWho, storySaid, storySurprised, fullReport).run();
        }

        // Si es Jorge, mantener actualizada la tabla global histórica
        if (env.DB && isJorge) {
          await env.DB.prepare(`
            UPDATE session_engagements
            SET status = ?, story_who = ?, story_said = ?, story_surprised = ?, full_report = ?, submitted_at = datetime('now')
            WHERE week_key = ?
          `).bind(status, storyWho, storySaid, storySurprised, fullReport, weekKey).run();
        }

        // 2. Localizar bloque de Notion del trabajador (Hub Central Transparente)
        let matchedRowId = isJorge ? NOTION_JORGE_BLOCK_ID : null;
        if (env.DB && authCtx) {
          const conn = await env.DB.prepare(
            "SELECT matched_row_id FROM user_notion_connections WHERE user_id = ?"
          ).bind(authCtx.userId).first<any>();
          if (conn?.matched_row_id) {
            matchedRowId = conn.matched_row_id;
          }
        }

        // 3. Sincronizar en Notion usando el Hub Central
        let notionSynced = false;
        let notionError: string | null = null;

        if (matchedRowId && (env.NOTION_TOKEN || env.NOTION_INTEGRATION_TOKEN) && propId) {
          try {
            notionSynced = await saveNotionSessionEngagement(
              env.NOTION_TOKEN || "",
              matchedRowId,
              propId,
              fullReport,
              env,
              weekKey
            );
            if (!notionSynced) {
              notionError = "CRDT_PROTECTED: Celda en Notion protegida por CRDT. Usa el botón 'Copiar Reporte y Abrir Notion' para pegarlo directamente en tu fila.";
            }
          } catch (nErr: any) {
            notionError = nErr.message;
          }
        } else if (!matchedRowId) {
          notionError = "NO_ROW_ASSIGNED: Tu fila en Notion aún no está vinculada. Selecciona tu nombre en la barra de sincronización o usa 'Copiar Reporte y Abrir Notion'.";
        }

        const cleanPageId = NOTION_PAGE_ID.replace(/-/g, "");
        const baseNotionUrl = `https://www.notion.so/work-schedule/Session-Engagement-${cleanPageId}`;
        const notionRowUrl = matchedRowId
          ? `${baseNotionUrl}?p=${matchedRowId.replace(/-/g, "")}&pm=s`
          : baseNotionUrl;

        return new Response(
          JSON.stringify({
            success: true,
            status,
            full_report: fullReport,
            notion_synced: notionSynced,
            notion_url: baseNotionUrl,
            notion_row_url: notionRowUrl,
            notion_error: notionError,
          }),
          { headers: corsHeaders }
        );
      } catch (err: any) {
        return new Response(JSON.stringify({ error: err.message }), { status: 500, headers: corsHeaders });
      }
    }

    // --- NOTION HUB CENTRAL MULTI-WORKER ENDPOINTS ---

    // Obtener lista completa de trabajadores desde la tabla de Notion
    if (url.pathname === "/api/notion/workers" && request.method === "GET") {
      try {
        if (!env.NOTION_TOKEN) {
          return new Response(JSON.stringify({ workers: [] }), { headers: corsHeaders });
        }
        const workers = await fetchNotionCollectionWorkers(env.NOTION_TOKEN);
        return new Response(JSON.stringify({ workers }), { headers: corsHeaders });
      } catch (err: any) {
        return new Response(JSON.stringify({ error: err.message }), { status: 500, headers: corsHeaders });
      }
    }

    // Vincular manualmente la fila del trabajador desde el combobox
    if (url.pathname === "/api/notion/bind-row" && request.method === "POST") {
      const authCtx = await resolveAuthContext(request, env);
      if (!authCtx) return new Response(JSON.stringify({ error: "No autorizado" }), { status: 401, headers: corsHeaders });

      try {
        const body: any = await request.json();
        const blockId = body.blockId?.trim();
        const name = body.name?.trim();

        if (!blockId || !name) {
          return new Response(JSON.stringify({ error: "blockId y name son requeridos" }), { status: 400, headers: corsHeaders });
        }

        if (env.DB) {
          await env.DB.prepare(`
            INSERT INTO user_notion_connections (
              user_id, notion_access_token, workspace_name, matched_row_id, matched_row_name, updated_at
            ) VALUES (?, 'hub_central', 'Work Schedule Operation (Hub Central)', ?, ?, datetime('now'))
            ON CONFLICT(user_id) DO UPDATE SET
              workspace_name = excluded.workspace_name,
              matched_row_id = excluded.matched_row_id,
              matched_row_name = excluded.matched_row_name,
              updated_at = excluded.updated_at
          `).bind(authCtx.userId, blockId, name).run();
        }

        return new Response(JSON.stringify({
          success: true,
          matchedRowId: blockId,
          matchedRowName: name,
        }), { headers: corsHeaders });
      } catch (err: any) {
        return new Response(JSON.stringify({ error: err.message }), { status: 500, headers: corsHeaders });
      }
    }

    // Estado de conexión con Notion del trabajador activo y lista para Combobox
    if (url.pathname === "/api/notion/status" && request.method === "GET") {
      const authCtx = await resolveAuthContext(request, env);
      if (!authCtx) return new Response(JSON.stringify({ error: "No autorizado" }), { status: 401, headers: corsHeaders });

      const isJorge = authCtx.email?.toLowerCase().includes("jorge") || authCtx.userId === "YOUR_USER_ID";

      // Cargar lista completa de trabajadores de Notion
      let workers: NotionWorkerItem[] = [];
      if (env.NOTION_TOKEN) {
        try {
          workers = await fetchNotionCollectionWorkers(env.NOTION_TOKEN);
        } catch (e) {
          console.warn("Error cargando trabajadores para status:", e);
        }
      }

      let userConn: any = null;
      if (env.DB) {
        userConn = await env.DB.prepare(
          "SELECT workspace_name, workspace_icon, matched_row_id, matched_row_name, updated_at FROM user_notion_connections WHERE user_id = ?"
        ).bind(authCtx.userId).first();
      }

      if (userConn?.matched_row_id) {
        let displayName = userConn.matched_row_name;
        // Normalizar "YOUR_NAME" a "Jorge" si viene del registro anterior
        if (displayName === "YOUR_NAME" || !displayName) {
          const matchInList = workers.find((w) => w.id === userConn.matched_row_id);
          displayName = matchInList?.name || (isJorge ? "Jorge" : displayName);
        }

        return new Response(JSON.stringify({
          connected: true,
          workspaceName: userConn.workspace_name || "Work Schedule Operation (Hub Central)",
          matchedRowId: userConn.matched_row_id,
          matchedRowName: displayName,
          allWorkers: workers,
        }), { headers: corsHeaders });
      }

      // Si es Jorge y aún no tenía registro en BD, auto-asignar fila Jorge
      if (isJorge) {
        const jorgeName = "Jorge";
        if (env.DB) {
          await env.DB.prepare(`
            INSERT INTO user_notion_connections (
              user_id, notion_access_token, workspace_name, matched_row_id, matched_row_name, updated_at
            ) VALUES (?, 'hub_central', 'Work Schedule Operation (Hub Central)', ?, ?, datetime('now'))
            ON CONFLICT(user_id) DO UPDATE SET
              matched_row_id = excluded.matched_row_id,
              matched_row_name = excluded.matched_row_name,
              updated_at = excluded.updated_at
          `).bind(authCtx.userId, NOTION_JORGE_BLOCK_ID, jorgeName).run();
        }
        return new Response(JSON.stringify({
          connected: true,
          workspaceName: "Work Schedule Operation (Hub Central)",
          matchedRowId: NOTION_JORGE_BLOCK_ID,
          matchedRowName: jorgeName,
          allWorkers: workers,
        }), { headers: corsHeaders });
      }

      // Para cualquier otro trabajador: auto-detección transparente en Notion
      const matched = matchWorkerName(authCtx.userName || "", workers);
      if (matched && env.DB) {
        await env.DB.prepare(`
          INSERT INTO user_notion_connections (
            user_id, notion_access_token, workspace_name, matched_row_id, matched_row_name, updated_at
          ) VALUES (?, 'hub_central', 'Work Schedule Operation (Hub Central)', ?, ?, datetime('now'))
          ON CONFLICT(user_id) DO UPDATE SET
            matched_row_id = excluded.matched_row_id,
            matched_row_name = excluded.matched_row_name,
            updated_at = excluded.updated_at
        `).bind(authCtx.userId, matched.id, matched.name).run();

        return new Response(JSON.stringify({
          connected: true,
          workspaceName: "Work Schedule Operation (Hub Central)",
          matchedRowId: matched.id,
          matchedRowName: matched.name,
          allWorkers: workers,
        }), { headers: corsHeaders });
      }

      return new Response(JSON.stringify({
        connected: false,
        needsManualMatch: true,
        allWorkers: workers,
      }), { headers: corsHeaders });
    }

    // Iniciar flujo de autorización OAuth 2.0 oficial con Notion
    if (url.pathname === "/api/notion/oauth/authorize") {
      const authCtx = await resolveAuthContext(request, env);
      if (!authCtx) return Response.redirect(`${url.origin}/`, 302);

      if (!env.NOTION_CLIENT_ID) {
        return new Response(
          `<!doctype html><html><meta charset="utf-8"><body style="background:#060B08;color:#f0fdf4;font-family:sans-serif;padding:30px;max-width:540px;margin:auto;line-height:1.6;">
          <h2 style="color:#bef264;">Configuración de Notion OAuth 2.0</h2>
          <p>Para conectar tu Notion con 1-clic sin pedir tokens raros a los trabajadores, se necesita registrar una integración pública en <a style="color:#a3e635;" href="https://www.notion.so/profile/integrations" target="_blank">Notion Integrations</a> y añadir <code>NOTION_CLIENT_ID</code> y <code>NOTION_CLIENT_SECRET</code> en Cloudflare Secrets.</p>
          <p style="margin-top:20px;"><a style="background:#a3e635;color:#050806;padding:10px 16px;border-radius:10px;text-decoration:none;font-weight:bold;" href="/?tab=tab-engagement">← Volver a WORK SCHEDULE MONITOR</a></p>
          </body></html>`,
          { headers: { "Content-Type": "text/html; charset=utf-8" } }
        );
      }

      const redirectUri = env.NOTION_REDIRECT_URI || `${url.origin}/api/notion/oauth/callback`;
      const notionAuthUrl = `https://api.notion.com/v1/oauth/authorize?client_id=${encodeURIComponent(env.NOTION_CLIENT_ID)}&response_type=code&owner=user&redirect_uri=${encodeURIComponent(redirectUri)}&state=${encodeURIComponent(authCtx.userId)}`;
      return Response.redirect(notionAuthUrl, 302);
    }

    // Callback de Notion OAuth 2.0: intercambia código por token y detecta fila del usuario
    if (url.pathname === "/api/notion/oauth/callback") {
      const code = url.searchParams.get("code");
      const stateUserId = url.searchParams.get("state");
      const authCtx = await resolveAuthContext(request, env);
      const targetUserId = authCtx?.userId || stateUserId;

      if (!code || !targetUserId || !env.NOTION_CLIENT_ID || !env.NOTION_CLIENT_SECRET) {
        return Response.redirect(`${url.origin}/?tab=tab-engagement&notion_error=missing_code_or_config`, 302);
      }

      try {
        const redirectUri = env.NOTION_REDIRECT_URI || `${url.origin}/api/notion/oauth/callback`;
        const basicAuth = btoa(`${env.NOTION_CLIENT_ID}:${env.NOTION_CLIENT_SECRET}`);
        const tokenRes = await fetch("https://api.notion.com/v1/oauth/token", {
          method: "POST",
          headers: {
            Authorization: `Basic ${basicAuth}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            grant_type: "authorization_code",
            code,
            redirect_uri: redirectUri,
          }),
        });

        if (!tokenRes.ok) {
          const errBody = await tokenRes.text();
          console.error("Error canjeando token de Notion OAuth:", errBody);
          return Response.redirect(`${url.origin}/?tab=tab-engagement&notion_error=token_exchange_failed`, 302);
        }

        const oauthData = (await tokenRes.json()) as any;
        const notionAccessToken = oauthData.access_token;
        const workspaceName = oauthData.workspace_name || "Notion Workspace";
        const workspaceIcon = oauthData.workspace_icon || null;
        const workspaceId = oauthData.workspace_id || null;
        const botId = oauthData.bot_id || null;

        // Auto-detección de fila del trabajador en Notion
        let matchedRowId = null;
        let matchedRowName = authCtx?.userName || "Mi Fila";

        try {
          const searchRes = await fetch("https://api.notion.com/v1/search", {
            method: "POST",
            headers: {
              Authorization: `Bearer ${notionAccessToken}`,
              "Notion-Version": "2022-06-28",
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              query: authCtx?.userName || "",
              filter: { value: "page", property: "object" },
              page_size: 5,
            }),
          });
          if (searchRes.ok) {
            const searchData = (await searchRes.json()) as any;
            if (searchData.results && searchData.results.length > 0) {
              matchedRowId = searchData.results[0].id;
              const titleProp = searchData.results[0].properties?.Name || searchData.results[0].properties?.title;
              if (titleProp?.title?.[0]?.plain_text) {
                matchedRowName = titleProp.title[0].plain_text;
              }
            }
          }
        } catch (searchErr) {
          console.warn("No se pudo auto-localizar fila en Notion:", searchErr);
        }

        if (!matchedRowId && (authCtx?.email?.toLowerCase().includes("jorge") || targetUserId === "YOUR_USER_ID")) {
          matchedRowId = NOTION_JORGE_BLOCK_ID;
          matchedRowName = "YOUR_NAME";
        }

        if (env.DB) {
          await env.DB.prepare(`
            INSERT INTO user_notion_connections (
              user_id, notion_access_token, workspace_id, workspace_name, workspace_icon,
              bot_id, matched_row_id, matched_row_name, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
            ON CONFLICT(user_id) DO UPDATE SET
              notion_access_token = excluded.notion_access_token,
              workspace_id = excluded.workspace_id,
              workspace_name = excluded.workspace_name,
              workspace_icon = excluded.workspace_icon,
              bot_id = excluded.bot_id,
              matched_row_id = excluded.matched_row_id,
              matched_row_name = excluded.matched_row_name,
              updated_at = excluded.updated_at
          `).bind(
            targetUserId,
            notionAccessToken,
            workspaceId,
            workspaceName,
            workspaceIcon,
            botId,
            matchedRowId,
            matchedRowName
          ).run();
        }

        return Response.redirect(`${url.origin}/?tab=tab-engagement&notion_connected=1`, 302);
      } catch (oauthErr) {
        console.error("Excepción en Notion OAuth callback:", oauthErr);
        return Response.redirect(`${url.origin}/?tab=tab-engagement&notion_error=callback_exception`, 302);
      }
    }

    // Desconectar cuenta de Notion del trabajador activo
    if (url.pathname === "/api/notion/disconnect" && request.method === "POST") {
      const authCtx = await resolveAuthContext(request, env);
      if (!authCtx) return new Response(JSON.stringify({ error: "No autorizado" }), { status: 401, headers: corsHeaders });
      if (env.DB) {
        await env.DB.prepare("DELETE FROM user_notion_connections WHERE user_id = ?").bind(authCtx.userId).run();
      }
      return new Response(JSON.stringify({ success: true, message: "Conexión de Notion desconectada" }), { headers: corsHeaders });
    }

    // Forzar chequeo y sincronización de Session Engagement con Notion
    if (url.pathname === "/api/session-engagement/sync" && (request.method === "POST" || request.method === "GET")) {
      try {
        const result = await checkNotionSessionEngagement(env);
        return new Response(JSON.stringify({ success: true, result }), { headers: corsHeaders });
      } catch (err: any) {
        return new Response(JSON.stringify({ error: err.message }), { status: 500, headers: corsHeaders });
      }
    }

    return new Response(
      JSON.stringify({
        message: "WORK SCHEDULE MONITOR Cloudflare Worker",
        endpoints: [
          "/health",
          "/check",
          "/snapshots",
          "/pto",
          "/api/widget",
          "/api/widget/refresh",
          "/api/vapid-public-key",
          "/api/subscribe",
          "/api/unsubscribe",
          "/api/test-push",
          "/api/calendar",
          "/api/push-subscribers",
        ],
      }),
      { headers: corsHeaders }
    );
  },
};
