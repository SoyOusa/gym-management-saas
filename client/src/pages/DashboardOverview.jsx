import { useEffect, useState } from 'react'
import api from '../services/api'
import {
  Users,
  UserCheck,
  Wallet,
  Dumbbell,
  TrendingUp,
//   TrendingDown,
} from 'lucide-react'
import RevenueChart from '../components/RevenueChart' 
import RecentPayments from '../components/RecentPayments'

function DashboardOverview() {
    const [dashboard, setDashboard] = useState(null)
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')
    const [range, setRange] = useState('month')
    const [startDate, setStartDate] = useState('')
    const [endDate, setEndDate] = useState('')
    const [appliedDates, setAppliedDates] = useState(null)  

    useEffect(() => {
    const fetchDashboard = async () => {
        try {
        setLoading(true)
        setError('')

        if (range === 'custom' && !appliedDates) {
            return
            }

            const params =
            range === 'custom'
                ? {
                    range: 'custom',
                    startDate: appliedDates.startDate,
                    endDate: appliedDates.endDate,
                }
                : { range }

        const response = await 
        api.get('/dashboard/overview', 
            {params, 
        })
        setDashboard(response.data)
        } catch (err) {
        setError(
            err.response?.data?.message || 'Failed to load dashboard data.'
        )
        } finally {
        setLoading(false)
        }
    }

    fetchDashboard()
    }, [range, appliedDates])



    if (loading) {
        return <div className="dashboard-message">Loading dashboard...</div>
    }

    if (error) {
        return <div className="dashboard-error">{error}</div>
    }

    if (!dashboard) {
        return null
    }

        const stats = [
    {
        title: 'Total Members',
        value: dashboard.totalMembers,
        change: 'Registered members',
        icon: Users,
    },
    {
        title: 'Active Memberships',
        value: dashboard.activeMemberships,
        change: 'Currently active',
        icon: UserCheck,
    },
    {
        title: 'Total Revenue',
        value: `$${Number(dashboard.totalRevenue || 0).toLocaleString()}`,
        change: 'All-time revenue',
        icon: Wallet,
    },
    {
        title: 'Total Classes',
        value: dashboard.totalClasses,
        change: 'Available classes',
        icon: Dumbbell,
    },
    ]

    const basic = dashboard.membershipBreakdown?.basic || 0
    const premium = dashboard.membershipBreakdown?.premium || 0
    const totalMemberships = basic + premium 

    return (
        <div className="overview-page">
            <div className="page-heading">
                <div>
                    <span className="eyebrow">GYM PERFORMANCE</span>
                    <h1>Dashboard Overview</h1>
                    <p>Welcome back! Here's what's happening at your gym.</p>
                </div>

                <select
                    className="date-filter"
                    value={range}
                    onChange={(e) => setRange(e.target.value)}
                    >
                    <option value="today">Today</option>
                    <option value="week">This Week</option>
                    <option value="month">This Month</option>
                    <option value="custom">Custom Date Range</option>
                </select>

                {range === 'custom' && (
                    <div className="custom-date-filter">
                        <input
                            type="date"
                            value={startDate}
                            onChange={(e) => setStartDate(e.target.value)}
                        />
                        <input
                            type="date"
                            value={endDate}
                            min={startDate || undefined}
                            onChange={(e) => setEndDate(e.target.value)}
                        />

                        <button
                            type="button"
                            disabled={!startDate || !endDate || startDate > endDate}
                            onClick={() => {
                                console.log('Apply clicked:', { startDate, endDate })
                                setAppliedDates({ startDate, endDate })
                            }}
                            >
                            Apply
                        </button>
                    
                    </div>
                )}
            </div>

            <div className="stats-grid">
                {stats.map((stat) => {
                const Icon = stat.icon

                return (
                    <div className="stat-card" key={stat.title}>
                        <div className="stat-card-top">
                            <div className="stat-icon">
                            <Icon size={21} />
                            </div>
                            <TrendingUp size={17} className="stat-trend" />
                        </div>

                        <p className="stat-title">{stat.title}</p>
                        <h2 className="stat-value">{stat.value}</h2>
                        <p className="stat-description">{stat.change}</p>
                    </div>
                    )
                })}
            </div>

            <div className="analytics-grid">
                <section className="analytics-card revenue-card">
                    <div className="section-heading">
                        <div>
                            <h3>Revenue Overview</h3>
                            <p>Your gym's financial performance</p>
                        </div>
                        <span className="chart-period">
                            {range === 'today' && 'Today'}
                            {range === 'week' && 'This Week'}
                            {range === 'month' && 'This Month'}
                            {range === 'custom' && 'Custom Range'}
                        </span>
                    </div>

            <div className="revenue-placeholder">
                <div className="revenue-amount">
                    ${Number(dashboard.periodRevenue || 0).toLocaleString()}
                </div>
                <span>Revenue for the selected period</span>

                <RevenueChart
                    data={dashboard.revenueTrend || []}
                    currency={dashboard.currency || 'USD'}
                />
            </div>
            </section>

            <section className="analytics-card membership-card">
            <div className="section-heading">
                <div>
                    <h3>Membership Overview</h3>
                    <p>Active membership distribution</p>
                </div>
            </div>

            <div className="membership-summary">
                <div className="membership-number">
                    <strong>{totalMemberships}</strong>
                    <span>Active memberships</span>
                </div>

                <div className="membership-row">
                    <div className="membership-label">
                        <span className="membership-dot basic-dot" />
                        <span>Basic</span>
                        <strong>{basic}</strong>
                    </div>
                    <div className="membership-bar">
                        <div 
                            className="membership-progress basic-progress"
                            style={{
                                width: `${totalMemberships ? (basic / totalMemberships) * 100 : 8}%`,
                            }}
                        />
                    </div>
                </div>

                <div className="membership-row">
                    <div className="membership-label">
                        <span className="membership-dot premium-dot" />
                        <span>Premium</span>
                        <strong>{premium}</strong>
                    </div>
                    <div className="membership-bar">
                        <div 
                            className="membership-progress premium-progress"
                            style={{
                                width: `${totalMemberships ? (premium / totalMemberships) * 100 : 8}%`,
                            }}
                        />
                    </div>
                </div>
            </div>
            </section>
        </div>

        <section className="analytics-card attendance-card">
            <div className="section-heading">
            <div>
                <h3>Attendance Statistics</h3>
                <p>Member attendance for the selected period</p>
            </div>
            </div>

            <div className="attendance-empty">
                <div className="attendance-icon">
                    <Users size={24} />
                </div>
                <strong>
                    {dashboard.totalAttendance === 0
                        ? 'No atendance recorded'
                        : `${dashboard.attendanceRate}% attendance rate`}
                </strong>
                <span>
                    Total: {dashboard.totalAttendance} |
                    Present: {dashboard.presentAttendance} |
                    Absent: {dashboard.absentAttendance}
                </span>
            </div>
        </section>
        <RecentPayments />
        </div>
    )
    }

export default DashboardOverview
