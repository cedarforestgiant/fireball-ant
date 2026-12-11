import { useState } from 'react'
import { supabase, DEMO_MODE } from '../lib/supabase'

export default function Login({ onDemoLogin }) {
  const [email, setEmail] = useState('demo@fireball.test')
  const [password, setPassword] = useState('')
  const [mode, setMode] = useState('signin')
  const [msg, setMsg] = useState(null)
  const [busy, setBusy] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    setMsg(null)
    if (DEMO_MODE) return onDemoLogin(email)
    setBusy(true)
    const fn = mode === 'signin' ? supabase.auth.signInWithPassword : supabase.auth.signUp
    const { data, error } = await fn.call(supabase.auth, { email, password })
    setBusy(false)
    if (error) setMsg({ type: 'error', text: error.message })
    else if (mode === 'signup' && !data.session) setMsg({ type: 'info', text: 'Check your email to confirm, then sign in.' })
  }

  return (
    <div className="login-wrap">
      <form className="login card" onSubmit={submit}>
        <div className="brand big">🔥 Fireball</div>
        <p className="muted">Check a patient record against prior authorization criteria in seconds.</p>
        <label>Email<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></label>
        <label>Password<input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required={!DEMO_MODE} minLength={DEMO_MODE ? 0 : 6} placeholder={DEMO_MODE ? 'Any value (demo mode)' : ''} /></label>
        <button className="btn primary" disabled={busy}>{busy ? 'Please wait…' : mode === 'signin' ? 'Sign in' : 'Create account'}</button>
        {!DEMO_MODE && (
          <button type="button" className="link" onClick={() => setMode(mode === 'signin' ? 'signup' : 'signin')}>
            {mode === 'signin' ? 'No account? Create one' : 'Have an account? Sign in'}
          </button>
        )}
        {msg && <div className={`notice ${msg.type}`}>{msg.text}</div>}
        {DEMO_MODE && <div className="notice info">Demo mode: Supabase env vars not set, so login is simulated and data is bundled.</div>}
        <p className="tiny muted">All patient data in this demo is fictional.</p>
      </form>
    </div>
  )
}
