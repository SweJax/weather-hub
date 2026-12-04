# Home Hub – väderskärm för Netatmo

A weather display for a Netatmo station, made to run fullscreen on a Samsung Galaxy Tab.
Swedish interface. Shows live values **and plain numbers**: rain today, this week, this month, this year,
a year × month rain table, temperature and wind records, CSV export.

Everything runs in the tablet's browser. No server: the app talks straight to the Netatmo API,
and your Netatmo keys are stored only on the tablet.

## Pages

| Tab | What it shows |
|---|---|
| Översikt | Outdoor temp + 24 h curve, wind, rain (hour / today / yesterday / week / month / year), indoor |
| Regn | All rain totals, year × month table (tap a month for its days), any date range, last 24 h per hour, yearly totals |
| Temperatur | Today's min/max, records this month/year, frost and summer days, monthly mean/min/max table |
| Vind | Current wind and gusts (m/s), strongest gust per day and per month |
| Inomhus | Temperature, humidity, CO₂, noise, pressure + 24 h curves |
| ⚙ | Netatmo login, night mode, modules' battery, CSV export |

## Run on your computer

```bash
npm install
npm run dev      # http://localhost:5173 – press "Visa demodata" to try without Netatmo
npm test         # rain/temperature calculations
npm run build    # static site in dist/
```

## Put it online (free, GitHub Pages)

1. Create a GitHub repository and push this folder to `main`.
2. In the repository: **Settings → Pages → Source: GitHub Actions**.
3. Each push builds and publishes the site (`.github/workflows/deploy.yml`).
   The address will be `https://<user>.github.io/<repo>/`.

## Connect Netatmo (once)

1. Go to **dev.netatmo.com → My apps → Create**. Any name, e.g. "Home Hub".
2. Under *Redirect URI*, add the address of your site, exactly as the ⚙ page shows it
   (e.g. `https://<user>.github.io/<repo>/`).
3. Open the site on the tablet, go to ⚙, paste **Client ID** and **Client secret**, press **Logga in med Netatmo**.
4. The first start downloads all history since the station was installed (a few seconds). After that only
   new days are fetched. Live values refresh every 5 minutes.

Alternative: on the app page at dev.netatmo.com, use *Token generator* with scope `read_station`
and paste the refresh token under "Alternativ: klistra in en refresh token".

## Set up the tablet

**Battery – don't remove it.** Galaxy Tab batteries are glued in. Prying one out is the most likely way
to damage it (the actual fire risk), and the tablet usually won't run without it. Instead:

- **Settings → Battery → Battery protection → Maximum** (stops charging at 80%). On older One UI it's
  called "Protect battery" (85%). This is what keeps an always-plugged tablet from swelling.
- Use the original charger, keep it out of direct sun and away from heaters, leave air behind it.
- Look for swelling once a year (screen lifting, back bulging). Replace the tablet if you see any.

**Software – stock Samsung Android is fine.** Another OS would need an unlocked bootloader
(permanently trips Samsung Knox) and likely has no stable build for this model.

1. Turn off or uninstall apps you don't use; turn off Bixby and notifications.
2. Install **Fully Kiosk Browser** (Play Store) and set:
   - Start URL: your site address
   - Start on boot: on
   - Keep screen on: on
   - Fullscreen / hide system bars: on
   - Reload on network reconnect: on
   (Without Fully Kiosk: open the site in Chrome → ⋮ → *Add to home screen*. The app keeps the screen on by itself.)
3. In the app's ⚙: choose the night mode hours (the screen dims and turns warm; tap to brighten for a minute).

## Good to know

- Rain *today* comes from the rain gauge's live value; older days from Netatmo's daily sums.
  "Regndag" = at least 1 mm.
- Wind is shown in m/s (Netatmo stores km/h).
- Gusts per day use Netatmo's daily `guststrength` value. Compare a few days against the
  Netatmo app once you're connected, to be sure it's the daily maximum.
- ⚙ → *Hämta om all historik* clears the tablet's copy and downloads everything again.
- Netatmo allows about 500 requests per hour. This app uses roughly 25.

## Code

```
src/api/netatmo.ts      login, token refresh, getstationsdata, getmeasure (paged)
src/data/store.ts       fetching schedule, history sync, offline snapshot
src/data/cache.ts       IndexedDB storage
src/data/aggregate.ts   week/month/year totals, tables, records (tested)
src/data/dates.ts       day keys in the station's time zone, Swedish weeks
src/data/demo.ts        demo data
src/screens/*.tsx       the pages
src/components/ui.tsx   cards, numbers, tables, charts
```
