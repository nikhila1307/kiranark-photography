
import { useEffect, useMemo, useState } from 'react'
import {
  Plus,
  Search,
  Image,
  Images,
  FolderOpen,
  Pencil,
  Trash2,
  X,
  Save,
  Star,
  Eye,
  EyeOff,
  ArrowLeft,
  ChevronRight,
  CheckCircle2,
  AlertCircle,
  LoaderCircle,
  ImagePlus,
  LayoutGrid,
  List,
} from 'lucide-react'

import usePagination from '../hooks/usePagination'
import Pagination from '../components/Pagination'
import { resolveImage } from '../../public/data/fallbackMedia'
import {
  subscribeToPhotographyCategories,
  addPhotographyCategory,
  updatePhotographyCategory,
  deletePhotographyCategory,
  subscribeToPhotographyGalleries,
  addPhotographyGallery,
  updatePhotographyGallery,
  deletePhotographyGallery,
  subscribeToGalleryPhotos,
  addGalleryPhoto,
  updateGalleryPhoto,
  deleteGalleryPhoto,
} from '../services/photographyService'

const emptyCategory = {
  name: '',
  slug: '',
  description: '',
  coverImage: '',
  displayOrder: 0,
  status: 'Published',
}

const emptyGallery = {
  title: '',
  categoryId: '',
  categoryName: '',
  description: '',
  coverImage: '',
  displayOrder: 0,
  featured: false,
  status: 'Draft',
}

const emptyPhoto = {
  imageUrl: '',
  caption: '',
  altText: '',
  displayOrder: 0,
}

const statuses = ['Draft', 'Published']

const inputClass =
  'w-full border border-[#DED9CF] bg-white px-4 py-3 text-sm text-[#171A18] outline-none transition placeholder:text-[#AAA69C] focus:border-[#A58B69]'

const labelClass =
  'mb-2 block text-xs font-medium text-[#55544E]'

const primaryButton =
  'inline-flex items-center justify-center gap-2 bg-[#171A18] px-5 py-3 text-sm text-[#F3F0E8] transition hover:bg-[#343B35] disabled:cursor-not-allowed disabled:opacity-50'

const secondaryButton =
  'inline-flex items-center justify-center gap-2 border border-[#D4CEC3] px-4 py-3 text-sm text-[#171A18] transition hover:bg-white disabled:opacity-50'

function formatCount(value) {
  return Number(value || 0).toLocaleString('en-IN')
}

function StatusBadge({ status }) {
  const published = status === 'Published'

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ring-1 ring-inset ${
        published
          ? 'bg-emerald-50 text-emerald-700 ring-emerald-100'
          : 'bg-amber-50 text-amber-700 ring-amber-100'
      }`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${
          published ? 'bg-emerald-500' : 'bg-amber-500'
        }`}
      />
      {status || 'Draft'}
    </span>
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
        {formatCount(value)}
      </p>

      <div className="mt-4 h-px w-10 bg-[#A58B69]" />
    </div>
  )
}

function ImagePreview({ src, alt, className = '' }) {
  const [failedSrc, setFailedSrc] = useState('')

  if (!src || failedSrc === src) {
    return (
      <div
        className={`flex items-center justify-center bg-[#F3F0E8] text-[#A58B69] ${className}`}
      >
        <Image size={25} strokeWidth={1.3} />
      </div>
    )
  }

  return (
    <img
      src={resolveImage(src)}
      alt={alt || 'Photography preview'}
      className={`object-cover ${className}`}
      onError={() => setFailedSrc(src)}
    />
  )
}

