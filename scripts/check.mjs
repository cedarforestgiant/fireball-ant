import { evaluate, summarize } from '../src/lib/compare.js'
import { DEMO_PATIENT, DEMO_POLICY, REVIEW_DATE } from '../src/data/demoData.js'
const r = evaluate(DEMO_POLICY, DEMO_PATIENT, REVIEW_DATE)
for (const x of r) console.log(x.id, x.status.padEnd(8), x.explanation)
console.log(summarize(r))
const expected = { C1:'MET',C2:'MET',C3:'MET',C4:'MET',C5:'NOT_MET',C6:'MISSING',C7:'MET',C8:'MISSING' }
const bad = r.filter(x => expected[x.id] !== x.status)
if (bad.length) { console.error('FAIL', bad.map(b=>b.id)); process.exit(1) } else console.log('OK: all expected results')
