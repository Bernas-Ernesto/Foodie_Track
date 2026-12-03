import { useState } from 'react'
import { ArrowUpRight } from 'lucide-react'

export function Auth({ supabase }) {
  const [creating, setCreating] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async event => {
    event.preventDefault()
    setBusy(true); setError(''); setMessage('')
    const { data, error } = creating
      ? await supabase.auth.signUp({ email, password })
      : await supabase.auth.signInWithPassword({ email, password })
    setBusy(false)
    if (error) setError(error.message)
    else if (creating && !data.session) setMessage('Check your email to confirm your account, then sign in.')
  }

  return <main className="auth-page"><form className="auth-card" onSubmit={submit}>
    <span className="eyebrow">FOODIETRACK V.1</span><h1>{creating ? 'Create your account' : 'Sign in to FoodieTrack'}</h1>
    <p>Your menu, orders, and shifts will be saved to your Supabase database.</p>
    <label className="field-label">Email<input required type="email" autoComplete="email" value={email} onChange={event => setEmail(event.target.value)}/></label>
    <label className="field-label">Password<input required type="password" minLength="8" autoComplete={creating ? 'new-password' : 'current-password'} value={password} onChange={event => setPassword(event.target.value)}/></label>
    {error && <p className="form-error" role="alert">{error}</p>}{message && <p className="auth-message" role="status">{message}</p>}
    <button className="primary-btn modal-submit" disabled={busy}>{busy ? 'Please wait…' : creating ? 'Create account' : 'Sign in'} <ArrowUpRight size={15}/></button>
    <button type="button" className="auth-switch" onClick={() => { setCreating(value => !value); setError(''); setMessage('') }}>{creating ? 'Already have an account? Sign in' : 'New to FoodieTrack? Create an account'}</button>
  </form></main>
}

export function SupabaseSetup() {
  return <main className="auth-page"><section className="auth-card"><span className="eyebrow">DATABASE SETUP</span><h1>Connect Supabase</h1><p>Add your Supabase project URL and publishable key to Vercel’s environment variables, then redeploy.</p><code>VITE_SUPABASE_URL</code><code>VITE_SUPABASE_PUBLISHABLE_KEY</code><p>For local development, put these values in a <code>.env.local</code> file.</p></section></main>
}
