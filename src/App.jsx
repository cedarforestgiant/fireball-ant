import { useEffect, useState } from 'react'
import { supabase, DEMO_MODE } from './lib/supabase'
import Login from './components/Login'
import Workspace from './components/Workspace'

export default function App() {
  const [session, setSession] = useState(null)
  const [ready, setReady] = useState(DEMO_MODE)

  useEffect(() => {
    if (DEMO_MODE) return
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setReady(true)
    })
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => sub.subscription.unsubscribe()
  }, [])

  const signOut = async () => {
    if (DEMO_MODE) setSession(null)
    else await supabase.auth.signOut()
  }

  if (!ready) return <div className="center muted">Loading…</div>
  if (!session) return <Login onDemoLogin={(email) => setSession({ user: { email, id: 'demo' } })} />
  return <Workspace user={session.user} onSignOut={signOut} />
}
