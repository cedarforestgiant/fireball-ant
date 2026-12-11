export default function CriteriaArtifact({ policy }) {
  return (
    <div className="doc">
      <div className="eyebrow">Prior authorization criteria · {policy.payer}</div>
      <h2>{policy.drug} <span className="tag">FICTIONAL</span></h2>
      <p className="muted">{policy.drug_note} · Est. cost {policy.est_cost}</p>
      <p>Approval requires <b>all</b> of the following:</p>
      <ol className="criteria">
        {policy.criteria.map((c) => (
          <li key={c.id}><b>{c.id}. {c.title}.</b> {c.text}</li>
        ))}
      </ol>
    </div>
  )
}
