
import { useEffect, useMemo, useState } from 'react'
import {
  Package,
  Plus,
  Search,
  Pencil,
  Trash2,
  X,
  Clock,
  Star,
  Camera,
  Check,
  LoaderCircle,
  Image,
} from 'lucide-react'

import usePagination from '../hooks/usePagination'
import Pagination from '../components/Pagination'
import {
  subscribeToPackages,
  addPackage,
  updatePackage,
  deletePackage,
} from '../services/packageService'

const categories = [
  'Wedding',
  'Pre-Wedding',
  'Engagement',
  'Maternity',
  'Newborn',
  'Birthday',
  'Portrait',
  'Corporate',
  'Other',
]

const emptyForm = {
  name: '',
  category: 'Wedding',
  description: '',
  price: '',
  duration: '',
  deliverables: [''],
  addOns: [],
  featured: false,
  status: 'Active',
}

function formatPrice(value) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Number(value) || 0)
}

function StatCard({ label, value, icon: Icon, detail }) {
  return (
    <div className="rounded-2xl border border-[#E8E5DE] bg-white p-5">
      <div className="flex items-center justify-between">
        <p className="text-sm text-[#777D75]">{label}</p>
        <div className="rounded-xl bg-[#A58B69]/10 p-2.5 text-[#A58B69]">
          <Icon size={19} />
        </div>
      </div>
      <p className="mt-4 text-2xl font-semibold text-[#252A25]">{value}</p>
      <p className="mt-1 text-xs text-[#92978F]">{detail}</p>
    </div>
  )
}

