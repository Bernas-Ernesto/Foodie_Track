import { useState } from 'react'
import { Camera, UserRound, X } from 'lucide-react'
import { supabase } from './supabase.js'

export function ProfileModal({ user, onClose, onSaved }) {
  const metadata = user.user_metadata || {}
  const [name, setName] = useState(metadata.full_name || metadata.name || '')
  const [email, setEmail] = useState(user.email || '')
  const [role, setRole] = useState(metadata.role || '')
  const [avatar, setAvatar] = useState(metadata.avatar_url || '')
  const [image, setImage] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const chooseImage = event => {
    const file = event.target.files?.[0]
    if (!file) return
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024) {
      setError('Choose a JPG, PNG, or WebP image under 5 MB.')
      event.target.value = ''
      return
    }
    setError('')
    setImage(file)
    setAvatar(URL.createObjectURL(file))
  }

  const save = async event => {
    event.preventDefault()
    setBusy(true); setError(''); setMessage('')
    let uploadedPath
    try {
      let avatarUrl = metadata.avatar_url || ''
      if (image) {
        const extension = image.type === 'image/jpeg' ? 'jpg' : image.type.split('/')[1]
        uploadedPath = `${user.id}/${crypto.randomUUID()}.${extension}`
        const { error: uploadError } = await supabase.storage.from('avatars').upload(uploadedPath, image, { contentType: image.type, cacheControl: '3600' })
        if (uploadError) throw uploadError
        avatarUrl = supabase.storage.from('avatars').getPublicUrl(uploadedPath).data.publicUrl
      }
      const emailChanged = email.trim().toLowerCase() !== user.email?.toLowerCase()
      const { data, error: updateError } = await supabase.auth.updateUser({
        ...(emailChanged ? { email: email.trim() } : {}),
        data: { ...metadata, full_name: name.trim(), role: role.trim(), avatar_url: avatarUrl }
      })
      if (updateError) throw updateError
      onSaved(data.user)
      if (emailChanged) setMessage('Check your new email and confirm the change. Your other profile details were saved.')
      else onClose()
    } catch (saveError) {
      if (uploadedPath) await supabase.storage.from('avatars').remove([uploadedPath])
      setError(saveError.message || 'Could not save your profile.')
    } finally { setBusy(false) }
  }

  return <div className="modal-backdrop" onMouseDown={event => event.target === event.currentTarget && onClose()}><form className="order-modal profile-modal" onSubmit={save}>
    <div className="modal-head"><div><span className="eyebrow">ACCOUNT</span><h2>Edit profile</h2><p>Your profile details are saved to your account.</p></div><button type="button" className="icon-btn" onClick={onClose} aria-label="Close"><X size={19}/></button></div>
    <label className="avatar-picker" title="Choose profile picture">{avatar ? <img src={avatar} alt="Profile preview"/> : <UserRound size={35}/>}<span><Camera size={16}/> Change picture</span><input type="file" accept="image/jpeg,image/png,image/webp" onChange={chooseImage}/></label>
    <label className="field-label">Name<input required maxLength="80" value={name} onChange={event => setName(event.target.value)} placeholder="Your name"/></label>
    <label className="field-label">Email<input required type="email" autoComplete="email" value={email} onChange={event => setEmail(event.target.value)}/></label>
    <label className="field-label">Role<input maxLength="60" value={role} onChange={event => setRole(event.target.value)} placeholder="e.g. Owner, Manager, Staff"/></label>
    {error && <p className="form-error" role="alert">{error}</p>}{message && <p className="auth-message" role="status">{message}</p>}
    <button className="primary-btn modal-submit" disabled={busy}>{busy ? 'Saving…' : 'Save profile'}</button>
  </form></div>
}
