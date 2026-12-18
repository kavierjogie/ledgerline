/**
 * DEV ONLY — Ledgerline Design Preview Studio. Open http://localhost:5173/design-studio/ with `npm run dev`.
 * Not imported by the app and not part of `npm run build`. Delete the /design-studio folder to remove it.
 * Reads the app's real demo data and calculation helpers so previews show realistic figures.
 */
import { StrictMode, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { AlertTriangle, Briefcase, CheckCircle2, Compass, Gauge, Info, Menu, Plus, Repeat, Search, Settings, Sparkles, TrendingUp } from 'lucide-react'
import { buildDemoData } from '@/lib/demo'
import { activeRules, byMonthlyDesc, nextIncome, occurrences, summarise } from '@/lib/cashflow'
import { milestoneProgress } from '@/lib/milestones'
import { OPPORTUNITY_CATALOG } from '@/lib/opportunities'
import { formatMoney } from '@/lib/money'
import { formatDate, addDaysISO, today } from '@/lib/dates'
import { monthlyEquivalent } from '@/lib/recurring'
import { CONCEPTS, CURRENT, EXTRA_REFS, FONT_URL, RESEARCH, TERRITORIES, type Concept, type Palette } from './data'
import './studio.css'

// ── WCAG contrast ──────────────────────────────────────────────────────────────────────────────
const lum = (hex: string) => {
  const n = parseInt(hex.slice(1), 16)
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4 })
  return 0.2126 * c[0]! + 0.7152 * c[1]! + 0.0722 * c[2]!
}
export const ratio = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x! + 0.05) / (y! + 0.05) }
const mix = (a: string, b: string, t: number) => {
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16)
  const ch = (s: number) => Math.round((((pa >> s) & 255) * t) + (((pb >> s) & 255) * (1 - t)))
  return '#' + [16, 8, 0].map((s) => ch(s).toString(16).padStart(2, '0')).join('')
}
/** Text pairs need 4.5:1; UI parts (button fill vs page, input border) need 3:1. */
export function checks(p: Palette) {
  const field = mix(p.muted, p.surface, 0.85)
  return [
    { k: 'Body text on page', a: p.ink, b: p.bg, min: 4.5 },
    { k: 'Body text on card', a: p.ink, b: p.surface, min: 4.5 },
    { k: 'Secondary text on card', a: p.muted, b: p.surface, min: 4.5 },
    { k: 'Secondary text on page', a: p.muted, b: p.bg, min: 4.5 },
    { k: 'Secondary text on raised', a: p.muted, b: p.surface2, min: 4.5 },
    { k: 'Link on card', a: p.link, b: p.surface, min: 4.5 },
    { k: 'Button text on button', a: p.accentInk, b: p.accent, min: 4.5 },
    { k: 'Text on highlight', a: p.ink, b: p.accentSoft, min: 4.5 },
    { k: 'Positive on card', a: p.positive, b: p.surface, min: 4.5 },
    { k: 'Positive on highlight', a: p.positive, b: p.accentSoft, min: 4.5 },
    { k: 'Negative on card', a: p.negative, b: p.surface, min: 4.5 },
    { k: 'Warning on card', a: p.warning, b: p.surface, min: 4.5 },
    { k: 'Input border on card (UI)', a: field, b: p.surface, min: 3 },
    { k: 'Primary button vs page (UI)', a: p.accent, b: p.bg, min: 3 },
    { k: 'Chart income vs card (UI)', a: p.c1, b: p.surface, min: 3 },
  ].map((c) => ({ ...c, r: ratio(c.a, c.b) }))
}

// ── Real demo data ────────────────────────────────────────────────────────────────────────────
function useDemo() {
  return useMemo(() => {
    const t = today()
    const d = buildDemoData(t)
    const s = summarise(d.recurring, null)
    const upcoming = occurrences(d.recurring, d.transactions, t, addDaysISO(t, 30)).slice(0, 6)
    const next = nextIncome(d.recurring, t)
    const largest = byMonthlyDesc(activeRules(d.recurring, 'expense')).slice(0, 4)
    const ms = milestoneProgress(d.transactions, t)
    const opps = ['site-maintenance', 'small-business-websites', 'automation-services'].map((k) => OPPORTUNITY_CATALOG.find((o) => o.key === k)).filter(Boolean).slice(0, 3)
    const extra = opps.length < 3 ? OPPORTUNITY_CATALOG.filter((o) => !opps.includes(o)).slice(0, 3 - opps.length) : []
    return { t, s, upcoming, next, largest, ms, opps: [...opps, ...extra] as typeof OPPORTUNITY_CATALOG }
  }, [])
}
type Demo = ReturnType<typeof useDemo>

// ── Reading experience ────────────────────────────────────────────────────────────────────────
interface Reading { font: string; size: number; lh: string; ls: string; ws: string; width: string; para: string; clear: boolean; comfort: 'theme' | 'soft'; motion: boolean }
const READING_DEFAULT: Reading = { font: 'default', size: 16, lh: 'default', ls: 'default', ws: 'default', width: 'standard', para: 'standard', clear: false, comfort: 'theme', motion: true }
const SOFT = {
  light: { bg: '#F2EEE3', surface: '#F8F5EC', surface2: '#E9E3D4' },
  dark: { bg: '#1D1D1B', surface: '#252523', surface2: '#2F2F2C' },
}

function pvStyle(c: Concept, theme: 'light' | 'dark', r: Reading): CSSProperties {
  let p = c[theme]
  if (r.comfort === 'soft') p = { ...p, ...SOFT[theme] }
  const body = r.font === 'default' ? `'${c.fonts.body}'` : r.font
  return {
    '--bg': p.bg, '--surface': p.surface, '--surface2': p.surface2, '--ink': p.ink, '--muted': p.muted, '--border': p.border,
    '--accent': p.accent, '--accentInk': p.accentInk, '--accentSoft': p.accentSoft, '--link': p.link,
    '--positive': p.positive, '--negative': p.negative, '--warning': p.warning, '--c1': p.c1, '--c2': p.c2, '--c3': p.c3,
    '--fd': `'${c.fonts.display}'`, '--fb': body, '--fn': c.fonts.num ? `'${c.fonts.num}'` : 'inherit',
    '--fdw': c.fonts.displayWeight, '--fds': c.fonts.displayStretch ?? '100%', '--r': `${c.ui.radius}px`,
    '--fs': `${r.size}px`,
    '--lh': { default: '1.55', comfortable: '1.7', spacious: '1.9' }[r.lh],
    '--ls': { default: 'normal', slight: '0.035em', wcag: '0.12em' }[r.ls],
    '--ws': { default: 'normal', increased: '0.16em' }[r.ws],
    '--mw': r.width === 'narrow' ? '58ch' : '72ch',
    '--ps': r.para === 'increased' ? '2em' : '0.6em',
    colorScheme: theme,
  } as CSSProperties
}

