// ============================================================
// Data schema for Dev's CRM
// Four tables live in one JSON file on Drive: leads, clients,
// tasks, content. One file keeps writes atomic and sync simple.
// ============================================================

export const STAGES = [
  'New Lead',
  'Contacted',
  'Call Booked',
  'Proposal Sent',
  'Negotiating',
  'Won',
  'Lost',
]

// Stages that count as still moving through the funnel.
export const OPEN_STAGES = STAGES.slice(0, 5)

export const BUSINESS_TYPES = [
  'Agency',
  'AI-SaaS',
  'Freelancer',
  'Ecommerce',
  'Content Creator',
]

export const SOURCES = [
  'Instagram DM',
  'LinkedIn',
  'Discord partnership',
  'Referral',
  'Cold outreach',
  'Substack',
  'Other',
]

export const PROGRAMS = [
  'The Grand Standard',
  'Consulting retainer',
  'Other',
]

export const PAYMENT_STATUSES = ['Paid', 'Partial', 'Pending']

export const PLATFORMS = ['Instagram', 'LinkedIn', 'X', 'Substack', 'Discord', 'Other']

export const CONTENT_KINDS = ['Post', 'Newsletter', 'Partnership', 'Collab', 'Other']

export const PROGRAM_DAYS = 90

export const EMPTY_DB = { leads: [], clients: [], tasks: [], content: [], version: 1 }

export const uid = () =>
  Date.now().toString(36) + Math.random().toString(36).slice(2, 7)

export const today = () => new Date().toISOString().slice(0, 10)

export function newLead(patch = {}) {
  return {
    id: uid(),
    name: '',
    business: '',
    businessType: 'Agency',
    email: '',
    phone: '',
    handle: '',
    source: 'Instagram DM',
    status: 'New Lead',
    notes: '',
    contentId: '',
    dateAdded: today(),
    lastContacted: '',
    ...patch,
  }
}

export function newClient(leadId, patch = {}) {
  const start = today()
  return {
    id: uid(),
    leadId,
    program: 'The Grand Standard',
    startDate: start,
    paymentStatus: 'Pending',
    amount: 25000,
    guarantee: 'On track',
    progress: [],
    ...patch,
  }
}

export function newTask(leadId, patch = {}) {
  return { id: uid(), leadId, title: '', due: today(), done: false, ...patch }
}

export function newContent(patch = {}) {
  return {
    id: uid(),
    platform: 'Instagram',
    kind: 'Post',
    date: today(),
    topic: '',
    link: '',
    notes: '',
    ...patch,
  }
}

// ---------- dates ----------

/** End date of a 3-month program, as an ISO date string. */
export function programEnd(startDate) {
  if (!startDate) return ''
  const d = new Date(startDate + 'T00:00:00')
  const day = d.getDate()
  d.setMonth(d.getMonth() + 3)
  // Guard against 30 Nov + 3mo landing on 2 Mar.
  if (d.getDate() !== day) d.setDate(0)
  return d.toISOString().slice(0, 10)
}

export function daysBetween(a, b) {
  if (!a || !b) return 0
  const ms = new Date(b + 'T00:00:00') - new Date(a + 'T00:00:00')
  return Math.round(ms / 86400000)
}

export const daysUntil = (date) => daysBetween(today(), date)

export function fmtDate(iso) {
  if (!iso) return '—'
  const d = new Date(iso + 'T00:00:00')
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: '2-digit' })
}

export function fmtDateShort(iso) {
  if (!iso) return '—'
  const d = new Date(iso + 'T00:00:00')
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })
}

export function monthKey(iso) {
  return iso ? iso.slice(0, 7) : ''
}

export function fmtMonth(key) {
  if (!key) return ''
  const d = new Date(key + '-01T00:00:00')
  return d.toLocaleDateString('en-IN', { month: 'short', year: 'numeric' })
}

// ---------- money ----------

export function rupees(n) {
  const v = Number(n) || 0
  return '₹' + v.toLocaleString('en-IN', { maximumFractionDigits: 0 })
}

/** Compact form for headline figures: ₹1.2L, ₹3.4Cr. */
export function rupeesShort(n) {
  const v = Number(n) || 0
  if (v >= 10000000) return '₹' + (v / 10000000).toFixed(v % 10000000 === 0 ? 0 : 1) + 'Cr'
  if (v >= 100000) return '₹' + (v / 100000).toFixed(v % 100000 === 0 ? 0 : 1) + 'L'
  if (v >= 1000) return '₹' + (v / 1000).toFixed(v % 1000 === 0 ? 0 : 1) + 'K'
  return '₹' + v
}

export function stageClass(status) {
  if (status === 'Won') return 'stage s-won'
  if (status === 'Lost') return 'stage s-lost'
  if (status === 'Negotiating') return 'stage s-neg'
  if (status === 'Proposal Sent') return 'stage s-prop'
  return 'stage'
}

/** Merge a loaded file into the expected shape so old files never crash the app. */
export function normalise(raw) {
  const db = { ...EMPTY_DB, ...(raw || {}) }
  for (const key of ['leads', 'clients', 'tasks', 'content']) {
    if (!Array.isArray(db[key])) db[key] = []
  }
  db.clients = db.clients.map((c) => ({ ...c, progress: Array.isArray(c.progress) ? c.progress : [] }))
  return db
}
