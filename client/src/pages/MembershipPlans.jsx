import { useEffect, useState } from 'react'
import { Check, X, Crown, Dumbbell, Search, Eye, X as CloseIcon } from 'lucide-react'
import api from '../services/api'

const plans = [
  {
    id: 'basic',
    name: 'Basic',
    price: 30,
    description: 'Essential gym access for your fitness journey.',
    icon: Dumbbell,
    benefits: [
      { name: 'Gym Access', included: true },
      { name: 'Locker Access', included: true },
      { name: '4 Group Classes / Month', included: true },
      { name: 'Premium Classes', included: false },
      { name: 'Personal Training', included: false },
      { name: 'Personalized Workout Plan', included: false },
      { name: 'Priority Booking', included: false },
    ],
  },
  {
    id: 'premium',
    name: 'Premium',
    price: 75,
    description: 'A complete fitness experience with premium benefits.',
    icon: Crown,
    popular: true,
    benefits: [
      { name: 'Gym Access', included: true },
      { name: 'Locker Access', included: true },
      { name: 'Unlimited Group Classes', included: true },
      { name: 'Premium Classes', included: true },
      { name: '2 Personal Training Sessions / Month', included: true },
      { name: 'Personalized Workout Plan', included: true },
      { name: 'Priority Booking', included: true },
    ],
  },
]

