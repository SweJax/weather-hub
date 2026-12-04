// Netatmo API client. Runs directly in the browser (api.netatmo.com allows CORS for POST).
// Credentials live only in this tablet's localStorage.

const API = 'https://api.netatmo.com';
const LS_KEY = 'homehub.auth';

export interface AuthState {
  clientId: string;
  clientSecret: string;
  refreshToken: string;
  accessToken?: string;
  expiresAt?: number; // ms
}

export function loadAuth(): AuthState | null {
  try {
    const raw = localStorage.getItem(LS_KEY);
    return raw ? (JSON.parse(raw) as AuthState) : null;
  } catch {
    return null;
  }
}

export function saveAuth(a: AuthState | null) {
  if (a) localStorage.setItem(LS_KEY, JSON.stringify(a));
  else localStorage.removeItem(LS_KEY);
}

export class AuthError extends Error {}

async function tokenRequest(params: Record<string, string>): Promise<{ access_token: string; refresh_token: string; expires_in: number }> {
  const res = await fetch(`${API}/oauth2/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
    body: new URLSearchParams(params),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || !json.access_token) {
    throw new AuthError(json.error_description || json.error || `Inloggning misslyckades (${res.status})`);
  }
  return json;
}

let refreshing: Promise<AuthState> | null = null;

/** Refresh the access token. Netatmo rotates refresh tokens, so the new one is saved immediately. */
async function refresh(a: AuthState): Promise<AuthState> {
  if (!refreshing) {
    refreshing = tokenRequest({
      grant_type: 'refresh_token',
      refresh_token: a.refreshToken,
      client_id: a.clientId,
      client_secret: a.clientSecret,
    })
      .then((t) => {
        const next: AuthState = {
          ...a,
          accessToken: t.access_token,
          refreshToken: t.refresh_token || a.refreshToken,
          expiresAt: Date.now() + (t.expires_in - 120) * 1000,
        };
        saveAuth(next);
        return next;
      })
      .finally(() => {
        refreshing = null;
      });
  }
  return refreshing;
}

// ---- OAuth authorization-code login (optional; manual refresh token also works) ----

export function redirectUri() {
  return location.origin + location.pathname;
}

export function startLogin(clientId: string, clientSecret: string) {
  const state = crypto.randomUUID();
  sessionStorage.setItem('homehub.oauth', JSON.stringify({ state, clientId, clientSecret }));
  const q = new URLSearchParams({ client_id: clientId, redirect_uri: redirectUri(), scope: 'read_station', state });
  location.href = `${API}/oauth2/authorize?${q}`;
}

/** Call on startup: finishes a login redirect if the URL has ?code=. Returns true if it did. */
export async function completeLoginIfReturning(): Promise<boolean> {
  const url = new URL(location.href);
  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state');
  const error = url.searchParams.get('error');
  if (!code && !error) return false;
  const saved = JSON.parse(sessionStorage.getItem('homehub.oauth') || 'null');
  sessionStorage.removeItem('homehub.oauth');
  history.replaceState(null, '', redirectUri());
  if (error) throw new AuthError(`Netatmo nekade inloggningen: ${error}`);
  if (!saved || saved.state !== state) throw new AuthError('Inloggningen kunde inte verifieras, försök igen.');
  const t = await tokenRequest({
    grant_type: 'authorization_code',
    client_id: saved.clientId,
    client_secret: saved.clientSecret,
    code: code!,
    redirect_uri: redirectUri(),
    scope: 'read_station',
  });
  saveAuth({
    clientId: saved.clientId,
    clientSecret: saved.clientSecret,
    refreshToken: t.refresh_token,
    accessToken: t.access_token,
    expiresAt: Date.now() + (t.expires_in - 120) * 1000,
  });
  return true;
}

// ---- API calls ----

async function call<T>(path: string, params: Record<string, string | number | boolean>): Promise<T> {
  let a = loadAuth();
  if (!a) throw new AuthError('Inte inloggad');
  if (!a.accessToken || !a.expiresAt || Date.now() > a.expiresAt) a = await refresh(a);

  const send = (token: string) =>
    fetch(`${API}/api/${path}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
      body: new URLSearchParams(Object.entries(params).map(([k, v]) => [k, String(v)])),
    });

  let res = await send(a.accessToken!);
  if (res.status === 401 || res.status === 403) {
    // Token expired or revoked early: refresh once and retry.
    a = await refresh(a);
    res = await send(a.accessToken!);
  }
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = json?.error?.message || `HTTP ${res.status}`;
    if (res.status === 401 || res.status === 403) throw new AuthError(msg);
    throw new Error(msg);
  }
  return json as T;
}

