import { useEffect, useRef, useState } from 'react'
import { supabase, DEMO_MODE } from '../lib/supabase'
import { DEMO_PATIENT, DEMO_POLICY, REVIEW_DATE } from '../data/demoData'
import { evaluate, summarize } from '../lib/compare'
import { RecordCard, RecordPanel } from './Record'
import CriteriaArtifact from './CriteriaArtifact'
import Comparison from './Comparison'
import { STATUS } from '../lib/status'

async function loadData() {
  if (DEMO_MODE) return { patient: DEMO_PATIENT, policy: DEMO_POLICY, source: 'bundled' }
  const [p, q] = await Promise.all([
    supabase.from('patients').select('record').eq('id', DEMO_PATIENT.id).maybeSingle(),
    supabase.from('pa_policies').select('policy').eq('id', DEMO_POLICY.id).maybeSingle(),
  ])
  if (p.error || q.error || !p.data || !q.data) {
    console.warn('Supabase load failed, using bundled data', p.error || q.error)
    return { patient: DEMO_PATIENT, policy: DEMO_POLICY, source: 'bundled (Supabase tables not found: run supabase/setup.sql)' }
  }
  return { patient: p.data.record, policy: q.data.policy, source: 'Supabase' }
}

export default function Workspace({ user, onSignOut }) {
  const [data, setData] = useState(null)
  const [messages, setMessages] = useState([])
  const [pane, setPane] = useState(null) // 'record' | 'criteria' | 'comparison'
  const [results, setResults] = useState(null)
  const [saveNote, setSaveNote] = useState(null)
  const [input, setInput] = useState('')
  const endRef = useRef(null)

  useEffect(() => {
    loadData().then((d) => {
      setData(d)
      setMessages([
        { from: 'bot', text: `Hi ${user.email}. I've loaded the demo patient's chart for a prior authorization check.` },
        { from: 'bot', kind: 'record' },
        { from: 'bot', text: `The provider is requesting ${d.policy.drug}. Here are the payer's prior authorization criteria:` },
        { from: 'bot', kind: 'criteria' },
        { from: 'bot', text: 'Ask me to compare the record against the criteria when you are ready.', actions: true },
      ])
    })
  }, [user.email])

  useEffect(() => {
    // Braces matter: newer Chrome returns a Promise from scrollIntoView, which React would treat as a cleanup fn.
    endRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const runComparison = async () => {
    const r = evaluate(data.policy, data.patient, REVIEW_DATE)
    const s = summarize(r)
    setResults(r)
    setPane('comparison')
    setMessages((m) => [...m, { from: 'bot', kind: 'summary', summary: s }])
    if (!DEMO_MODE) {
      const { error } = await supabase.from('comparison_runs').insert({ patient_id: data.patient.id, policy_id: data.policy.id, summary: s, results: r })
      setSaveNote(error ? `Not saved: ${error.message}` : 'Saved to Supabase')
    }
  }

  const reply = (text) => setMessages((m) => [...m, { from: 'bot', text }])

  const handle = (raw) => {
    const t = raw.trim()
    if (!t) return
    setMessages((m) => [...m, { from: 'user', text: t }])
    setInput('')
    const q = t.toLowerCase()
    const cid = q.match(/\bc(\d)\b/)
    setTimeout(() => {
      if (cid && results) {
        const r = results.find((x) => x.id === `C${cid[1]}`)
        if (r) return reply(`${r.id} ${r.title}: ${STATUS[r.status].label}. ${r.explanation}`)
      }
      if (/compar|check|run|eligib|qualif|approv/.test(q)) return runComparison()
      if (/record|chart|patient|history/.test(q)) { setPane('record'); return reply('Opened the full record on the right.') }
      if (/criteria|policy|requirement|rule/.test(q)) { setPane('criteria'); return reply('Opened the criteria on the right.') }
      if (/missing|fix|next|what.*need/.test(q) && results) {
        const gaps = results.filter((r) => r.status !== 'MET')
        return reply(gaps.length ? `To strengthen this request: ${gaps.map((g) => `${g.id} ${g.title} (${STATUS[g.status].label})`).join('; ')}.` : 'Nothing is missing. All criteria are met.')
      }
      reply('I can: "compare", "show record", "show criteria", "what is missing", or ask about a criterion like "C5".')
    }, 250)
  }

  if (!data) return <div className="center muted">Loading patient…</div>

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">🔥 Fireball</div>
        <div className="muted small">Fictional data only · Source: {data.source}</div>
        <div className="spacer" />
        <span className="small muted">{user.email}</span>
        <button className="btn ghost" onClick={onSignOut}>Sign out</button>
      </header>
      <main className={`layout ${pane ? 'with-pane' : ''}`}>
        <section className="chat">
          <div className="messages">
            {messages.map((m, i) => (
              <div key={i} className={`msg ${m.from}`}>
                {m.from === 'bot' && (messages[i - 1]?.from === 'bot' ? <div className="bot-avatar ghost" /> : <div className="bot-avatar">🔥</div>)}
                <div className="msg-body">
                {m.text && <div className="bubble">{m.text}</div>}
                {m.kind === 'record' && <RecordCard patient={data.patient} onOpen={() => setPane('record')} />}
                {m.kind === 'criteria' && (
                  <button className="artifact-chip" onClick={() => setPane('criteria')}>
                    <span className="chip-icon doc">PA</span>
                    <span><b>{data.policy.drug}: PA criteria</b><br /><span className="muted small">{data.policy.criteria.length} criteria · {data.policy.payer}</span></span>
                    <span className="chip-open">Open</span>
                  </button>
                )}
                {m.kind === 'summary' && (
                  <button className="artifact-chip" onClick={() => setPane('comparison')}>
                    <span className={`chip-icon ${m.summary.notMet ? 'not' : m.summary.missing ? 'miss' : 'met'}`}>{m.summary.met}/{m.summary.total}</span>
                    <span>
                      <b>Comparison: {m.summary.verdict}</b><br />
                      <span className="small"><span className="s-met">{m.summary.met} met</span> · <span className="s-not">{m.summary.notMet} not met</span> · <span className="s-miss">{m.summary.missing} missing evidence</span></span>
                    </span>
                    <span className="chip-open">Open</span>
                  </button>
                )}
                {m.actions && (
                  <div className="actions">
                    <button className="btn primary" onClick={() => handle('Compare record against criteria')}>Compare record against criteria</button>
                  </div>
                )}
                </div>
              </div>
            ))}
            <div ref={endRef} />
          </div>
          <form className="composer" onSubmit={(e) => { e.preventDefault(); handle(input) }}>
            <input value={input} onChange={(e) => setInput(e.target.value)} placeholder='Try "compare", "what is missing", or "C5"' />
            <button className="btn primary">Send</button>
          </form>
        </section>
        {pane && (
          <aside className="pane">
            <div className="pane-tabs">
              <button className={pane === 'record' ? 'on' : ''} onClick={() => setPane('record')}>Record</button>
              <button className={pane === 'criteria' ? 'on' : ''} onClick={() => setPane('criteria')}>Criteria</button>
              <button className={pane === 'comparison' ? 'on' : ''} onClick={() => (results ? setPane('comparison') : runComparison())}>Comparison</button>
              <div className="spacer" />
              <button className="close" onClick={() => setPane(null)} aria-label="Close">✕</button>
            </div>
            <div className="pane-body">
              {pane === 'record' && <RecordPanel patient={data.patient} />}
              {pane === 'criteria' && <CriteriaArtifact policy={data.policy} />}
              {pane === 'comparison' && results && <Comparison results={results} policy={data.policy} patient={data.patient} reviewDate={REVIEW_DATE} saveNote={saveNote} />}
            </div>
          </aside>
        )}
      </main>
    </div>
  )
}