// ── Preview: the actual Ledgerline screens ───────────────────────────────────────────────────
type Screen = 'dashboard' | 'discover' | 'form' | 'components'
const NAV = [
  { k: 'dashboard', label: 'Dashboard', icon: Gauge }, { k: 'income', label: 'Income', icon: TrendingUp }, { k: 'expenses', label: 'Expenses', icon: Repeat },
  { k: 'discover', label: 'Discover opportunities', icon: Compass }, { k: 'mine', label: 'My opportunities', icon: Briefcase }, { k: 'settings', label: 'Settings', icon: Settings },
]
const money = (c: number) => formatMoney(c).replace('-', '−')

function Mark() {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="7" fill="var(--accent)" />
      <path d="M8 21h4v-5H8zM14 21h4v-9h-4zM20 21h4V8h-4z" fill="var(--accentInk)" />
      <path d="M7 24.5h18M7 26.5h18" stroke="var(--accentInk)" strokeWidth="1" />
    </svg>
  )
}

function Preview({ c, theme, screen, reading, d, onScreen, label }: { c: Concept; theme: 'light' | 'dark'; screen: Screen; reading: Reading; d: Demo; onScreen: (s: Screen) => void; label: string }) {
  const active = screen === 'discover' ? 'discover' : 'dashboard'
  const nav = (
    <nav aria-label={`${label} main`} className="pv-nav">
      {NAV.map(({ k, label: l, icon: I }) => (
        <a key={k} href="#" aria-current={k === active ? 'page' : undefined} onClick={(e) => { e.preventDefault(); if (k === 'dashboard' || k === 'discover') onScreen(k as Screen) }}>
          <I aria-hidden="true" />{l}
        </a>
      ))}
    </nav>
  )
  return (
    <div className={`pv ${reading.motion ? '' : 'pv-motion-off'}`} style={pvStyle(c, theme, reading)} data-card={c.ui.card} data-nav={c.ui.nav} data-pattern={c.ui.pattern ?? 'none'}
      data-caps={c.ui.caps ? 'true' : 'false'} data-comfort={reading.comfort} data-clear={reading.clear ? 'true' : 'false'}>
      {c.ui.pattern === 'band' ? <div className="pv-band" aria-hidden="true" /> : null}
      <div className="pv-mbar"><a className="pv-brand" href="#"><Mark /><span>Ledgerline</span></a><button className="pv-btn ghost" aria-label="Open menu"><Menu aria-hidden="true" /></button></div>
      {c.ui.nav === 'top' ? <div className="pv-top"><a className="pv-brand" href="#"><Mark /><span>Ledgerline</span></a>{nav}</div> : null}
      <div className="pv-app">
        {c.ui.nav !== 'top' ? <aside className="pv-side"><a className="pv-brand" href="#"><Mark /><span>Ledgerline</span></a>{nav}<p className="small muted" style={{ marginTop: 'auto', padding: '0 8px' }}>Stored only in this browser. <a className="link" href="#">Back it up</a>.</p></aside> : null}
        <main className="pv-main">
          {screen === 'dashboard' ? <Dashboard d={d} /> : screen === 'discover' ? <Discover d={d} /> : screen === 'form' ? <FormScreen /> : <Components c={c} theme={theme} />}
        </main>
      </div>
    </div>
  )
}

