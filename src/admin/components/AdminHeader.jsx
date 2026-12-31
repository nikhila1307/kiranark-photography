import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  Menu,
  Search,
  Bell,
  ChevronDown,
  LogOut,
  Settings,
  Globe,
} from 'lucide-react'

import { useAdminAuth } from '../context/useAdminAuth'
import {
  buildHeaderReminders,
  loadHeaderStudioData,
  searchStudioRecords,
} from '../services/headerDataService'

export default function AdminHeader({ onMenuClick }) {
  const navigate = useNavigate()
  const { user, logout } = useAdminAuth()
  const searchRef = useRef(null)

  const [query, setQuery] = useState('')
  const [searchOpen, setSearchOpen] = useState(false)
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const [studioData, setStudioData] = useState(null)
  const [loadingData, setLoadingData] = useState(false)
  const [dataError, setDataError] = useState('')

  const results = useMemo(
    () => searchStudioRecords(studioData, query),
    [studioData, query],
  )

  const reminders = useMemo(
    () => buildHeaderReminders(studioData),
    [studioData],
  )

  async function ensureStudioData() {
    if (studioData || loadingData) return

    setLoadingData(true)
    setDataError('')
    try {
      const data = await loadHeaderStudioData()
      setStudioData(data)
    } catch (error) {
      console.error('Header data load failed:', error)
      setDataError(error.message || 'Unable to search studio records.')
    } finally {
      setLoadingData(false)
    }
  }

  useEffect(() => {
    function handleClick(event) {
      if (!searchRef.current?.contains(event.target)) {
        setSearchOpen(false)
      }
    }

    window.addEventListener('mousedown', handleClick)
    return () => window.removeEventListener('mousedown', handleClick)
  }, [])

  async function handleLogout() {
    await logout()
    navigate('/admin/login', { replace: true })
  }

  return (
    <header className="sticky top-0 z-30 flex h-[76px] items-center justify-between border-b border-[#E5E0D6] bg-[#F3F0E8]/95 px-4 backdrop-blur-md sm:px-6 lg:px-8">
      <div className="flex items-center gap-4">
        <button
          onClick={onMenuClick}
          className="rounded-lg p-2 text-[#171A18] hover:bg-[#E9E4DA] lg:hidden"
        >
          <Menu size={22} />
        </button>

        <div ref={searchRef} className="relative hidden md:block">
          <div className="flex w-[260px] items-center gap-3 rounded-xl border border-[#DED8CC] bg-white/60 px-4 py-2.5">
            <Search size={17} className="text-[#8B887F]" />
            <input
              value={query}
              onFocus={() => {
                setSearchOpen(true)
                ensureStudioData()
              }}
              onChange={(event) => {
                setQuery(event.target.value)
                setSearchOpen(true)
                ensureStudioData()
              }}
              placeholder="Search anything..."
              className="w-full bg-transparent text-sm outline-none placeholder:text-[#99958C]"
            />
          </div>

          {searchOpen && (
            <div className="absolute left-0 top-[calc(100%+8px)] z-40 w-[320px] border border-[#E4E0D7] bg-white shadow-xl">
              {loadingData ? (
                <p className="px-4 py-3 text-xs text-[#77766F]">Searching studio records...</p>
              ) : dataError ? (
                <p className="px-4 py-3 text-xs text-red-700">{dataError}</p>
              ) : query.trim().length < 2 ? (
                <p className="px-4 py-3 text-xs text-[#77766F]">
                  Type at least 2 characters to search studio records.
                </p>
              ) : results.length === 0 ? (
                <p className="px-4 py-3 text-xs text-[#77766F]">No matching records.</p>
              ) : (
                results.map((result) => (
                  <button
                    key={result.id}
                    type="button"
                    onClick={() => {
                      navigate(result.href)
                      setSearchOpen(false)
                      setQuery('')
                    }}
                    className="flex w-full flex-col items-start px-4 py-3 text-left hover:bg-[#F8F6F1]"
                  >
                    <span className="text-[10px] uppercase tracking-[0.16em] text-[#A58B69]">
                      {result.type}
                    </span>
                    <span className="text-sm text-[#171A18]">{result.title}</span>
                    <span className="text-xs text-[#77766F]">{result.detail}</span>
                  </button>
                ))
              )}
            </div>
          )}
        </div>
      </div>

      <div className="flex items-center gap-4 sm:gap-6">
        <div className="relative">
          <button
            onClick={() => {
              setNotificationsOpen((open) => !open)
              setProfileOpen(false)
              ensureStudioData()
            }}
            className="relative rounded-full p-2 text-[#565A53] hover:bg-[#E9E4DA]"
          >
            <Bell size={20} />
            {reminders.length > 0 && (
              <span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-[#A58B69]" />
            )}
          </button>

          {notificationsOpen && (
            <div className="absolute right-0 top-[calc(100%+8px)] z-40 w-[300px] border border-[#E4E0D7] bg-white shadow-xl">
              <div className="flex items-center justify-between border-b border-[#F0ECE5] px-4 py-3">
                <p className="text-sm font-medium">Reminders</p>
                <Link
                  to="/admin/notifications"
                  onClick={() => setNotificationsOpen(false)}
                  className="text-xs text-[#A58B69]"
                >
                  View all
                </Link>
              </div>

              {loadingData ? (
                <p className="px-4 py-3 text-xs text-[#77766F]">Loading reminders...</p>
              ) : reminders.length === 0 ? (
                <p className="px-4 py-3 text-xs text-[#77766F]">No upcoming reminders.</p>
              ) : (
                reminders.map((reminder) => (
                  <Link
                    key={reminder.id}
                    to={reminder.href}
                    onClick={() => setNotificationsOpen(false)}
                    className="block px-4 py-3 text-sm hover:bg-[#F8F6F1]"
                  >
                    {reminder.title}
                  </Link>
                ))
              )}
            </div>
          )}
        </div>

        <div className="relative">
          <button
            onClick={() => {
              setProfileOpen((open) => !open)
              setNotificationsOpen(false)
            }}
            className="flex items-center gap-3"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#343B35] text-sm font-medium text-[#F3F0E8]">
              {(user?.email || 'K').slice(0, 1).toUpperCase()}
            </div>

            <div className="hidden sm:block text-left">
              <p className="text-sm font-medium">Studio Admin</p>
              <p className="max-w-[140px] truncate text-xs text-[#77776F]">
                {user?.email || 'Administrator'}
              </p>
            </div>

            <ChevronDown size={16} className="hidden sm:block text-[#77776F]" />
          </button>

          {profileOpen && (
            <div className="absolute right-0 top-[calc(100%+8px)] z-40 w-[220px] border border-[#E4E0D7] bg-white py-2 shadow-xl">
              <Link
                to="/admin/settings"
                onClick={() => setProfileOpen(false)}
                className="flex items-center gap-2 px-4 py-2.5 text-sm hover:bg-[#F8F6F1]"
              >
                <Settings size={15} />
                Settings
              </Link>
              <Link
                to="/"
                onClick={() => setProfileOpen(false)}
                className="flex items-center gap-2 px-4 py-2.5 text-sm hover:bg-[#F8F6F1]"
              >
                <Globe size={15} />
                View website
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className="flex w-full items-center gap-2 px-4 py-2.5 text-left text-sm hover:bg-[#F8F6F1]"
              >
                <LogOut size={15} />
                Sign out
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  )
}
