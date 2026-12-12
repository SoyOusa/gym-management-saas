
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
} from 'lucide-react'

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
    ],
  },
]

function DashboardLayout({ children, currentPage, setCurrentPage }) {
  return (
    <div className="dashboard-layout">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon">
            <Dumbbell size={23} />
          </div>
          <span>IRON<span className="brand-accent">CORE</span></span>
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
          <button className="nav-item" type="button">
            <Settings size={19} />
            <span>Settings</span>
          </button>

          <button className="nav-item logout-button" type="button">
            <LogOut size={19} />
            <span>Logout</span>
          </button>

          <div className="sidebar-profile">
            <div className="profile-avatar">AD</div>
            <div className="profile-info">
              <strong>Admin User</strong>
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
            <button className="icon-button" type="button" aria-label="Notifications">
              <Bell size={20} />
              <span className="notification-dot" />
            </button>

            <div className="topbar-divider" />

            <div className="topbar-user">
              <div className="profile-avatar">AD</div>
              <div>
                <strong>Admin User</strong>
                <span>Administrator</span>
              </div>
            </div>
          </div>
        </header>

        <section className="dashboard-content">
          {children}
        </section>
      </main>
    </div>
  )
}

export default DashboardLayout