function EmptyState({
  icon: Icon = Images,
  title,
  description,
  action,
}) {
  return (
    <div className="flex min-h-72 flex-col items-center justify-center px-6 py-12 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[#F3F0E8]">
        <Icon size={24} className="text-[#A58B69]" strokeWidth={1.4} />
      </div>

      <h3 className="mt-5 font-serif text-xl text-[#171A18]">
        {title}
      </h3>

      <p className="mt-2 max-w-sm text-sm leading-6 text-[#77766F]">
        {description}
      </p>

      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

export default function Photography() {
  const [categories, setCategories] = useState([])
  const [galleries, setGalleries] = useState([])
  const [photoState, setPhotoState] = useState({
    galleryId: null,
    items: [],
    loaded: false,
  })

  const [selectedGallery, setSelectedGallery] = useState(null)

  const [search, setSearch] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('all')
  const [viewMode, setViewMode] = useState('grid')

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  const [modal, setModal] = useState(null)
  const [formData, setFormData] = useState({})
  const [editingItem, setEditingItem] = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null)

  const [toast, setToast] = useState(null)
  const [error, setError] = useState('')
  const photos =
    photoState.galleryId === selectedGallery?.id ? photoState.items : []
  const photosLoading = Boolean(
    selectedGallery?.id &&
      (photoState.galleryId !== selectedGallery.id || !photoState.loaded),
  )

  function showToast(message, type = 'success') {
    setToast({ message, type })
  }

  useEffect(() => {
    if (!toast) return undefined

    const timer = setTimeout(() => setToast(null), 3500)
    return () => clearTimeout(timer)
  }, [toast])

  // Firestore subscriptions

  useEffect(() => {
    let categoriesLoaded = false
    let galleriesLoaded = false

    const unsubscribeCategories = subscribeToPhotographyCategories(
      (items) => {
        setCategories(items)
        categoriesLoaded = true
        if (galleriesLoaded) setLoading(false)
      },
      (err) => {
        console.error('Category subscription failed:', err)
        setError('Unable to load photography categories.')
        setLoading(false)
      },
    )

    const unsubscribeGalleries = subscribeToPhotographyGalleries(
      (items) => {
        setGalleries(items)
        galleriesLoaded = true
        if (categoriesLoaded) setLoading(false)
      },
      (err) => {
        console.error('Gallery subscription failed:', err)
        setError('Unable to load photography galleries.')
        setLoading(false)
      },
    )

    return () => {
      unsubscribeCategories()
      unsubscribeGalleries()
    }
  }, [])

  useEffect(() => {
    const galleryId = selectedGallery?.id
    if (!galleryId) return undefined

    const unsubscribe = subscribeToGalleryPhotos(
      galleryId,
      (items) => {
        setPhotoState({ galleryId, items, loaded: true })
      },
      (err) => {
        console.error('Photo subscription failed:', err)
        setPhotoState({ galleryId, items: [], loaded: true })
        showToast('Unable to load gallery photographs.', 'error')
      },
    )

    return () => unsubscribe()
  }, [selectedGallery?.id])

  // Derived data

  const filteredGalleries = useMemo(() => {
    const term = search.trim().toLowerCase()

    return galleries.filter((gallery) => {
      const matchesSearch =
        !term ||
        [
          gallery.title,
          gallery.categoryName,
          gallery.description,
        ]
          .filter(Boolean)
          .some((value) =>
            String(value).toLowerCase().includes(term),
          )

      const matchesCategory =
        categoryFilter === 'all' ||
        gallery.categoryId === categoryFilter

      const matchesStatus =
        statusFilter === 'all' ||
        gallery.status === statusFilter

      return matchesSearch && matchesCategory && matchesStatus
    })
  }, [galleries, search, categoryFilter, statusFilter])

  const galleryPagination = usePagination(
    filteredGalleries,
    `${search}|${categoryFilter}|${statusFilter}`,
  )

  const photoPagination = usePagination(
    photos,
    selectedGallery?.id || '',
  )

  const publishedGalleries = galleries.filter(
    (gallery) => gallery.status === 'Published',
  ).length

  const draftGalleries = galleries.filter(
    (gallery) => gallery.status !== 'Published',
  ).length

  const featuredGalleries = galleries.filter(
    (gallery) => gallery.featured,
  ).length

  const categoryGalleryCount = (categoryId) =>
    galleries.filter(
      (gallery) => gallery.categoryId === categoryId,
    ).length

  // Modal helpers

  function openCreateModal(type) {
    setEditingItem(null)
    setError('')

    if (type === 'category') {
      setFormData({ ...emptyCategory })
    }

    if (type === 'gallery') {
      setFormData({
        ...emptyGallery,
        categoryId: categories[0]?.id || '',
        categoryName: categories[0]?.name || '',
      })
    }

    if (type === 'photo') {
      setFormData({
        ...emptyPhoto,
        displayOrder: photos.length,
      })
    }

    setModal(type)
  }

  function openEditModal(type, item) {
    setEditingItem(item)
    setError('')

    if (type === 'category') {
      setFormData({ ...emptyCategory, ...item })
    }

    if (type === 'gallery') {
      setFormData({ ...emptyGallery, ...item })
    }

    if (type === 'photo') {
      setFormData({ ...emptyPhoto, ...item })
    }

    setModal(type)
  }

  function closeModal(force = false) {
    if (saving && !force) return

    setModal(null)
    setEditingItem(null)
    setFormData({})
    setError('')
  }

  function updateField(field, value) {
    setFormData((current) => ({
      ...current,
      [field]: value,
    }))
  }

  // Save operations

  async function handleSave(event) {
    event.preventDefault()

    setSaving(true)
    setError('')

    try {
      if (modal === 'category') {
        if (editingItem) {
          await updatePhotographyCategory(editingItem.id, formData)
          showToast('Category updated successfully.')
        } else {
          await addPhotographyCategory(formData)
          showToast('Category created successfully.')
        }
      }

      if (modal === 'gallery') {
        const category = categories.find(
          (item) => item.id === formData.categoryId,
        )

        if (!category) {
          throw new Error('Please select a valid category.')
        }

        const payload = {
          ...formData,
          categoryName: category.name,
        }

        if (editingItem) {
          await updatePhotographyGallery(editingItem.id, payload)

          if (selectedGallery?.id === editingItem.id) {
            setSelectedGallery((current) => ({
              ...current,
              ...payload,
            }))
          }

          showToast('Gallery updated successfully.')
        } else {
          await addPhotographyGallery(payload)
          showToast('Gallery created successfully.')
        }
      }

      if (modal === 'photo') {
        if (!selectedGallery?.id) {
          throw new Error('Please select a gallery first.')
        }

        if (editingItem) {
          await updateGalleryPhoto(
            selectedGallery.id,
            editingItem.id,
            formData,
          )

          showToast('Photograph updated successfully.')
        } else {
          await addGalleryPhoto(selectedGallery.id, formData)
          showToast('Photograph added successfully.')
        }
      }

      closeModal(true)
    } catch (err) {
      console.error('Save failed:', err)
      setError(err.message || 'Something went wrong. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  // Delete operations

  async function handleDelete() {
    if (!deleteTarget) return

    setSaving(true)

    try {
      const { type, item } = deleteTarget

      if (type === 'category') {
        await deletePhotographyCategory(item.id)
        showToast('Category deleted successfully.')
      }

      if (type === 'gallery') {
        await deletePhotographyGallery(item.id)

        if (selectedGallery?.id === item.id) {
          setSelectedGallery(null)
        }

        showToast('Gallery and its photographs deleted.')
      }

      if (type === 'photo') {
        if (!selectedGallery?.id) {
          throw new Error('Please select a gallery first.')
        }

        await deleteGalleryPhoto(selectedGallery.id, item.id)
        showToast('Photograph deleted successfully.')
      }

      setDeleteTarget(null)
    } catch (err) {
      console.error('Delete failed:', err)
      showToast(
        err.message || 'Unable to delete this item.',
        'error',
      )
    } finally {
      setSaving(false)
    }
  }

  // Gallery navigation

  function openGallery(gallery) {
    setSelectedGallery(gallery)
    setSearch('')
  }

  function backToGalleries() {
    setSelectedGallery(null)
  }

  // Loading state

  if (loading) {
    return (
      <div className="flex min-h-[65vh] items-center justify-center">
        <div className="text-center">
          <LoaderCircle
            size={28}
            className="mx-auto animate-spin text-[#A58B69]"
          />
          <p className="mt-4 text-xs uppercase tracking-[0.2em] text-[#88867E]">
            Loading photography
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-8">

      {/* Page header */}

      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="mb-2 text-[11px] font-medium uppercase tracking-[0.25em] text-[#A58B69]">
            Studio Operations
          </p>

          <h1 className="font-serif text-3xl tracking-tight text-[#171A18] sm:text-4xl">
            Photography
          </h1>

          <p className="mt-2 max-w-xl text-sm leading-6 text-[#77766F]">
            Organise your photography collections, manage galleries
            and curate the photographs displayed across your website.
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          {selectedGallery ? (
            <>
              <button
                type="button"
                onClick={backToGalleries}
                className={secondaryButton}
              >
                <ArrowLeft size={16} />
                Back to galleries
              </button>

              <button
                type="button"
                onClick={() => openEditModal('gallery', selectedGallery)}
                className={primaryButton}
              >
                <Pencil size={16} />
                Edit gallery
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => openCreateModal('category')}
                className={secondaryButton}
              >
                <Plus size={16} />
                Add category
              </button>

              <button
                type="button"
                onClick={() => openCreateModal('gallery')}
                disabled={!categories.length}
                className={primaryButton}
              >
                <Plus size={16} />
                Create gallery
              </button>
            </>
          )}
        </div>
      </div>

      {/* Error notice */}

      {error && !modal && (
        <div className="flex items-center gap-3 border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <AlertCircle size={17} />
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setError('')}
            className="ml-auto"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* Statistics */}

      {!selectedGallery && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Total Galleries"
            value={galleries.length}
            icon={Images}
            accent="bg-[#F3F0E8] text-[#A58B69]"
          />

          <StatCard
            label="Published"
            value={publishedGalleries}
            icon={Eye}
            accent="bg-emerald-50 text-emerald-700"
          />

          <StatCard
            label="Drafts"
            value={draftGalleries}
            icon={EyeOff}
            accent="bg-amber-50 text-amber-700"
          />

          <StatCard
            label="Featured"
            value={featuredGalleries}
            icon={Star}
            accent="bg-purple-50 text-purple-700"
          />
        </div>
      )}

      {/* Categories */}

      {!selectedGallery && (
        <section className="border border-[#E4E0D7] bg-white">
          <div className="flex items-center justify-between gap-3 border-b border-[#EAE7E0] p-4 sm:p-5">
            <div>
              <h2 className="font-serif text-xl text-[#171A18]">
                Photography Categories
              </h2>
              <p className="mt-1 text-xs text-[#88867E]">
                Organise your work into collections.
              </p>
            </div>

            <button
              type="button"
              onClick={() => openCreateModal('category')}
              className="border border-[#E5E1D8] p-2.5 text-[#A58B69] transition hover:bg-[#F3F0E8]"
              title="Add category"
            >
              <Plus size={17} />
            </button>
          </div>

          <div className="p-4 sm:p-5">
            {categories.length ? (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-5">
                {categories.map((category) => (
                  <div
                    key={category.id}
                    className={`group relative overflow-hidden border transition ${
                      categoryFilter === category.id
                        ? 'border-[#A58B69]'
                        : 'border-[#E4E0D7] hover:border-[#A58B69]/60'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setCategoryFilter(
                          categoryFilter === category.id
                            ? 'all'
                            : category.id,
                        )
                      }
                      className="block w-full text-left"
                    >
                      <div className="relative h-36 overflow-hidden">
                        <ImagePreview
                          src={category.coverImage}
                          alt={category.name}
                          className="h-full w-full transition duration-500 group-hover:scale-105"
                        />

                        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent" />

                        <h3 className="absolute bottom-3 left-3 right-3 font-serif text-xl text-white">
                          {category.name}
                        </h3>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 p-3">
                        <span className="text-xs text-[#77766F]">
                          {categoryGalleryCount(category.id)} galleries
                        </span>
                        <StatusBadge status={category.status} />
                      </div>
                    </button>

                    <div className="absolute right-2 top-2 flex gap-1">
                      <button
                        type="button"
                        onClick={() => openEditModal('category', category)}
                        className="bg-black/60 p-2 text-white backdrop-blur transition hover:bg-[#A58B69]"
                        title="Edit category"
                      >
                        <Pencil size={13} />
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          setDeleteTarget({
                            type: 'category',
                            item: category,
                          })
                        }
                        className="bg-black/60 p-2 text-white backdrop-blur transition hover:bg-red-600"
                        title="Delete category"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState
                icon={FolderOpen}
                title="No categories created yet"
                description="Create categories such as Weddings, Pre-Wedding, Engagements or Maternity."
                action={
                  <button
                    type="button"
                    onClick={() => openCreateModal('category')}
                    className={primaryButton}
                  >
                    <Plus size={16} />
                    Add first category
                  </button>
                }
              />
            )}
          </div>
        </section>
      )}

      {/* Galleries or selected gallery */}

      <section className="border border-[#E4E0D7] bg-white">

        {selectedGallery ? (
          <>
            {/* Selected gallery information */}

            <div className="border-b border-[#EAE7E0] p-4 sm:p-6">
              <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
                <ImagePreview
                  src={selectedGallery.coverImage}
                  alt={selectedGallery.title}
                  className="h-40 w-full border border-[#E4E0D7] sm:h-32 sm:w-48"
                />

                <div className="min-w-0 flex-1">
                  <div className="mb-3 flex flex-wrap items-center gap-2">
                    <StatusBadge status={selectedGallery.status} />

                    {selectedGallery.featured && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#F3F0E8] px-3 py-1 text-xs text-[#A58B69]">
                        <Star size={12} />
                        Featured
                      </span>
                    )}
                  </div>

                  <h2 className="font-serif text-2xl text-[#171A18]">
                    {selectedGallery.title}
                  </h2>

                  <p className="mt-1 text-xs uppercase tracking-[0.15em] text-[#A58B69]">
                    {selectedGallery.categoryName}
                  </p>

                  {selectedGallery.description && (
                    <p className="mt-3 max-w-2xl text-sm leading-6 text-[#77766F]">
                      {selectedGallery.description}
                    </p>
                  )}
                </div>
              </div>
            </div>

            {/* Photo heading */}

            <div className="flex flex-col gap-3 border-b border-[#EAE7E0] p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
              <div>
                <h3 className="font-serif text-xl text-[#171A18]">
                  Gallery Photographs
                </h3>
                <p className="mt-1 text-xs text-[#88867E]">
                  {photos.length} photographs in this gallery
                </p>
              </div>

              <button
                type="button"
                onClick={() => openCreateModal('photo')}
                className={primaryButton}
              >
                <ImagePlus size={16} />
                Add Photograph
              </button>
            </div>

            <div className="p-4 sm:p-5">
              {photosLoading ? (
                <div className="flex min-h-64 items-center justify-center">
                  <LoaderCircle
                    size={25}
                    className="animate-spin text-[#A58B69]"
                  />
                </div>
              ) : photos.length ? (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
                  {photoPagination.pageItems.map((photo) => (
                    <div
                      key={photo.id}
                      className="group overflow-hidden border border-[#E4E0D7] bg-white"
                    >
                      <div className="relative aspect-[4/5] overflow-hidden bg-[#F3F0E8]">
                        <ImagePreview
                          src={photo.imageUrl}
                          alt={photo.altText || photo.caption}
                          className="h-full w-full transition duration-500 group-hover:scale-105"
                        />

                        <div className="absolute right-2 top-2 flex gap-1">
                          <button
                            type="button"
                            onClick={() => openEditModal('photo', photo)}
                            className="bg-black/60 p-2 text-white backdrop-blur transition hover:bg-[#A58B69]"
                            title="Edit photograph"
                          >
                            <Pencil size={13} />
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              setDeleteTarget({
                                type: 'photo',
                                item: photo,
                              })
                            }
                            className="bg-black/60 p-2 text-white backdrop-blur transition hover:bg-red-600"
                            title="Delete photograph"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </div>

                      <div className="p-4">
                        <p className="truncate text-sm font-medium text-[#171A18]">
                          {photo.caption || 'Untitled photograph'}
                        </p>

                        <p className="mt-1 text-xs text-[#88867E]">
                          Display order: {photo.displayOrder ?? 0}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <EmptyState
                  icon={ImagePlus}
                  title="Your gallery is waiting"
                  description="Add photographs to start building this collection."
                  action={
                    <button
                      type="button"
                      onClick={() => openCreateModal('photo')}
                      className={primaryButton}
                    >
                      <Plus size={16} />
                      Add first photograph
                    </button>
                  }
                />
              )}

              {!photosLoading && photos.length > 0 && (
                <Pagination
                  page={photoPagination.page}
                  totalPages={photoPagination.totalPages}
                  total={photoPagination.total}
                  start={photoPagination.start}
                  end={photoPagination.end}
                  onPageChange={photoPagination.setPage}
                  label="photographs"
                  className="mt-4"
                />
              )}
            </div>
          </>
        ) : (
          <>
            {/* Gallery list heading */}

            <div className="flex flex-col gap-4 border-b border-[#EAE7E0] p-4 sm:p-5 lg:flex-row lg:items-end lg:justify-between">
              <div>
                <h2 className="font-serif text-xl text-[#171A18]">
                  All Galleries
                </h2>
                <p className="mt-1 text-xs text-[#88867E]">
                  Manage individual collections and their photographs.
                </p>
              </div>

              <div className="flex flex-col gap-3 sm:flex-row">
                <div className="relative">
                  <Search
                    size={16}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-[#96938A]"
                  />
                  <input
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Search galleries..."
                    className={`${inputClass} pl-9 sm:w-56`}
                  />
                </div>

                <select
                  value={categoryFilter}
                  onChange={(event) =>
                    setCategoryFilter(event.target.value)
                  }
                  className={`${inputClass} sm:w-44`}
                >
                  <option value="all">All categories</option>
                  {categories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
                </select>

                <select
                  value={statusFilter}
                  onChange={(event) =>
                    setStatusFilter(event.target.value)
                  }
                  className={`${inputClass} sm:w-36`}
                >
                  <option value="all">All statuses</option>
                  {statuses.map((status) => (
                    <option key={status} value={status}>
                      {status}
                    </option>
                  ))}
                </select>

                <div className="flex border border-[#E5E1D8] p-1">
                  <button
                    type="button"
                    onClick={() => setViewMode('grid')}
                    className={`p-2 ${
                      viewMode === 'grid'
                        ? 'bg-[#F3F0E8] text-[#A58B69]'
                        : 'text-[#88867E]'
                    }`}
                    title="Grid view"
                  >
                    <LayoutGrid size={17} />
                  </button>

                  <button
                    type="button"
                    onClick={() => setViewMode('list')}
                    className={`p-2 ${
                      viewMode === 'list'
                        ? 'bg-[#F3F0E8] text-[#A58B69]'
                        : 'text-[#88867E]'
                    }`}
                    title="List view"
                  >
                    <List size={17} />
                  </button>
                </div>
              </div>
            </div>

            <div className="p-4 sm:p-5">
              {filteredGalleries.length ? (
                viewMode === 'grid' ? (
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
                    {galleryPagination.pageItems.map((gallery) => (
                      <div
                        key={gallery.id}
                        className="group overflow-hidden border border-[#E4E0D7] bg-white transition hover:border-[#A58B69]/60"
                      >
                        <button
                          type="button"
                          onClick={() => openGallery(gallery)}
                          className="block w-full text-left"
                        >
                          <div className="relative aspect-[16/10] overflow-hidden bg-[#F3F0E8]">
                            <ImagePreview
                              src={gallery.coverImage}
                              alt={gallery.title}
                              className="h-full w-full transition duration-700 group-hover:scale-105"
                            />

                            <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />

                            <div className="absolute left-3 top-3 flex flex-wrap gap-2">
                              <StatusBadge status={gallery.status} />

                              {gallery.featured && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-black/50 px-2.5 py-1 text-xs text-[#F3F0E8] backdrop-blur">
                                  <Star size={11} />
                                  Featured
                                </span>
                              )}
                            </div>

                            <div className="absolute bottom-3 left-4 right-4">
                              <p className="text-[10px] uppercase tracking-[0.2em] text-[#E3CBA8]">
                                {gallery.categoryName}
                              </p>

                              <h3 className="mt-1 font-serif text-xl text-white">
                                {gallery.title}
                              </h3>
                            </div>
                          </div>
                        </button>

                        <div className="flex items-center justify-between gap-3 border-t border-[#EEEAE3] px-4 py-3">
                          <span className="text-xs text-[#88867E]">
                            Display order: {gallery.displayOrder ?? 0}
                          </span>

                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() =>
                                openEditModal('gallery', gallery)
                              }
                              className="p-2 text-[#77766F] transition hover:bg-[#F3F0E8] hover:text-[#A58B69]"
                              title="Edit gallery"
                            >
                              <Pencil size={15} />
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                setDeleteTarget({
                                  type: 'gallery',
                                  item: gallery,
                                })
                              }
                              className="p-2 text-[#77766F] transition hover:bg-red-50 hover:text-red-600"
                              title="Delete gallery"
                            >
                              <Trash2 size={15} />
                            </button>

                            <button
                              type="button"
                              onClick={() => openGallery(gallery)}
                              className="p-2 text-[#A58B69] transition hover:bg-[#F3F0E8]"
                              title="Manage photographs"
                            >
                              <ChevronRight size={17} />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="divide-y divide-[#EEEAE3] border border-[#E4E0D7]">
                    {galleryPagination.pageItems.map((gallery) => (
                      <div
                        key={gallery.id}
                        className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center"
                      >
                        <ImagePreview
                          src={gallery.coverImage}
                          alt={gallery.title}
                          className="h-28 w-full border border-[#E4E0D7] sm:h-20 sm:w-28"
                        />

                        <button
                          type="button"
                          onClick={() => openGallery(gallery)}
                          className="min-w-0 flex-1 text-left"
                        >
                          <p className="font-serif text-lg text-[#171A18]">
                            {gallery.title}
                          </p>

                          <p className="mt-1 text-[10px] uppercase tracking-[0.14em] text-[#A58B69]">
                            {gallery.categoryName}
                          </p>

                          {gallery.description && (
                            <p className="mt-1 line-clamp-1 text-xs text-[#88867E]">
                              {gallery.description}
                            </p>
                          )}
                        </button>

                        <StatusBadge status={gallery.status} />

                        {gallery.featured && (
                          <Star
                            size={16}
                            className="text-[#A58B69]"
                          />
                        )}

                        <div className="flex gap-1">
                          <button
                            type="button"
                            onClick={() =>
                              openEditModal('gallery', gallery)
                            }
                            className="p-2 text-[#77766F] hover:bg-[#F3F0E8]"
                            title="Edit gallery"
                          >
                            <Pencil size={15} />
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              setDeleteTarget({
                                type: 'gallery',
                                item: gallery,
                              })
                            }
                            className="p-2 text-[#77766F] hover:bg-red-50 hover:text-red-600"
                            title="Delete gallery"
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )
              ) : (
                <EmptyState
                  icon={Images}
                  title={
                    galleries.length
                      ? 'No matching galleries'
                      : 'Your photography collection starts here'
                  }
                  description={
                    galleries.length
                      ? 'Try changing your search or filters.'
                      : 'Create your first gallery and begin organising your photography portfolio.'
                  }
                  action={
                    !galleries.length && categories.length ? (
                      <button
                        type="button"
                        onClick={() => openCreateModal('gallery')}
                        className={primaryButton}
                      >
                        <Plus size={16} />
                        Create your first gallery
                      </button>
                    ) : null
                  }
                />
              )}

              {filteredGalleries.length > 0 && (
                <Pagination
                  page={galleryPagination.page}
                  totalPages={galleryPagination.totalPages}
                  total={galleryPagination.total}
                  start={galleryPagination.start}
                  end={galleryPagination.end}
                  onPageChange={galleryPagination.setPage}
                  label="galleries"
                  className="mt-4"
                />
              )}
            </div>
          </>
        )}
      </section>

      {/* Create / Edit Modal */}

      {modal && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-[#171A18]/60 p-4 backdrop-blur-sm"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              closeModal()
            }
          }}
        >
          <div className="my-auto flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden bg-[#F3F0E8] shadow-2xl">
            <div className="flex items-start justify-between border-b border-[#DED9CF] px-6 py-5 sm:px-8">
              <div>
                <p className="text-[10px] uppercase tracking-[0.25em] text-[#A58B69]">
                  Photography Management
                </p>

                <h2 className="mt-2 font-serif text-2xl text-[#171A18]">
                  {editingItem ? 'Edit' : 'Create'}{' '}
                  {modal === 'category'
                    ? 'Category'
                    : modal === 'gallery'
                      ? 'Gallery'
                      : 'Photograph'}
                </h2>
              </div>

              <button
                type="button"
                onClick={closeModal}
                disabled={saving}
                className="p-2 text-[#77766F] transition hover:bg-white disabled:opacity-50"
                aria-label="Close modal"
              >
                <X size={20} />
              </button>
            </div>

            <form
              onSubmit={handleSave}
              className="overflow-y-auto px-6 py-6 sm:px-8"
            >
              <div className="space-y-7">

                {modal === 'category' && (
                  <section>
                    <SectionTitle>Category Details</SectionTitle>

                    <div className="space-y-5">
                      <FormField label="Category Name *">
                        <input
                          required
                          value={formData.name || ''}
                          onChange={(event) =>
                            updateField('name', event.target.value)
                          }
                          placeholder="e.g. Weddings"
                          className={inputClass}
                        />
                      </FormField>

                      <FormField
                        label="URL Slug"
                        hint="Leave blank to generate a slug from the category name."
                      >
                        <input
                          value={formData.slug || ''}
                          onChange={(event) =>
                            updateField('slug', event.target.value)
                          }
                          placeholder="weddings"
                          className={inputClass}
                        />
                      </FormField>

                      <FormField label="Description">
                        <textarea
                          rows={3}
                          value={formData.description || ''}
                          onChange={(event) =>
                            updateField('description', event.target.value)
                          }
                          placeholder="Describe this photography category..."
                          className={inputClass}
                        />
                      </FormField>

                      <FormField
                        label="Cover Image URL"
                        hint="For Google Drive, set access to Anyone with the link."
                      >
                        <input
                          type="url"
                          value={formData.coverImage || ''}
                          onChange={(event) =>
                            updateField('coverImage', event.target.value)
                          }
                          placeholder="https://..."
                          className={inputClass}
                        />
                      </FormField>

                      {formData.coverImage && (
                        <ImagePreview
                          src={formData.coverImage}
                          alt="Category cover preview"
                          className="h-44 w-full border border-[#DED9CF]"
                        />
                      )}

                      <div className="grid gap-5 sm:grid-cols-2">
                        <FormField label="Display Order">
                          <input
                            type="number"
                            value={formData.displayOrder ?? 0}
                            onChange={(event) =>
                              updateField(
                                'displayOrder',
                                event.target.value,
                              )
                            }
                            className={inputClass}
                          />
                        </FormField>

                        <FormField label="Status">
                          <select
                            value={formData.status || 'Published'}
                            onChange={(event) =>
                              updateField('status', event.target.value)
                            }
                            className={inputClass}
                          >
                            {statuses.map((status) => (
                              <option key={status} value={status}>
                                {status}
                              </option>
                            ))}
                          </select>
                        </FormField>
                      </div>
                    </div>
                  </section>
                )}

                {modal === 'gallery' && (
                  <>
                    <section>
                      <SectionTitle>Gallery Details</SectionTitle>

                      <div className="space-y-5">
                        <FormField label="Gallery Title *">
                          <input
                            required
                            value={formData.title || ''}
                            onChange={(event) =>
                              updateField('title', event.target.value)
                            }
                            placeholder="e.g. A Wedding in Coorg"
                            className={inputClass}
                          />
                        </FormField>

                        <FormField label="Photography Category *">
                          <select
                            required
                            value={formData.categoryId || ''}
                            onChange={(event) => {
                              const category = categories.find(
                                (item) =>
                                  item.id === event.target.value,
                              )

                              setFormData((current) => ({
                                ...current,
                                categoryId: event.target.value,
                                categoryName: category?.name || '',
                              }))
                            }}
                            className={inputClass}
                          >
                            <option value="">Select category</option>
                            {categories.map((category) => (
                              <option
                                key={category.id}
                                value={category.id}
                              >
                                {category.name}
                              </option>
                            ))}
                          </select>
                        </FormField>

                        <FormField label="Description">
                          <textarea
                            rows={3}
                            value={formData.description || ''}
                            onChange={(event) =>
                              updateField(
                                'description',
                                event.target.value,
                              )
                            }
                            placeholder="Write a short description of this gallery..."
                            className={inputClass}
                          />
                        </FormField>

                        <FormField
                          label="Cover Image URL"
                          hint="For Google Drive, set access to Anyone with the link."
                        >
                          <input
                            type="url"
                            value={formData.coverImage || ''}
                            onChange={(event) =>
                              updateField(
                                'coverImage',
                                event.target.value,
                              )
                            }
                            placeholder="https://..."
                            className={inputClass}
                          />
                        </FormField>

                        {formData.coverImage && (
                          <ImagePreview
                            src={formData.coverImage}
                            alt="Gallery cover preview"
                            className="h-48 w-full border border-[#DED9CF]"
                          />
                        )}

                        <div className="grid gap-5 sm:grid-cols-2">
                          <FormField label="Display Order">
                            <input
                              type="number"
                              value={formData.displayOrder ?? 0}
                              onChange={(event) =>
                                updateField(
                                  'displayOrder',
                                  event.target.value,
                                )
                              }
                              className={inputClass}
                            />
                          </FormField>

                          <FormField label="Status">
                            <select
                              value={formData.status || 'Draft'}
                              onChange={(event) =>
                                updateField('status', event.target.value)
                              }
                              className={inputClass}
                            >
                              {statuses.map((status) => (
                                <option key={status} value={status}>
                                  {status}
                                </option>
                              ))}
                            </select>
                          </FormField>
                        </div>

                        <label className="flex cursor-pointer items-center justify-between border border-[#DED9CF] bg-white p-4">
                          <div className="flex items-center gap-3">
                            <Star
                              size={18}
                              className="text-[#A58B69]"
                            />
                            <div>
                              <p className="text-sm font-medium text-[#171A18]">
                                Featured Gallery
                              </p>
                              <p className="mt-1 text-xs text-[#88867E]">
                                Highlight this gallery on the website.
                              </p>
                            </div>
                          </div>

                          <input
                            type="checkbox"
                            checked={Boolean(formData.featured)}
                            onChange={(event) =>
                              updateField(
                                'featured',
                                event.target.checked,
                              )
                            }
                            className="h-4 w-4 accent-[#A58B69]"
                          />
                        </label>
                      </div>
                    </section>
                  </>
                )}

                {modal === 'photo' && (
                  <section>
                    <SectionTitle>Photograph Details</SectionTitle>

                    <div className="space-y-5">
                      <FormField
                        label="Photograph URL *"
                        hint="Google Drive sharing links work when access is set to Anyone with the link."
                      >
                        <input
                          required
                          type="url"
                          value={formData.imageUrl || ''}
                          onChange={(event) =>
                            updateField('imageUrl', event.target.value)
                          }
                          placeholder="https://..."
                          className={inputClass}
                        />
                      </FormField>

                      {formData.imageUrl && (
                        <div className="border border-[#DED9CF] bg-white p-2">
                          <ImagePreview
                            src={formData.imageUrl}
                            alt="Photograph preview"
                            className="max-h-72 w-full object-contain"
                          />
                        </div>
                      )}

                      <FormField label="Caption">
                        <input
                          value={formData.caption || ''}
                          onChange={(event) =>
                            updateField('caption', event.target.value)
                          }
                          placeholder="A beautiful moment..."
                          className={inputClass}
                        />
                      </FormField>

                      <FormField label="Alt Text">
                        <input
                          value={formData.altText || ''}
                          onChange={(event) =>
                            updateField('altText', event.target.value)
                          }
                          placeholder="Describe the photograph for accessibility"
                          className={inputClass}
                        />
                      </FormField>

                      <FormField label="Display Order">
                        <input
                          type="number"
                          value={formData.displayOrder ?? 0}
                          onChange={(event) =>
                            updateField(
                              'displayOrder',
                              event.target.value,
                            )
                          }
                          className={inputClass}
                        />
                      </FormField>
                    </div>
                  </section>
                )}
              </div>

              {error && (
                <div className="mt-5 flex items-start gap-2 border border-red-200 bg-red-50 p-3 text-sm leading-5 text-red-700">
                  <AlertCircle size={16} className="mt-0.5 shrink-0" />
                  {error}
                </div>
              )}

              <div className="mt-7 flex flex-col-reverse gap-3 border-t border-[#DED9CF] pt-5 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={closeModal}
                  disabled={saving}
                  className={secondaryButton}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={saving}
                  className={primaryButton}
                >
                  {saving ? (
                    <LoaderCircle
                      size={16}
                      className="animate-spin"
                    />
                  ) : (
                    <Save size={16} />
                  )}

                  {saving
                    ? 'Saving...'
                    : editingItem
                      ? 'Update'
                      : 'Create'}
                  {' '}
                  {modal === 'category'
                    ? 'Category'
                    : modal === 'gallery'
                      ? 'Gallery'
                      : 'Photograph'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete confirmation */}

      {deleteTarget && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center bg-[#171A18]/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md bg-[#F3F0E8] p-6 shadow-2xl">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-red-600">
              <Trash2 size={21} />
            </div>

            <h2 className="mt-5 font-serif text-2xl text-[#171A18]">
              Delete this{' '}
              {deleteTarget.type === 'photo'
                ? 'photograph'
                : deleteTarget.type}?
            </h2>

            <p className="mt-2 text-sm leading-6 text-[#77766F]">
              {deleteTarget.type === 'gallery'
                ? `“${deleteTarget.item.title}” and all photographs inside this gallery will be permanently deleted.`
                : deleteTarget.type === 'category'
                  ? `“${deleteTarget.item.name}” will be deleted. Categories containing galleries cannot be deleted.`
                  : 'This photograph will be permanently removed from the gallery.'}
            </p>

            <div className="mt-7 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <button
                type="button"
                disabled={saving}
                onClick={() => setDeleteTarget(null)}
                className={secondaryButton}
              >
                Cancel
              </button>

              <button
                type="button"
                disabled={saving}
                onClick={handleDelete}
                className="inline-flex items-center justify-center gap-2 bg-red-600 px-5 py-3 text-sm text-white transition hover:bg-red-700 disabled:opacity-50"
              >
                {saving && (
                  <LoaderCircle
                    size={16}
                    className="animate-spin"
                  />
                )}
                {saving ? 'Deleting...' : 'Delete permanently'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast notification */}

      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-[120] flex max-w-[calc(100vw-2.5rem)] items-center gap-3 border px-4 py-3 shadow-xl ${
            toast.type === 'error'
              ? 'border-red-200 bg-white text-red-700'
              : 'border-emerald-200 bg-white text-emerald-700'
          }`}
        >
          {toast.type === 'error' ? (
            <AlertCircle size={17} />
          ) : (
            <CheckCircle2 size={17} />
          )}

          <span className="text-sm">{toast.message}</span>

          <button
            type="button"
            onClick={() => setToast(null)}
            className="ml-2 opacity-70 hover:opacity-100"
            aria-label="Dismiss notification"
          >
            <X size={15} />
          </button>
        </div>
      )}
    </div>
  )
}
