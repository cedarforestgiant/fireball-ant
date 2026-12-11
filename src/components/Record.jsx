const age = (dob) => Math.floor((new Date('2026-12-01') - new Date(dob)) / 3.15576e10)

export function RecordCard({ patient: p, onOpen }) {
  return (
    <div className="record-card card">
      <div className="rc-head">
        <div className="avatar">{p.name.split(' ').map((s) => s[0]).join('')}</div>
        <div>
          <b>{p.name}</b> <span className="tag">FICTIONAL</span>
          <div className="muted small">{age(p.dob)}{p.sex} · MRN {p.mrn} · {p.insurer}</div>
        </div>
      </div>
      <ul className="rc-list small">
        <li><b>Dx:</b> {p.conditions.map((c) => `${c.label} (${c.code})`).join('; ')}</li>
        <li><b>Meds:</b> {p.medications.filter((m) => !m.end).map((m) => m.name).join('; ')}</li>
        <li><b>Recent labs:</b> {p.labs.slice(0, 2).map((l) => `${l.test} ${l.value} ${l.unit}`).join('; ')}</li>
      </ul>
      <button className="link" onClick={onOpen}>View full record →</button>
    </div>
  )
}

export function RecordPanel({ patient: p }) {
  return (
    <div className="doc">
      <h2>{p.name} <span className="tag">FICTIONAL</span></h2>
      <p className="muted">DOB {p.dob} · {p.sex} · MRN {p.mrn} · {p.insurer} · Smoking status: {p.smoking_status || <i>not documented</i>}</p>
      <h3>Problem list</h3>
      <table><tbody>{p.conditions.map((c) => <tr key={c.code}><td className="mono">{c.code}</td><td>{c.label}</td><td className="muted">since {c.onset}</td></tr>)}</tbody></table>
      <h3>Medications</h3>
      <table><tbody>{p.medications.map((m) => <tr key={m.name}><td>{m.name}</td><td className="muted">{m.class}</td><td className="muted">{m.start} → {m.end || 'current'}</td></tr>)}</tbody></table>
      <h3>Labs</h3>
      <table><tbody>{p.labs.map((l, i) => <tr key={i}><td>{l.test}</td><td><b>{l.value}</b> {l.unit}</td><td className="muted">{l.date}</td></tr>)}</tbody></table>
      <h3>Encounters</h3>
      {p.encounters.map((e) => (
        <div key={e.date} className="encounter">
          <div><b>{e.date}</b> · {e.type} · {e.provider} ({e.specialty})</div>
          <div className="small">{e.note}</div>
        </div>
      ))}
    </div>
  )
}
