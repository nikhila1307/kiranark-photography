
import { useEffect, useMemo, useState } from 'react'
import {
  Film,
  Plus,
  Search,
  Pencil,
  Trash2,
  X,
  Save,
  Eye,
  EyeOff,
  Star,
  Play,
  ExternalLink,
  LoaderCircle,
  CheckCircle2,
  AlertCircle,
  Video,
  Clapperboard,
} from 'lucide-react'

import usePagination from '../hooks/usePagination'
import Pagination from '../components/Pagination'
import { resolveImage } from '../../public/data/fallbackMedia'
import {
  subscribeToFilms,
  addFilm,
  updateFilm,
  deleteFilm,
} from '../services/filmsService'

const emptyForm = {
  title: '',
  description: '',
  category: 'Wedding Films',
  videoUrl: '',
  thumbnailUrl: '',
  featured: false,
  displayOrder: 0,
  status: 'Draft',
}

const categories = [
  'Wedding Films',
  'Pre-Wedding Films',
  'Engagement Films',
  'Maternity Films',
  'Event Films',
  'Other',
]

const inputClass =
  'w-full border border-[#DED9CF] bg-white px-4 py-3 text-sm text-[#171A18] outline-none transition placeholder:text-[#A09C92] focus:border-[#A58B69]'

const labelClass =
  'mb-2 block text-xs font-medium text-[#55544E]'

function getVideoEmbedUrl(url) {
  if (!url) return ''

  try {
    const parsed = new URL(url)
    const host = parsed.hostname.replace(/^www\./, '')

    if (host === 'youtu.be') {
      const id = parsed.pathname.slice(1).split('/')[0]
      return id ? `https://www.youtube.com/embed/${id}` : ''
    }

    if (['youtube.com', 'm.youtube.com', 'music.youtube.com'].includes(host)) {
      const id =
        parsed.searchParams.get('v') ||
        parsed.pathname.match(/\/(?:embed|shorts)\/([^/?]+)/)?.[1]

      return id ? `https://www.youtube.com/embed/${id}` : ''
    }

    if (['vimeo.com', 'player.vimeo.com'].includes(host)) {
      const id = parsed.pathname.match(/\/(?:video\/)?(\d+)/)?.[1]
      return id ? `https://player.vimeo.com/video/${id}` : ''
    }

    return ''
  } catch {
    return ''
  }
}

function Toast({ toast, onClose }) {
  if (!toast) return null

  const success = toast.type === 'success'

  return (
    <div className="fixed right-5 top-5 z-[150] flex max-w-sm items-center gap-3 border border-[#E4E0D7] bg-white px-4 py-3 text-[#171A18] shadow-xl">
      {success ? (
        <CheckCircle2 className="shrink-0 text-emerald-600" size={19} />
      ) : (
        <AlertCircle className="shrink-0 text-red-600" size={19} />
      )}

      <p className="flex-1 text-sm">{toast.message}</p>

      <button
        onClick={onClose}
        className="text-[#88867E] transition hover:text-[#171A18]"
        aria-label="Close notification"
      >
        <X size={16} />
      </button>
    </div>
  )
}

function StatusBadge({ status }) {
  const published = status === 'Published'

  return (
    <span
      className={`inline-flex rounded-full px-3 py-1 text-xs font-medium ring-1 ring-inset ${
        published
          ? 'bg-[#E8F0E8] text-[#385D3C] ring-[#D5E4D5]'
          : 'bg-amber-50 text-amber-700 ring-amber-100'
      }`}
    >
      {status || 'Draft'}
    </span>
  )
}

function StatCard({ label, value, icon: Icon, accent }) {
  return (
    <div className="border border-[#E4E0D7] bg-white p-5 sm:p-6">
      <div className="flex items-center justify-between">
        <p className="text-xs text-[#77766F]">{label}</p>
        <div className={`rounded-xl p-2.5 ${accent}`}>
          <Icon size={18} />
        </div>
      </div>

      <p className="mt-4 font-serif text-3xl text-[#171A18]">
        {value}
      </p>

      <div className="mt-4 h-px w-10 bg-[#A58B69]" />
    </div>
  )
}