export default function Packages() {
  const [packages, setPackages] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('All')
  const [statusFilter, setStatusFilter] = useState('All')
  const [modalOpen, setModalOpen] = useState(false)
  const [editingPackage, setEditingPackage] = useState(null)
  const [form, setForm] = useState(emptyForm)
  const [saving, setSaving] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleting, setDeleting] = useState(false)
  const [toast, setToast] = useState('')

  useEffect(() => {
    const unsubscribe = subscribeToPackages(
      (data) => {
        setPackages(data)
        setLoading(false)
        setError('')
      },
      (err) => {
        console.error(err)
        setError(
          'Unable to load packages. Please check your connection and permissions.',
        )
        setLoading(false)
      },
    )

    return unsubscribe
  }, [])

  const stats = useMemo(() => ({
    total: packages.length,
    active: packages.filter((item) => item.status === 'Active').length,
    featured: packages.filter((item) => item.featured).length,
    categories: new Set(packages.map((item) => item.category)).size,
  }), [packages])

  const filteredPackages = useMemo(() => {
    return packages.filter((item) => {
      const searchMatch = [
        item.name,
        item.category,
        item.description,
      ]
        .join(' ')
        .toLowerCase()
        .includes(search.toLowerCase())

      const categoryMatch =
        categoryFilter === 'All' || item.category === categoryFilter

      const statusMatch =
        statusFilter === 'All' ||
        (item.status || 'Active') === statusFilter

      return searchMatch && categoryMatch && statusMatch
    })
  }, [packages, search, categoryFilter, statusFilter])

  const pagination = usePagination(
    filteredPackages,
    `${search}|${categoryFilter}|${statusFilter}`,
  )

  function showToast(message) {
    setToast(message)
    window.setTimeout(() => setToast(''), 2800)
  }

  function openAddModal() {
    setError('')
    setEditingPackage(null)
    setForm({ ...emptyForm, deliverables: [''], addOns: [] })
    setModalOpen(true)
  }

  function openEditModal(item) {
    setError('')
    setEditingPackage(item)
    setForm({
      name: item.name || '',
      category: item.category || 'Wedding',
      description: item.description || '',
      price: item.price ?? '',
      duration: item.duration || '',
      deliverables: item.deliverables?.length
        ? [...item.deliverables]
        : [''],
      addOns: item.addOns?.map((addon) => ({ ...addon })) || [],
      featured: Boolean(item.featured),
      status: item.status || 'Active',
    })
    setModalOpen(true)
  }

  function closeModal() {
    if (saving) return

    setModalOpen(false)
    setEditingPackage(null)
    setForm(emptyForm)
  }

  function updateField(field, value) {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }))
  }

  function updateDeliverable(index, value) {
    setForm((previous) => ({
      ...previous,
      deliverables: previous.deliverables.map((item, itemIndex) =>
        itemIndex === index ? value : item,
      ),
    }))
  }

  function addDeliverable() {
    setForm((previous) => ({
      ...previous,
      deliverables: [...previous.deliverables, ''],
    }))
  }

  function removeDeliverable(index) {
    setForm((previous) => ({
      ...previous,
      deliverables: previous.deliverables.filter(
        (_, itemIndex) => itemIndex !== index,
      ),
    }))
  }

  function addAddOn() {
    setForm((previous) => ({
      ...previous,
      addOns: [...previous.addOns, { name: '', price: '' }],
    }))
  }

  function updateAddOn(index, field, value) {
    setForm((previous) => ({
      ...previous,
      addOns: previous.addOns.map((item, itemIndex) =>
        itemIndex === index ? { ...item, [field]: value } : item,
      ),
    }))
  }

  function removeAddOn(index) {
    setForm((previous) => ({
      ...previous,
      addOns: previous.addOns.filter(
        (_, itemIndex) => itemIndex !== index,
      ),
    }))
  }

  async function handleSubmit(event) {
    event.preventDefault()

    setError('')

    if (!form.name.trim()) {
      setError('Please enter a package name.')
      return
    }

    if (!form.price || Number(form.price) < 0 || !Number.isFinite(Number(form.price))) {
      setError('Please enter a valid package price.')
      return
    }

    setSaving(true)

    try {
      const payload = {
        ...form,
        name: form.name.trim(),
        description: form.description.trim(),
        price: Number(form.price),
        deliverables: form.deliverables
          .map((item) => item.trim())
          .filter(Boolean),
        addOns: form.addOns
          .map((item) => ({
            name: item.name.trim(),
            price: Number(item.price) || 0,
          }))
          .filter((item) => item.name),
      }

      if (editingPackage) {
        await updatePackage(editingPackage.id, payload)
        showToast('Package updated successfully.')
      } else {
        await addPackage(payload)
        showToast('Package created successfully.')
      }

      setModalOpen(false)
      setEditingPackage(null)
      setForm(emptyForm)
    } catch (err) {
      console.error(err)
      setError(err.message || 'Something went wrong.')
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete() {
    if (!deleteTarget || deleting) return

    setDeleting(true)

    try {
      await deletePackage(deleteTarget.id)
      setDeleteTarget(null)
      showToast('Package deleted successfully.')
    } catch (err) {
      console.error(err)
      setError(err.message || 'Unable to delete package.')
      setDeleteTarget(null)
    } finally {
      setDeleting(false)
    }
  }

  async function toggleFeatured(item) {
    try {
      await updatePackage(item.id, {
        ...item,
        featured: !item.featured,
      })

      showToast(
        item.featured
          ? 'Featured status removed.'
          : 'Package featured.',
      )
    } catch (err) {
      console.error(err)
      setError(err.message || 'Unable to update package.')
    }
  }

  async function toggleStatus(item) {
    try {
      await updatePackage(item.id, {
        ...item,
        status: item.status === 'Active' ? 'Inactive' : 'Active',
      })

      showToast('Package status updated.')
    } catch (err) {
      console.error(err)
      setError(err.message || 'Unable to update package status.')
    }
  }

  return (
    <div className="min-h-screen space-y-7 bg-[#F7F6F2] p-4 sm:p-6 lg:p-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs uppercase tracking-[0.25em] text-[#A58B69]">
            Business Management
          </p>

          <h1 className="mt-2 font-serif text-3xl text-[#252A25] sm:text-4xl">
            Photography Packages
          </h1>

          <p className="mt-2 text-sm text-[#777D75]">
            Manage your studio services, pricing and package inclusions.
          </p>
        </div>

        <button
          onClick={openAddModal}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#252A25] px-5 py-3 text-sm font-medium text-white transition hover:bg-[#3B433B]"
        >
          <Plus size={17} />
          Create Package
        </button>
      </div>

      {error && (
        <div className="flex items-center justify-between rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
          <button onClick={() => setError('')}>
            <X size={17} />
          </button>
        </div>
      )}

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <StatCard
          label="Total Packages"
          value={stats.total}
          icon={Package}
          detail="All studio packages"
        />

        <StatCard
          label="Active Packages"
          value={stats.active}
          icon={Check}
          detail="Available for clients"
        />

        <StatCard
          label="Featured"
          value={stats.featured}
          icon={Star}
          detail="Highlighted packages"
        />

        <StatCard
          label="Categories"
          value={stats.categories}
          icon={Camera}
          detail="Photography services"
        />
      </div>

      <div className="flex flex-col gap-3 rounded-2xl border border-[#E8E5DE] bg-white p-4 lg:flex-row">
        <div className="relative flex-1">
          <Search
            size={17}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-[#92978F]"
          />

          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search packages..."
            className="w-full rounded-xl border border-[#E8E5DE] py-3 pl-10 pr-4 text-sm outline-none focus:border-[#A58B69]"
          />
        </div>

        <select
          value={categoryFilter}
          onChange={(event) => setCategoryFilter(event.target.value)}
          className="rounded-xl border border-[#E8E5DE] bg-white px-4 py-3 text-sm outline-none focus:border-[#A58B69]"
        >
          <option value="All">All Categories</option>
          {categories.map((category) => (
            <option key={category} value={category}>
              {category}
            </option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(event) => setStatusFilter(event.target.value)}
          className="rounded-xl border border-[#E8E5DE] bg-white px-4 py-3 text-sm outline-none focus:border-[#A58B69]"
        >
          <option value="All">All Statuses</option>
          <option value="Active">Active</option>
          <option value="Inactive">Inactive</option>
        </select>
      </div>

      {loading ? (
        <div className="flex items-center justify-center rounded-2xl border border-[#E8E5DE] bg-white py-20 text-[#A58B69]">
          <LoaderCircle className="animate-spin" size={25} />
          <span className="ml-3 text-sm">Loading packages...</span>
        </div>
      ) : filteredPackages.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#D9D5CC] bg-white px-6 py-20 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#A58B69]/10 text-[#A58B69]">
            <Image size={25} />
          </div>

          <h3 className="mt-4 font-serif text-xl text-[#252A25]">
            No packages found
          </h3>

          <p className="mt-2 text-sm text-[#92978F]">
            Create your first photography package to get started.
          </p>

          <button
            onClick={openAddModal}
            className="mt-5 rounded-xl bg-[#252A25] px-5 py-2.5 text-sm text-white"
          >
            Create Package
          </button>
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 2xl:grid-cols-3">
          {pagination.pageItems.map((item) => (
            <div
              key={item.id}
              className="overflow-hidden rounded-2xl border border-[#E8E5DE] bg-white transition hover:-translate-y-1 hover:shadow-lg hover:shadow-black/[0.04]"
            >
              <div className="relative flex h-32 items-center justify-center bg-gradient-to-br from-[#EAE5DB] to-[#D8D0C2]">
                <Camera
                  size={34}
                  strokeWidth={1.2}
                  className="text-[#A58B69]"
                />

                <div className="absolute left-4 top-4 flex gap-2">
                  <span className="rounded-full bg-white/80 px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#555B53]">
                    {item.category}
                  </span>

                  {item.featured && (
                    <span className="flex items-center gap-1 rounded-full bg-[#A58B69] px-3 py-1 text-[10px] font-semibold text-white">
                      <Star size={11} fill="currentColor" />
                      Featured
                    </span>
                  )}
                </div>

                <span
                  className={`absolute right-4 top-4 rounded-full px-3 py-1 text-[10px] font-semibold ${
                    (item.status || 'Active') === 'Active'
                      ? 'bg-emerald-50 text-emerald-700'
                      : 'bg-white/80 text-[#777D75]'
                  }`}
                >
                  {item.status || 'Active'}
                </span>
              </div>

              <div className="p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-serif text-xl text-[#252A25]">
                      {item.name}
                    </h3>

                    {item.duration && (
                      <p className="mt-1 flex items-center gap-1.5 text-xs text-[#92978F]">
                        <Clock size={13} />
                        {item.duration}
                      </p>
                    )}
                  </div>

                  <p className="whitespace-nowrap text-lg font-semibold text-[#A58B69]">
                    {formatPrice(item.price)}
                  </p>
                </div>

                {item.description && (
                  <p className="mt-4 line-clamp-2 text-sm leading-6 text-[#777D75]">
                    {item.description}
                  </p>
                )}

                <div className="mt-5 border-t border-[#EEECE6] pt-4">
                  <p className="mb-3 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#92978F]">
                    Package includes
                  </p>

                  {item.deliverables?.length ? (
                    <div className="space-y-2">
                      {item.deliverables.slice(0, 4).map((deliverable, index) => (
                        <p
                          key={`${item.id}-${index}`}
                          className="flex items-start gap-2 text-xs text-[#555B53]"
                        >
                          <Check
                            size={14}
                            className="mt-0.5 shrink-0 text-[#A58B69]"
                          />
                          {deliverable}
                        </p>
                      ))}

                      {item.deliverables.length > 4 && (
                        <p className="text-xs text-[#92978F]">
                          +{item.deliverables.length - 4} more inclusions
                        </p>
                      )}
                    </div>
                  ) : (
                    <p className="text-xs text-[#92978F]">
                      No inclusions added.
                    </p>
                  )}
                </div>

                {item.addOns?.length > 0 && (
                  <div className="mt-4 rounded-xl bg-[#F7F6F2] p-3">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-[#92978F]">
                      Optional add-ons
                    </p>

                    <div className="mt-2 space-y-1">
                      {item.addOns.map((addon, index) => (
                        <div
                          key={`${item.id}-addon-${index}`}
                          className="flex justify-between gap-3 text-xs text-[#555B53]"
                        >
                          <span>{addon.name}</span>
                          <span className="shrink-0 font-medium">
                            {formatPrice(addon.price)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-[#EEECE6] pt-4">
                  <button
                    onClick={() => toggleFeatured(item)}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs ${
                      item.featured
                        ? 'bg-[#A58B69]/10 text-[#A58B69]'
                        : 'text-[#777D75] hover:bg-[#F7F6F2]'
                    }`}
                  >
                    <Star size={14} />
                    {item.featured ? 'Featured' : 'Feature'}
                  </button>

                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => toggleStatus(item)}
                      className="rounded-lg px-3 py-2 text-xs text-[#777D75] hover:bg-[#F7F6F2]"
                    >
                      {item.status === 'Active' ? 'Deactivate' : 'Activate'}
                    </button>

                    <button
                      onClick={() => openEditModal(item)}
                      className="rounded-lg p-2 text-[#777D75] hover:bg-[#F7F6F2] hover:text-[#A58B69]"
                      title="Edit package"
                    >
                      <Pencil size={16} />
                    </button>

                    <button
                      onClick={() => setDeleteTarget(item)}
                      className="rounded-lg p-2 text-[#777D75] hover:bg-red-50 hover:text-red-600"
                      title="Delete package"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {!loading && filteredPackages.length > 0 && (
        <Pagination
          page={pagination.page}
          totalPages={pagination.totalPages}
          total={pagination.total}
          start={pagination.start}
          end={pagination.end}
          onPageChange={pagination.setPage}
          label="packages"
          className="mt-5 border border-[#E8E5DE] bg-white"
        />
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-3 sm:p-5">
          <div className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#EEECE6] px-6 py-5">
              <div>
                <p className="text-[10px] uppercase tracking-[0.2em] text-[#A58B69]">
                  Business Management
                </p>

                <h2 className="mt-1 font-serif text-2xl text-[#252A25]">
                  {editingPackage ? 'Edit Package' : 'Create Package'}
                </h2>
              </div>

              <button
                onClick={closeModal}
                className="rounded-lg p-2 text-[#777D75] hover:bg-[#F7F6F2]"
              >
                <X size={19} />
              </button>
            </div>

            <form
              id="package-form"
              onSubmit={handleSubmit}
              className="flex-1 space-y-5 overflow-y-auto px-6 py-5"
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-2 block text-xs font-medium text-[#555B53]">
                    Package name *
                  </label>

                  <input
                    required
                    value={form.name}
                    onChange={(event) => updateField('name', event.target.value)}
                    placeholder="e.g. Signature Wedding Collection"
                    className="w-full rounded-xl border border-[#E8E5DE] px-4 py-3 text-sm outline-none focus:border-[#A58B69]"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-xs font-medium text-[#555B53]">
                    Category *
                  </label>

                  <select
                    value={form.category}
                    onChange={(event) => updateField('category', event.target.value)}
                    className="w-full rounded-xl border border-[#E8E5DE] bg-white px-4 py-3 text-sm outline-none focus:border-[#A58B69]"
                  >
                    {categories.map((category) => (
                      <option key={category} value={category}>
                        {category}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-2 block text-xs font-medium text-[#555B53]">
                    Price (₹) *
                  </label>

                  <input
                    required
                    type="number"
                    min="0"
                    step="1"
                    value={form.price}
                    onChange={(event) => updateField('price', event.target.value)}
                    placeholder="75000"
                    className="w-full rounded-xl border border-[#E8E5DE] px-4 py-3 text-sm outline-none focus:border-[#A58B69]"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-xs font-medium text-[#555B53]">
                    Duration
                  </label>

                  <input
                    value={form.duration}
                    onChange={(event) => updateField('duration', event.target.value)}
                    placeholder="e.g. 2 days"
                    className="w-full rounded-xl border border-[#E8E5DE] px-4 py-3 text-sm outline-none focus:border-[#A58B69]"
                  />
                </div>
              </div>

              <div>
                <label className="mb-2 block text-xs font-medium text-[#555B53]">
                  Description
                </label>

                <textarea
                  rows={3}
                  value={form.description}
                  onChange={(event) => updateField('description', event.target.value)}
                  placeholder="Describe the experience and what makes this package special..."
                  className="w-full resize-none rounded-xl border border-[#E8E5DE] px-4 py-3 text-sm outline-none focus:border-[#A58B69]"
                />
              </div>

              <div>
                <div className="mb-3 flex items-center justify-between">
                  <label className="text-xs font-medium text-[#555B53]">
                    Package inclusions
                  </label>

                  <button
                    type="button"
                    onClick={addDeliverable}
                    className="text-xs font-medium text-[#A58B69]"
                  >
                    + Add inclusion
                  </button>
                </div>

                <div className="space-y-2">
                  {form.deliverables.map((item, index) => (
                    <div key={index} className="flex gap-2">
                      <input
                        value={item}
                        onChange={(event) => updateDeliverable(index, event.target.value)}
                        placeholder="e.g. Traditional photography"
                        className="min-w-0 flex-1 rounded-xl border border-[#E8E5DE] px-4 py-2.5 text-sm outline-none focus:border-[#A58B69]"
                      />

                      {form.deliverables.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeDeliverable(index)}
                          className="rounded-lg p-2 text-[#92978F] hover:bg-red-50 hover:text-red-600"
                        >
                          <X size={16} />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <div className="mb-3 flex items-center justify-between">
                  <label className="text-xs font-medium text-[#555B53]">
                    Optional add-ons
                  </label>

                  <button
                    type="button"
                    onClick={addAddOn}
                    className="text-xs font-medium text-[#A58B69]"
                  >
                    + Add add-on
                  </button>
                </div>

                <div className="space-y-2">
                  {form.addOns.map((item, index) => (
                    <div key={index} className="flex flex-col gap-2 sm:flex-row">
                      <input
                        value={item.name}
                        onChange={(event) => updateAddOn(index, 'name', event.target.value)}
                        placeholder="Add-on name"
                        className="min-w-0 flex-1 rounded-xl border border-[#E8E5DE] px-4 py-2.5 text-sm outline-none focus:border-[#A58B69]"
                      />

                      <input
                        type="number"
                        min="0"
                        value={item.price}
                        onChange={(event) => updateAddOn(index, 'price', event.target.value)}
                        placeholder="Price (₹)"
                        className="w-full rounded-xl border border-[#E8E5DE] px-4 py-2.5 text-sm outline-none focus:border-[#A58B69] sm:w-32"
                      />

                      <button
                        type="button"
                        onClick={() => removeAddOn(index)}
                        className="self-end rounded-lg p-2 text-[#92978F] hover:bg-red-50 hover:text-red-600"
                      >
                        <X size={16} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex flex-col gap-3 rounded-xl bg-[#F7F6F2] p-4 sm:flex-row sm:items-center sm:justify-between">
                <label className="flex cursor-pointer items-center gap-3 text-sm text-[#555B53]">
                  <input
                    type="checkbox"
                    checked={form.featured}
                    onChange={(event) => updateField('featured', event.target.checked)}
                    className="h-4 w-4 accent-[#A58B69]"
                  />
                  Highlight this as a featured package
                </label>

                <select
                  value={form.status}
                  onChange={(event) => updateField('status', event.target.value)}
                  className="rounded-lg border border-[#E8E5DE] bg-white px-3 py-2 text-sm outline-none"
                >
                  <option value="Active">Active</option>
                  <option value="Inactive">Inactive</option>
                </select>
              </div>
            </form>

            <div className="flex justify-end gap-3 border-t border-[#EEECE6] px-6 py-4">
              <button
                type="button"
                onClick={closeModal}
                disabled={saving}
                className="rounded-xl border border-[#E8E5DE] px-5 py-2.5 text-sm text-[#555B53] disabled:opacity-60"
              >
                Cancel
              </button>

              <button
                type="submit"
                form="package-form"
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-xl bg-[#252A25] px-5 py-2.5 text-sm text-white disabled:opacity-60"
              >
                {saving && (
                  <LoaderCircle size={15} className="animate-spin" />
                )}

                {editingPackage ? 'Save Changes' : 'Create Package'}
              </button>
            </div>
          </div>
        </div>
      )}

      {deleteTarget && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-red-50 text-red-600">
              <Trash2 size={21} />
            </div>

            <h3 className="mt-4 font-serif text-2xl text-[#252A25]">
              Delete package?
            </h3>

            <p className="mt-2 text-sm leading-6 text-[#777D75]">
              Are you sure you want to delete{' '}
              <strong>{deleteTarget.name}</strong>? This action cannot be undone.
            </p>

            <div className="mt-6 flex justify-end gap-3">
              <button
                onClick={() => setDeleteTarget(null)}
                disabled={deleting}
                className="rounded-xl border border-[#E8E5DE] px-4 py-2.5 text-sm"
              >
                Cancel
              </button>

              <button
                onClick={handleDelete}
                disabled={deleting}
                className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-sm text-white disabled:opacity-60"
              >
                {deleting && (
                  <LoaderCircle size={15} className="animate-spin" />
                )}
                Delete Package
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div className="fixed bottom-5 right-5 z-[120] rounded-xl bg-[#252A25] px-5 py-3 text-sm text-white shadow-xl">
          {toast}
        </div>
      )}
    </div>
  )
}
