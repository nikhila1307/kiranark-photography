import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Save,
  LoaderCircle,
  Globe,
  LogOut,
} from 'lucide-react'

import { useAdminAuth } from '../context/useAdminAuth'
import PhoneNotificationSettings from '../components/PhoneNotificationSettings'
import {
  defaultStudioProfile,
  getStudioProfile,
  saveStudioProfile,
} from '../services/studioSettingsService'

const inputClass =
  'w-full border border-[#DED9CF] bg-white px-4 py-3 text-sm text-[#171A18] outline-none focus:border-[#A58B69]'

export default function Settings() {
  const { user, logout } = useAdminAuth()
  const [form, setForm] = useState(defaultStudioProfile)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true

    getStudioProfile()
      .then((profile) => {
        if (active) setForm(profile)
      })
      .catch((err) => {
        if (active) {
          setError(err.message || 'Unable to load studio settings.')
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  function handleChange(event) {
    const { name, value } = event.target
    setForm((previous) => ({ ...previous, [name]: value }))
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setSaving(true)
    setError('')
    setMessage('')

    try {
      await saveStudioProfile(form)
      setMessage('Studio settings saved.')
    } catch (err) {
      setError(err.message || 'Unable to save studio settings.')
    } finally {
      setSaving(false)
    }
  }

  async function handleLogout() {
    await logout()
  }

  if (loading) {
    return (
      <div className="flex min-h-64 items-center justify-center">
        <LoaderCircle className="animate-spin text-[#A58B69]" />
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <p className="text-[10px] uppercase tracking-[0.22em] text-[#A58B69]">
          Business
        </p>
        <h1 className="mt-2 font-serif text-3xl text-[#171A18]">Settings</h1>
        <p className="mt-2 text-sm text-[#77766F]">
          Studio details and account access.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="space-y-5 border border-[#E4E0D7] bg-white p-5 sm:p-7"
      >
        <div className="grid gap-5 sm:grid-cols-2">
          <label className="block text-xs text-[#77766F]">
            Studio name
            <input
              name="studioName"
              value={form.studioName}
              onChange={handleChange}
              className={`${inputClass} mt-2`}
            />
          </label>

          <label className="block text-xs text-[#77766F]">
            Tagline
            <input
              name="tagline"
              value={form.tagline}
              onChange={handleChange}
              className={`${inputClass} mt-2`}
            />
          </label>

          <label className="block text-xs text-[#77766F]">
            Email
            <input
              name="email"
              type="email"
              value={form.email}
              onChange={handleChange}
              className={`${inputClass} mt-2`}
            />
          </label>

          <label className="block text-xs text-[#77766F]">
            Phone
            <input
              name="phone"
              value={form.phone}
              onChange={handleChange}
              className={`${inputClass} mt-2`}
            />
          </label>

          <label className="block text-xs text-[#77766F]">
            State
            <input
              name="state"
              value={form.state}
              onChange={handleChange}
              placeholder="e.g. Karnataka"
              className={`${inputClass} mt-2`}
            />
          </label>

          <label className="block text-xs text-[#77766F] sm:col-span-2">
            Billing address
            <textarea
              name="address"
              value={form.address}
              onChange={handleChange}
              rows={3}
              placeholder="Street, city, PIN code"
              className={`${inputClass} mt-2`}
            />
          </label>

          <label className="block text-xs text-[#77766F]">
            Location
            <input
              name="location"
              value={form.location}
              onChange={handleChange}
              className={`${inputClass} mt-2`}
            />
          </label>

          <label className="block text-xs text-[#77766F]">
            GSTIN
            <input
              name="gstin"
              value={form.gstin}
              onChange={handleChange}
              className={`${inputClass} mt-2`}
            />
          </label>
        </div>

        {error && (
          <p className="border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </p>
        )}

        {message && (
          <p className="border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
            {message}
          </p>
        )}

        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 bg-[#171A18] px-5 py-3 text-sm text-[#F3F0E8] disabled:opacity-60"
        >
          {saving ? <LoaderCircle size={16} className="animate-spin" /> : <Save size={16} />}
          Save settings
        </button>
      </form>

      <PhoneNotificationSettings />

      <section className="flex flex-col gap-3 border border-[#E4E0D7] bg-white p-5 sm:flex-row sm:items-center sm:justify-between sm:p-7">
        <div>
          <p className="text-sm font-medium">{user?.email || 'Studio admin'}</p>
          <Link
            to="/"
            className="mt-2 inline-flex items-center gap-2 text-sm text-[#A58B69]"
          >
            <Globe size={15} />
            View public website
          </Link>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className="inline-flex items-center justify-center gap-2 border border-[#DED9CF] px-4 py-3 text-sm"
        >
          <LogOut size={16} />
          Sign out
        </button>
      </section>
    </div>
  )
}
