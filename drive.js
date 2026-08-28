// ============================================================
// Google Drive storage layer
//
// Scope is drive.file — the app can only touch files it created
// itself, so it never gets to read the rest of the Drive.
// One JSON file holds all four tables.
// ============================================================

const SCOPE = 'https://www.googleapis.com/auth/drive.file'
const FILE_NAME = 'devs-crm-data.json'

const LS = {
  clientId: 'crm.clientId',
  fileId: 'crm.fileId',
  theme: 'crm.theme',
  cache: 'crm.cache',
}

export const store = {
  get: (k) => localStorage.getItem(LS[k] || k) || '',
  set: (k, v) => localStorage.setItem(LS[k] || k, v),
  del: (k) => localStorage.removeItem(LS[k] || k),
}

let gisReady = null

function loadGis() {
  if (gisReady) return gisReady
  gisReady = new Promise((resolve, reject) => {
    if (window.google?.accounts?.oauth2) return resolve()
    const s = document.createElement('script')
    s.src = 'https://accounts.google.com/gsi/client'
    s.async = true
    s.onload = () => resolve()
    s.onerror = () => reject(new Error('Could not load Google sign-in. Check your connection.'))
    document.head.appendChild(s)
  })
  return gisReady
}

let token = null
let tokenExpiry = 0
let tokenClient = null

export const hasToken = () => Boolean(token) && Date.now() < tokenExpiry

/**
 * Ask Google for an access token.
 * silent=true tries to refresh without showing the consent popup.
 */
export async function connect({ silent = false } = {}) {
  const clientId = store.get('clientId')
  if (!clientId) throw new Error('Add your Google OAuth client ID in Settings first.')
  await loadGis()

  return new Promise((resolve, reject) => {
    tokenClient = window.google.accounts.oauth2.initTokenClient({
      client_id: clientId,
      scope: SCOPE,
      callback: (res) => {
        if (res.error) return reject(new Error(res.error_description || res.error))
        token = res.access_token
        tokenExpiry = Date.now() + (Number(res.expires_in) - 60) * 1000
        resolve(token)
      },
      error_callback: (err) => reject(new Error(err?.message || 'Sign-in was closed.')),
    })
    tokenClient.requestAccessToken({ prompt: silent ? '' : 'consent' })
  })
}

export function disconnect() {
  if (token && window.google?.accounts?.oauth2) {
    window.google.accounts.oauth2.revoke(token, () => {})
  }
  token = null
  tokenExpiry = 0
}

async function api(url, options = {}, retry = true) {
  if (!hasToken()) await connect({ silent: true })
  const res = await fetch(url, {
    ...options,
    headers: { Authorization: `Bearer ${token}`, ...(options.headers || {}) },
  })
  if (res.status === 401 && retry) {
    token = null
    await connect({ silent: true })
    return api(url, options, false)
  }
  if (!res.ok) {
    const body = await res.text()
    throw new Error(`Drive returned ${res.status}. ${body.slice(0, 160)}`)
  }
  return res
}

/** Find the existing data file, or create a fresh one. Returns its file ID. */
export async function resolveFile(initialContent) {
  const known = store.get('fileId')
  if (known) {
    try {
      await api(`https://www.googleapis.com/drive/v3/files/${known}?fields=id,trashed`)
      return known
    } catch {
      store.del('fileId') // deleted or not ours any more — fall through and re-create
    }
  }

  const q = encodeURIComponent(`name='${FILE_NAME}' and trashed=false`)
  const res = await api(
    `https://www.googleapis.com/drive/v3/files?q=${q}&spaces=drive&fields=files(id,name)&pageSize=1`
  )
  const found = (await res.json()).files?.[0]
  if (found) {
    store.set('fileId', found.id)
    return found.id
  }

  const boundary = 'crm' + Math.random().toString(36).slice(2)
  const body =
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n` +
    JSON.stringify({ name: FILE_NAME, mimeType: 'application/json' }) +
    `\r\n--${boundary}\r\nContent-Type: application/json\r\n\r\n` +
    JSON.stringify(initialContent) +
    `\r\n--${boundary}--`

  const created = await api(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id',
    { method: 'POST', headers: { 'Content-Type': `multipart/related; boundary=${boundary}` }, body }
  )
  const id = (await created.json()).id
  store.set('fileId', id)
  return id
}

export async function readFile(fileId) {
  const res = await api(`https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`)
  const text = await res.text()
  if (!text.trim()) return null
  return JSON.parse(text)
}

export async function writeFile(fileId, data) {
  await api(`https://www.googleapis.com/upload/drive/v3/files/${fileId}?uploadType=media`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  })
}

// ---------- local cache ----------
// Written on every change so a reload is instant and the app still
// works when offline. Drive stays the source of truth.

export function cacheRead() {
  try {
    const raw = localStorage.getItem(LS.cache)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

export function cacheWrite(data) {
  try {
    localStorage.setItem(LS.cache, JSON.stringify(data))
  } catch {
    /* quota — not fatal, Drive still has it */
  }
}
