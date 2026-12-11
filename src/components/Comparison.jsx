import { summarize } from '../lib/compare'
import { STATUS } from '../lib/status'


export default function Comparison({ results, policy, patient, reviewDate, saveNote }) {
  const s = summarize(results)
  return (
    <div className="doc">
      <div className="eyebrow">Comparison · reviewed as of {reviewDate}</div>
      <h2>{patient.name} vs. {policy.drug}</h2>
      <div className={`verdict ${s.notMet ? 'not' : s.missing ? 'miss' : 'met'}`}>
        <b>{s.verdict}</b>
        <span>{s.met}/{s.total} met · {s.notMet} not met · {s.missing} missing evidence</span>
      </div>
      <div className="results">
        {results.map((r) => (
          <div key={r.id} className={`result ${STATUS[r.status].cls}`}>
            <div className="r-head">
              <span className="r-id">{r.id}</span>
              <b>{r.title}</b>
              <span className={`badge ${STATUS[r.status].cls}`}>{STATUS[r.status].label}</span>
            </div>
            <div className="small muted">{r.text}</div>
            <div className="r-expl">{r.explanation}</div>
            {r.evidence.length > 0 && <div className="small evidence">Evidence: {r.evidence.join(' · ')}</div>}
          </div>
        ))}
      </div>
      <p className="tiny muted">Rule-based check on fictional data. Not medical or coverage advice.{saveNote ? ` · ${saveNote}` : ''}</p>
    </div>
  )
}
