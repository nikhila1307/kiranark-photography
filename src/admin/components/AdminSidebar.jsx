
import { NavLink } from 'react-router-dom'
import { useEffect, useState } from 'react'
import { subscribeToNewEnquiryCount } from '../services/enquiryService'
import {
  LayoutDashboard,
  CalendarDays,
  Bell,
  MessageSquare,
  Users,
  BriefcaseBusiness,
  FolderKanban,
  FileText,
  BookImage,
  CheckSquare,
  UserRound,
  Wallet,
  Receipt,
  CreditCard,
  TrendingUp,
  ChartNoAxesCombined,
  Package,
  Globe,
  Workflow,
  Settings,
  ChevronLeft,
  X,
  Clock,
} from 'lucide-react'

const groups = [
  {
    label: 'Overview',
    items: [
      { name: 'Dashboard', path: '/admin', icon: LayoutDashboard, end: true },
      { name: 'Calendar', path: '/admin/calendar', icon: CalendarDays },
      { name: 'Notifications', path: '/admin/notifications', icon: Bell },
    ],
  },
  {
    label: 'Client Management',
    items: [
      { name: 'Enquiries', path: '/admin/enquiries', icon: MessageSquare },
      { name: 'Follow-up Tracker', path: '/admin/follow-ups', icon: Clock },
      { name: 'Clients', path: '/admin/clients', icon: Users },
      { name: 'Bookings', path: '/admin/bookings', icon: BriefcaseBusiness },
      { name: 'Projects', path: '/admin/projects', icon: FolderKanban },
    ],
  },
  {
    label: 'Studio Operations',
    items: [
      { name: 'Contracts', path: '/admin/contracts', icon: FileText },
      { name: 'Albums', path: '/admin/albums', icon: BookImage },
      { name: 'Tasks', path: '/admin/tasks', icon: CheckSquare },
      { name: 'Team', path: '/admin/team', icon: UserRound },
    ],
  },
  {
    label: 'Finance',
    items: [
      { name: 'Revenue', path: '/admin/revenue', icon: Wallet },
      { name: 'Invoices', path: '/admin/invoices', icon: Receipt },
      { name: 'Payments', path: '/admin/payments', icon: CreditCard },
      { name: 'Expenses', path: '/admin/expenses', icon: TrendingUp },
      { name: 'Reports', path: '/admin/reports', icon: ChartNoAxesCombined },
    ],
  },
  {
    label: 'Business',
    items: [
      { name: 'Packages', path: '/admin/packages', icon: Package },
      { name: 'Website Content', path: '/admin/content', icon: Globe },
      { name: 'Automations', path: '/admin/automations', icon: Workflow },
      { name: 'Settings', path: '/admin/settings', icon: Settings },
    ],
  },
]

export default function AdminSidebar({ mobileOpen, onClose }) {
  const [collapsed, setCollapsed] = useState(false)
  const [newEnquiryCount, setNewEnquiryCount] = useState(0)

  useEffect(() => {
    const media = window.matchMedia('(min-width: 1024px)')

    function onChange() {
      if (!media.matches) setCollapsed(false)
    }

    onChange()
    media.addEventListener('change', onChange)
    return () => media.removeEventListener('change', onChange)
  }, [])

  useEffect(
    () => subscribeToNewEnquiryCount(setNewEnquiryCount),
    [],
  )

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/40 lg:hidden"
          onClick={onClose}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex flex-col border-r border-[#303630] bg-[#171A18] text-[#F3F0E8] transition-transform duration-300
        ${collapsed ? 'w-[76px]' : 'w-[260px]'}
        ${mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}
      >
        <div className="flex h-12 shrink-0 items-center justify-between border-b border-white/10 px-4 [@media(max-height:720px)]:h-10">
          <div className="flex min-w-0 items-center gap-2">
            <img
              src="/icons/admin-192.png"
              alt=""
              className="h-8 w-8 shrink-0 rounded-md"
            />
            {!collapsed && (
              <div>
                <h1 className="font-serif text-lg tracking-[0.2em]">
                  KIRANARK
                </h1>
                <p className="text-[8px] uppercase tracking-[0.28em] text-[#A58B69]">
                  Studio management
                </p>
              </div>
            )}
          </div>

          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#C5C7C0] hover:bg-white/10 lg:hidden"
          >
            <X size={18} />
          </button>
        </div>

        <nav className="flex min-h-0 flex-1 flex-col justify-between overflow-hidden px-2 py-2">
          {groups.map((group) => (
            <div key={group.label}>
              {!collapsed && (
                <p className="mb-0.5 px-2 text-[9px] uppercase tracking-[0.18em] text-[#92978F] [@media(max-height:720px)]:hidden">
                  {group.label}
                </p>
              )}

              <div>
                {group.items.map((item) => {
                  const Icon = item.icon

                  return (
                    <NavLink
                      key={item.path}
                      to={item.path}
                      end={item.end}
                      title={
                        collapsed
                          ? item.path === '/admin/enquiries' && newEnquiryCount
                            ? `${item.name}: ${newEnquiryCount} new`
                            : item.name
                          : undefined
                      }
                      onClick={onClose}
                      className={({ isActive }) =>
                        `relative flex items-center gap-2.5 rounded-lg px-2 py-1 text-[12px] leading-none transition-all duration-200 [@media(max-height:720px)]:py-0.5 ${
                          isActive
                            ? 'bg-[#A58B69]/15 text-[#C6A982]'
                            : 'text-[#B8BDB5] hover:bg-white/[0.06] hover:text-white'
                        }`
                      }
                    >
                      <Icon size={15} strokeWidth={1.7} />
                      {!collapsed && <span>{item.name}</span>}
                      {item.path === '/admin/enquiries' &&
                        newEnquiryCount > 0 && (
                          <span
                            className={`${
                              collapsed
                                ? 'absolute -right-1 -top-1'
                                : 'ml-auto'
                            } inline-flex min-w-4 items-center justify-center rounded-full bg-[#B66A5B] px-1 py-0.5 text-[9px] font-semibold leading-none text-white`}
                            aria-label={`${newEnquiryCount} new enquiries`}
                          >
                            {newEnquiryCount > 99 ? '99+' : newEnquiryCount}
                          </span>
                        )}
                    </NavLink>
                  )
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="shrink-0 border-t border-white/10 p-1.5">
          <button
            onClick={() => setCollapsed(!collapsed)}
            className="hidden w-full items-center justify-center rounded-lg p-2 text-[#A8ADA5] hover:bg-white/10 lg:flex"
          >
            <ChevronLeft
              size={16}
              className={collapsed ? 'rotate-180' : ''}
            />
          </button>
        </div>
      </aside>
    </>
  )
}
