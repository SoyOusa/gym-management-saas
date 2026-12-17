
import {
  LayoutDashboard,
  Users,
  CreditCard,
  Dumbbell,
  CalendarDays,
  Bell,
  Settings,
  LogOut,
  Search,
  Menu,
  Activity,
  Sun,
  Moon,
  AlertTriangle,
  Clock3,
  RefreshCw,
  UserPlus,
  X,
  UserRound,
  ChevronDown,
  Mail,
} from 'lucide-react'

import { useCallback, useEffect, useRef, useState } from 'react'
import api from '../services/api'

const NOTIFICATION_REFRESH_MS = 60_000
const notificationCategories = {
  membership_expiring: { label: 'Expiring memberships', Icon: Clock3, severity: 'warning' },
  membership_expired: { label: 'Expired memberships', Icon: AlertTriangle, severity: 'critical' },
  pending_payment: { label: 'Pending payments', Icon: CreditCard, severity: 'warning' },
  new_member: { label: 'New members', Icon: UserPlus, severity: 'info' },
}

function formatNotificationDate(value) {
  const date = new Date(value)

  if (Number.isNaN(date.getTime())) return 'Date unavailable'

  const diffInSeconds = Math.max(
    0,
    Math.floor((Date.now() - date.getTime()) / 1000)
  )

  if (diffInSeconds < 60) return 'Just now'

  if (diffInSeconds < 3600) {
    const minutes = Math.floor(diffInSeconds / 60)
    return `${minutes} minute${minutes === 1 ? '' : 's'} ago`
  }

  if (diffInSeconds < 86400) {
    const hours = Math.floor(diffInSeconds / 3600)
    return `${hours} hour${hours === 1 ? '' : 's'} ago`
  }

  const days = Math.floor(diffInSeconds / 86400)

  if (days < 30) {
    return `${days} day${days === 1 ? '' : 's'} ago`
  }

  const months = Math.floor(days / 30)

  if (days < 365) {
    return `${months} month${months === 1 ? '' : 's'} ago`
  }

  const years = Math.floor(days / 365)
  return `${years} year${years === 1 ? '' : 's'} ago`
}

function formatNotificationAmount(amount, currency) {
  try {
    return new Intl.NumberFormat(undefined, {
      style: 'currency',
      currency: currency || 'USD',
    }).format(Number(amount) || 0)
  } catch {
    return `${currency || 'USD'} ${Number(amount || 0).toFixed(2)}`
  }
}

function getNotificationDetail(notification) {
  const metadata = notification.metadata || {}

  if (notification.type === 'membership_expiring') {
    return `${metadata.membershipType || 'Membership'} · Expires ${formatNotificationDate(metadata.expirationDate)} · ${metadata.daysRemaining ?? 0} days left`
  }

  if (notification.type === 'membership_expired') {
    return `${metadata.membershipType || 'Membership'} · Expired ${formatNotificationDate(metadata.expirationDate)} · ${metadata.daysOverdue ?? 0} days overdue`
  }

  if (notification.type === 'pending_payment') {
    const method = metadata.paymentMethod?.replaceAll('_', ' ') || 'Payment method unavailable'
    return `${formatNotificationAmount(metadata.amount, metadata.currency)} · ${method} · ${metadata.purpose || 'payment'}`
  }

  return `Registered ${formatNotificationDate(metadata.registeredAt || notification.createdAt)}`
}

function getNotificationDestination(type) {
  const destinations = {
    membership_expiring: 'Memberships',
    membership_expired: 'Memberships',
    pending_payment: 'Payments',
    new_member: 'Members',
  }

  return destinations[type] || 'Overview'
}
const navigation = [
  {
    title: 'MAIN MENU',
    items: [
      { label: 'Overview', icon: LayoutDashboard, active: true },
      { label: 'Members', icon: Users },
      { label: 'Memberships', icon: Activity },
      { label: 'Payments', icon: CreditCard },
    ],
  },
  {
    title: 'MANAGEMENT',
    items: [
      { label: 'Classes', icon: Dumbbell },
      { label: 'Attendance', icon: CalendarDays },
      { label: 'Trainers', icon: UserRound },
    ],
  },
]