// ---- Types (only the fields we use) ----

export interface Dashboard {
  time_utc: number;
  Temperature?: number;
  Humidity?: number;
  CO2?: number;
  Noise?: number;
  Pressure?: number;
  min_temp?: number;
  max_temp?: number;
  date_min_temp?: number;
  date_max_temp?: number;
  temp_trend?: 'up' | 'down' | 'stable';
  pressure_trend?: 'up' | 'down' | 'stable';
  // rain gauge
  Rain?: number;
  sum_rain_1?: number;
  sum_rain_24?: number; // since local midnight
  // wind gauge (km/h, degrees)
  WindStrength?: number;
  WindAngle?: number;
  GustStrength?: number;
  GustAngle?: number;
  max_wind_str?: number;
  max_wind_angle?: number;
  date_max_wind_str?: number;
}

export interface Module {
  _id: string;
  type: 'NAModule1' | 'NAModule2' | 'NAModule3' | 'NAModule4';
  module_name?: string;
  battery_percent?: number;
  rf_status?: number;
  reachable?: boolean;
  last_setup?: number;
  dashboard_data?: Dashboard;
}

export interface Station {
  _id: string;
  station_name?: string;
  home_name?: string;
  module_name?: string;
  date_setup?: number;
  reachable?: boolean;
  wifi_status?: number;
  place?: { timezone?: string; city?: string };
  dashboard_data?: Dashboard;
  modules: Module[];
}

export async function getStations(): Promise<Station[]> {
  const r = await call<{ body: { devices: Station[] } }>('getstationsdata', {});
  return r.body.devices ?? [];
}

/** Rows of [timestampSec, ...values in the order of `types`]. Pages through the 1024-value limit. */
export async function getMeasure(opts: {
  deviceId: string;
  moduleId?: string;
  scale: '30min' | '1hour' | '3hours' | '1day' | '1week' | '1month';
  types: string[];
  dateBegin: number;
  dateEnd?: number;
}): Promise<[number, ...(number | null)[]][]> {
  const out: [number, ...(number | null)[]][] = [];
  let begin = opts.dateBegin;
  const end = opts.dateEnd ?? Math.floor(Date.now() / 1000);
  for (let page = 0; page < 50 && begin < end; page++) {
    const params: Record<string, string | number | boolean> = {
      device_id: opts.deviceId,
      scale: opts.scale,
      type: opts.types.join(','),
      date_begin: begin,
      date_end: end,
      limit: 1024,
      optimize: false,
      // default (false) puts timestamps in the middle of each interval,
      // which keeps daily values safely inside the right calendar day.
      real_time: false,
    };
    if (opts.moduleId) params.module_id = opts.moduleId;
    const r = await call<{ body: Record<string, (number | null)[]> | [] }>('getmeasure', params);
    const rows = Object.entries(r.body || {})
      .map(([ts, vals]) => [Number(ts), ...vals] as [number, ...(number | null)[]])
      .sort((a, b) => a[0] - b[0]);
    out.push(...rows);
    if (rows.length < 1024) break;
    begin = rows[rows.length - 1][0] + 1;
  }
  return out;
}