function Dashboard({ d }: { d: Demo }) {
  const { s } = d
  const base = Math.max(s.monthlyIncome, s.monthlyExpenses)
  const segs = [
    { k: 'Essential', v: s.essentialMonthly, c: 'var(--c3)' },
    { k: 'Non-essential', v: s.nonEssentialMonthly, c: 'var(--c2)' },
    { k: 'Left over', v: s.remaining, c: 'var(--c1)' },
  ]
  return (
    <>
      <header className="pv-page-h">
        <div><h1>Dashboard</h1><p className="muted measure">Your regular money in and out, projected from the income and commitments you've entered.</p></div>
        <div className="pv-actions"><button className="pv-btn secondary"><Plus aria-hidden="true" />Add income</button><button className="pv-btn primary"><Plus aria-hidden="true" />Add recurring expense</button></div>
      </header>
      <section className="pv-card" aria-label="Summary">
        <div className="pv-hero">
          <div>
            <p className="muted">Left after recurring commitments</p>
            <p className="big num">{money(s.remaining)}<small> a month</small></p>
            <p className="small muted measure">Expected income minus your recurring expenses. This is not your bank balance.</p>
          </div>
          <div>
            <p className="muted">How your monthly income is used</p>
            <div className="pv-cbar" role="img" aria-label={segs.map((x) => `${x.k} ${money(x.v)}`).join(', ')}>
              {segs.map((x) => <div key={x.k} style={{ width: `${(x.v / base) * 100}%`, background: x.c }} />)}
            </div>
            <dl className="pv-legend">
              {segs.map((x) => <div key={x.k}><dt><i style={{ background: x.c }} />{x.k}</dt><dd className="num">{money(x.v)} <span className="small muted">({Math.round((x.v / s.monthlyIncome) * 100)}%)</span></dd></div>)}
            </dl>
          </div>
        </div>
        <div className="pv-stats">
          <div><p className="small muted">Expected monthly income</p><p className="v num">{money(s.monthlyIncome)}</p><p className="small muted num">{money(s.annualIncome)} a year</p></div>
          <div><p className="small muted">Recurring expenses</p><p className="v num">{money(s.monthlyExpenses)}</p><p className="small muted num">{money(s.annualExpenses)} a year</p></div>
          <div><p className="small muted">Committed</p><p className="v num">{Math.round(s.committedPct ?? 0)}%</p><p className="small muted">About R{Math.round((s.committedPct ?? 0) / 10)} of every R10 earned</p></div>
          <div><p className="small muted">Savings capacity</p><p className="v">—</p><p className="small"><a className="link" href="#">Add an everyday-spending estimate</a></p></div>
        </div>
      </section>
      <div className="pv-grid2">
        <section className="pv-card">
          <div className="pv-card-h"><div><h2>Cash flow this month</h2><p className="small muted">Starts at R0 on the 1st and moves with each payment.</p></div></div>
          <div className="pv-card-b"><Chart /></div>
        </section>
        <section className="pv-card">
          <div className="pv-card-h"><h2>Upcoming payments</h2><a className="link small" href="#">Manage</a></div>
          <div className="pv-card-b">
            {d.next ? <p className="pv-callout">Next income: <strong>{d.next.rule.name}</strong>, <span className="num">{money(d.next.rule.amountCents)}</span> on <span className="num">{formatDate(d.next.date)}</span></p> : null}
            <ul className="pv-rows">
              {d.upcoming.map((o) => (
                <li key={o.rule.id + o.date}>
                  <label><input type="checkbox" defaultChecked={!!o.confirmation} /> <span><span className="date num">{formatDate(o.date).slice(0, 5)}</span> {o.rule.name}</span></label>
                  <span className={`num ${o.rule.kind === 'income' ? 'pv-pos' : ''}`}>{o.rule.kind === 'income' ? '+' : '−'}{formatMoney(o.rule.amountCents)}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>
        <section className="pv-card">
          <div className="pv-card-h"><div><h2>Recommendations</h2><p className="small muted">Rule-based, from your figures. Not financial advice.</p></div></div>
          <div className="pv-card-b">
            <div className="pv-insight"><AlertTriangle aria-hidden="true" style={{ color: 'var(--warning)' }} /><div><p><strong>Fibre went up by R50 a month</strong></p><p className="muted measure">It changed two months ago. Check whether a cheaper plan with the same speed is available.</p><details><summary>Why this appears</summary><p>A recurring amount changed in the last 90 days.</p></details></div></div>
            <div className="pv-insight"><Sparkles aria-hidden="true" style={{ color: 'var(--accent)' }} /><div><p><strong>One income pays for everything</strong></p><p className="muted measure">All your income comes from your salary. A small second income would reduce that risk.</p><a className="link" href="#">Discover opportunities</a></div></div>
          </div>
        </section>
        <section className="pv-card">
          <div className="pv-card-h"><h2>Grow your income</h2></div>
          <div className="pv-card-b">
            <div className="pv-mile" role="img" aria-label={`${money(d.ms.received)} received of milestones R500, R2 000 and R5 000`}>
              {d.ms.milestones.map((m, i) => <div key={i}><span style={{ width: `${Math.min(100, (d.ms.received / m.target) * 100)}%` }} /></div>)}
            </div>
            <div className="pv-mile-l num">{d.ms.milestones.map((m, i) => <span key={i}>{formatMoney(m.target)}{d.ms.received >= m.target ? ' ✓' : ''}</span>)}</div>
            <p style={{ marginTop: 12 }}><strong className="num">{money(d.ms.received)}</strong> received from your side income.</p>
            <p className="pv-callout" style={{ marginTop: 10 }}><span className="small muted">Next step</span><br /><strong>Follow up with Greenside Physio</strong></p>
          </div>
        </section>
      </div>
      <section className="pv-card" style={{ marginTop: 20 }}>
        <div className="pv-card-h"><h2>Largest recurring expenses</h2></div>
        <div className="pv-card-b"><ul className="pv-rows">{d.largest.map((r) => <li key={r.id}><span>{r.name}</span><span className="num">{money(monthlyEquivalent(r.amountCents, r.frequency))}</span></li>)}</ul></div>
      </section>
    </>
  )
}

/** Static step chart in the shape of the real month projection (income on the 25th). */
function Chart() {
  const pts = [[0, 120], [6, 120], [6, 128], [12, 128], [12, 134], [24, 134], [24, 40], [30, 40], [30, 52], [31, 52]]
  const x = (v: number) => 40 + (v / 31) * 560, path = pts.map(([a, b], i) => `${i ? 'L' : 'M'}${x(a!)},${b}`).join(' ')
  return (
    <svg className="pv-chart" viewBox="0 0 620 180" role="img" aria-label="Cash flow dips to about minus R5 900 by the 24th, then rises to about R6 900 after salary on the 25th">
      {[40, 100, 160].map((y) => <line key={y} x1="40" x2="600" y1={y} y2={y} stroke="var(--border)" />)}
      <line x1="40" x2="600" y1="120" y2="120" stroke="var(--muted)" strokeDasharray="3 3" />
      <text x="34" y="124" textAnchor="end" fontSize="11" fill="var(--muted)">R0</text>
      <path d={path} fill="none" stroke="var(--c1)" strokeWidth="3" />
      <line x1={x(18)} x2={x(18)} y1="20" y2="170" stroke="var(--ink)" strokeDasharray="2 4" />
      <text x={x(18) + 6} y="30" fontSize="12" fill="var(--ink)">Today</text>
    </svg>
  )
}

function Discover({ d }: { d: Demo }) {
  return (
    <>
      <header className="pv-page-h"><div><h1>Discover opportunities</h1><p className="muted measure">Realistic ways to earn extra income with the skills you have, checked against real market demand.</p></div></header>
      <div className="pv-filters">
        <div><label className="pv-label" htmlFor="q">Search</label><div className="pv-money"><span><Search size={16} aria-hidden="true" /></span><input id="q" className="pv-input" placeholder="For example, Excel or design" /></div></div>
        <div><label className="pv-label" htmlFor="w">Where</label><select id="w" className="pv-select"><option>Local and online</option></select></div>
        <div><label className="pv-label" htmlFor="c">Start-up cost</label><select id="c" className="pv-select"><option>Any cost</option></select></div>
      </div>
      <div className="pv-opps">
        {d.opps.map((o, i) => (
          <article key={o.key} className="pv-card pv-opp">
            <p className="eyebrow">{['Most realistic first customer', 'Fastest route to income', 'Best long-term potential'][i]}</p>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'start' }}><h2>{o.name}</h2><span style={{ whiteSpace: 'nowrap' }} className={`pv-badge ${i < 2 ? 'ok' : 'warn'}`}>{[81, 79, 64][i]} of 100</span></div>
            <p className="muted measure">{o.summary}</p>
            <dl className="pv-kv">
              <dt>Start-up cost (estimate)</dt><dd className="num">{formatMoney(o.startupCostCents)}</dd>
              <dt>First income in about</dt><dd>{o.weeksToFirstIncome} weeks</dd>
              <dt>Time needed</dt><dd>{o.minHoursPerWeek}+ hours a week</dd>
              <dt>Difficulty</dt><dd>{o.difficulty}</dd>
            </dl>
            <p><span className="pv-badge"><Info size={13} aria-hidden="true" />Evidence not checked yet</span></p>
            <div className="pv-actions" style={{ marginTop: 'auto' }}><button className="pv-btn primary">See the plan</button><button className="pv-btn secondary">Save</button></div>
          </article>
        ))}
      </div>
    </>
  )
}

function FormScreen() {
  const [essential, setEssential] = useState(true)
  return (
    <>
      <header className="pv-page-h"><div><h1>Expenses</h1><p className="muted">The dialog below opens from "Add recurring expense".</p></div></header>
      <div className="pv-overlay">
        <div className="pv-dialog" role="dialog" aria-modal="false" aria-labelledby="dlg-h">
          <h2 id="dlg-h">Add a recurring expense</h2>
          <p className="muted measure" style={{ marginBottom: 16 }}>Add it once. Ledgerline repeats it on schedule, so you only come back when it changes.</p>
          <div className="pv-form">
            <div><label className="pv-label" htmlFor="n">What is it?</label><input id="n" className="pv-input" defaultValue="Fibre" /><p className="pv-hint">For example: rent, internet, insurance.</p></div>
            <div className="two">
              <div><label className="pv-label" htmlFor="a">Amount</label><div className="pv-money"><span>R</span><input id="a" className="pv-input num" defaultValue="1,5,00" aria-invalid="true" aria-describedby="a-err" /></div>
                <p className="pv-err" id="a-err"><AlertTriangle aria-hidden="true" />Enter an amount like 699.00. What you typed is kept so you can fix it.</p></div>
              <div><label className="pv-label" htmlFor="f">How often</label><select id="f" className="pv-select"><option>Monthly</option><option>Weekly</option></select></div>
            </div>
            <div><label className="pv-label" htmlFor="dt">Next payment date</label><input id="dt" className="pv-input num" defaultValue="03/01/2027" /><p className="pv-hint">Day / month / year</p></div>
            <div className="pv-switch"><button role="switch" aria-checked={essential} aria-labelledby="ess" onClick={() => setEssential(!essential)} /><span id="ess">Essential (you can't easily stop it)</span></div>
          </div>
          <footer><button className="pv-btn secondary">Cancel</button><button className="pv-btn primary">Save expense</button></footer>
        </div>
      </div>
      <div className="pv-toast" role="status" style={{ marginTop: 20 }}><CheckCircle2 aria-hidden="true" /><span><strong>Fibre saved.</strong> It will appear on the 3rd of every month.</span></div>
    </>
  )
}

function Components({ c, theme }: { c: Concept; theme: 'light' | 'dark' }) {
  const p = c[theme]
  return (
    <>
      <header className="pv-page-h"><div><h1>{c.name}: components</h1><p className="muted">{c.fonts.display} for headings · {c.fonts.body} for reading{c.fonts.num ? ` · ${c.fonts.num} for figures` : ''}</p></div></header>
      <section className="pv-card"><div className="pv-card-h"><h2>Buttons and states</h2></div><div className="pv-card-b pv-states">
        {(['Default', 'Hover', 'Focus', 'Active', 'Disabled'] as const).map((s) => (
          <figure key={s}><button className={`pv-btn primary ${s === 'Hover' ? 'is-hover' : s === 'Focus' ? 'is-focus' : s === 'Active' ? 'is-active' : ''}`} disabled={s === 'Disabled'}>Save expense</button><figcaption>{s}</figcaption></figure>
        ))}
        <figure><button className="pv-btn secondary">Cancel</button><figcaption>Secondary</figcaption></figure>
        <figure><button className="pv-btn ghost">Why this appears</button><figcaption>Link button</figcaption></figure>
      </div></section>
      <section className="pv-card" style={{ marginTop: 16 }}><div className="pv-card-h"><h2>Type and figures</h2></div><div className="pv-card-b pv-type">
        <p className="disp" style={{ fontSize: '2.4em', lineHeight: 1.1 }}>R 6 890,68</p>
        <p className="num" style={{ fontSize: '1.3em', marginTop: 8 }}>0O 1lI 5S 8B · R 1 100,00 · 25/12/2026</p>
        <p className="sample measure" style={{ marginTop: 12 }}>Add your salary and each recurring payment once. Ledgerline projects them forward, so you only come back when something changes. Your data is stored only in this browser.</p>
        <p style={{ marginTop: 10 }}><span className="pv-badge ok"><CheckCircle2 size={13} aria-hidden="true" />Paid</span> <span className="pv-badge warn"><AlertTriangle size={13} aria-hidden="true" />Price went up</span> <span className="pv-badge">Expected</span></p>
        <p style={{ marginTop: 10 }}><span className="pv-pos num">+R 1 100,00 received</span> · <span className="pv-neg num">−R 650,00 shortfall</span></p>
      </div></section>
      <section className="pv-card" style={{ marginTop: 16 }}><div className="pv-card-h"><h2>Palette ({theme})</h2></div><div className="pv-card-b pv-swatches">
        {(Object.entries(p) as [string, string][]).map(([k, v]) => <div key={k}><i style={{ background: v }} /><span><strong>{k}</strong><br /><span className="num">{v.toUpperCase()}</span></span></div>)}
      </div></section>
    </>
  )
}

/** Renders children at a true 1200px desktop width, scaled down to fit the frame (so narrow windows still show the desktop layout). */
function DesktopFrame({ children, height = 760 }: { children: ReactNode; height?: number }) {
  const ref = useRef<HTMLDivElement>(null)
  const [z, setZ] = useState(1)
  useEffect(() => {
    const el = ref.current!
    const ro = new ResizeObserver(() => setZ(Math.min(1, el.clientWidth / 1200)))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return <div ref={ref} className="st-frame desktop" style={{ width: '100%', height }}><div style={{ width: 1200, zoom: z, minHeight: (height - 16) / z, display: 'grid' }}>{children}</div></div>
}

// ── Studio views ──────────────────────────────────────────────────────────────────────────────
type View = 'overview' | 'research' | 'board' | 'concepts' | 'compare' | 'a11y' | 'recommend'
const VIEWS: [View, string][] = [['overview', '1 · Current design'], ['research', '2 · Research'], ['board', '3 · Inspiration board'], ['concepts', '4 · Concepts (live)'], ['compare', '5 · Compare'], ['a11y', '6 · Accessibility'], ['recommend', '7 · Recommendation']]

function Seg<T extends string>({ value, options, onChange, label }: { value: T; options: [T, string][]; onChange: (v: T) => void; label: string }) {
  return <div className="st-seg" role="group" aria-label={label}>{options.map(([v, l]) => <button key={v} aria-pressed={value === v} onClick={() => onChange(v)}>{l}</button>)}</div>
}

function ReadingPanel({ r, set }: { r: Reading; set: (r: Reading) => void }) {
  const f = <K extends keyof Reading>(k: K, v: Reading[K]) => set({ ...r, [k]: v })
  const sel = (k: keyof Reading, label: string, opts: [string, string][]) => (
    <label className="st-field">{label}<select value={String(r[k])} onChange={(e) => f(k, e.target.value as never)}>{opts.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
  )
  return (
    <section className="st-panel" aria-labelledby="rx">
      <h3 id="rx" style={{ marginTop: 0 }}>Reading experience</h3>
      <p className="small" style={{ fontSize: 13, marginTop: 0, color: '#444' }}>Preview only. These are possible optional preferences, not production features.</p>
      {sel('font', 'Reading font', [['default', "Concept's font"], ['Arial', 'Arial'], ['Verdana', 'Verdana'], ["'Atkinson Hyperlegible Next'", 'Atkinson Hyperlegible']])}
      <label className="st-field">Text size: {r.size}px<input type="range" min={14} max={24} value={r.size} onChange={(e) => f('size', +e.target.value)} /></label>
      {sel('lh', 'Line spacing', [['default', 'Default (1.55)'], ['comfortable', 'Comfortable (1.7)'], ['spacious', 'Spacious (1.9)']])}
      {sel('ls', 'Letter spacing', [['default', 'Default'], ['slight', 'Slightly increased'], ['wcag', 'WCAG 1.4.12 test (0.12em)']])}
      {sel('ws', 'Word spacing', [['default', 'Default'], ['increased', 'Increased (0.16em)']])}
      {sel('width', 'Content width', [['standard', 'Standard'], ['narrow', 'Narrower']])}
      {sel('para', 'Paragraph spacing', [['standard', 'Standard'], ['increased', 'Increased (2× text size)']])}
      {sel('comfort', 'Background', [['theme', "Concept's theme"], ['soft', 'Softer, lower-glare surface']])}
      <label className="st-field" style={{ display: 'flex', gap: 8, alignItems: 'center' }}><input type="checkbox" checked={r.clear} onChange={(e) => f('clear', e.target.checked)} />Clearer section separation and headings</label>
      <label className="st-field" style={{ display: 'flex', gap: 8, alignItems: 'center' }}><input type="checkbox" checked={!r.motion} onChange={(e) => f('motion', !e.target.checked)} />Reduce motion</label>
      <button onClick={() => set(READING_DEFAULT)} style={{ font: 'inherit', padding: '6px 12px', borderRadius: 6, border: '1px solid #999', background: '#fff', cursor: 'pointer' }}>Reset to default</button>
    </section>
  )
}

function Scores({ n }: { n: number }) { return <span className="st-score" aria-label={`${n} of 5`}>{[1, 2, 3, 4, 5].map((i) => <i key={i} className={i <= n ? 'on' : ''} />)}</span> }

function ConceptDetail({ c }: { c: Concept }) {
  const rows: [string, ReactNode][] = [
    ['Design philosophy', c.philosophy], ['Inspiration', c.inspiration],
    ['Typography', `${c.fonts.display} (headings${c.fonts.display === c.fonts.body ? ' and body' : ''})${c.fonts.display !== c.fonts.body ? ` + ${c.fonts.body} (body)` : ''}${c.fonts.num ? ` + ${c.fonts.num} (figures)` : ''}. Tabular figures for all money.`],
    ['Palette (light / dark)', <span key="p"><span className="st-sw">{['bg', 'surface', 'ink', 'accent', 'c1', 'c2', 'c3'].map((k) => <span key={k} title={`${k} ${c.light[k as keyof Palette]}`} style={{ background: c.light[k as keyof Palette] }} />)}</span> / <span className="st-sw">{['bg', 'surface', 'ink', 'accent', 'c1', 'c2', 'c3'].map((k) => <span key={k} title={`${k} ${c.dark[k as keyof Palette]}`} style={{ background: c.dark[k as keyof Palette] }} />)}</span><br />Light: {c.light.bg} · {c.light.surface} · {c.light.ink} · {c.light.accent}. Dark: {c.dark.bg} · {c.dark.surface} · {c.dark.ink} · {c.dark.accent}. Full list on the Components screen.</span>],
    ['Backgrounds and surfaces', c.surfaces], ['Cards and components', c.components], ['Navigation', c.navigation], ['Icons and illustration', c.icons], ['Motion', c.motion],
    ['What makes it distinctive', c.distinctive], ['Disadvantages and concerns', c.concerns],
    ['Dyslexia-friendly readability', c.dyslexia], ['Cognitive accessibility', c.cognitive], ['Accessibility', c.a11y],
  ]
  return (
    <dl className="st-cdetail">
      {rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
      <div><dt>Scores (my judgement)</dt><dd>Readability <Scores n={c.scores.readability} /> · Identity <Scores n={c.scores.identity} /> · Calm <Scores n={c.scores.calm} /> · Product fit <Scores n={c.scores.fit} /></dd></div>
    </dl>
  )
}

function App() {
  const d = useDemo()
  const [view, setView] = useState<View>(() => (location.hash.slice(1) as View) || 'concepts')
  const [cid, setCid] = useState('ruled-ledger')
  const [cmp, setCmp] = useState<[string, string]>(['current', 'ruled-ledger'])
  const [theme, setTheme] = useState<'light' | 'dark'>('light')
  const [screen, setScreen] = useState<Screen>('dashboard')
  const [device, setDevice] = useState<'both' | 'desktop' | 'mobile'>('both')
  const [reading, setReading] = useState<Reading>(READING_DEFAULT)
  useEffect(() => { location.hash = view; window.scrollTo(0, 0) }, [view])
  useEffect(() => { const on = () => setView((location.hash.slice(1) as View) || 'concepts'); addEventListener('hashchange', on); return () => removeEventListener('hashchange', on) }, [])
  const all = [CURRENT, ...CONCEPTS]
  const c = all.find((x) => x.id === cid)!
  const screens: [Screen, string][] = [['dashboard', 'Dashboard'], ['discover', 'Discover'], ['form', 'Form + dialog'], ['components', 'Components']]
  const controls = (
    <div className="st-bar">
      <Seg label="Theme" value={theme} onChange={setTheme} options={[['light', 'Light'], ['dark', 'Dark']]} />
      <Seg label="Screen" value={screen} onChange={setScreen} options={screens} />
      {view === 'concepts' ? <Seg label="Device" value={device} onChange={setDevice} options={[['both', 'Desktop + mobile'], ['desktop', 'Desktop'], ['mobile', 'Mobile']]} /> : null}
    </div>
  )
  return (
    <>
      <header className="st-top">
        <h1>Ledgerline · Design Preview Studio</h1><span className="tag">Development only</span>
        <nav className="st-tabs" aria-label="Studio sections">{VIEWS.map(([v, l]) => <button key={v} aria-current={view === v ? 'page' : undefined} onClick={() => setView(v)}>{l}</button>)}</nav>
      </header>
      <main className="st-main">
        {view === 'overview' ? <Overview /> : null}
        {view === 'research' ? <Research /> : null}
        {view === 'board' ? <Board /> : null}
        {view === 'concepts' ? (
          <>
            <h2>Ten concepts, on the real screens</h2>
            <p className="st-lead">Figures come from the app's own demo data and calculations. Switch concept, theme, screen and device; the reading panel applies to every preview. "Current design" is today's tokens for comparison.</p>
            <div className="st-layout">
              <div className="st-side">
                <section className="st-panel"><h3 style={{ marginTop: 0 }}>Concept</h3><div className="st-concepts">
                  {all.map((x, i) => <button key={x.id} aria-pressed={x.id === cid} onClick={() => setCid(x.id)}><span className="st-dot" style={{ background: x.light.accent }} />{i ? `${i}. ` : ''}{x.name}{x.id === 'ruled-ledger' ? ' ★' : ''}</button>)}
                </div></section>
                <ReadingPanel r={reading} set={setReading} />
              </div>
              <div style={{ minWidth: 0 }}>
                {controls}
                <p style={{ margin: '0 0 12px' }}><strong>{c.name}</strong> — {c.tagline}</p>
                <div className="st-frames">
                  {device !== 'mobile' ? <DesktopFrame><Preview label="Desktop" c={c} theme={theme} screen={screen} reading={reading} d={d} onScreen={setScreen} /></DesktopFrame> : null}
                  {device !== 'desktop' ? <div className="st-frame mobile"><Preview label="Mobile" c={c} theme={theme} screen={screen} reading={reading} d={d} onScreen={setScreen} /></div> : null}
                </div>
                {c.id !== 'current' ? <section className="st-panel" style={{ marginTop: 20 }}><h3 style={{ marginTop: 0 }}>{c.name}: the full concept</h3><ConceptDetail c={c} /></section> : <section className="st-panel" style={{ marginTop: 20 }}><p style={{ margin: 0 }}>Today's design, rebuilt with the same layout as the concepts so differences come from the visual identity only.</p></section>}
              </div>
            </div>
          </>
        ) : null}
        {view === 'compare' ? (
          <>
            <h2>Side by side</h2>
            <p className="st-lead">Pick any two. The reading settings from the Concepts tab apply here too.</p>
            {controls}
            <div className="st-compare">
              {[0, 1].map((i) => (
                <div key={i}>
                  <label className="st-field">Concept {i === 0 ? 'A' : 'B'}<select value={cmp[i]} onChange={(e) => setCmp(i ? [cmp[0], e.target.value] : [e.target.value, cmp[1]])}>{all.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
                  <DesktopFrame height={700}><Preview label={`Compare ${i ? 'B' : 'A'}`} c={all.find((x) => x.id === cmp[i])!} theme={theme} screen={screen} reading={reading} d={d} onScreen={setScreen} /></DesktopFrame>
                </div>
              ))}
            </div>
          </>
        ) : null}
        {view === 'a11y' ? <A11y /> : null}
        {view === 'recommend' ? <Recommend /> : null}
      </main>
    </>
  )
}

function Overview() {
  return (
    <>
      <h2>What Ledgerline is, and why it looks generic today</h2>
      <p className="st-lead">A private, offline-first cash-flow planner for South Africans with one main income, plus a guide to earning a second income from their skills, checked against live job-advert demand. No account, no bank connection, data stays in the browser. Light, dark and system themes already exist.</p>
      <div className="st-grid">
        <section className="st-panel"><h3 style={{ marginTop: 0 }}>Who uses it</h3><ul><li>People on one salary who want to see what's left each month.</li><li>People starting a side income: planning, finding a first customer, tracking R500 → R2 000 → R5 000.</li><li>Privacy-minded users who won't link a bank.</li><li>Mobile users (installed PWA) as much as desktop.</li></ul></section>
        <section className="st-panel"><h3 style={{ marginTop: 0 }}>Main journeys</h3><ol><li>Add income and recurring expenses once.</li><li>Read the dashboard: what's left, this month's cash flow, upcoming payments.</li><li>Discover an opportunity, open its plan and evidence.</li><li>Track leads, tasks and income in My opportunities.</li><li>Back up and restore in Settings.</li></ol></section>
        <section className="st-panel"><h3 style={{ marginTop: 0 }}>What's already good</h3><ul><li>Not purple: warm paper and bottle green is a sound base.</li><li>Honest, plain copy that explains numbers.</li><li>Focus outline, reduced-motion rule, native selects, labelled fields.</li><li>Tabular figures; DD/MM/YYYY; SA number format.</li></ul></section>
        <section className="st-panel"><h3 style={{ marginTop: 0 }}>What makes it look generic</h3><ul><li>Geist + shadcn defaults: the same look as thousands of AI-built apps.</li><li>Every block is the same bordered card; no hierarchy between the hero number and side panels.</li><li>Brand mark is a stock bar-chart icon.</li><li>Chart periwinkle #6B6FC0 is a leftover SaaS colour.</li></ul></section>
        <section className="st-panel"><h3 style={{ marginTop: 0 }}>Readability issues found</h3><ul><li>Most text is 13–14px; hints and explanations 12px (<code>text-xs</code>).</li><li>ALL-CAPS card labels on Discover ("MOST REALISTIC FIRST CUSTOMER").</li><li>Long explanatory paragraphs in muted grey inside small cards.</li><li>Buttons 36px tall (below the 44px comfortable target; passes WCAG 2.2's 24px minimum).</li><li>Filter selects clip their labels at narrow widths ("Any start-up cos").</li><li>Percentages without words ("62,8% committed").</li></ul></section>
        <section className="st-panel"><h3 style={{ marginTop: 0 }}>Cognitive load</h3><ul><li>Dashboard shows ~9 panels at once; recommendations and growth compete with the cash-flow story.</li><li>Opportunity cards hold ~10 facts each, plus badges.</li><li>Good: "Why this appears" disclosures and plain labels already exist; keep them.</li></ul></section>
      </div>
    </>
  )
}

function Research() {
  return (
    <>
      <h2>Ten products in Ledgerline's space</h2>
      <p className="st-lead">Personal finance and cash-flow apps (including a South African one), money products known for clarity, and a freelance marketplace for the side-income half. <strong>Observed</strong> values were read from each live homepage's computed styles on 18/12/2026; everything else is my assessment. Only public marketing homepages were inspected, not signed-in product screens.</p>
      <div style={{ overflowX: 'auto' }}>
        <table className="st-table">
          <thead><tr><th>Product</th><th>Design style</th><th>Observed</th><th>What works well</th><th>Accessibility observations</th><th>What we can learn</th><th>Don't copy</th></tr></thead>
          <tbody>{RESEARCH.map((r) => (
            <tr key={r.name}><td><a href={r.url} target="_blank" rel="noreferrer">{r.name}</a><br /><span className="st-chip">{r.category}</span><br /><span className="st-sw">{r.swatches.map((s) => <span key={s} title={s} style={{ background: s }} />)}</span></td>
              <td>{r.style}</td><td>{r.observed}</td><td>{r.works}</td><td>{r.a11y}</td><td>{r.learn}</td><td>{r.avoid}</td></tr>
          ))}</tbody>
        </table>
      </div>
      <h3>Synthesis</h3>
      <div className="st-grid">
        <section className="st-panel"><h3 style={{ marginTop: 0 }}>Common patterns</h3><ul><li>Warm off-white or cream page with one strong brand colour (YNAB, Monarch, Lunch Money, Vault22).</li><li>Very large display headings (48–86px) with 16–24px body.</li><li>Real product UI shown immediately; trust chips under the promise.</li><li>Plain, emotional headlines about worry and clarity.</li></ul></section>
        <section className="st-panel"><h3 style={{ marginTop: 0 }}>Trends</h3><ul><li>Editorial serifs entering finance (Monarch, PocketSmith).</li><li>Custom display faces as brand (Wise Sans, Monzo Sans, Wishfarm).</li><li>Larger body text (Monzo 20px, GOV.UK 19px, Monarch 18px).</li></ul></section>
        <section className="st-panel"><h3 style={{ marginTop: 0 }}>Opportunities to differentiate</h3><ul><li>No one combines cash flow with growing a second income.</li><li>None is offline-first and South African in its visual identity.</li><li>The "ledger" itself (ruled rows, totals) is unclaimed as a visual idea.</li></ul></section>
        <section className="st-panel"><h3 style={{ marginTop: 0 }}>Keep vs avoid</h3><ul><li>Keep: left-aligned text, familiar nav, tabular figures, labelled icons, collapsible detail.</li><li>Avoid: blue/purple gradients, text over photos, caps buttons, italic subheads, patterned backgrounds behind text, opacity-based grey text.</li></ul></section>
        <section className="st-panel"><h3 style={{ marginTop: 0 }}>Readability evidence (sources read)</h3><ul><li><a href="https://www.w3.org/WAI/WCAG22/Understanding/text-spacing.html">WCAG 1.4.12</a>: layouts must survive 1.5 line height, 2× paragraph spacing, 0.12em letters, 0.16em words. A test, not a target.</li><li><a href="https://www.w3.org/TR/coga-usable/">W3C COGA</a> (guidance, not required for conformance): clear purpose, consistent design, words instead of percentages, avoid data loss.</li><li><a href="https://brailleinstitute.org/freefont">Atkinson Hyperlegible</a>: designed for distinct letterforms; claims relate to low vision, not proven for dyslexia.</li><li>The BDA style guide URL returned 404 and could not be read; studies on dyslexia-specific fonts were not verified this session, so no claim is made either way.</li></ul></section>
      </div>
    </>
  )
}

function Board() {
  const refs = [...RESEARCH, ...EXTRA_REFS]
  return (
    <>
      <h2>Inspiration board</h2>
      <p className="st-lead">Images are each site's own public share image (og:image), linked from the source, not AI mockups. References without one say so. Grouped by aesthetic territory below.</p>
      <h3>Aesthetic territories</h3>
      <div className="st-grid">{TERRITORIES.map((t) => <section key={t.name} className="st-panel"><h3 style={{ marginTop: 0 }}>{t.name}</h3><p>{t.mood}</p><p><strong>Readability:</strong> {t.readability}</p><p>{t.refs.map((r) => <span key={r} className="st-chip">{r}</span>)}</p></section>)}</div>
      <h3>Colour and type observed</h3>
      <div className="st-grid">{RESEARCH.map((r) => <section key={r.name} className="st-panel"><strong>{r.name}</strong> <span className="st-chip">{r.type}</span><div className="st-sw" style={{ marginTop: 8 }}>{r.swatches.map((s) => <span key={s} title={s} style={{ background: s, width: 44, height: 32 }} />)}</div><p style={{ fontSize: 12, margin: '4px 0 0', color: '#444' }}>{r.swatches.join(' · ')}</p></section>)}</div>
      <h3>References ({refs.length})</h3>
      <div className="st-grid">
        {refs.map((r) => (
          <article key={r.name} className="st-panel st-ref">
            {r.image ? <img src={r.image} alt={`${r.name} share image`} loading="lazy" referrerPolicy="no-referrer" /> : <div className="noimg">No share image published. Open the site to view.</div>}
            <h3 style={{ margin: '10px 0 0' }}><a href={r.url} target="_blank" rel="noreferrer">{r.name}</a></h3>
            <span className="st-chip">{r.category}</span>
            <dl><dt>Interesting</dt><dd>{r.works}</dd><dt>Adapt</dt><dd>{r.learn}</dd><dt>Don't copy</dt><dd>{r.avoid}</dd><dt>Accessibility</dt><dd>{r.a11y}</dd></dl>
          </article>
        ))}
      </div>
      <h3>Design language extracted (for the recommended direction)</h3>
      <section className="st-panel"><ul>
        <li><strong>Personality:</strong> honest, calm, exact, warm, quietly South African.</li>
        <li><strong>Typography:</strong> a legible sans for all reading (16px+, 1.6 line height); an editorial serif only for page titles and the hero number; tabular figures everywhere.</li>
        <li><strong>Colour:</strong> paper neutrals, one bottle green for action and "left over", one ochre for growth; red only for negatives and always with a sign/word.</li>
        <li><strong>Layout:</strong> one hero number per screen; ruled rows instead of boxes inside boxes; ~70-character lines.</li>
        <li><strong>Components:</strong> 44px controls, labels above fields, errors that keep your input.</li>
        <li><strong>Motion:</strong> functional only; respects reduced motion.</li>
        <li><strong>Avoid:</strong> gradients, glows, caps labels, italics, text over images, purple.</li>
        <li><strong>Personalise:</strong> text size, spacing, reading font and a softer background as optional settings.</li>
      </ul></section>
    </>
  )
}

function A11y() {
  const all = [CURRENT, ...CONCEPTS]
  return (
    <>
      <h2>Contrast check (WCAG 2.2 AA)</h2>
      <p className="st-lead">Calculated live from each palette. Text needs 4.5:1; UI parts (input borders, button vs page, chart marks) need 3:1. Large headings only need 3:1, so passing at 4.5 is a margin. Hover any cell for the colours.</p>
      <div style={{ overflowX: 'auto' }}>
        <table className="st-table">
          <thead><tr><th>Concept</th><th>Theme</th>{checks(CURRENT.light).map((c) => <th key={c.k}>{c.k} <span style={{ fontWeight: 400 }}>(≥{c.min})</span></th>)}</tr></thead>
          <tbody>{all.flatMap((c) => (['light', 'dark'] as const).map((t) => (
            <tr key={c.id + t}><td>{c.name}</td><td>{t}</td>{checks(c[t]).map((x) => <td key={x.k} title={`${x.a} on ${x.b}`} className={x.r >= x.min ? 'st-ok' : 'st-bad'}>{x.r.toFixed(2)}{x.r >= x.min ? '' : ' ✗'}</td>)}</tr>
          )))}</tbody>
        </table>
      </div>
      <h3>Other checks built into every concept preview</h3>
      <ul className="st-lead">
        <li>Controls are 44px tall; focus is a 3px outline in the link colour with 2px offset.</li>
        <li>Navigation marks the current page with a bar and bold text, not colour alone; positive/negative amounts carry + / − and words.</li>
        <li>Errors show an icon, plain instruction and keep what was typed; labels sit above fields; dialog has a heading.</li>
        <li>Layouts reflow by container width (try the mobile frame at 24px text, 0.12em letter spacing and 2× paragraph spacing).</li>
        <li>Not tested here: screen readers end to end, real users with dyslexia. Those need doing before claiming compliance.</li>
      </ul>
    </>
  )
}

function Recommend() {
  const c = CONCEPTS[0]!
  return (
    <>
      <h2>Recommendation: 1 · Ruled Ledger</h2>
      <div className="st-grid">
        <section className="st-panel"><h3 style={{ marginTop: 0 }}>Why it fits</h3><p>Ledgerline is literally a ledger line: income and commitments written once, projected forward, a line drawn under what's left. Ruled rows, a double rule under the total and an editorial headline number turn the product's name into its identity, instead of the default shadcn card grid.</p></section>
        <section className="st-panel"><h3 style={{ marginTop: 0 }}>Research behind it</h3><p>Financial Times (paper as identity), Monarch (calm serif on warm paper, which shows it works for money, but we keep green and avoid their orange), PocketSmith (the projection is the hero), GOV.UK and Monzo (bigger body text), Atkinson Hyperlegible (distinct 0/O and 1/l/I in figures).</p></section>
        <section className="st-panel"><h3 style={{ marginTop: 0 }}>Better experience</h3><ul><li>One clear hero number, less box-in-box noise.</li><li>Body text 16px instead of 13–14px; no caps labels.</li><li>44px controls; errors that keep input.</li><li>Percentages paired with words.</li></ul></section>
        <section className="st-panel"><h3 style={{ marginTop: 0 }}>Why more distinctive</h3><p>No researched competitor uses ruled-ledger styling. Typography moves from Geist (the default of countless generated apps) to a serif + hyperlegible sans pairing. It keeps bottle green, so the installed icon and existing users' recognition carry over.</p></section>
        <section className="st-panel"><h3 style={{ marginTop: 0 }}>Readability and choice</h3><p>Body in Atkinson Hyperlegible Next, left-aligned, ~70 characters, 1.6 line height; the serif is only for large text. Optional preferences (text size, spacing, reading font, softer background, reduced motion) would sit in Settings, off by default, and work with light, dark and system themes.</p></section>
        <section className="st-panel"><h3 style={{ marginTop: 0 }}>Trade-offs</h3><ul><li>Adds two bundled fonts (~60–90 KB woff2) in place of Geist.</li><li>Close to Monarch's mood (warm paper + serif) — differentiated by green, rules and a sans body.</li><li>Serif headings must stay large; rules need tuning so it doesn't feel like a spreadsheet.</li><li>Runner-up: <strong>Clear Water</strong> if maximum readability matters more than identity; <strong>Fynbos</strong> if you want a bolder South African voice.</li></ul></section>
      </div>
      <h3>Full concept</h3>
      <section className="st-panel"><ConceptDetail c={c} /></section>
    </>
  )
}

// Concept fonts: dev-only Google Fonts stylesheet (the production app never loads these).
const link = document.createElement('link')
link.rel = 'stylesheet'
link.href = FONT_URL
document.head.appendChild(link)

createRoot(document.getElementById('studio')!).render(<StrictMode><App /></StrictMode>)