function DashboardLayout({ children, currentPage, setCurrentPage, onLogout }) {

  const [adminProfile, setAdminProfile] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('user') || 'null') || {}
    } catch {
      return {}
    }
  })

  const [theme, setTheme] = useState(
    localStorage.getItem('theme') || 'dark'
  )
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [notificationFilter, setNotificationFilter] = useState('all')
  const [notifications, setNotifications] = useState([])
  const [notificationSummary, setNotificationSummary] = useState({ total: 0 })
  const [notificationsLoading, setNotificationsLoading] = useState(true)
  const [notificationsError, setNotificationsError] = useState('')
  const [logoutDialogOpen, setLogoutDialogOpen] = useState(false)
  const [profileMenuOpen, setProfileMenuOpen] = useState(false)
  const notificationPanelRef = useRef(null)
  const profileMenuRef = useRef(null)
  const notificationRequestRef = useRef(0)
  const logoutButtonRef = useRef(null)
  const logoutCancelRef = useRef(null)
  const logoutConfirmRef = useRef(null)
  const logoutDialogWasOpenRef = useRef(false)
  const profileTriggerRef = useRef(null)

  const adminName = `${adminProfile.firstName || ''} ${adminProfile.lastName || ''}`.trim() || 'Admin User'
  const adminInitials = adminName
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase()

  useEffect(() => {
    if (!logoutDialogOpen) {
      if (logoutDialogWasOpenRef.current) {
        logoutDialogWasOpenRef.current = false
        logoutButtonRef.current?.focus()
      }
      return undefined
    }

    logoutDialogWasOpenRef.current = true
    logoutCancelRef.current?.focus()
    const handleDialogKeyDown = (event) => {
      if (event.key === 'Escape') {
        setLogoutDialogOpen(false)
      } else if (event.key === 'Tab') {
        const firstButton = logoutCancelRef.current
        const lastButton = logoutConfirmRef.current

        if (event.shiftKey && document.activeElement === firstButton) {
          event.preventDefault()
          lastButton?.focus()
        } else if (!event.shiftKey && document.activeElement === lastButton) {
          event.preventDefault()
          firstButton?.focus()
        }
      }
    }

    window.addEventListener('keydown', handleDialogKeyDown)
    return () => window.removeEventListener('keydown', handleDialogKeyDown)
  }, [logoutDialogOpen])

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
    localStorage.setItem('theme', theme)
  }, [theme])

  const refreshNotifications = useCallback(async (showLoading = false) => {
    const requestId = ++notificationRequestRef.current
    if (showLoading) setNotificationsLoading(true)

    try {
      const response = await api.get('/admin/notifications', {
        params: { limit: 20 },
      })

      if (requestId !== notificationRequestRef.current) return

      setNotifications(response.data.notifications || [])
      setNotificationSummary(response.data.summary || { total: 0 })
      setNotificationsError('')
    } catch {
      if (requestId === notificationRequestRef.current) {
        setNotificationsError('Notifications could not be loaded. Please try again.')
      }
    } finally {
      if (requestId === notificationRequestRef.current) {
        setNotificationsLoading(false)
      }
    }
  }, [])

  useEffect(() => {
    const initialFetchId = window.setTimeout(() => refreshNotifications(), 0)
    const intervalId = window.setInterval(
      () => refreshNotifications(),
      NOTIFICATION_REFRESH_MS
    )

    return () => {
      window.clearTimeout(initialFetchId)
      window.clearInterval(intervalId)
      notificationRequestRef.current += 1
    }
  }, [refreshNotifications])

  useEffect(() => {
    if (!notificationsOpen) return undefined

    const handlePointerDown = (event) => {
      if (!notificationPanelRef.current?.contains(event.target)) {
        setNotificationsOpen(false)
      }
    }
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') setNotificationsOpen(false)
    }

    document.addEventListener('pointerdown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [notificationsOpen])

  useEffect(() => {
    if (!profileMenuOpen) return undefined

    let isCurrent = true
    api.get('/users/admin/profile')
      .then((response) => {
        if (!isCurrent) return
        const profile = response.data.user || {}
        setAdminProfile(profile)
        localStorage.setItem('user', JSON.stringify(profile))
      })
      .catch(() => {})

    const handlePointerDown = (event) => {
      if (!profileMenuRef.current?.contains(event.target)) {
        setProfileMenuOpen(false)
      }
    }
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setProfileMenuOpen(false)
        profileTriggerRef.current?.focus()
      }
    }

    document.addEventListener('pointerdown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      isCurrent = false
      document.removeEventListener('pointerdown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [profileMenuOpen])

  const openSettings = (anchorId) => {
    setProfileMenuOpen(false)
    setCurrentPage('Settings')

    if (anchorId) {
      window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => {
          document.getElementById(anchorId)?.scrollIntoView({
            behavior: 'smooth',
            block: 'start',
          })
        })
      })
    }
  }

  const toggleTheme = () => {
    setTheme((currentTheme) =>
      currentTheme === 'dark' ? 'light' : 'dark'
    )
  }

  const notificationFilterCounts = {
    all: notifications.length,

    memberships: notifications.filter((notification) =>
      ['membership_expiring', 'membership_expired'].includes(notification.type)
    ).length,

    payments: notifications.filter(
      (notification) => notification.type === 'pending_payment'
    ).length,

    new_member: notifications.filter(
      (notification) => notification.type === 'new_member'
    ).length,
  }

  const filteredNotifications = notifications.filter((notification) => {
    if (notificationFilter === 'all') return true

    if (notificationFilter === 'memberships') {
      return ['membership_expiring', 'membership_expired'].includes(
        notification.type
      )
    }

    if (notificationFilter === 'payments') {
      return notification.type === 'pending_payment'
    }

    if (notificationFilter === 'new_member') {
      return notification.type === 'new_member'
    }

    return true
  })
  return (
    <div className="dashboard-layout">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon">
            <Dumbbell size={23} />
          </div>
          <span>RISEN <span className="brand-accent">GYM</span></span>
        </div>

        <div className="sidebar-label">WORKSPACE</div>

        <nav className="sidebar-nav">
          {navigation.map((group) => (
            <div className="nav-group" key={group.title}>
              <p className="nav-group-title">{group.title}</p>

              {group.items.map((item) => {
                const Icon = item.icon

                return (
                  <button
                    key={item.label}
                    className={`nav-item ${currentPage === item.label ? 'active' : ''}`}
                    type="button"
                    onClick={() => setCurrentPage(item.label)}
                  >
                    <Icon size={19} />
                    <span>{item.label}</span>
                  </button>
                )
              })}
            </div>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <button
            className={`nav-item ${currentPage === 'Settings' ? 'active' : ''}`}
            type="button"
            onClick={() => setCurrentPage('Settings')}
          >
            <Settings size={19} />
            <span>Settings</span>
          </button>

          <button
            ref={logoutButtonRef}
            className="nav-item logout-button"
            type="button"
            onClick={() => setLogoutDialogOpen(true)}
          >
            <LogOut size={19} />
            <span>Logout</span>
          </button>

          <div className="sidebar-profile">
            <div className="profile-avatar">{adminInitials}</div>
            <div className="profile-info">
              <strong>{adminName}</strong>
              <span>Administrator</span>
            </div>
          </div>
        </div>
      </aside>

      <main className="dashboard-main">
        <header className="topbar">
          <button className="mobile-menu" type="button" aria-label="Open menu">
            <Menu size={22} />
          </button>

          <div className="topbar-search">
            <Search size={18} />
            <input placeholder="Search anything..." />
            <span className="search-shortcut">⌘ K</span>
          </div>

          <div className="topbar-actions">
            <div className="notification-menu" ref={notificationPanelRef}>
              <button
                className="icon-button notification-trigger"
                type="button"
                aria-label={`Notifications${notificationSummary.total ? `, ${notificationSummary.total} alerts` : ''}`}
                aria-expanded={notificationsOpen}
                aria-controls="admin-notification-panel"
                onClick={() => {
                  const willOpen = !notificationsOpen
                  setNotificationsOpen(willOpen)
                  if (willOpen) refreshNotifications(true)
                }}
              >
                <Bell size={20} />
                {notificationSummary.total > 0 && (
                  <span className="notification-badge">
                    {notificationSummary.total > 99 ? '99+' : notificationSummary.total}
                  </span>
                )}
              </button>

              {notificationsOpen && (
                <section
                  className="notification-panel"
                  id="admin-notification-panel"
                  aria-label="Admin notifications"
                  aria-live="polite"
                >
                  <div className="notification-panel-header">
                    <div>
                      <h2>Notifications</h2>
                      <p>Updates that need your attention</p>
                    </div>
                    <button
                      className="notification-close"
                      type="button"
                      aria-label="Close notifications"
                      onClick={() => setNotificationsOpen(false)}
                    >
                      <X size={18} />
                    </button>
                  </div>

                  <div className="notification-summary" aria-label="Notification counts">
                    {[
                      ['Expiring', notificationSummary.expiringMemberships || 0],
                      ['Expired', notificationSummary.expiredMemberships || 0],
                      ['Payments', notificationSummary.pendingPayments || 0],
                      ['New members', notificationSummary.newMembers || 0],
                    ].map(([label, count]) => (
                      <div className="notification-summary-item" key={label}>
                        <strong>{count}</strong>
                        <span>{label}</span>
                      </div>
                    ))}
                  </div>

                  <div className="notification-filters">
                    {[
                      { label: 'All', value: 'all' },
                      { label: 'Memberships', value: 'memberships' },
                      { label: 'Payments', value: 'payments' },
                      { label: 'New Members', value: 'new_member' },
                    ].map((filter) => (
                      <button
                        key={filter.value}
                        type="button"
                        className={`notification-filter ${
                          notificationFilter === filter.value ? 'active' : ''
                        }`}
                        onClick={() => setNotificationFilter(filter.value)}
                      >
                        {filter.label}
                        <span className="notification-filter-count">
                          {notificationFilterCounts[filter.value]}
                        </span>
                      </button>
                    ))}
                  </div>

                  <div className="notification-list">
                    {notificationsLoading ? (
                      <div className="notification-state">
                        <RefreshCw size={20} className="notification-spinner" />
                        <span>Loading notifications...</span>
                      </div>
                    ) : notificationsError ? (
                      <div className="notification-state notification-state-error">
                        <AlertTriangle size={20} />
                        <span>{notificationsError}</span>
                        <button type="button" onClick={() => refreshNotifications(true)}>
                          Try again
                        </button>
                      </div>
                    ) : filteredNotifications.length === 0 ? (
                      <div className="notification-state">
                        <Bell size={20} />
                        <span>You&apos;re all caught up.</span>
                      </div>
                    ) : (
                      filteredNotifications.map((notification) => {
                        const category = notificationCategories[notification.type] || {
                          Icon: Bell,
                          severity: notification.severity || 'info',
                        }
                        const Icon = category.Icon
                        const memberName = notification.member
                          ? `${notification.member.firstName || ''} ${notification.member.lastName || ''}`.trim()
                          : 'Member details unavailable'

                        return (
                          <button
                            className="notification-item notification-item-clickable"
                            key={notification.id}
                            type="button"
                            onClick={() => {
                              setCurrentPage(getNotificationDestination(notification.type))
                              setNotificationsOpen(false)
                            }}
                          >
                            <span className={`notification-icon ${category.severity}`}>
                              <Icon size={17} />
                            </span>
                            <div className="notification-item-content">
                              <div className="notification-item-heading">
                                <strong>{notification.title}</strong>
                                <time dateTime={notification.createdAt}>
                                  {formatNotificationDate(notification.createdAt)}
                                </time>
                              </div>
                              <p className="notification-member">{memberName}</p>
                              {notification.member?.email && (
                                <p className="notification-email">{notification.member.email}</p>
                              )}
                              <p className="notification-message">{notification.message}</p>
                              <p className="notification-detail">{getNotificationDetail(notification)}</p>
                            </div>
                          </button>
                        )
                      })
                    )}
                  </div>
                </section>
              )}
            </div>
            <button
              className="icon-button theme-toggle"
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            >
              {theme === 'dark' ? <Sun size={20} /> : <Moon size={20} />}
            </button>

            <div className="topbar-divider" />

            <div className="profile-menu" ref={profileMenuRef}>
              <button
                ref={profileTriggerRef}
                className="topbar-user profile-menu-trigger"
                type="button"
                aria-label="Open admin profile menu"
                aria-haspopup="menu"
                aria-expanded={profileMenuOpen}
                aria-controls="admin-profile-menu"
                onClick={() => setProfileMenuOpen((open) => !open)}
              >
                <div className="profile-avatar">{adminInitials}</div>
                <div className="topbar-user-copy">
                  <strong>{adminName}</strong>
                  <span>Administrator</span>
                </div>
                <ChevronDown size={15} className="profile-menu-chevron" />
              </button>

              {profileMenuOpen && (
                <div className="profile-dropdown" id="admin-profile-menu" role="menu">
                  <div className="profile-dropdown-identity">
                    <strong>{adminName}</strong>
                    <span><Mail size={14} />{adminProfile.email || 'Email unavailable'}</span>
                  </div>
                  <div className="profile-dropdown-divider" />
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => openSettings()}
                  >
                    <Settings size={17} />
                    <span>Profile settings</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => openSettings('admin-profile-settings')}
                  >
                    <UserRound size={17} />
                    <span>Account information</span>
                  </button>
                  <div className="profile-dropdown-divider" />
                  <button
                    className="profile-dropdown-logout"
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setProfileMenuOpen(false)
                      setLogoutDialogOpen(true)
                    }}
                  >
                    <LogOut size={17} />
                    <span>Logout</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <section className="dashboard-content">
          {children}
        </section>
      </main>

      {logoutDialogOpen && (
        <div
          className="logout-confirm-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setLogoutDialogOpen(false)
            }
          }}
        >
          <section
            className="logout-confirm-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="logout-confirm-title"
            aria-describedby="logout-confirm-description"
          >
            <div className="logout-confirm-icon" aria-hidden="true">
              <LogOut size={21} />
            </div>
            <h2 id="logout-confirm-title">Log out of RISEN GYM?</h2>
            <p id="logout-confirm-description">
              You will need to sign in again to access the dashboard.
            </p>
            <div className="logout-confirm-actions">
              <button
                ref={logoutCancelRef}
                className="logout-cancel-button"
                type="button"
                onClick={() => {
                  setLogoutDialogOpen(false)
                }}
              >
                Cancel
              </button>
              <button
                ref={logoutConfirmRef}
                className="logout-confirm-button"
                type="button"
                onClick={onLogout}
              >
                <LogOut size={16} />
                Confirm Logout
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  )
}

export default DashboardLayout
