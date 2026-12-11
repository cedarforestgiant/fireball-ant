// Deterministic, rule-based comparison. No AI, no randomness.
// Each rule returns { status: 'MET' | 'NOT_MET' | 'MISSING', explanation, evidence[] }.
//   MET      = record contains evidence that satisfies the criterion
//   NOT_MET  = record contains relevant evidence, but it does not satisfy the criterion
//   MISSING  = record has no usable evidence either way

const MONTH_MS = 1000 * 60 * 60 * 24 * 30.4375

const d = (s) => new Date(s + 'T00:00:00Z')
const monthsBetween = (a, b) => (d(b) - d(a)) / MONTH_MS
const fmt = (s) => d(s).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' })

function ageOn(dob, onDate) {
  const b = d(dob), t = d(onDate)
  let age = t.getUTCFullYear() - b.getUTCFullYear()
  const m = t.getUTCMonth() - b.getUTCMonth()
  if (m < 0 || (m === 0 && t.getUTCDate() < b.getUTCDate())) age--
  return age
}

const RULES = {
  condition_code_prefix({ prefix }, p) {
    const hit = (p.conditions || []).find((c) => c.code?.startsWith(prefix) && c.status === 'active')
    if (hit) return { status: 'MET', explanation: `Active diagnosis ${hit.code} (${hit.label}) documented since ${fmt(hit.onset)}.`, evidence: [`Problem list: ${hit.code}`] }
    if ((p.conditions || []).length) return { status: 'NOT_MET', explanation: `Problem list has ${p.conditions.length} diagnoses, none matching ${prefix}x.`, evidence: p.conditions.map((c) => `Problem list: ${c.code}`) }
    return { status: 'MISSING', explanation: 'No problem list in the record.', evidence: [] }
  },

  min_age({ years }, p, today) {
    if (!p.dob) return { status: 'MISSING', explanation: 'Date of birth is not in the record.', evidence: [] }
    const age = ageOn(p.dob, today)
    return age >= years
      ? { status: 'MET', explanation: `Patient is ${age} years old (DOB ${fmt(p.dob)}).`, evidence: ['Demographics: DOB'] }
      : { status: 'NOT_MET', explanation: `Patient is ${age}, below the minimum age of ${years}.`, evidence: ['Demographics: DOB'] }
  },

  lab_threshold({ test, min, max, withinMonths }, p, today) {
    const all = (p.labs || []).filter((l) => l.test === test)
    const recent = all.filter((l) => monthsBetween(l.date, today) <= withinMonths).sort((a, b) => b.date.localeCompare(a.date))
    if (!recent.length) {
      return { status: 'MISSING', explanation: all.length ? `${test} on file is older than ${withinMonths} months (latest ${fmt(all[0].date)}).` : `No ${test} result in the record.`, evidence: [] }
    }
    const ok = (l) => (min == null || l.value >= min) && (max == null || l.value <= max)
    const pass = recent.find(ok)
    const target = min != null ? `≥ ${min}` : `< ${Math.ceil(max)}`
    if (pass) return { status: 'MET', explanation: `${test} was ${pass.value} ${pass.unit} on ${fmt(pass.date)}, meeting the ${target} threshold.`, evidence: [`Lab: ${test} ${fmt(pass.date)}`] }
    const l = recent[0]
    return { status: 'NOT_MET', explanation: `Most recent ${test} was ${l.value} ${l.unit} on ${fmt(l.date)}; required ${target}.`, evidence: [`Lab: ${test} ${fmt(l.date)}`] }
  },

  med_duration({ class: cls, dose, minMonths }, p, today) {
    const meds = (p.medications || []).filter((m) => m.class === cls && (!dose || m.dose === dose))
    if (!meds.length) return { status: 'MISSING', explanation: `No ${dose ? dose + '-dose ' : ''}${cls} therapy found in the medication list.`, evidence: [] }
    const best = meds.map((m) => ({ m, months: monthsBetween(m.start, m.end || today) })).sort((a, b) => b.months - a.months)[0]
    const n = Math.floor(best.months)
    return best.months >= minMonths
      ? { status: 'MET', explanation: `${best.m.name} since ${fmt(best.m.start)} (${n} months${best.m.end ? '' : ', ongoing'}).`, evidence: [`Medication: ${best.m.name}`] }
      : { status: 'NOT_MET', explanation: `${best.m.name} for only ${n} month(s); ${minMonths} required.`, evidence: [`Medication: ${best.m.name}`] }
  },

  event_count({ flag, min, withinMonths }, p, today) {
    const enc = p.encounters || []
    if (!enc.length) return { status: 'MISSING', explanation: 'No encounters in the record.', evidence: [] }
    const hits = enc.filter((e) => e[flag] && monthsBetween(e.date, today) <= withinMonths)
    const ev = hits.map((e) => `Encounter: ${e.type} ${fmt(e.date)}`)
    return hits.length >= min
      ? { status: 'MET', explanation: `${hits.length} qualifying events in the past ${withinMonths} months.`, evidence: ev }
      : { status: 'NOT_MET', explanation: `Found ${hits.length} qualifying event(s) in the past ${withinMonths} months${hits.length ? ` (${hits.map((e) => fmt(e.date)).join(', ')})` : ''}; ${min} required.`, evidence: ev }
  },

  specialist_encounter({ specialties }, p) {
    const hit = (p.encounters || []).find((e) => specialties.includes(e.specialty))
    if (hit) return { status: 'MET', explanation: `Seen by ${hit.provider} (${hit.specialty}) on ${fmt(hit.date)}.`, evidence: [`Encounter: ${hit.type} ${fmt(hit.date)}`] }
    const seen = [...new Set((p.encounters || []).map((e) => e.specialty))]
    return { status: 'MISSING', explanation: `No ${specialties.join(' or ')} note found. Record only has ${seen.join(', ') || 'no'} encounters. Add a specialist consult note or referral.`, evidence: [] }
  },

  field_present({ field }, p) {
    return p[field]
      ? { status: 'MET', explanation: `${field.replace('_', ' ')} documented: ${p[field]}.`, evidence: [`Record: ${field}`] }
      : { status: 'MISSING', explanation: `No ${field.replace('_', ' ')} documented in the record.`, evidence: [] }
  },
}

export function evaluate(policy, patient, today) {
  return policy.criteria.map((c) => {
    const fn = RULES[c.rule?.type]
    const r = fn ? fn(c.rule, patient, today) : { status: 'MISSING', explanation: `Unknown rule type "${c.rule?.type}".`, evidence: [] }
    return { ...c, ...r }
  })
}

export function summarize(results) {
  const count = (s) => results.filter((r) => r.status === s).length
  const met = count('MET'), notMet = count('NOT_MET'), missing = count('MISSING')
  const verdict = notMet ? 'Likely denial as submitted' : missing ? 'Incomplete: add missing evidence' : 'Ready to submit'
  return { met, notMet, missing, total: results.length, verdict }
}
