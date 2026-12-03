import { useState } from 'react'
import { ArrowUpRight, Eye, EyeOff } from 'lucide-react'
import FluxLines from './FluxLines.jsx'

export function Auth({ supabase }) {
  const [creating, setCreating] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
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

  return <main className="auth-page">
    <section className="auth-welcome"><FluxLines className="auth-flux" colors={['#378ec2', '#64b8e4', '#a7daf3']} glow={1} lineWidth={0.8} speed={0.16} scale={0.9} turbulence={0.12} shimmer={1.2} opacity={0.42} dpr={1}/><div className="auth-welcome-content"><span className="auth-kicker">FOODIETRACK</span><h1>Hello,<br/>Welcome to<br/>FoodieTrack!</h1><p>Your all-in-one workspace to manage your menu, orders, and daily shifts.</p></div></section>
    <section className="auth-panel"><form className="auth-card" onSubmit={submit}>
    <span className="auth-mobile-brand">FoodieTrack</span>
    <h2>{creating ? 'Create your account' : 'Welcome back'}</h2>
    <p>{creating ? 'Create an account to get started.' : 'Sign in to continue to your workspace.'}</p>
    <label className="field-label">Email<input required type="email" autoComplete="email" value={email} onChange={event => setEmail(event.target.value)}/></label>
    <div className="field-label"><label htmlFor="auth-password">Password</label><span className="password-wrap"><input id="auth-password" required type={showPassword ? 'text' : 'password'} minLength="8" autoComplete={creating ? 'new-password' : 'current-password'} value={password} onChange={event => setPassword(event.target.value)}/><button className="password-toggle" type="button" onClick={() => setShowPassword(value => !value)} aria-label={showPassword ? 'Hide password' : 'Show password'}>{showPassword ? <EyeOff size={17}/> : <Eye size={17}/>}</button></span></div>
    {error && <p className="form-error" role="alert">{error}</p>}{message && <p className="auth-message" role="status">{message}</p>}
    <button className="primary-btn modal-submit" disabled={busy}>{busy ? 'Please wait…' : creating ? 'Create account' : 'Sign in'} <ArrowUpRight size={15}/></button>
    <button type="button" className="auth-switch" onClick={() => { setCreating(value => !value); setError(''); setMessage('') }}>{creating ? 'Already have an account? Sign in' : 'New to FoodieTrack? Create an account'}</button>
  </form></section></main>
}

export function SupabaseSetup() {
  return <main className="auth-page auth-setup"><section className="auth-card"><span className="eyebrow">DATABASE SETUP</span><h1>Connect Supabase</h1><p>Add your Supabase project URL and publishable key to Vercel’s environment variables, then redeploy.</p><code>VITE_SUPABASE_URL</code><code>VITE_SUPABASE_PUBLISHABLE_KEY</code><p>For local development, put these values in a <code>.env.local</code> file.</p></section></main>
}
