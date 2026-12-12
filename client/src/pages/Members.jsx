
import { useEffect, useState } from 'react'
import { Search, Users, UserRound, Mail, Phone } from 'lucide-react'
import api from '../services/api'

function Members() {
  const [members, setMembers] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [selectedMember, setSelectedMember] = useState(null)
  const [detailsLoading, setDetailsLoading] = useState(false)
  const [detailsError, setDetailsError] = useState('')
  const [editingMember, setEditingMember] = useState(false)
  const [editForm, setEditForm] = useState({
   firstName: '',
   lastName: '',
   email: '',
   phone: '',
   isActive: true,
  })
  const [saving, setSaving] = useState(false)
  const [editError, setEditError] = useState('')


  const handleViewDetails = async (memberId) => {
    try {
        setDetailsLoading(true)
        setDetailsError('')
        setEditingMember(false)
        setEditError('')
        setSelectedMember(null)

        const response = await api.get(`/users/${memberId}`)

        setSelectedMember(response.data.user)
    } catch (err) {
        setDetailsError(
        err.response?.data?.message || 'Failed to load member details.'
        )
    } finally {
        setDetailsLoading(false)
    }
  }

  const handleUpdateMember = async (e) => {e.preventDefault()

    try {
        setSaving(true)
        setEditError('')

        const response = await api.patch(
        `/users/${selectedMember._id}`,
        editForm
        )

        const updatedMember = response.data.user

            setSelectedMember(updatedMember)

            setMembers((previousMembers) =>
                previousMembers.map((member) =>
                    member._id === updatedMember._id
                    ? updatedMember
                    : member
                )
            )

            setEditingMember(false)

    } catch (err) {
        setEditError(
            err.response?.data?.message || 'Failed to update member.'
        )
    } finally {
        setSaving(false)
    }
  }

  useEffect(() => {
    const fetchMembers = async () => {
      try {
        setLoading(true)
        setError('')

        const response = await api.get('/users')

        const memberUsers = response.data.users.filter(
          (user) => user.role === 'member'
        )

        setMembers(memberUsers)
      } catch (err) {
        setError(
          err.response?.data?.message || 'Failed to load members.'
        )
      } finally {
        setLoading(false)
      }
    }

    fetchMembers()
  }, [])

  const filteredMembers = members.filter((member) => {
    const fullName = `${member.firstName} ${member.lastName}`.toLowerCase()

    return (
      fullName.includes(search.toLowerCase()) ||
      member.email?.toLowerCase().includes(search.toLowerCase()) ||
      member.phone?.includes(search)
    )
  })

  return (
    <div className="dashboard-page">
      <div className="page-header">
        <div>
          <h1>Members</h1>
          <p>Manage your gym members and their accounts.</p>
        </div>

        <div className="members-total">
          <Users size={18} />
          <span>{members.length} Members</span>
        </div>
      </div>

      <div className="analytics-card members-card">
        <div className="members-toolbar">
          <div className="members-search">
            <Search size={18} />
            <input
              type="text"
              placeholder="Search members..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        {loading ? (
          <p className="dashboard-message">Loading members...</p>
        ) : error ? (
          <p className="dashboard-error">{error}</p>
        ) : filteredMembers.length === 0 ? (
          <div className="chart-empty">
            <p>No members found.</p>
            <span>Try another search or check your registered users.</span>
          </div>
        ) : (
          <div className="members-table-wrapper">
            <table className="members-table">
              <thead>
                <tr>
                  <th>Member</th>
                  <th>Email</th>
                  <th>Phone</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>

              <tbody>
                {filteredMembers.map((member) => (
                  <tr key={member._id}>
                    <td>
                      <div className="member-name-cell">
                        <div className="member-avatar">
                          <UserRound size={18} />
                        </div>
                        <strong>
                          {member.firstName} {member.lastName}
                        </strong>
                      </div>
                    </td>

                    <td>
                      <span className="member-contact">
                        <Mail size={14} />
                        {member.email}
                      </span>
                    </td>

                    <td>
                      <span className="member-contact">
                        <Phone size={14} />
                        {member.phone || '—'}
                      </span>
                    </td>

                    <td>
                      <span
                        className={`member-status ${
                          member.isActive ? 'active' : 'inactive'
                        }`}
                      >
                        {member.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </td>

                    <td>
                        <button
                            type="button"
                            className="member-view-button"
                            onClick={() => handleViewDetails(member._id)}
                        >
                            View Details
                        </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {detailsLoading && (
            <div className="member-modal-overlay">
                <div className="member-modal">
                <p>Loading member details...</p>
                </div>
            </div>
        )}

        {detailsError && (
            <div className="member-modal-overlay">
                <div className="member-modal">
                <p className="dashboard-error">{detailsError}</p>
                <button
                    type="button"
                    onClick={() => setDetailsError('')}
                >
                    Close
                </button>
                </div>
            </div>
        )}

        {selectedMember && !detailsLoading && (
            <div className="member-modal-overlay">
                <div className="member-modal">
                    <div className="member-modal-header">
                        <h2>Member Details</h2>
                        <button
                            type="button"
                            onClick={() => {
                                setSelectedMember(null)
                                setEditingMember(false)
                                setEditError('')
                                setDetailsError('')
                            }}
                        >
                        ×
                        </button>
                    </div>

                    {!editingMember && (
                        <div className="member-edit-action">
                            <button
                                type="button"
                                onClick={() => {
                                setEditForm({
                                    firstName: selectedMember.firstName || '',
                                    lastName: selectedMember.lastName || '',
                                    email: selectedMember.email || '',
                                    phone: selectedMember.phone || '',
                                    isActive: selectedMember.isActive,
                                })
                                setEditError('')
                                setEditingMember(true)
                                }}
                            >
                                Edit Member
                            </button>
                        </div>
                    )}

                    {!editingMember && (
                        <div className="member-profile">
                            <div className="member-avatar">
                            <UserRound size={28} />
                            </div>

                            <h3>
                            {selectedMember.firstName} {selectedMember.lastName}
                            </h3>
                            <span className="member-status active">
                            {selectedMember.isActive ? 'Active' : 'Inactive'}
                            </span>
                        </div>
                    )}

                    {!editingMember && (
                        <div className="member-details-list">
                            <div>
                                <span>Email</span>
                                <strong>{selectedMember.email}</strong>
                            </div>

                            <div>
                                <span>Phone</span>
                                <strong>{selectedMember.phone || 'Not provided'}</strong>
                            </div>

                            <div>
                                <span>Role</span>
                                <strong>{selectedMember.role}</strong>
                            </div>

                            <div>
                                <span>Joined</span>
                                <strong>
                                    {new Date(selectedMember.createdAt).toLocaleDateString()}
                                </strong>
                            </div>
                        
                        </div>
                    )}

                    {editingMember && (
                        <form
                            className="member-edit-form"
                            onSubmit={handleUpdateMember}
                            >
                            <h3>Edit Member Information</h3>

                            {editError && (
                                <p className="dashboard-error">{editError}</p>
                            )}

                            <div className="edit-form-group">
                            <label>First Name</label>
                            <input
                                type="text"
                                value={editForm.firstName}
                                onChange={(e) =>
                                setEditForm({ ...editForm, firstName: e.target.value })
                                }
                                required
                            />
                            </div>

                            <div className="edit-form-group">
                            <label>Last Name</label>
                            <input
                                type="text"
                                value={editForm.lastName}
                                onChange={(e) =>
                                setEditForm({ ...editForm, lastName: e.target.value })
                                }
                                required
                            />
                            </div>

                            <div className="edit-form-group">
                            <label>Email</label>
                            <input
                                type="email"
                                value={editForm.email}
                                onChange={(e) =>
                                setEditForm({ ...editForm, email: e.target.value })
                                }
                                required
                            />
                            </div>

                            <div className="edit-form-group">
                            <label>Phone</label>
                            <input
                                type="text"
                                value={editForm.phone}
                                onChange={(e) =>
                                setEditForm({ ...editForm, phone: e.target.value })
                                }
                            />
                            </div>

                            <div className="edit-form-group">
                            <label>Account Status</label>
                            <select
                                value={String(editForm.isActive)}
                                onChange={(e) =>
                                setEditForm({
                                    ...editForm,
                                    isActive: e.target.value === 'true',
                                })
                                }
                            >
                                <option value="true">Active</option>
                                <option value="false">Inactive</option>
                            </select>
                            </div>

                            <div className="edit-form-actions">
                            <button
                                type="button"
                                onClick={() => setEditingMember(false)}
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
    </div>


    )
}
    

export default Members
