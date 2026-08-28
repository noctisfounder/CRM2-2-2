# Dev's CRM

A single-user CRM for Foundrix and The Grand Standard. React + Vite, no backend — data lives in one JSON file in your own Google Drive.

## Run it

```bash
npm install
npm run dev
```

Opens on `http://localhost:5173`. The port is pinned in `vite.config.js` because Google OAuth authorises an exact origin — if you change the port, change it in Google Cloud Console too.

PIN is **0710**. It's checked in the browser, so it keeps a passer-by out of an open laptop but it isn't encryption. To change it, edit `PIN` at the top of `src/components/PinLock.jsx`.

## Connect Google Drive

The app works offline from the first launch — everything is cached in the browser. Drive is what makes it survive a cache clear and follow you between machines. Five minutes of setup:

1. Go to **console.cloud.google.com** and create a project.
2. **APIs & Services → Library** → enable the **Google Drive API**.
3. **APIs & Services → OAuth consent screen** → External. Fill in the app name and your email. Add yourself under **Test users** (you can stay in Testing mode indefinitely for personal use — no verification review needed).
4. **Credentials → Create credentials → OAuth client ID → Web application.**
   - Authorised JavaScript origins: `http://localhost:5173`
   - Add your deployed URL here too if you host it later.
   - You don't need a redirect URI — this uses the token flow.
5. Copy the client ID into **Settings → Google OAuth client ID** in the app, then hit **Connect Google Drive**.

The requested scope is `drive.file`, which only grants access to files this app created. It cannot read anything else in your Drive.

Your data ends up in a file called `devs-crm-data.json` at the root of your Drive. Deleting it resets the app; the file ID is remembered locally, and if the file goes missing the app quietly makes a new one.

## Deploying

`npm run build` produces a static `dist/` folder — drop it on Netlify, Vercel or GitHub Pages. Add the deployed origin to the authorised JavaScript origins list in Google Cloud Console, otherwise sign-in fails with a redirect_uri error.

## How the data is laid out

Four tables in one JSON file, kept in one file so a write is atomic:

| Table | Holds |
|---|---|
| `leads` | Name, business, type, contact details, source, stage, notes, dates, and which content entry brought them in |
| `clients` | Opened automatically when a lead hits Won. Program, start date, amount, payment status, guarantee flag, dated results log |
| `tasks` | Follow-ups attached to a lead, with a due date and done flag |
| `content` | Posts, newsletters and partnerships, each of which leads can be attributed to |

The 3-month end date is calculated from the start date rather than stored, so moving the start date moves the whole program. Month-end dates are handled properly — a 30 Nov start ends on 28 Feb, not 2 March.

## Keyboard

| Key | Does |
|---|---|
| `N` | New lead |
| `1`–`5` | Jump between Dashboard, Pipeline, Clients, Content log, Settings |
| `←` `→` | With a pipeline card focused, move it a stage back or forward |
| `Enter` | Save a lead form; in the follow-up box, adds the follow-up |
| `⌘/Ctrl + Enter` | Save from anywhere in a form |
| `Esc` | Close the open sheet |

Adding a lead needs only a name — everything else has a sensible default, so it's a couple of seconds.

## Saving behaviour

Edits apply to the screen instantly, write to the browser cache immediately, and push to Drive 1.2 seconds after you stop typing. The sidebar shows the state. If a save fails the change stays queued and goes up with the next one, and closing the tab with unsaved work prompts you first.

Access tokens last about an hour. When one expires the app refreshes it silently; if Google decides it needs your consent again you'll get the popup.

## Backups

**Settings → Backup** downloads the whole database as JSON and restores from one. Worth doing before you experiment with the file in Drive.

## What isn't built

- No multi-device conflict handling. Two tabs editing at once, last write wins.
- No email or WhatsApp integration — follow-ups are reminders, not sends.
- Amounts are single figures per client; partial payments are a status, not a schedule of instalments.
