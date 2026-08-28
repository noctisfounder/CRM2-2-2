import React, { useMemo } from 'react'
import { useDB } from '../lib/store'
import {
  OPEN_STAGES,
  PROGRAM_DAYS,
  SOURCES,
  STAGES,
  daysBetween,
  fmtDate,
  fmtMonth,
  monthKey,
  programEnd,
  rupees,
  rupeesShort,
  today,
} from '../lib/schema'

function Bar({ label, value, max, wide }) {
  const pct = max > 0 ? Math.max(value > 0 ? 2 : 0, (value / max) * 100) : 0
  return (
    <div className="bar-row">
      <div className="stage" style={{ color: 'var(--muted)' }}>{label}</div>
      <div className="bar-track">
        <div className={'bar-fill' + (wide ? ' wide' : '')} style={{ width: pct + '%' }} />
      </div>
      <div className="num mono" style={{ fontSize: 12 }}>{value}</div>
    </div>
  )
}

export default function Dashboard({ openLead }) {
  const { db, toggleTask } = useDB()
  const now = today()

  const stats = useMemo(() => {
    const leads = db.leads
    const open = leads.filter((l) => OPEN_STAGES.includes(l.status))
    const won = leads.filter((l) => l.status === 'Won')
    const closed = leads.filter((l) => l.status === 'Won' || l.status === 'Lost')
    const conversion = closed.length ? Math.round((won.length / closed.length) * 100) : 0

    const byStage = STAGES.map((s) => ({ s, n: leads.filter((l) => l.status === s).length }))
    const bySource = SOURCES.map((s) => ({
      s,
      n: leads.filter((l) => l.source === s).length,
      won: leads.filter((l) => l.source === s && l.status === 'Won').length,
    })).sort((a, b) => b.n - a.n)

    const thisMonth = monthKey(now)
    const revenueThisMonth = db.clients
      .filter((c) => monthKey(c.startDate) === thisMonth)
      .reduce((sum, c) => sum + (Number(c.amount) || 0), 0)

    const byMonth = {}
    for (const c of db.clients) {
      const k = monthKey(c.startDate)
      if (!k) continue
      byMonth[k] = (byMonth[k] || 0) + (Number(c.amount) || 0)
    }
    const months = Object.entries(byMonth).sort((a, b) => a[0].localeCompare(b[0])).slice(-6)

    const collected = db.clients
      .filter((c) => c.paymentStatus === 'Paid')
      .reduce((s, c) => s + (Number(c.amount) || 0), 0)
    const outstanding = db.clients
      .filter((c) => c.paymentStatus !== 'Paid')
      .reduce((s, c) => s + (Number(c.amount) || 0), 0)

    const active = db.clients
      .map((c) => {
        const end = programEnd(c.startDate)
        const elapsed = daysBetween(c.startDate, now)
        const total = daysBetween(c.startDate, end) || PROGRAM_DAYS
        const lead = db.leads.find((l) => l.id === c.leadId)
        return { ...c, end, elapsed, total, left: total - elapsed, lead }
      })
      .filter((c) => c.left > -30)
      .sort((a, b) => a.left - b.left)

    return { open, won, conversion, byStage, bySource, revenueThisMonth, months, collected, outstanding, active }
  }, [db, now])

  const tasks = db.tasks
    .filter((t) => !t.done)
    .map((t) => ({ ...t, lead: db.leads.find((l) => l.id === t.leadId) }))
    .sort((a, b) => a.due.localeCompare(b.due))

  const overdue = tasks.filter((t) => t.due < now)
  const dueToday = tasks.filter((t) => t.due === now)

  const maxStage = Math.max(1, ...stats.byStage.map((x) => x.n))
  const maxSource = Math.max(1, ...stats.bySource.map((x) => x.n))
  const maxMonth = Math.max(1, ...stats.months.map(([, v]) => v))

  return (
    <>
      <div className="stat-strip">
        <div className="stat">
          <div className="eyebrow">Open leads</div>
          <div className="stat-value">{stats.open.length}</div>
          <div className="stat-note">{db.leads.length} in the book all-time</div>
        </div>
        <div className="stat">
          <div className="eyebrow">Conversion</div>
          <div className="stat-value">{stats.conversion}%</div>
          <div className="stat-note">{stats.won.length} won of {stats.won.length + db.leads.filter((l) => l.status === 'Lost').length} decided</div>
        </div>
        <div className="stat">
          <div className="eyebrow">Booked this month</div>
          <div className="stat-value">{rupeesShort(stats.revenueThisMonth)}</div>
          <div className="stat-note">{rupees(stats.outstanding)} still to collect</div>
        </div>
        <div className="stat">
          <div className="eyebrow">Active clients</div>
          <div className="stat-value">{stats.active.filter((c) => c.left >= 0).length}</div>
          <div className="stat-note">{rupees(stats.collected)} collected to date</div>
        </div>
      </div>

      <div className="grid two" style={{ marginBottom: 38 }}>
        <section>
          <h2 className="section-title" style={{ marginBottom: 14 }}>Funnel</h2>
          <div className="ledger">
            {stats.byStage.map(({ s, n }) => (
              <Bar key={s} label={s} value={n} max={maxStage} wide={s === 'Won'} />
            ))}
          </div>
        </section>

        <section>
          <h2 className="section-title" style={{ marginBottom: 14 }}>Where they came from</h2>
          <div className="ledger">
            {stats.bySource.map(({ s, n, won }) => (
              <div className="bar-row" key={s}>
                <div className="stage" style={{ color: 'var(--muted)' }}>{s}</div>
                <div className="bar-track">
                  <div className="bar-fill" style={{ width: (n / maxSource) * 100 + '%' }} />
                </div>
                <div className="num mono" style={{ fontSize: 12 }}>
                  {n}
                  {won ? <span style={{ color: 'var(--won)' }}>·{won}</span> : null}
                </div>
              </div>
            ))}
          </div>
          <div className="hint" style={{ marginTop: 10 }}>Leads · won</div>
        </section>
      </div>

      <section style={{ marginBottom: 38 }}>
        <h2 className="section-title" style={{ marginBottom: 14 }}>Programs running</h2>
        <div className="ledger">
          {stats.active.length === 0 && (
            <div className="empty">
              <strong>No programs running</strong>
              Move a lead to Won in the pipeline and a client record opens here with its 90-day track.
            </div>
          )}
          {stats.active.map((c) => {
            const pct = Math.min(100, Math.max(0, (c.elapsed / c.total) * 100))
            const over = c.left < 0
            return (
              <div className="track" key={c.id}>
                <div className="track-top">
                  <div>
                    <span className="track-name">{c.lead?.name || 'Unnamed client'}</span>
                    <span className="eyebrow" style={{ marginLeft: 10 }}>{c.program}</span>
                  </div>
                  <div className="mono" style={{ fontSize: 12, color: over ? 'var(--late)' : 'var(--muted)' }}>
                    {over ? `${Math.abs(c.left)} days past end` : `${c.left} days left`}
                  </div>
                </div>
                <div className="track-line">
                  <div className={'track-done' + (over ? ' over' : '')} style={{ width: pct + '%' }} />
                </div>
                <div className="track-marks">
                  <span>Day {Math.max(0, c.elapsed)} of {c.total}</span>
                  <span>{c.paymentStatus} · {rupees(c.amount)}</span>
                  <span>Ends {fmtDate(c.end)}</span>
                </div>
              </div>
            )
          })}
        </div>
      </section>

      <div className="grid two">
        <section>
          <h2 className="section-title" style={{ marginBottom: 14 }}>
            Overdue{overdue.length ? ` · ${overdue.length}` : ''}
          </h2>
          <div className="ledger">
            {overdue.length === 0 && <div className="empty"><strong>Nothing overdue</strong>Everything scheduled is still ahead of you.</div>}
            {overdue.map((t) => (
              <div className="task-line" key={t.id}>
                <input type="checkbox" checked={false} onChange={() => toggleTask(t.id)} aria-label="Mark done" />
                <span className="task-text" style={{ cursor: 'pointer' }} onClick={() => t.lead && openLead(t.lead)}>
                  {t.title} <span style={{ color: 'var(--faint)' }}>— {t.lead?.name || 'unknown'}</span>
                </span>
                <span className="due late">{fmtDate(t.due)}</span>
              </div>
            ))}
          </div>
        </section>

        <section>
          <h2 className="section-title" style={{ marginBottom: 14 }}>Due today</h2>
          <div className="ledger">
            {dueToday.length === 0 && <div className="empty"><strong>Clear for today</strong>Add a follow-up from any lead to fill this.</div>}
            {dueToday.map((t) => (
              <div className="task-line" key={t.id}>
                <input type="checkbox" checked={false} onChange={() => toggleTask(t.id)} aria-label="Mark done" />
                <span className="task-text" style={{ cursor: 'pointer' }} onClick={() => t.lead && openLead(t.lead)}>
                  {t.title} <span style={{ color: 'var(--faint)' }}>— {t.lead?.name || 'unknown'}</span>
                </span>
                <span className="due">{fmtDate(t.due)}</span>
              </div>
            ))}
          </div>
        </section>
      </div>

      {stats.months.length > 0 && (
        <section style={{ marginTop: 38 }}>
          <h2 className="section-title" style={{ marginBottom: 14 }}>Revenue booked by month</h2>
          <div className="ledger">
            {stats.months.map(([k, v]) => (
              <div className="bar-row" key={k}>
                <div className="stage" style={{ color: 'var(--muted)' }}>{fmtMonth(k)}</div>
                <div className="bar-track">
                  <div className="bar-fill wide" style={{ width: (v / maxMonth) * 100 + '%' }} />
                </div>
                <div className="num mono" style={{ fontSize: 12 }}>{rupeesShort(v)}</div>
              </div>
            ))}
          </div>
        </section>
      )}
    </>
  )
}
