import { useState } from 'preact/hooks';
import type { WeatherData, Status } from '../data/store';
import { isDemo } from '../data/store';
import { loadAuth, saveAuth, startLogin, redirectUri } from '../api/netatmo';
import { Card } from '../components/ui';
import { n1, time } from '../i18n/sv';
import { keyFromTs } from '../data/dates';

export interface Prefs {
  nightFrom: number; // hour
  nightTo: number;
  idleMinutes: number; // return to overview after this many minutes without touch
}
const PREFS_KEY = 'homehub.prefs';
export function loadPrefs(): Prefs {
  try {
    return { nightFrom: 22, nightTo: 6, idleMinutes: 2, ...JSON.parse(localStorage.getItem(PREFS_KEY) || '{}') };
  } catch {
    return { nightFrom: 22, nightTo: 6, idleMinutes: 2 };
  }
}

function csv(d: WeatherData) {
  const keys = [...new Set([...Object.keys(d.daily.rain), ...Object.keys(d.daily.tmin), ...Object.keys(d.daily.gust)])].sort();
  const c = (v: number | undefined, div = 1) => (v == null ? '' : n1(v / div).replace(',', '.'));
  const lines = ['datum;regn_mm;temp_min_c;temp_max_c;max_by_ms'];
  for (const k of keys) lines.push([k, c(d.daily.rain[k]), c(d.daily.tmin[k]), c(d.daily.tmax[k]), c(d.daily.gust[k], 3.6)].join(';'));
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `vader-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
}

const TYPE_NAMES: Record<string, string> = { NAMain: 'Basstation', NAModule1: 'Utomhusmodul', NAModule2: 'Vindmätare', NAModule3: 'Regnmätare', NAModule4: 'Inomhusmodul' };

export function Settings(props: { d: WeatherData | null; status: Status; message: string; onChanged: () => void; onReset: () => void; prefs: Prefs; setPrefs: (p: Prefs) => void }) {
  const a = loadAuth();
  const [clientId, setClientId] = useState(a?.clientId ?? '');
  const [secret, setSecret] = useState(a?.clientSecret ?? '');
  const [refresh, setRefresh] = useState('');
  const [msg, setMsg] = useState('');
  const { prefs, setPrefs, d } = props;
  const val = (e: Event) => (e.target as HTMLInputElement).value.trim();

  const saveManual = () => {
    if (!clientId || !secret || !refresh) return setMsg('Fyll i Client ID, Client secret och Refresh token.');
    saveAuth({ clientId, clientSecret: secret, refreshToken: refresh });
    localStorage.removeItem('homehub.demo');
    setRefresh('');
    setMsg('Sparat. Hämtar data…');
    props.onChanged();
  };

  const setPref = (k: keyof Prefs, v: number) => {
    const next = { ...prefs, [k]: v };
    localStorage.setItem(PREFS_KEY, JSON.stringify(next));
    setPrefs(next);
  };

  return (
    <div class="grid two">
      <div class="stack">
        <Card title="Netatmo-konto">
          <p class="muted">
            Status: <b>{props.status === 'ok' ? (isDemo() ? 'Demoläge' : 'Ansluten') : props.status === 'auth' ? 'Inte ansluten' : props.status}</b>
            {props.message && <> – {props.message}</>}
          </p>
          <ol class="help">
            <li>Gå till <b>dev.netatmo.com</b> → My apps → Create. Namn t.ex. "Home Hub".</li>
            <li>Lägg till Redirect URI: <code>{redirectUri()}</code></li>
            <li>Kopiera <b>Client ID</b> och <b>Client secret</b> hit.</li>
          </ol>
          <label>Client ID<input value={clientId} onInput={(e) => setClientId(val(e))} autocomplete="off" /></label>
          <label>Client secret<input value={secret} type="password" onInput={(e) => setSecret(val(e))} autocomplete="off" /></label>
          <div class="row gap wrap">
            <button class="primary" disabled={!clientId || !secret} onClick={() => { localStorage.removeItem('homehub.demo'); startLogin(clientId, secret); }}>
              Logga in med Netatmo
            </button>
          </div>
          <details>
            <summary>Alternativ: klistra in en refresh token</summary>
            <p class="muted small">På din app-sida på dev.netatmo.com finns "Token generator". Välj scope <code>read_station</code>, generera och klistra in refresh token här.</p>
            <label>Refresh token<input value={refresh} onInput={(e) => setRefresh(val(e))} autocomplete="off" /></label>
            <button onClick={saveManual}>Spara</button>
          </details>
          {msg && <p class="muted">{msg}</p>}
          <div class="row gap wrap">
            <button onClick={() => { localStorage.setItem('homehub.demo', '1'); props.onChanged(); }}>Visa demodata</button>
            {a && <button onClick={() => { saveAuth(null); props.onChanged(); }}>Logga ut</button>}
          </div>
        </Card>

        <Card title="Visning">
          <div class="row gap wrap">
            <label>Nattläge från kl<input type="number" min="0" max="23" value={prefs.nightFrom} onInput={(e) => setPref('nightFrom', +val(e))} /></label>
            <label>till kl<input type="number" min="0" max="23" value={prefs.nightTo} onInput={(e) => setPref('nightTo', +val(e))} /></label>
            <label>Tillbaka till Översikt efter (min)<input type="number" min="0" max="60" value={prefs.idleMinutes} onInput={(e) => setPref('idleMinutes', +val(e))} /></label>
          </div>
          <p class="muted small">Sätt samma timme i båda fälten för att stänga av nattläget. 0 minuter = stanna kvar på vald sida.</p>
          <div class="row gap wrap">
            <button onClick={() => document.documentElement.requestFullscreen?.()}>Helskärm</button>
            <button onClick={() => location.reload()}>Ladda om</button>
          </div>
        </Card>
      </div>

      <div class="stack">
        <Card title="Moduler">
          {!d && <p class="muted">Ingen data ännu.</p>}
          {d?.modules.map((m) => (
            <div class="dayrow module" key={m.id}>
              <span><b>{m.name}</b> <small class="muted">{TYPE_NAMES[m.type] ?? m.type}</small></span>
              <span>
                {m.battery != null && (
                  <b class={`batt ${m.battery < 20 ? 'bad' : ''}`}><i><u style={`width:${Math.max(4, Math.min(100, m.battery))}%`} /></i>{m.battery} %</b>
                )}
                <small class={m.reachable === false ? 'bad' : 'muted'}>{m.reachable === false ? 'ej nåbar' : `senast ${time(m.lastSeen, d.tz)}`}</small>
              </span>
            </div>
          ))}
        </Card>
        <Card title="Data">
          {d && (
            <p class="muted small">
              {d.stationName}. Historik från {d.firstDay ?? '–'}. Tidszon {d.tz}.<br />
              Senast hämtad {time(Math.floor(d.updatedAt / 1000), d.tz)} ({keyFromTs(d.updatedAt / 1000, d.tz)}).
            </p>
          )}
          <div class="row gap wrap">
            <button disabled={!d} onClick={() => d && csv(d)}>Exportera dagsdata (CSV)</button>
            <button onClick={props.onReset}>Hämta om all historik</button>
          </div>
        </Card>
      </div>
    </div>
  );
}
