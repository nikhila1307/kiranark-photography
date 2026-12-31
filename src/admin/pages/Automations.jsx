import { useEffect, useState } from 'react'
import {
  LoaderCircle,
  Save,
  Workflow,
  RefreshCw,
} from 'lucide-react'

import {
  defaultAutomations,
  getAutomationSettings,
  saveAutomationSettings,
} from '../services/studioSettingsService'
import { backfillMissingBookingLinks } from '../services/bookingService'

export default function Automations() {
  const [form, setForm] = useState(defaultAutomations)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [backfilling, setBackfilling] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true

    getAutomationSettings({ force: true })
      .then((settings) => {
        if (active) setForm(settings)
      })
      .catch((err) => {
        if (active) {
          setError(err.message || 'Unable to load automations.')
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  function updateField(name, value) {
    setForm((previous) => ({ ...previous, [name]: value }))
  }

  async function handleSave(event) {
    event.preventDefault()
    setSaving(true)
    setError('')
    setMessage('')

    try {
      const saved = await saveAutomationSettings(form)
      setForm(saved)
      setMessage('Automation settings saved.')
    } catch (err) {
      setError(err.message || 'Unable to save automations.')
    } finally {
      setSaving(false)
    }
  }

  async function handleBackfill() {
    setBackfilling(true)
    setError('')
    setMessage('')

    try {
      const result = await backfillMissingBookingLinks(20)
      setMessage(
        `Checked ${result.checked} bookings and updated ${result.updated} missing links.`,
      )
    } catch (err) {
      setError(err.message || 'Unable to backfill booking links.')
    } finally {
      setBackfilling(false)
    }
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
        <h1 className="mt-2 font-serif text-3xl">Automations</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-[#77766F]">
          These rules run in the studio app when records are created.
        </p>
      </div>

      <form
        onSubmit={handleSave}
        className="space-y-5 border border-[#E4E0D7] bg-white p-5 sm:p-7"
      >
        <label className="flex items-start justify-between gap-4 border-b border-[#F0ECE5] pb-4">
          <span>
            <span className="block text-sm font-medium">
              Create a project when a booking is saved
            </span>
            <span className="mt-1 block text-xs text-[#77766F]">
              Links production work to the booking automatically.
            </span>
          </span>
          <input
            type="checkbox"
            checked={form.autoCreateProject}
            onChange={(event) =>
              updateField('autoCreateProject', event.target.checked)
            }
          />
        </label>

        <label className="flex items-start justify-between gap-4 border-b border-[#F0ECE5] pb-4">
          <span>
            <span className="block text-sm font-medium">
              Create a draft contract when a booking is saved
            </span>
            <span className="mt-1 block text-xs text-[#77766F]">
              One contract per booking, ready for review.
            </span>
          </span>
          <input
            type="checkbox"
            checked={form.autoCreateContract}
            onChange={(event) =>
              updateField('autoCreateContract', event.target.checked)
            }
          />
        </label>

        <label className="flex items-start justify-between gap-4 border-b border-[#F0ECE5] pb-4">
          <span>
            <span className="block text-sm font-medium">
              Accept enquiries from the public website
            </span>
            <span className="mt-1 block text-xs text-[#77766F]">
              Website enquiries are validated and rate-limited securely on submission.
            </span>
          </span>
          <input
            type="checkbox"
            checked={form.publicEnquiryEnabled}
            onChange={(event) =>
              updateField('publicEnquiryEnabled', event.target.checked)
            }
          />
        </label>

        <label className="block text-xs text-[#77766F]">
          Default follow-up days for new enquiries
          <input
            type="number"
            min="0"
            max="30"
            value={form.defaultFollowUpDays}
            onChange={(event) =>
              updateField('defaultFollowUpDays', Number(event.target.value))
            }
            className="mt-2 w-full border border-[#DED9CF] bg-white px-4 py-3 text-sm outline-none focus:border-[#A58B69]"
          />
        </label>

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

        <div className="flex flex-col gap-3 sm:flex-row">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center justify-center gap-2 bg-[#171A18] px-5 py-3 text-sm text-[#F3F0E8] disabled:opacity-60"
          >
            {saving ? <LoaderCircle size={16} className="animate-spin" /> : <Save size={16} />}
            Save automations
          </button>

          <button
            type="button"
            onClick={handleBackfill}
            disabled={backfilling}
            className="inline-flex items-center justify-center gap-2 border border-[#DED9CF] px-5 py-3 text-sm disabled:opacity-60"
          >
            {backfilling ? (
              <LoaderCircle size={16} className="animate-spin" />
            ) : (
              <RefreshCw size={16} />
            )}
            Link existing bookings
          </button>
        </div>
      </form>

      <div className="flex items-start gap-3 border border-[#E4E0D7] bg-white p-5 text-sm leading-6 text-[#77766F]">
        <Workflow className="mt-1 text-[#A58B69]" size={18} />
        <p>
          Backfill checks up to 20 bookings at a time. Run it again if you
          have more unlinked bookings.
        </p>
      </div>
    </div>
  )
}
