
import { useEffect, useMemo, useState } from 'react'
import {
  Plus,
  Search,
  Star,
  MessageSquareQuote,
  Users,
  Award,
  Pencil,
  Trash2,
  X,
  Quote,
  Check,
  LoaderCircle,
  Eye,
  EyeOff,
  Sparkles,
  ImagePlus,
} from 'lucide-react'

import usePagination from '../hooks/usePagination'
import Pagination from '../components/Pagination'
import { resolveImage } from '../../public/data/fallbackMedia'
import {
  subscribeToTestimonials,
  addTestimonial,
  updateTestimonial,
  deleteTestimonial,
} from '../services/testimonialService'
import { compressTestimonialPhoto } from '../utils/testimonialPhoto'

const emptyForm = {
  clientName: '',
  designation: '',
  eventType: '',
  content: '',
  photo: '',
  rating: 5,
  featured: false,
  status: 'Active',
}

const inputClass =
  'w-full rounded-xl border border-[#dedfd8] bg-white px-4 py-3 text-sm text-[#292d28] outline-none transition focus:border-[#A58B69] focus:ring-2 focus:ring-[#A58B69]/10'

const labelClass =
  'mb-2 block text-[11px] font-semibold uppercase tracking-[0.13em] text-[#73766e]'

function formatDate(value) {
  if (!value) return 'Recently added'

  const date = value?.toDate
    ? value.toDate()
    : new Date(value)

  if (Number.isNaN(date.getTime())) return 'Recently added'

  return date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

function Stars({ rating, size = 15 }) {
  return (
    <div className="flex items-center gap-1">
      {[1, 2, 3, 4, 5].map((star) => (
        <Star
          key={star}
          size={size}
          fill={star <= rating ? '#A58B69' : 'none'}
          color={star <= rating ? '#A58B69' : '#d6d7d1'}
          strokeWidth={1.5}
        />
      ))}
    </div>
  )
}

function StatCard({ label, value, detail, icon: Icon }) {
  return (
    <div className="rounded-2xl border border-[#e8e7e0] bg-white p-5">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs text-[#85877f]">{label}</p>
          <p className="mt-2 text-2xl font-semibold text-[#292d28]">
            {value}
          </p>
          <p className="mt-1 text-xs text-[#92948c]">{detail}</p>
        </div>

        <div className="rounded-xl bg-[#A58B69]/10 p-3 text-[#A58B69]">
          <Icon size={19} strokeWidth={1.6} />
        </div>
      </div>
    </div>
  )
}

export default function Testimonials({ embedded = false }) {
  const [testimonials, setTestimonials] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('All')
  const [modalOpen, setModalOpen] = useState(false)
  const [editingItem, setEditingItem] = useState(null)
  const [form, setForm] = useState(emptyForm)
  const [saving, setSaving] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleting, setDeleting] = useState(false)
  const [toast, setToast] = useState(null)
  const [photoBusy, setPhotoBusy] = useState(false)

  useEffect(() => {
    const unsubscribe = subscribeToTestimonials(
      (items) => {
        setTestimonials(items)
        setLoading(false)
        setError('')
      },
      (err) => {
        console.error('Testimonials subscription failed:', err)
        setError('Unable to load testimonials. Please check your connection and permissions.')
        setLoading(false)
      },
    )

    return unsubscribe
  }, [])

  useEffect(() => {
    if (!toast) return

    const timeout = setTimeout(() => setToast(null), 3000)
    return () => clearTimeout(timeout)
  }, [toast])

  const stats = useMemo(() => {
    const active = testimonials.filter(
      (item) => item.status === 'Active',
    )

    const featured = testimonials.filter(
      (item) => item.featured && item.status === 'Active',
    )

    const average = active.length
      ? active.reduce((sum, item) => sum + Number(item.rating || 0), 0) /
        active.length
      : 0

    return {
      total: testimonials.length,
      active: active.length,
      featured: featured.length,
      average: average.toFixed(1),
    }
  }, [testimonials])

  const filteredTestimonials = useMemo(() => {
    const term = search.trim().toLowerCase()

    return testimonials.filter((item) => {
      const matchesSearch =
        !term ||
        [
          item.clientName,
          item.designation,
          item.eventType,
          item.content,
        ].some((value) => value?.toLowerCase().includes(term))

      const matchesFilter =
        filter === 'All' ||
        (filter === 'Featured'
          ? item.featured
          : item.status === filter)

      return matchesSearch && matchesFilter
    })
  }, [testimonials, search, filter])

  const pagination = usePagination(
    filteredTestimonials,
    `${search}|${filter}`,
  )

  function openCreate() {
    setEditingItem(null)
    setForm(emptyForm)
    setModalOpen(true)
  }

  function openEdit(item) {
    setEditingItem(item)
    setForm({
      clientName: item.clientName || '',
      designation: item.designation || '',
      eventType: item.eventType || '',
      content: item.content || '',
      photo: item.photo || '',
      rating: Number(item.rating || 5),
      featured: Boolean(item.featured),
      status: item.status || 'Active',
    })
    setModalOpen(true)
  }

  function closeModal() {
    if (saving) return
    setModalOpen(false)
    setEditingItem(null)
    setForm(emptyForm)
    setPhotoBusy(false)
  }

  function updateField(field, value) {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }))
  }

  async function handlePhotoChange(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return

    setPhotoBusy(true)

    try {
      const photo = await compressTestimonialPhoto(file)
      updateField('photo', photo)
    } catch (err) {
      setToast({
        type: 'error',
        message: err.message || 'Unable to add that photo.',
      })
    } finally {
      setPhotoBusy(false)
    }
  }

  async function handleSubmit(event) {
    event.preventDefault()

    if (!form.photo) {
      setToast({
        type: 'error',
        message: 'Please add a photo for this testimonial.',
      })
      return
    }

    setSaving(true)

    try {
      if (editingItem) {
        await updateTestimonial(editingItem.id, {
          ...form,
          requirePhoto: true,
        })
        setToast({
          type: 'success',
          message: 'Testimonial updated successfully.',
        })
      } else {
        await addTestimonial(form)
        setToast({
          type: 'success',
          message: 'Testimonial added successfully.',
        })
      }

      setModalOpen(false)
      setEditingItem(null)
      setForm(emptyForm)
    } catch (err) {
      console.error(err)
      setToast({
        type: 'error',
        message: err.message || 'Unable to save testimonial.',
      })
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return

    setDeleting(true)

    try {
      await deleteTestimonial(deleteTarget.id)
      setToast({
        type: 'success',
        message: 'Testimonial deleted successfully.',
      })
      setDeleteTarget(null)
    } catch (err) {
      console.error(err)
      setToast({
        type: 'error',
        message: err.message || 'Unable to delete testimonial.',
      })
    } finally {
      setDeleting(false)
    }
  }

  async function toggleFeatured(item) {
    try {
      await updateTestimonial(item.id, {
        ...item,
        featured: !item.featured,
      })

      setToast({
        type: 'success',
        message: item.featured
          ? 'Removed from featured testimonials.'
          : 'Added to featured testimonials.',
      })
    } catch (err) {
      console.error(err)
      setToast({
        type: 'error',
        message: err.message || 'Unable to update testimonial.',
      })
    }
  }

  async function toggleStatus(item) {
    const nextStatus =
      item.status === 'Active' ? 'Inactive' : 'Active'

    try {
      await updateTestimonial(item.id, {
        ...item,
        status: nextStatus,
      })

      setToast({
        type: 'success',
        message: `Testimonial marked ${nextStatus.toLowerCase()}.`,
      })
    } catch (err) {
      console.error(err)
      setToast({
        type: 'error',
        message: err.message || 'Unable to update status.',
      })
    }
  }

  return (
    <div
      className={
        embedded
          ? ''
          : 'min-h-screen bg-[#f7f6f2] px-4 py-6 sm:px-6 lg:px-8'
      }
    >
      <div className={embedded ? '' : 'mx-auto max-w-7xl'}>
        <div className="mb-8 flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
          <div>
            <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.25em] text-[#A58B69]">
              Business management
            </p>
            <h1 className="font-serif text-3xl text-[#292d28] sm:text-4xl">
              Testimonials
            </h1>
            <p className="mt-2 max-w-xl text-sm text-[#85877f]">
              Manage client stories and showcase the experiences behind every celebration.
            </p>
          </div>

          <button
            onClick={openCreate}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#292d28] px-5 py-3 text-sm font-medium text-white transition hover:bg-[#41463f]"
          >
            <Plus size={17} />
            Add testimonial
          </button>
        </div>

        <div className="mb-7 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Total testimonials"
            value={stats.total}
            detail="All client stories"
            icon={MessageSquareQuote}
          />
          <StatCard
            label="Active"
            value={stats.active}
            detail="Available for publishing"
            icon={Users}
          />
          <StatCard
            label="Featured"
            value={stats.featured}
            detail="Highlighted stories"
            icon={Award}
          />
          <StatCard
            label="Average rating"
            value={`${stats.average} / 5`}
            detail="From active testimonials"
            icon={Star}
          />
        </div>

        <div className="mb-6 flex flex-col gap-3 rounded-2xl border border-[#e8e7e0] bg-white p-4 sm:flex-row">
          <div className="relative flex-1">
            <Search
              size={17}
              className="absolute left-4 top-1/2 -translate-y-1/2 text-[#92948c]"
            />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search client, event or testimonial..."
              className={`${inputClass} pl-11`}
            />
          </div>

          <select
            value={filter}
            onChange={(event) => setFilter(event.target.value)}
            className={`${inputClass} sm:w-48`}
          >
            <option value="All">All testimonials</option>
            <option value="Active">Active</option>
            <option value="Inactive">Inactive</option>
            <option value="Featured">Featured</option>
          </select>
        </div>

        {error && (
          <div className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {loading ? (
          <div className="flex min-h-64 items-center justify-center">
            <LoaderCircle className="animate-spin text-[#A58B69]" size={28} />
          </div>
        ) : filteredTestimonials.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#d9d8d0] bg-white px-6 py-16 text-center">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#A58B69]/10 text-[#A58B69]">
              <Quote size={24} />
            </div>
            <h3 className="font-serif text-xl text-[#292d28]">
              {search || filter !== 'All'
                ? 'No matching testimonials'
                : 'No testimonials yet'}
            </h3>
            <p className="mx-auto mt-2 max-w-sm text-sm text-[#85877f]">
              {search || filter !== 'All'
                ? 'Try changing your search or filter.'
                : 'Add your first client story to start building your testimonial collection.'}
            </p>

            {!search && filter === 'All' && (
              <button
                onClick={openCreate}
                className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#292d28] px-5 py-3 text-sm text-white hover:bg-[#41463f]"
              >
                <Plus size={16} />
                Add your first testimonial
              </button>
            )}
          </div>
        ) : (
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {pagination.pageItems.map((item) => (
              <article
                key={item.id}
                className="group flex flex-col rounded-2xl border border-[#e8e7e0] bg-white p-6 transition hover:-translate-y-0.5 hover:shadow-lg hover:shadow-black/[0.04]"
              >
                {item.photo ? (
                  <img
                    src={resolveImage(item.photo)}
                    alt={item.clientName || 'Client photo'}
                    className="mb-5 h-40 w-full rounded-xl object-cover object-[center_38%]"
                  />
                ) : (
                  <div className="mb-5 flex h-40 items-center justify-center rounded-xl bg-[#f5f3ee] text-xs text-[#85877f]">
                    No photo added
                  </div>
                )}

                <div className="mb-5 flex items-start justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-full px-3 py-1 text-[10px] font-semibold ${
                        item.status === 'Active'
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-[#f0f0ec] text-[#777970]'
                      }`}
                    >
                      {item.status || 'Inactive'}
                    </span>

                    {item.featured && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#A58B69]/10 px-3 py-1 text-[10px] font-semibold text-[#92754f]">
                        <Sparkles size={11} />
                        Featured
                      </span>
                    )}
                  </div>

                  <button
                    onClick={() => toggleFeatured(item)}
                    title={item.featured ? 'Remove featured' : 'Feature testimonial'}
                    className={`rounded-lg p-2 transition ${
                      item.featured
                        ? 'bg-[#A58B69]/10 text-[#A58B69]'
                        : 'text-[#a4a69e] hover:bg-[#f4f1eb] hover:text-[#A58B69]'
                    }`}
                  >
                    <Star
                      size={17}
                      fill={item.featured ? '#A58B69' : 'none'}
                    />
                  </button>
                </div>

                <Stars rating={Number(item.rating || 0)} />

                <Quote
                  size={23}
                  className="mb-2 mt-5 text-[#A58B69]/40"
                />

                <p className="flex-1 whitespace-pre-wrap text-sm leading-7 text-[#555950]">
                  {item.content}
                </p>

                <div className="mt-6 border-t border-[#efeee9] pt-5">
                  <h3 className="font-serif text-lg text-[#292d28]">
                    {item.clientName}
                  </h3>

                  {item.designation && (
                    <p className="mt-1 text-xs text-[#85877f]">
                      {item.designation}
                    </p>
                  )}

                  {item.eventType && (
                    <span className="mt-3 inline-block rounded-lg bg-[#f5f3ee] px-3 py-1.5 text-[10px] font-medium uppercase tracking-wider text-[#777970]">
                      {item.eventType}
                    </span>
                  )}

                  <p className="mt-3 text-[10px] text-[#a0a198]">
                    Added {formatDate(item.createdAt)}
                  </p>
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-[#efeee9] pt-4">
                  <button
                    onClick={() => toggleStatus(item)}
                    className="inline-flex items-center gap-2 text-xs font-medium text-[#777970] transition hover:text-[#A58B69]"
                  >
                    {item.status === 'Active' ? (
                      <>
                        <EyeOff size={15} />
                        Deactivate
                      </>
                    ) : (
                      <>
                        <Eye size={15} />
                        Activate
                      </>
                    )}
                  </button>

                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => openEdit(item)}
                      title="Edit testimonial"
                      className="rounded-lg p-2 text-[#777970] transition hover:bg-[#f5f3ee] hover:text-[#A58B69]"
                    >
                      <Pencil size={16} />
                    </button>

                    <button
                      onClick={() => setDeleteTarget(item)}
                      title="Delete testimonial"
                      className="rounded-lg p-2 text-[#777970] transition hover:bg-red-50 hover:text-red-600"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}

        {!loading && filteredTestimonials.length > 0 && (
          <Pagination
            page={pagination.page}
            totalPages={pagination.totalPages}
            total={pagination.total}
            start={pagination.start}
            end={pagination.end}
            onPageChange={pagination.setPage}
            label="testimonials"
            className="mt-5"
          />
        )}
      </div>

      {modalOpen && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeModal()
          }}
        >
          <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-[#faf9f6] shadow-2xl">
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[#e8e7e0] bg-[#faf9f6] px-6 py-5">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#A58B69]">
                  Client experience
                </p>
                <h2 className="mt-1 font-serif text-2xl text-[#292d28]">
                  {editingItem ? 'Edit testimonial' : 'New testimonial'}
                </h2>
              </div>

              <button
                onClick={closeModal}
                disabled={saving}
                className="rounded-xl p-2 text-[#777970] hover:bg-[#eeede7]"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5 p-6">
              <div>
                <label className={labelClass}>Client photo *</label>
                <div className="flex flex-col gap-4 rounded-xl border border-[#dedfd8] bg-white p-4 sm:flex-row sm:items-center">
                  {form.photo ? (
                    <img
                      src={resolveImage(form.photo)}
                      alt="Testimonial photo preview"
                      className="h-24 w-24 rounded-xl object-cover object-[center_38%]"
                    />
                  ) : (
                    <div className="flex h-24 w-24 items-center justify-center rounded-xl bg-[#f5f3ee] text-[#A58B69]">
                      <ImagePlus size={22} />
                    </div>
                  )}

                  <div className="flex-1">
                    <p className="text-sm text-[#555950]">
                      Add one clear photo. It appears on the testimonial card on the website.
                    </p>
                    <label className="mt-3 inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#292d28] px-4 py-2.5 text-xs font-medium text-white">
                      {photoBusy ? (
                        <LoaderCircle size={14} className="animate-spin" />
                      ) : (
                        <ImagePlus size={14} />
                      )}
                      {photoBusy ? 'Preparing photo...' : form.photo ? 'Replace photo' : 'Choose photo'}
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        disabled={photoBusy || saving}
                        onChange={handlePhotoChange}
                      />
                    </label>
                  </div>
                </div>
              </div>

              <div className="grid gap-5 sm:grid-cols-2">
                <div>
                  <label className={labelClass}>Client name *</label>
                  <input
                    required
                    maxLength={100}
                    value={form.clientName}
                    onChange={(event) =>
                      updateField('clientName', event.target.value)
                    }
                    placeholder="e.g. Ananya Sharma"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className={labelClass}>Designation / Details</label>
                  <input
                    maxLength={120}
                    value={form.designation}
                    onChange={(event) =>
                      updateField('designation', event.target.value)
                    }
                    placeholder="e.g. Bride & Groom"
                    className={inputClass}
                  />
                </div>
              </div>

              <div>
                <label className={labelClass}>Event type</label>
                <select
                  value={form.eventType}
                  onChange={(event) =>
                    updateField('eventType', event.target.value)
                  }
                  className={inputClass}
                >
                  <option value="">Select event type</option>
                  <option value="Wedding">Wedding</option>
                  <option value="Pre-Wedding">Pre-Wedding</option>
                  <option value="Engagement">Engagement</option>
                  <option value="Reception">Reception</option>
                  <option value="Maternity">Maternity</option>
                  <option value="Newborn">Newborn</option>
                  <option value="Other">Other</option>
                </select>
              </div>

              <div>
                <label className={labelClass}>Client testimonial *</label>
                <textarea
                  required
                  minLength={5}
                  maxLength={1500}
                  rows={5}
                  value={form.content}
                  onChange={(event) =>
                    updateField('content', event.target.value)
                  }
                  placeholder="Share what the client said about their experience..."
                  className={`${inputClass} resize-y`}
                />
                <p className="mt-1 text-right text-[10px] text-[#a0a198]">
                  {form.content.length} / 1500 characters
                </p>
              </div>

              <div className="grid gap-5 sm:grid-cols-2">
                <div>
                  <label className={labelClass}>Client rating</label>
                  <div className="flex h-12 items-center gap-2 rounded-xl border border-[#dedfd8] bg-white px-4">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => updateField('rating', star)}
                        className="transition hover:scale-110"
                      >
                        <Star
                          size={22}
                          fill={star <= form.rating ? '#A58B69' : 'none'}
                          color={star <= form.rating ? '#A58B69' : '#d6d7d1'}
                        />
                      </button>
                    ))}
                    <span className="ml-auto text-xs font-medium text-[#777970]">
                      {form.rating} / 5
                    </span>
                  </div>
                </div>

                <div>
                  <label className={labelClass}>Publishing status</label>
                  <select
                    value={form.status}
                    onChange={(event) =>
                      updateField('status', event.target.value)
                    }
                    className={inputClass}
                  >
                    <option value="Active">Active</option>
                    <option value="Inactive">Inactive</option>
                  </select>
                </div>
              </div>

              <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-[#e8e7e0] bg-white p-4">
                <input
                  type="checkbox"
                  checked={form.featured}
                  onChange={(event) =>
                    updateField('featured', event.target.checked)
                  }
                  className="h-4 w-4 accent-[#A58B69]"
                />
                <span className="flex-1">
                  <span className="block text-sm font-medium text-[#292d28]">
                    Feature this testimonial
                  </span>
                  <span className="mt-1 block text-xs text-[#85877f]">
                    Mark this story as a highlight for the public website.
                  </span>
                </span>
                <Sparkles size={19} className="text-[#A58B69]" />
              </label>

              <div className="flex flex-col-reverse gap-3 border-t border-[#e8e7e0] pt-5 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={closeModal}
                  disabled={saving || photoBusy}
                  className="rounded-xl border border-[#dedfd8] px-5 py-3 text-sm font-medium text-[#65685f] hover:bg-[#f0efe9]"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={saving || photoBusy}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#292d28] px-6 py-3 text-sm font-medium text-white hover:bg-[#41463f] disabled:opacity-60"
                >
                  {saving ? (
                    <LoaderCircle size={16} className="animate-spin" />
                  ) : (
                    <Check size={16} />
                  )}
                  {saving
                    ? 'Saving...'
                    : editingItem
                      ? 'Save changes'
                      : 'Add testimonial'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {deleteTarget && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-red-50 text-red-600">
              <Trash2 size={21} />
            </div>

            <h3 className="font-serif text-xl text-[#292d28]">
              Delete testimonial?
            </h3>

            <p className="mt-2 text-sm leading-6 text-[#85877f]">
              This will permanently delete the testimonial from{' '}
              <strong className="font-medium text-[#292d28]">
                {deleteTarget.clientName}
              </strong>
              . This action cannot be undone.
            </p>

            <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <button
                onClick={() => setDeleteTarget(null)}
                disabled={deleting}
                className="rounded-xl border border-[#dedfd8] px-5 py-3 text-sm text-[#65685f] hover:bg-[#f5f4ef]"
              >
                Cancel
              </button>

              <button
                onClick={handleDelete}
                disabled={deleting}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-red-600 px-5 py-3 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-60"
              >
                {deleting && (
                  <LoaderCircle size={16} className="animate-spin" />
                )}
                Delete testimonial
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-[130] flex max-w-sm items-center gap-3 rounded-xl px-5 py-4 text-sm text-white shadow-xl ${
            toast.type === 'success' ? 'bg-[#292d28]' : 'bg-red-600'
          }`}
        >
          {toast.type === 'success' ? (
            <Check size={17} />
          ) : (
            <X size={17} />
          )}
          {toast.message}
        </div>
      )}
    </div>
  )
}