function MembershipPlans() {
  const [memberships, setMemberships] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [selectedMembership, setSelectedMembership] = useState(null)

  const [editingMembership, setEditingMembership] = useState(false)
  const [saving, setSaving] = useState(false)
  const [editError, setEditError] = useState('')

  const [notification, setNotification] = useState({
    message: '',
    type: '',
  })

  const [editForm, setEditForm] = useState({
    membershipType: '',
    startDate: '',
    endDate: '',
    status: '',
  })

  useEffect(() => {
    fetchMemberships()
  }, [])

  const fetchMemberships = async () => {
    try {
      setLoading(true)
      setError('')

      const response = await api.get('/admin/memberships')

      setMemberships(response.data.memberships || [])
    } catch (err) {
      setError(
        err.response?.data?.message || 'Failed to load memberships.'
      )
    } finally {
      setLoading(false)
    }
  }

  const filteredMemberships = memberships.filter((membership) => {
    const memberName = membership.user
      ? `${membership.user.firstName} ${membership.user.lastName}`
      : ''

    const matchesSearch =
      memberName.toLowerCase().includes(search.toLowerCase()) ||
      membership.user?.email?.toLowerCase().includes(search.toLowerCase())

    const matchesStatus =
      statusFilter === 'all' || membership.status === statusFilter

    return matchesSearch && matchesStatus
  })

  const formatDate = (date) => {
    if (!date) return '—'

    return new Date(date).toLocaleDateString()
  }

  const handleEditMembership = (membership) => {
    setEditForm({
        membershipType: membership.membershipType,
        startDate: membership.startDate
        ? new Date(membership.startDate).toISOString().split('T')[0]
        : '',
        endDate: membership.endDate
        ? new Date(membership.endDate).toISOString().split('T')[0]
        : '',
        status: membership.status,
    })

    setEditError('')
    setEditingMembership(true)
    }

    const handleUpdateMembership = async (e) => {
    e.preventDefault()

    try {
        setSaving(true)
        setEditError('')

        const response = await api.patch(
        `/admin/memberships/${selectedMembership._id}`,
        editForm
        )

        const updatedMembership = response.data.membership

        setMemberships((prev) =>
        prev.map((membership) =>
            membership._id === updatedMembership._id
            ? updatedMembership
            : membership
        )
        )

        setSelectedMembership(updatedMembership)
        setEditingMembership(false)

    } catch (err) {
        setEditError(
        err.response?.data?.message || 'Failed to update membership.'
        )
    } finally {
        setSaving(false)
    }
  }

  const handleCancelMembership = async () => {
    const confirmed = window.confirm(
      'Are you sure you want to cancel this subscription?'
    )

    if (!confirmed) return

    try {
      setSaving(true)
      setEditError('')

      const response = await api.patch(
        `/admin/memberships/${selectedMembership._id}/cancel`
      )

      const updatedMembership = response.data.membership

      setMemberships((prev) =>
        prev.map((membership) =>
          membership._id === updatedMembership._id
            ? updatedMembership
            : membership
        )
      )

      setSelectedMembership(updatedMembership)

      setNotification({
        message: 'Subscription cancelled successfully!',
        type: 'success',
      })

      setTimeout(() => {
        setNotification({ message: '', type: '' })
      }, 3000)

    } catch (err) {
      setEditError(
        err.response?.data?.message || 'Failed to cancel subscription.'
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="membership-plans-page">

      <div className="page-header">
        <div>
          <h1>Membership Plans</h1>
          <p>Explore membership packages and manage member subscriptions.</p>
        </div>
      </div>

      {/* MEMBERSHIP PLAN CARDS */}

      <div className="membership-plans-grid">
        {plans.map((plan) => {
          const Icon = plan.icon

          return (
            <div
              className={`membership-plan-card ${plan.popular ? 'popular' : ''}`}
              key={plan.id}
            >
              {plan.popular && (
                <span className="popular-badge">MOST POPULAR</span>
              )}

              <div className="plan-icon">
                <Icon size={24} />
              </div>

              <h2>{plan.name}</h2>

              <p className="plan-description">
                {plan.description}
              </p>

              <div className="plan-price">
                <span>${plan.price}</span>
                <small>/ month</small>
              </div>

              <div className="plan-benefits">
                {plan.benefits.map((benefit) => (
                  <div className="plan-benefit" key={benefit.name}>
                    {benefit.included ? (
                      <Check size={17} />
                    ) : (
                      <X size={17} />
                    )}

                    <span>{benefit.name}</span>
                  </div>
                ))}
              </div>
            </div>
          )
        })}
      </div>

      {/* SUBSCRIPTION MANAGEMENT */}

      <div className="subscriptions-section">

        <div className="subscriptions-header">
          <div>
            <h2>Member Subscriptions</h2>
            <p>Manage all gym membership subscriptions.</p>
          </div>

          <span className="subscription-count">
            {filteredMemberships.length} Subscriptions
          </span>
        </div>

        {/* SEARCH AND FILTER */}

        <div className="subscriptions-toolbar">

          <div className="subscription-search">
            <Search size={18} />

            <input
              type="text"
              placeholder="Search member name or email..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="all">All Status</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
            <option value="expired">Expired</option>
          </select>

        </div>

        {/* SUBSCRIPTION TABLE */}

        {loading ? (
          <div className="subscriptions-message">
            Loading subscriptions...
          </div>
        ) : error ? (
          <div className="subscriptions-error">
            {error}
            <button onClick={fetchMemberships}>Retry</button>
          </div>
        ) : filteredMemberships.length === 0 ? (
          <div className="subscriptions-message">
            No subscriptions found.
          </div>
        ) : (

          <div className="subscriptions-table-wrapper">

            <table className="subscriptions-table">

              <thead>
                <tr>
                  <th>MEMBER</th>
                  <th>PLAN</th>
                  <th>START DATE</th>
                  <th>EXPIRATION</th>
                  <th>STATUS</th>
                  <th>ACTIONS</th>
                </tr>
              </thead>

              <tbody>
                {filteredMemberships.map((membership) => {

                  const member = membership.user

                  return (
                    <tr key={membership._id}>

                      <td>
                        <div className="subscription-member">
                          <div className="subscription-avatar">
                            {member?.firstName?.charAt(0) || '?'}
                          </div>

                          <div>
                            <strong>
                              {member
                                ? `${member.firstName} ${member.lastName}`
                                : 'Unknown Member'}
                            </strong>

                            <small>
                              {member?.email || 'No email'}
                            </small>
                          </div>
                        </div>
                      </td>

                      <td>
                        <span className={`subscription-plan ${membership.membershipType}`}>
                          {membership.membershipType}
                        </span>
                      </td>

                      <td>{formatDate(membership.startDate)}</td>

                      <td>{formatDate(membership.endDate)}</td>

                      <td>
                        <span className={`subscription-status ${membership.status}`}>
                          {membership.status}
                        </span>
                      </td>
                      <td>
                        <button
                            className="subscription-view-btn"
                            onClick={() => setSelectedMembership(membership)}
                        >
                            <Eye size={15} />
                            View Details
                        </button>
                      </td>


                    </tr>
                  )
                })}
              </tbody>

            </table>

          </div>
        )}

      </div>

        {notification.message && (
          <div className={`subscription-toast ${notification.type}`}>
            <span>✓</span>
            {notification.message}
          </div>
        )}
        
        {selectedMembership && (
            <div
                className="member-modal-overlay"
                onClick={() => {
                setSelectedMembership(null)
                setEditingMembership(false)
                setEditError('')
                }}
            >
                <div
                className="member-modal"
                onClick={(e) => e.stopPropagation()}
                >
                <div className="member-modal-header">
                    <h2>
                    {editingMembership ? 'Edit Subscription' : 'Subscription Details'}
                    </h2>

                    <button
                    className="modal-close-btn"
                    onClick={() => {
                        setSelectedMembership(null)
                        setEditingMembership(false)
                        setEditError('')
                    }}
                    >
                    <CloseIcon size={20} />
                    </button>
                </div>

                {!editingMembership && (
                    <>
                    <div className="subscription-details">
                        <div className="subscription-detail-item">
                        <span>Member Name</span>
                        <strong>
                            {selectedMembership.user
                            ? `${selectedMembership.user.firstName} ${selectedMembership.user.lastName}`
                            : 'Unknown Member'}
                        </strong>
                        </div>

                        <div className="subscription-detail-item">
                        <span>Email Address</span>
                        <strong>{selectedMembership.user?.email || '—'}</strong>
                        </div>

                        <div className="subscription-detail-item">
                        <span>Membership ID</span>
                        <strong>{selectedMembership._id}</strong>
                        </div>

                        <div className="subscription-detail-item">
                        <span>Membership Plan</span>
                        <strong>
                            {selectedMembership.membershipType?.toUpperCase()}
                        </strong>
                        </div>

                        <div className="subscription-detail-item">
                        <span>Start Date</span>
                        <strong>{formatDate(selectedMembership.startDate)}</strong>
                        </div>

                        <div className="subscription-detail-item">
                        <span>Expiration Date</span>
                        <strong>{formatDate(selectedMembership.endDate)}</strong>
                        </div>

                        <div className="subscription-detail-item">
                        <span>Status</span>
                        <strong className={`subscription-status ${selectedMembership.status}`}>
                            {selectedMembership.status}
                        </strong>
                        </div>
                    </div>
                    
                    <div className="subscription-modal-actions">
                      <button
                        className="member-edit-action"
                        onClick={() => handleEditMembership(selectedMembership)}
                        >
                          Edit Subscription
                        </button>

                        {selectedMembership.status ==='active' && (
                          <button
                            className="subscription-cancel-btn"
                            onClick={handleCancelMembership}
                            disabled={saving}
                            >
                              {saving ? 'Cancelling...' : 'Cancel Subscription'}
                          </button>
                        )}

                    </div>
                  </>
                )}

                    
                

                {editingMembership && (
                    <form
                    className="member-edit-form"
                    onSubmit={handleUpdateMembership}
                    >
                    <div className="edit-form-group">
                        <label>Membership Plan</label>
                        <select
                        value={editForm.membershipType}
                        onChange={(e) =>
                            setEditForm({ ...editForm, membershipType: e.target.value })
                        }
                        >
                        <option value="basic">Basic</option>
                        <option value="premium">Premium</option>
                        </select>
                    </div>

                    <div className="edit-form-group">
                        <label>Start Date</label>
                        <input
                        type="date"
                        value={editForm.startDate}
                        onChange={(e) =>
                            setEditForm({ ...editForm, startDate: e.target.value })
                        }
                        />
                    </div>

                    <div className="edit-form-group">
                        <label>End Date</label>
                        <input
                        type="date"
                        value={editForm.endDate}
                        onChange={(e) =>
                            setEditForm({ ...editForm, endDate: e.target.value })
                        }
                        />
                    </div>

                    <div className="edit-form-group">
                        <label>Status</label>
                        <select
                        value={editForm.status}
                        onChange={(e) =>
                            setEditForm({ ...editForm, status: e.target.value })
                        }
                        >
                        <option value="active">Active</option>
                        <option value="inactive">Inactive</option>
                        <option value="expired">Expired</option>
                        </select>
                    </div>

                    {editError && <p className="form-error">{editError}</p>}

                    <div className="edit-form-actions">
                        <button
                        type="button"
                        onClick={() => {
                            setEditingMembership(false)
                            setEditError('')
                        }}
                        >
                        Cancel
                        </button>

                        <button type="submit" disabled={saving}>
                        {saving ? 'Saving...' : 'Save Changes'}
                        </button>
                    </div>
                    </form>
                )}
                </div>
            </div>
        )}
    </div>
  )
}

export default MembershipPlans