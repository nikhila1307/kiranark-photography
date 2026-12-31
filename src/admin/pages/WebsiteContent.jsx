
import { useEffect, useState } from 'react'
import {
  Globe,
  Image,
  BookImage,
  Plus,
  Search,
  Pencil,
  Trash2,
  X,
  Save,
  LoaderCircle,
  CheckCircle2,
  AlertCircle,
  ChevronRight,
  Film,
  Camera,
  Star,
} from 'lucide-react'

import {
  subscribeToWebsiteSettings,
  saveWebsiteSettings,
  subscribeToWebsiteStories,
  addWebsiteStory,
  updateWebsiteStory,
  deleteWebsiteStory,
} from '../services/websiteContentService'
import usePagination from '../hooks/usePagination'
import Pagination from '../components/Pagination'
import { resolveImage } from '../../public/data/fallbackMedia'
import FilmsPage from './Films'
import PhotographyPage from './Photography'
import TestimonialsPage from './Testimonials'

const defaultSettings = {
  loader: {
    images: [
      'https://images.unsplash.com/photo-1537633552985-df8429e8048b?auto=format&fit=crop&w=2400&q=90',
      'https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=2400&q=90',
      'https://images.unsplash.com/photo-1511285560929-80b456fea0bc?auto=format&fit=crop&w=2400&q=90',
    ],
  },
  navigation: {
    brandName: 'KIRANARK',
    inquiryText: 'INQUIRE',
    footerDescriptor: 'WEDDING PHOTOGRAPHY & FILMS',
    location: 'India · Worldwide',
    mobileCta: 'BEGIN YOUR INQUIRY',
  },
  storiesHero: {
    images: [],
    image: '',
  },
}

const nonEditableSettings = new Set(['archiveIntro', 'closing', 'footer'])
const nonEditableLoaderFields = new Set([
  'brandName',
  'descriptor',
  'enterText',
])
const nonEditableStoriesHeroFields = new Set([
  'eyebrow',
  'overline',
  'title',
  'italicTitle',
  'subtitle',
])

const settingsSections = [
  { id: 'loader', label: 'Cinematic Loader', icon: Image },
  { id: 'storiesHero', label: 'Stories Hero', icon: Globe },
]

const inputClass =
  'w-full rounded-none border border-[#DED9CF] bg-white px-4 py-3 text-sm text-[#171A18] outline-none transition placeholder:text-[#AAA69D] focus:border-[#A58B69] focus:ring-1 focus:ring-[#A58B69]/20'

const labelClass =
  'mb-2 block text-[10px] font-medium uppercase tracking-[0.16em] text-[#77766F]'

const primaryButton =
  'inline-flex items-center justify-center gap-2 bg-[#171A18] px-5 py-3 text-[10px] font-medium uppercase tracking-[0.16em] text-[#F3F0E8] transition hover:bg-[#343B35] disabled:cursor-not-allowed disabled:opacity-50'

const secondaryButton =
  'inline-flex items-center justify-center gap-2 border border-[#DED9CF] px-5 py-3 text-[10px] font-medium uppercase tracking-[0.16em] text-[#55544E] transition hover:bg-[#F3F0E8]'

function Toast({ toast, onClose }) {
  if (!toast) return null

  return (
    <div
      className={`fixed right-5 top-5 z-[110] flex max-w-sm items-center gap-3 border bg-white px-4 py-3 shadow-xl ${
        toast.type === 'error'
          ? 'border-red-200 text-red-700'
          : 'border-[#D8E6D9] text-[#426B4A]'
      }`}
    >
      {toast.type === 'error' ? (
        <AlertCircle size={17} />
      ) : (
        <CheckCircle2 size={17} />
      )}

      <p className="flex-1 text-xs">{toast.message}</p>

      <button
        type="button"
        onClick={onClose}
        className="text-[#88867E] transition hover:text-[#171A18]"
      >
        <X size={15} />
      </button>
    </div>
  )
}