function FormField({ label, children, hint }) {
  return (
    <label className="block">
      <span className={labelClass}>{label}</span>
      {children}
      {hint && (
        <span className="mt-1.5 block text-[11px] leading-5 text-[#88867E]">
          {hint}
        </span>
      )}
    </label>
  )
}

function SectionTitle({ children }) {
  return (
    <h3 className="mb-4 border-b border-[#DED9CF] pb-3 font-serif text-lg text-[#171A18]">
      {children}
    </h3>
  )
}

function FilmModal({
  open,
  editingFilm,
  form,
  setForm,
  saving,
  onClose,
  onSave,
}) {
  if (!open) return null

  const updateField = (field, value) => {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }))
  }

  const embedUrl = getVideoEmbedUrl(form.videoUrl)

  return (
    <div className="fixed inset-0 z-[110] flex items-center justify-center bg-[#171A18]/60 p-4 backdrop-blur-sm">
      <div className="my-auto flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden bg-[#F3F0E8] shadow-2xl">
        <div className="flex items-start justify-between border-b border-[#DED9CF] px-6 py-5 sm:px-8">
          <div>
            <p className="text-[10px] uppercase tracking-[0.25em] text-[#A58B69]">
              Website Content
            </p>

            <h2 className="mt-2 font-serif text-2xl text-[#171A18]">
              {editingFilm ? 'Edit Film' : 'Add New Film'}
            </h2>

            <p className="mt-1 text-xs text-[#88867E]">
              Manage your studio film collection.
            </p>
          </div>

          <button
            onClick={onClose}
            disabled={saving}
            className="p-2 text-[#77766F] transition hover:bg-white hover:text-[#171A18] disabled:opacity-50"
            aria-label="Close modal"
          >
            <X size={20} />
          </button>
        </div>

        <form
          onSubmit={onSave}
          className="overflow-y-auto px-6 py-6 sm:px-8"
        >
          <div className="space-y-7">
            <section>
              <SectionTitle>Film Details</SectionTitle>

              <div className="grid gap-5 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <FormField label="Film Title *">
                    <input
                      required
                      value={form.title}
                      onChange={(event) =>
                        updateField('title', event.target.value)
                      }
                      placeholder="e.g. A Wedding in Coorg"
                      className={inputClass}
                    />
                  </FormField>
                </div>

                <div className="sm:col-span-2">
                  <FormField label="Description">
                    <textarea
                      rows={4}
                      value={form.description}
                      onChange={(event) =>
                        updateField('description', event.target.value)
                      }
                      placeholder="Write a short description about this film..."
                      className={`${inputClass} resize-y`}
                    />
                  </FormField>
                </div>

                <FormField label="Category *">
                  <select
                    value={form.category}
                    onChange={(event) =>
                      updateField('category', event.target.value)
                    }
                    className={inputClass}
                  >
                    {categories.map((category) => (
                      <option key={category} value={category}>
                        {category}
                      </option>
                    ))}
                  </select>
                </FormField>

                <FormField label="Display Order">
                  <input
                    type="number"
                    min="0"
                    value={form.displayOrder}
                    onChange={(event) =>
                      updateField('displayOrder', event.target.value)
                    }
                    className={inputClass}
                  />
                </FormField>
              </div>
            </section>

            <section>
              <SectionTitle>Video & Thumbnail</SectionTitle>

              <div className="space-y-5">
                <FormField
                  label="YouTube / Vimeo URL *"
                  hint="Paste the video link from YouTube or Vimeo. The public website will use this link to play the film."
                >
                  <input
                    required
                    type="url"
                    value={form.videoUrl}
                    onChange={(event) =>
                      updateField('videoUrl', event.target.value)
                    }
                    placeholder="https://www.youtube.com/watch?v=..."
                    className={inputClass}
                  />
                </FormField>

                <FormField
                  label="Thumbnail Image URL *"
                  hint="Use an image URL or Google Drive file link. For Drive, set access to Anyone with the link."
                >
                  <input
                    required
                    type="url"
                    value={form.thumbnailUrl}
                    onChange={(event) =>
                      updateField('thumbnailUrl', event.target.value)
                    }
                    placeholder="https://images.unsplash.com/..."
                    className={inputClass}
                  />
                </FormField>

                {form.thumbnailUrl && (
                  <div>
                    <p className={labelClass}>Thumbnail Preview</p>

                    <div className="relative aspect-video overflow-hidden border border-[#DED9CF] bg-white">
                      <img
                        src={resolveImage(form.thumbnailUrl)}
                        alt="Film thumbnail preview"
                        className="h-full w-full object-cover"
                        onError={(event) => {
                          event.currentTarget.style.display = 'none'
                        }}
                      />

                      <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#171A18]/75 text-white">
                          <Play size={19} fill="currentColor" />
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {embedUrl && (
                  <div>
                    <p className={labelClass}>Video Preview</p>

                    <div className="aspect-video overflow-hidden border border-[#DED9CF] bg-black">
                      <iframe
                        src={embedUrl}
                        title="Film preview"
                        className="h-full w-full"
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                      />
                    </div>
                  </div>
                )}

                {form.videoUrl && !embedUrl && (
                  <div className="flex items-start gap-3 border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
                    <AlertCircle size={17} className="mt-0.5 shrink-0" />
                    <p>
                      This link cannot be previewed here. You can still save
                      the film if it is a valid video link.
                    </p>
                  </div>
                )}
              </div>
            </section>

            <section>
              <SectionTitle>Publishing Settings</SectionTitle>

              <div className="flex flex-col gap-5 border border-[#DED9CF] bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
                <label className="flex cursor-pointer items-center gap-3 text-sm text-[#55544E]">
                  <input
                    type="checkbox"
                    checked={form.featured}
                    onChange={(event) =>
                      updateField('featured', event.target.checked)
                    }
                    className="h-4 w-4 accent-[#A58B69]"
                  />

                  <Star size={16} className="text-[#A58B69]" />
                  Feature this film on the website
                </label>

                <label className="flex items-center gap-3 text-sm text-[#55544E]">
                  Status

                  <select
                    value={form.status}
                    onChange={(event) =>
                      updateField('status', event.target.value)
                    }
                    className="border border-[#DED9CF] bg-[#FAF9F6] px-3 py-2 text-sm text-[#171A18] outline-none focus:border-[#A58B69]"
                  >
                    <option value="Draft">Draft</option>
                    <option value="Published">Published</option>
                  </select>
                </label>
              </div>
            </section>
          </div>

          <div className="mt-7 flex flex-col-reverse gap-3 border-t border-[#DED9CF] pt-5 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="border border-[#D4CEC3] px-5 py-3 text-sm text-[#171A18] transition hover:bg-white disabled:opacity-50"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center justify-center gap-2 bg-[#171A18] px-6 py-3 text-sm text-[#F3F0E8] transition hover:bg-[#343B35] disabled:opacity-60"
            >
              {saving ? (
                <LoaderCircle size={17} className="animate-spin" />
              ) : (
                <Save size={17} />
              )}

              {saving
                ? 'Saving...'
                : editingFilm
                  ? 'Update Film'
                  : 'Save Film'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

function DeleteModal({ film, deleting, onClose, onConfirm }) {
  if (!film) return null

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center bg-[#171A18]/60 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md bg-[#F3F0E8] p-6 shadow-2xl">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-red-600">
          <Trash2 size={21} />
        </div>

        <h2 className="mt-5 font-serif text-2xl text-[#171A18]">
          Delete this film?
        </h2>

        <p className="mt-2 text-sm leading-6 text-[#77766F]">
          Are you sure you want to delete{' '}
          <span className="font-medium text-[#171A18]">
            {film.title}
          </span>
          ? This action cannot be undone.
        </p>

        <div className="mt-7 flex justify-end gap-3">
          <button
            onClick={onClose}
            disabled={deleting}
            className="border border-[#D4CEC3] px-4 py-2.5 text-sm text-[#171A18] transition hover:bg-white disabled:opacity-50"
          >
            Cancel
          </button>

          <button
            onClick={onConfirm}
            disabled={deleting}
            className="inline-flex items-center gap-2 bg-red-600 px-4 py-2.5 text-sm text-white transition hover:bg-red-700 disabled:opacity-60"
          >
            {deleting && (
              <LoaderCircle size={15} className="animate-spin" />
            )}
            Delete Film
          </button>
        </div>
      </div>
    </div>
  )
}

export default function Films() {
  const [films, setFilms] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')

  const [search, setSearch] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('All')
  const [statusFilter, setStatusFilter] = useState('All')
  const [featuredFilter, setFeaturedFilter] = useState('All')

  const [modalOpen, setModalOpen] = useState(false)
  const [editingFilm, setEditingFilm] = useState(null)
  const [form, setForm] = useState(emptyForm)
  const [saving, setSaving] = useState(false)

  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleting, setDeleting] = useState(false)
  const [toast, setToast] = useState(null)

  useEffect(() => {
    const unsubscribe = subscribeToFilms(
      (data) => {
        setFilms(data)
        setLoading(false)
        setLoadError('')
      },
      (error) => {
        console.error('Films loading error:', error)
        setLoading(false)
        setLoadError(
          error.message || 'Unable to load films. Please refresh and try again.',
        )
      },
    )

    return unsubscribe
  }, [])

  useEffect(() => {
    if (!toast) return

    const timer = setTimeout(() => setToast(null), 3500)
    return () => clearTimeout(timer)
  }, [toast])

  const filteredFilms = useMemo(() => {
    const term = search.toLowerCase().trim()

    return films.filter((film) => {
      const searchMatch =
        !term ||
        [
          film.title,
          film.description,
          film.category,
        ]
          .filter(Boolean)
          .some((value) => String(value).toLowerCase().includes(term))

      const categoryMatch =
        categoryFilter === 'All' || film.category === categoryFilter

      const statusMatch =
        statusFilter === 'All' || film.status === statusFilter

      const featuredMatch =
        featuredFilter === 'All' ||
        (featuredFilter === 'Featured'
          ? film.featured
          : !film.featured)

      return (
        searchMatch &&
        categoryMatch &&
        statusMatch &&
        featuredMatch
      )
    })
  }, [films, search, categoryFilter, statusFilter, featuredFilter])

  const pagination = usePagination(
    filteredFilms,
    `${search}|${categoryFilter}|${statusFilter}|${featuredFilter}`,
  )

  const stats = useMemo(() => ({
    total: films.length,
    published: films.filter((film) => film.status === 'Published').length,
    drafts: films.filter((film) => film.status === 'Draft').length,
    featured: films.filter((film) => film.featured).length,
  }), [films])

  const uniqueCategories = useMemo(
    () => [
      ...new Set(films.map((film) => film.category).filter(Boolean)),
    ],
    [films],
  )

  function openCreateModal() {
    setEditingFilm(null)
    setForm(emptyForm)
    setModalOpen(true)
  }

  function openEditModal(film) {
    setEditingFilm(film)
    setForm({
      ...emptyForm,
      ...film,
    })
    setModalOpen(true)
  }

  function closeModal(force = false) {
    if (saving && !force) return

    setModalOpen(false)
    setEditingFilm(null)
    setForm(emptyForm)
  }

  async function handleSave(event) {
    event.preventDefault()
    if (saving) return

    setSaving(true)

    try {
      const payload = {
        ...form,
        title: form.title.trim(),
        description: form.description.trim(),
        videoUrl: form.videoUrl.trim(),
        thumbnailUrl: form.thumbnailUrl.trim(),
        displayOrder: Number(form.displayOrder || 0),
      }

      if (editingFilm) {
        await updateFilm(editingFilm.id, payload)

        setToast({
          type: 'success',
          message: 'Film updated successfully.',
        })
      } else {
        await addFilm(payload)

        setToast({
          type: 'success',
          message: 'Film added successfully.',
        })
      }

      closeModal(true)
    } catch (error) {
      console.error('Film save failed:', error)

      setToast({
        type: 'error',
        message: error.message || 'Unable to save film.',
      })
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete() {
    if (!deleteTarget || deleting) return

    setDeleting(true)

    try {
      await deleteFilm(deleteTarget.id)

      setToast({
        type: 'success',
        message: 'Film deleted successfully.',
      })

      setDeleteTarget(null)
    } catch (error) {
      console.error('Film deletion failed:', error)

      setToast({
        type: 'error',
        message: error.message || 'Unable to delete film.',
      })
    } finally {
      setDeleting(false)
    }
  }

  const statItems = [
    {
      label: 'Total Films',
      value: stats.total,
      icon: Film,
      accent: 'bg-[#F3F0E8] text-[#A58B69]',
    },
    {
      label: 'Published',
      value: stats.published,
      icon: Eye,
      accent: 'bg-[#E8F0E8] text-[#385D3C]',
    },
    {
      label: 'Drafts',
      value: stats.drafts,
      icon: EyeOff,
      accent: 'bg-amber-50 text-amber-700',
    },
    {
      label: 'Featured',
      value: stats.featured,
      icon: Star,
      accent: 'bg-[#F3F0E8] text-[#A58B69]',
    },
  ]

  return (
    <div className="space-y-8">
      <Toast
        toast={toast}
        onClose={() => setToast(null)}
      />

      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="mb-2 flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.25em] text-[#A58B69]">
            <Clapperboard size={15} />
            Studio Operations
          </p>

          <h1 className="font-serif text-3xl tracking-tight text-[#171A18] sm:text-4xl">
            Films
          </h1>

          <p className="mt-2 max-w-xl text-sm leading-6 text-[#77766F]">
            Manage wedding films, pre-wedding videos and studio stories.
          </p>
        </div>

        <button
          onClick={openCreateModal}
          className="inline-flex items-center justify-center gap-2 bg-[#171A18] px-5 py-3 text-sm text-[#F3F0E8] transition hover:bg-[#343B35]"
        >
          <Plus size={17} />
          Add New Film
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {statItems.map((stat) => (
          <StatCard
            key={stat.label}
            label={stat.label}
            value={stat.value}
            icon={stat.icon}
            accent={stat.accent}
          />
        ))}
      </div>

      <div className="overflow-hidden border border-[#E4E0D7] bg-white">
        <div className="border-b border-[#EAE7E0] p-4 sm:p-5">
          <div className="mb-4">
            <h2 className="font-serif text-xl text-[#171A18]">
              Film Collection
            </h2>

            <p className="mt-1 text-xs text-[#88867E]">
              Search and manage your studio films
            </p>
          </div>

          <div className="grid gap-3 lg:grid-cols-[1fr_200px_170px_170px]">
            <div className="relative">
              <Search
                size={16}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-[#96938A]"
              />

              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search films..."
                className={`${inputClass} bg-[#FAF9F6] py-2.5 pl-9 pr-3`}
              />
            </div>

            <select
              value={categoryFilter}
              onChange={(event) => setCategoryFilter(event.target.value)}
              className={`${inputClass} bg-[#FAF9F6] py-2.5`}
            >
              <option value="All">All Categories</option>

              {uniqueCategories.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
              className={`${inputClass} bg-[#FAF9F6] py-2.5`}
            >
              <option value="All">All Statuses</option>
              <option value="Published">Published</option>
              <option value="Draft">Draft</option>
            </select>

            <select
              value={featuredFilter}
              onChange={(event) => setFeaturedFilter(event.target.value)}
              className={`${inputClass} bg-[#FAF9F6] py-2.5`}
            >
              <option value="All">All Films</option>
              <option value="Featured">Featured</option>
              <option value="Regular">Regular</option>
            </select>
          </div>
        </div>

        {loadError && (
          <div className="m-4 border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {loadError}
          </div>
        )}

        {loading ? (
          <div className="flex min-h-64 items-center justify-center">
            <div className="flex items-center gap-3 text-sm text-[#77766F]">
              <LoaderCircle
                size={21}
                className="animate-spin text-[#A58B69]"
              />
              Loading films...
            </div>
          </div>
        ) : filteredFilms.length === 0 ? (
          <div className="flex min-h-72 flex-col items-center justify-center px-6 py-12 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[#F3F0E8]">
              <Video size={24} className="text-[#A58B69]" />
            </div>

            <h3 className="mt-5 font-serif text-xl text-[#171A18]">
              {films.length === 0 ? 'No films yet' : 'No films found'}
            </h3>

            <p className="mt-2 max-w-sm text-sm leading-6 text-[#77766F]">
              {films.length === 0
                ? 'Add your first film to start building your studio collection.'
                : 'Try adjusting your search or filters.'}
            </p>

            {films.length === 0 && (
              <button
                onClick={openCreateModal}
                className="mt-5 border border-[#171A18] px-4 py-2.5 text-sm text-[#171A18] transition hover:bg-[#171A18] hover:text-[#F3F0E8]"
              >
                <Plus size={15} className="mr-2 inline" />
                Add New Film
              </button>
            )}
          </div>
        ) : (
          <div className="grid gap-5 p-4 sm:grid-cols-2 sm:p-5 xl:grid-cols-3">
            {pagination.pageItems.map((film) => (
              <article
                key={film.id}
                className="group overflow-hidden border border-[#E4E0D7] bg-white transition duration-300 hover:border-[#C9B69B] hover:shadow-lg"
              >
                <div className="relative aspect-video overflow-hidden bg-[#F3F0E8]">
                  {film.thumbnailUrl ? (
                    <img
                      src={resolveImage(film.thumbnailUrl)}
                      alt={film.title || 'Film thumbnail'}
                      className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                      onError={(event) => {
                        event.currentTarget.style.display = 'none'
                      }}
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center">
                      <Film size={34} className="text-[#A58B69]" />
                    </div>
                  )}

                  <div className="absolute inset-0 flex items-center justify-center bg-[#171A18]/35 opacity-0 transition group-hover:opacity-100">
                    <a
                      href={film.videoUrl}
                      target="_blank"
                      rel="noreferrer"
                      title="Open video"
                      className="flex h-12 w-12 items-center justify-center rounded-full bg-[#F3F0E8] text-[#171A18] shadow-xl transition hover:scale-110"
                    >
                      <Play size={19} fill="currentColor" />
                    </a>
                  </div>

                  {film.featured && (
                    <span className="absolute left-3 top-3 inline-flex items-center gap-1.5 border border-[#A58B69]/40 bg-[#171A18]/85 px-3 py-1 text-[10px] font-medium uppercase tracking-wider text-[#E0C7A7]">
                      <Star size={11} fill="currentColor" />
                      Featured
                    </span>
                  )}

                  <div className="absolute right-3 top-3">
                    <StatusBadge status={film.status} />
                  </div>
                </div>

                <div className="p-5">
                  <div className="mb-3 flex items-center justify-between gap-3">
                    <span className="border border-[#E4E0D7] bg-[#F8F6F1] px-2.5 py-1 text-[10px] font-medium uppercase tracking-wider text-[#8B765B]">
                      {film.category || 'Uncategorized'}
                    </span>

                    <span className="text-xs text-[#88867E]">
                      Order: {film.displayOrder ?? 0}
                    </span>
                  </div>

                  <h3 className="line-clamp-1 font-serif text-xl text-[#171A18]">
                    {film.title || 'Untitled Film'}
                  </h3>

                  <p className="mt-2 line-clamp-2 min-h-10 text-sm leading-5 text-[#77766F]">
                    {film.description || 'No description added.'}
                  </p>

                  <div className="mt-5 flex items-center justify-between border-t border-[#EEEAE3] pt-4">
                    <a
                      href={film.videoUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-[#8B765B] transition hover:text-[#171A18]"
                    >
                      Watch Film
                      <ExternalLink size={13} />
                    </a>

                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => openEditModal(film)}
                        title="Edit film"
                        aria-label="Edit film"
                        className="p-2 text-[#77766F] transition hover:bg-[#F3F0E8] hover:text-[#171A18]"
                      >
                        <Pencil size={16} />
                      </button>

                      <button
                        onClick={() => setDeleteTarget(film)}
                        title="Delete film"
                        aria-label="Delete film"
                        className="p-2 text-[#77766F] transition hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}

        {!loading && filteredFilms.length > 0 && (
          <Pagination
            page={pagination.page}
            totalPages={pagination.totalPages}
            total={pagination.total}
            start={pagination.start}
            end={pagination.end}
            onPageChange={pagination.setPage}
            label="films"
          />
        )}
      </div>

      <FilmModal
        open={modalOpen}
        editingFilm={editingFilm}
        form={form}
        setForm={setForm}
        saving={saving}
        onClose={closeModal}
        onSave={handleSave}
      />

      <DeleteModal
        film={deleteTarget}
        deleting={deleting}
        onClose={() => !deleting && setDeleteTarget(null)}
        onConfirm={handleDelete}
      />
    </div>
  )
}