function Field({
  label,
  value,
  onChange,
  placeholder,
  multiline = false,
  rows = 3,
  type = 'text',
  min,
}) {
  return (
    <div>
      <label className={labelClass}>{label}</label>

      {multiline ? (
        <textarea
          value={value ?? ''}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          rows={rows}
          className={`${inputClass} resize-y`}
        />
      ) : (
        <input
          type={type}
          min={min}
          value={value ?? ''}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          className={inputClass}
        />
      )}
    </div>
  )
}

function SectionHeading({ eyebrow, title, description }) {
  return (
    <div className="mb-7">
      <p className="mb-2 text-[9px] uppercase tracking-[0.25em] text-[#A58B69]">
        {eyebrow}
      </p>

      <h2 className="font-serif text-3xl font-light text-[#171A18]">
        {title}
      </h2>

      {description && (
        <p className="mt-2 max-w-2xl text-xs leading-6 text-[#77766F]">
          {description}
        </p>
      )}
    </div>
  )
}

function SettingsPanel({ section, settings, setSettings }) {
  const update = (key, value) => {
    setSettings((previous) => ({
      ...previous,
      [section]: {
        ...previous[section],
        [key]: value,
      },
    }))
  }

  const current = settings[section] || {}

  if (section === 'loader') {
    const images = current.images || []

    const updateImage = (index, value) => {
      const next = [...images]
      next[index] = value
      update('images', next)
    }

    return (
      <div className="space-y-6">
        <SectionHeading
          eyebrow="First impression"
          title="Cinematic Loader"
          description="Manage the background photography shown before visitors enter the website."
        />

        <div className="border-t border-[#EAE7E0] pt-6">
          <p className={labelClass}>Background image URLs</p>
          <p className="mb-4 text-xs leading-5 text-[#77766F]">
            Google Drive files must be shared with Anyone with the link.
          </p>

          <div className="space-y-4">
            {images.map((image, index) => (
              <div
                key={index}
                className="flex flex-col gap-3 border border-[#E4E0D7] bg-[#FAF9F6] p-3 sm:flex-row"
              >
                <div className="h-20 w-full shrink-0 overflow-hidden bg-[#F3F0E8] sm:w-28">
                  {image ? (
                    <img
                      src={resolveImage(image)}
                      alt="Loader background preview"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center">
                      <Image size={20} className="text-[#A58B69]" />
                    </div>
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <label className={labelClass}>Background image URL</label>
                  <input
                    value={image}
                    onChange={(event) => updateImage(index, event.target.value)}
                    placeholder="Paste image URL"
                    className={inputClass}
                  />
                </div>

                <button
                  type="button"
                  onClick={() =>
                    update(
                      'images',
                      images.filter((_, i) => i !== index),
                    )
                  }
                  className="self-end p-2 text-[#88867E] transition hover:bg-red-50 hover:text-red-600 sm:self-center"
                  title="Remove image"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={() => update('images', [...images, ''])}
            className="mt-4 inline-flex items-center gap-2 text-[10px] uppercase tracking-[0.16em] text-[#A58B69] transition hover:text-[#171A18]"
          >
            <Plus size={14} /> Add background image
          </button>
        </div>
      </div>
    )
  }

  if (section === 'storiesHero') {
    const images =
      Array.isArray(current.images) && current.images.length > 0
        ? current.images
        : current.image
          ? [current.image]
          : []

    const updateHeroImages = (nextImages) => {
      update('images', nextImages)
      if (current.image) update('image', '')
    }

    return (
      <div className="space-y-6">
        <SectionHeading
          eyebrow="Wedding archive"
          title="Stories Hero"
          description="Manage the background photographs shown in the Stories page hero."
        />

        <div className="border-t border-[#EAE7E0] pt-6">
          <p className={labelClass}>Hero slideshow photos</p>
          <p className="mb-4 text-xs leading-5 text-[#77766F]">
            Add image URLs in the order they should appear. The public hero
            crossfades between these photos. Google Drive files must be shared
            with Anyone with the link.
          </p>

          <div className="space-y-4">
            {images.map((image, index) => (
              <div
                key={index}
                className="flex flex-col gap-3 border border-[#E4E0D7] bg-[#FAF9F6] p-3 sm:flex-row"
              >
                <div className="h-20 w-full shrink-0 overflow-hidden bg-[#F3F0E8] sm:w-28">
                  {image ? (
                    <img
                      src={resolveImage(image)}
                      alt={`Stories hero photo ${index + 1} preview`}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center">
                      <Image size={20} className="text-[#A58B69]" />
                    </div>
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <label className={labelClass}>
                    Photo {String(index + 1).padStart(2, '0')} URL
                  </label>
                  <input
                    value={image}
                    onChange={(event) => {
                      const nextImages = [...images]
                      nextImages[index] = event.target.value
                      updateHeroImages(nextImages)
                    }}
                    placeholder="Paste hero photo URL"
                    className={inputClass}
                  />
                </div>

                <button
                  type="button"
                  onClick={() =>
                    updateHeroImages(images.filter((_, i) => i !== index))
                  }
                  className="self-end p-2 text-[#88867E] transition hover:bg-red-50 hover:text-red-600 sm:self-center"
                  title="Remove photo"
                  aria-label={`Remove hero photo ${index + 1}`}
                >
                  <Trash2 size={16} />
                </button>
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={() => updateHeroImages([...images, ''])}
            className="mt-4 inline-flex items-center gap-2 text-[10px] uppercase tracking-[0.16em] text-[#A58B69] transition hover:text-[#171A18]"
          >
            <Plus size={14} /> Add hero photo
          </button>
        </div>
      </div>
    )
  }

  return null
}

function StatusBadge({ status }) {
  const published = status === 'Published'

  return (
    <span
      className={`inline-flex items-center border px-3 py-1 text-[9px] uppercase tracking-[0.12em] ${
        published
          ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
          : 'border-amber-200 bg-amber-50 text-amber-700'
      }`}
    >
      {status || 'Draft'}
    </span>
  )
}

function StoryModal({ story, onClose, onSave, saving }) {
  const [form, setForm] = useState({
    title: story?.title || '',
    location: story?.location || '',
    description: story?.description || '',
    images: story?.images?.join('\n') || '',
    displayOrder: story?.displayOrder ?? 0,
    status: story?.status || 'Draft',
  })

  const change = (key, value) => {
    setForm((previous) => ({ ...previous, [key]: value }))
  }

  const submit = (event) => {
    event.preventDefault()

    const images = form.images
      .split('\n')
      .map((image) => image.trim())
      .filter(Boolean)

    onSave({
      ...form,
      images,
      displayOrder: Number(form.displayOrder) || 0,
    })
  }

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-[#171A18]/65 p-4 backdrop-blur-sm">
      <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto border border-[#DED9CF] bg-[#F3F0E8] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#DED9CF] px-5 py-5 sm:px-7">
          <div>
            <p className="text-[9px] uppercase tracking-[0.25em] text-[#A58B69]">
              Wedding archive
            </p>

            <h2 className="mt-1 font-serif text-2xl text-[#171A18]">
              {story ? 'Edit story' : 'Create a story'}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 text-[#77766F] transition hover:bg-white hover:text-[#171A18]"
          >
            <X size={19} />
          </button>
        </div>

        <form onSubmit={submit} className="space-y-5 p-5 sm:p-7">
          <Field
            label="Story title"
            value={form.title}
            onChange={(value) => change('title', value)}
            placeholder="A promise in the quiet"
          />

          <Field
            label="Location"
            value={form.location}
            onChange={(value) => change('location', value)}
            placeholder="COORG, INDIA"
          />

          <Field
            label="Description"
            value={form.description}
            onChange={(value) => change('description', value)}
            multiline
            rows={4}
          />

          <div>
            <label className={labelClass}>Photograph URLs</label>

            <textarea
              value={form.images}
              onChange={(event) => change('images', event.target.value)}
              rows={5}
              placeholder="Paste one image URL per line"
              className={`${inputClass} resize-y`}
            />

            <p className="mt-2 text-[10px] leading-5 text-[#88867E]">
              The first image is used as the main photograph. The remaining
              images appear in the gallery. For Google Drive, use a file
              sharing link and set access to Anyone with the link.
            </p>
          </div>

          {form.images.trim() && (
            <div className="grid grid-cols-3 gap-2">
              {form.images
                .split('\n')
                .map((image) => image.trim())
                .filter(Boolean)
                .slice(0, 6)
                .map((image, index) => (
                  <div
                    key={`${image}-${index}`}
                    className="aspect-[4/3] overflow-hidden bg-[#E4E0D7]"
                  >
                    <img
                      src={resolveImage(image)}
                      alt={`Story photograph ${index + 1}`}
                      className="h-full w-full object-cover"
                    />
                  </div>
                ))}
            </div>
          )}

          <div className="grid gap-5 md:grid-cols-2">
            <Field
              label="Display order"
              type="number"
              min="0"
              value={form.displayOrder}
              onChange={(value) => change('displayOrder', value)}
            />

            <div>
              <label className={labelClass}>Publication status</label>

              <select
                value={form.status}
                onChange={(event) => change('status', event.target.value)}
                className={inputClass}
              >
                <option value="Draft">Draft</option>
                <option value="Published">Published</option>
              </select>
            </div>
          </div>

          <div className="flex flex-col-reverse gap-3 border-t border-[#DED9CF] pt-5 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              className={secondaryButton}
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={saving || !form.title.trim()}
              className={primaryButton}
            >
              {saving ? (
                <LoaderCircle size={15} className="animate-spin" />
              ) : (
                <Save size={15} />
              )}
              {story ? 'Save changes' : 'Create story'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

function DeleteModal({ story, onClose, onConfirm, deleting }) {
  if (!story) return null

  return (
    <div className="fixed inset-0 z-[95] flex items-center justify-center bg-[#171A18]/65 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md border border-[#DED9CF] bg-[#F3F0E8] p-6 shadow-2xl sm:p-7">
        <div className="mb-5 flex h-11 w-11 items-center justify-center bg-red-50 text-red-600">
          <Trash2 size={19} />
        </div>

        <p className="text-[9px] uppercase tracking-[0.2em] text-[#A58B69]">
          Remove from archive
        </p>

        <h3 className="mt-2 font-serif text-2xl font-light text-[#171A18]">
          Delete this story?
        </h3>

        <p className="mt-3 text-xs leading-6 text-[#77766F]">
          "{story.title}" will be permanently deleted from your website content
          collection. This action cannot be undone.
        </p>

        <div className="mt-7 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            className={secondaryButton}
          >
            Cancel
          </button>

          <button
            type="button"
            onClick={onConfirm}
            disabled={deleting}
            className="inline-flex items-center justify-center gap-2 bg-red-600 px-5 py-3 text-[10px] font-medium uppercase tracking-[0.16em] text-white transition hover:bg-red-700 disabled:opacity-50"
          >
            {deleting && <LoaderCircle size={14} className="animate-spin" />}
            Delete story
          </button>
        </div>
      </div>
    </div>
  )
}

function StatCard({ label, value, icon: Icon }) {
  return (
    <div className="border border-[#E4E0D7] bg-white p-5 sm:p-6">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-[10px] uppercase tracking-[0.15em] text-[#77766F]">
            {label}
          </p>

          <p className="mt-3 font-serif text-3xl text-[#171A18]">{value}</p>

          <div className="mt-4 h-[2px] w-9 bg-[#A58B69]" />
        </div>

        <div className="flex h-10 w-10 items-center justify-center bg-[#F3F0E8] text-[#A58B69]">
          <Icon size={18} strokeWidth={1.6} />
        </div>
      </div>
    </div>
  )
}

export default function WebsiteContent() {
  const [activeTab, setActiveTab] = useState('settings')
  const [activeSection, setActiveSection] = useState('loader')

  const [settings, setSettings] = useState(defaultSettings)
  const [stories, setStories] = useState([])

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [storySaving, setStorySaving] = useState(false)
  const [deleting, setDeleting] = useState(false)

  const [storyModal, setStoryModal] = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null)

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('All')
  const [toast, setToast] = useState(null)

  const notify = (message, type = 'success') => {
    setToast({ message, type })
  }

  useEffect(() => {
    const unsubscribeSettings = subscribeToWebsiteSettings(
      (data) => {
        if (data) {
          const editableData = Object.fromEntries(
            Object.entries(data).filter(
              ([key]) => !nonEditableSettings.has(key),
            ),
          )
          const editableLoader = Object.fromEntries(
            Object.entries(editableData.loader || {}).filter(
              ([key]) => !nonEditableLoaderFields.has(key),
            ),
          )
          const editableStoriesHero = Object.fromEntries(
            Object.entries(editableData.storiesHero || {}).filter(
              ([key]) => !nonEditableStoriesHeroFields.has(key),
            ),
          )

          setSettings((previous) => ({
            ...defaultSettings,
            ...previous,
            ...editableData,
            loader: { ...defaultSettings.loader, ...editableLoader },
            navigation: {
              ...defaultSettings.navigation,
              ...editableData.navigation,
            },
            storiesHero: {
              ...defaultSettings.storiesHero,
              ...editableStoriesHero,
            },
          }))
        }

        setLoading(false)
      },
      (error) => {
        console.error(error)
        notify('Unable to load website settings.', 'error')
        setLoading(false)
      },
    )

    const unsubscribeStories = subscribeToWebsiteStories(
      setStories,
      (error) => {
        console.error(error)
        notify('Unable to load wedding stories.', 'error')
      },
    )

    return () => {
      unsubscribeSettings()
      unsubscribeStories()
    }
  }, [])

  useEffect(() => {
    if (!toast) return

    const timeout = setTimeout(() => setToast(null), 3500)
    return () => clearTimeout(timeout)
  }, [toast])

  const handleSaveSettings = async () => {
    setSaving(true)

    try {
      await saveWebsiteSettings(settings)
      notify('Website settings saved successfully.')
    } catch (error) {
      console.error(error)
      notify(error.message || 'Unable to save website settings.', 'error')
    } finally {
      setSaving(false)
    }
  }

  const handleSaveStory = async (data) => {
    setStorySaving(true)

    try {
      if (storyModal?.id) {
        await updateWebsiteStory(storyModal.id, data)
        notify('Wedding story updated successfully.')
      } else {
        await addWebsiteStory(data)
        notify('Wedding story created successfully.')
      }

      setStoryModal(null)
    } catch (error) {
      console.error(error)
      notify(error.message || 'Unable to save wedding story.', 'error')
    } finally {
      setStorySaving(false)
    }
  }

  const handleDeleteStory = async () => {
    if (!deleteTarget || deleting) return

    setDeleting(true)

    try {
      await deleteWebsiteStory(deleteTarget.id)
      notify('Wedding story deleted successfully.')
      setDeleteTarget(null)
    } catch (error) {
      console.error(error)
      notify(error.message || 'Unable to delete wedding story.', 'error')
    } finally {
      setDeleting(false)
    }
  }

  const filteredStories = stories.filter((story) => {
    const matchesSearch = [
      story.title,
      story.location,
      story.description,
    ]
      .join(' ')
      .toLowerCase()
      .includes(search.toLowerCase())

    const matchesStatus =
      statusFilter === 'All' || story.status === statusFilter

    return matchesSearch && matchesStatus
  })

  const pagination = usePagination(
    filteredStories,
    `${search}|${statusFilter}`,
  )

  const publishedCount = stories.filter(
    (story) => story.status === 'Published',
  ).length

  const draftCount = stories.filter(
    (story) => story.status !== 'Published',
  ).length

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="text-center">
          <LoaderCircle
            size={28}
            className="mx-auto animate-spin text-[#A58B69]"
          />
          <p className="mt-4 text-[10px] uppercase tracking-[0.2em] text-[#77766F]">
            Loading website content
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-8">
      <Toast toast={toast} onClose={() => setToast(null)} />

      <div className="flex flex-col justify-between gap-5 xl:flex-row xl:items-end">
        <div>
          <div className="mb-3 flex items-center gap-2 text-[9px] uppercase tracking-[0.25em] text-[#A58B69]">
            <Globe size={13} />
            Business / Website Content
          </div>

          <h1 className="font-serif text-3xl font-light text-[#171A18] sm:text-4xl">
            Website Content
          </h1>

          <p className="mt-3 max-w-xl text-xs leading-6 text-[#77766F]">
            Manage the words, imagery and wedding stories that shape the
            Kiranark website.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:min-w-[340px]">
          <StatCard
            label="Wedding stories"
            value={stories.length}
            icon={BookImage}
          />

          <StatCard
            label="Published"
            value={publishedCount}
            icon={Globe}
          />
        </div>
      </div>

      <div className="border-b border-[#E4E0D7]">
        <div className="flex gap-5 overflow-x-auto sm:gap-8">
          <button
            type="button"
            onClick={() => setActiveTab('settings')}
            className={`flex shrink-0 items-center gap-2 border-b-2 px-1 py-4 text-[10px] uppercase tracking-[0.14em] transition ${
              activeTab === 'settings'
                ? 'border-[#A58B69] text-[#171A18]'
                : 'border-transparent text-[#88867E] hover:text-[#171A18]'
            }`}
          >
            <Globe size={15} />
            Website Settings
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('stories')}
            className={`flex shrink-0 items-center gap-2 border-b-2 px-1 py-4 text-[10px] uppercase tracking-[0.14em] transition ${
              activeTab === 'stories'
                ? 'border-[#A58B69] text-[#171A18]'
                : 'border-transparent text-[#88867E] hover:text-[#171A18]'
            }`}
          >
            <BookImage size={15} />
            Wedding Stories
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('testimonials')}
            className={`flex shrink-0 items-center gap-2 border-b-2 px-1 py-4 text-[10px] uppercase tracking-[0.14em] transition ${
              activeTab === 'testimonials'
                ? 'border-[#A58B69] text-[#171A18]'
                : 'border-transparent text-[#88867E] hover:text-[#171A18]'
            }`}
          >
            <Star size={15} />
            Testimonials
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('films')}
            className={`flex shrink-0 items-center gap-2 border-b-2 px-1 py-4 text-[10px] uppercase tracking-[0.14em] transition ${
              activeTab === 'films'
                ? 'border-[#A58B69] text-[#171A18]'
                : 'border-transparent text-[#88867E] hover:text-[#171A18]'
            }`}
          >
            <Film size={15} />
            Films
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('photography')}
            className={`flex shrink-0 items-center gap-2 border-b-2 px-1 py-4 text-[10px] uppercase tracking-[0.14em] transition ${
              activeTab === 'photography'
                ? 'border-[#A58B69] text-[#171A18]'
                : 'border-transparent text-[#88867E] hover:text-[#171A18]'
            }`}
          >
            <Camera size={15} />
            Photography
          </button>
        </div>
      </div>

      {activeTab === 'settings' && (
        <div className="grid gap-6 lg:grid-cols-[245px_minmax(0,1fr)]">
          <aside className="h-fit border border-[#E4E0D7] bg-white p-3">
            <p className="px-3 pb-3 pt-2 text-[9px] uppercase tracking-[0.2em] text-[#88867E]">
              Content sections
            </p>

            <div className="space-y-1">
              {settingsSections.map((section) => {
                const Icon = section.icon
                const active = activeSection === section.id

                return (
                  <button
                    type="button"
                    key={section.id}
                    onClick={() => setActiveSection(section.id)}
                    className={`flex w-full items-center gap-3 px-3 py-3 text-left text-xs transition ${
                      active
                        ? 'bg-[#F3F0E8] text-[#171A18]'
                        : 'text-[#77766F] hover:bg-[#FAF9F6] hover:text-[#171A18]'
                    }`}
                  >
                    <Icon
                      size={16}
                      className={active ? 'text-[#A58B69]' : ''}
                    />

                    <span className="flex-1">{section.label}</span>

                    {active && (
                      <ChevronRight size={14} className="text-[#A58B69]" />
                    )}
                  </button>
                )
              })}
            </div>
          </aside>

          <section className="min-w-0 border border-[#E4E0D7] bg-white p-5 sm:p-8">
            <SettingsPanel
              section={activeSection}
              settings={settings}
              setSettings={setSettings}
            />

            <div className="mt-10 flex flex-col justify-between gap-4 border-t border-[#EAE7E0] pt-6 sm:flex-row sm:items-center">
              <p className="text-[10px] leading-5 text-[#88867E]">
                Changes are saved to your website settings.
              </p>

              <button
                type="button"
                onClick={handleSaveSettings}
                disabled={saving}
                className={primaryButton}
              >
                {saving ? (
                  <LoaderCircle size={15} className="animate-spin" />
                ) : (
                  <Save size={15} />
                )}
                Save changes
              </button>
            </div>
          </section>
        </div>
      )}

      {activeTab === 'stories' && (
        <div className="space-y-6">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <p className="text-[9px] uppercase tracking-[0.22em] text-[#A58B69]">
                Portfolio management
              </p>

              <h2 className="mt-2 font-serif text-3xl font-light text-[#171A18]">
                Wedding Stories
              </h2>

              <p className="mt-2 text-xs leading-6 text-[#77766F]">
                Curate the weddings and photographs displayed in your archive.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setStoryModal({})}
              className={primaryButton}
            >
              <Plus size={15} />
              Add wedding story
            </button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="border border-[#E4E0D7] bg-white px-5 py-4">
              <p className="text-[10px] uppercase tracking-[0.15em] text-[#77766F]">
                Published stories
              </p>
              <p className="mt-2 font-serif text-2xl text-[#171A18]">
                {publishedCount}
              </p>
            </div>

            <div className="border border-[#E4E0D7] bg-white px-5 py-4">
              <p className="text-[10px] uppercase tracking-[0.15em] text-[#77766F]">
                Draft stories
              </p>
              <p className="mt-2 font-serif text-2xl text-[#171A18]">
                {draftCount}
              </p>
            </div>
          </div>

          <div className="border border-[#E4E0D7] bg-white">
            <div className="flex flex-col gap-3 border-b border-[#EAE7E0] p-4 sm:flex-row">
              <div className="relative flex-1">
                <Search
                  size={16}
                  className="absolute left-4 top-1/2 -translate-y-1/2 text-[#99958B]"
                />

                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search wedding stories..."
                  className={`${inputClass} pl-11`}
                />
              </div>

              <select
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value)}
                className={`${inputClass} sm:w-48`}
              >
                <option value="All">All statuses</option>
                <option value="Published">Published</option>
                <option value="Draft">Draft</option>
              </select>
            </div>

            <div className="p-4 sm:p-6">
              {filteredStories.length === 0 ? (
                <div className="px-5 py-16 text-center">
                  <div className="mx-auto flex h-14 w-14 items-center justify-center bg-[#F3F0E8] text-[#A58B69]">
                    <BookImage size={23} strokeWidth={1.5} />
                  </div>

                  <h3 className="mt-5 font-serif text-2xl font-light text-[#171A18]">
                    No wedding stories found
                  </h3>

                  <p className="mx-auto mt-2 max-w-sm text-xs leading-6 text-[#88867E]">
                    Add your first wedding story to begin building the archive.
                  </p>

                  <button
                    type="button"
                    onClick={() => setStoryModal({})}
                    className="mt-6 inline-flex items-center gap-2 text-[10px] uppercase tracking-[0.16em] text-[#A58B69] transition hover:text-[#171A18]"
                  >
                    <Plus size={14} />
                    Create a story
                  </button>
                </div>
              ) : (
                <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
                  {pagination.pageItems.map((story) => (
                    <article
                      key={story.id}
                      className="overflow-hidden border border-[#E4E0D7] bg-white transition hover:border-[#C9B99F]"
                    >
                      <div className="relative h-56 bg-[#F3F0E8]">
                        {story.images?.[0] ? (
                          <img
                            src={resolveImage(story.images[0])}
                            alt={story.title}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full items-center justify-center text-[#A58B69]">
                            <Image size={30} strokeWidth={1.4} />
                          </div>
                        )}

                        <div className="absolute left-3 top-3">
                          <StatusBadge status={story.status || 'Draft'} />
                        </div>

                        <div className="absolute bottom-3 right-3 bg-[#171A18]/80 px-3 py-1.5 text-[9px] text-white backdrop-blur-sm">
                          {story.images?.length || 0} photographs
                        </div>
                      </div>

                      <div className="p-5">
                        <p className="text-[9px] uppercase tracking-[0.2em] text-[#A58B69]">
                          {story.location || 'Location not added'}
                        </p>

                        <h3 className="mt-2 font-serif text-2xl font-light text-[#171A18]">
                          {story.title}
                        </h3>

                        <p className="mt-3 line-clamp-2 min-h-10 text-xs leading-5 text-[#77766F]">
                          {story.description || 'No description added.'}
                        </p>

                        <div className="mt-5 flex items-center justify-between border-t border-[#EAE7E0] pt-4">
                          <span className="text-[9px] uppercase tracking-[0.12em] text-[#88867E]">
                            Display order: {story.displayOrder ?? 0}
                          </span>

                          <div className="flex gap-1">
                            <button
                              type="button"
                              onClick={() =>
                                setStoryModal({
                                  ...story,
                                  id: story.id,
                                })
                              }
                              title="Edit story"
                              className="p-2 text-[#77766F] transition hover:bg-[#F3F0E8] hover:text-[#171A18]"
                            >
                              <Pencil size={15} />
                            </button>

                            <button
                              type="button"
                              onClick={() => setDeleteTarget(story)}
                              title="Delete story"
                              className="p-2 text-[#77766F] transition hover:bg-red-50 hover:text-red-600"
                            >
                              <Trash2 size={15} />
                            </button>
                          </div>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              )}

              {filteredStories.length > 0 && (
                <Pagination
                  page={pagination.page}
                  totalPages={pagination.totalPages}
                  total={pagination.total}
                  start={pagination.start}
                  end={pagination.end}
                  onPageChange={pagination.setPage}
                  label="stories"
                  className="mt-5"
                />
              )}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'films' && <FilmsPage />}

      {activeTab === 'photography' && <PhotographyPage />}

      {activeTab === 'testimonials' && <TestimonialsPage embedded />}

      {storyModal && (
        <StoryModal
          story={storyModal.id ? storyModal : null}
          onClose={() => setStoryModal(null)}
          onSave={handleSaveStory}
          saving={storySaving}
        />
      )}

      <DeleteModal
        story={deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteStory}
        deleting={deleting}
      />
    </div>
  )
}
