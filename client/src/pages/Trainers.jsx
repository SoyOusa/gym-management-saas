import { useEffect, useState } from 'react'
import api from '../services/api'

function Trainers() {
  const [trainers, setTrainers] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [currentPage, setCurrentPage] = useState(1)
  const pageSize = 10
  const [showForm, setShowForm] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [success, setSuccess] = useState('')
  const [editingTrainer, setEditingTrainer] = useState(null)
  const [updating, setUpdating] = useState(false)

  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    email: '',
    password: '',
    phone: '',
    })

  const fetchTrainers = async () => {
    try {
      setLoading(true)
      setError('')

      const response = await api.get('/trainers')
      setTrainers(response.data.trainers)
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load trainers')
    } finally {
      setLoading(false)
    }
  }
  const handleSubmit = async (e) => {
    e.preventDefault()

    try {
        setSubmitting(true)
        setError('')
        setSuccess('')

        await api.post('/trainers', formData)

        setSuccess('Trainer created successfully!')

        setFormData({
        firstName: '',
        lastName: '',
        email: '',
        password: '',
        phone: '',
        })

        setShowForm(false)
        fetchTrainers()
    } catch (err) {
        setError(err.response?.data?.message || 'Failed to create trainer')
    } finally {
        setSubmitting(false)
    }
  }

  const handleUpdate = async (e) => {
    e.preventDefault()

    if (!editingTrainer) return

    try {
        setUpdating(true)
        setError('')
        setSuccess('')

        await api.patch(`/trainers/${editingTrainer._id}`, {
        firstName: formData.firstName,
        lastName: formData.lastName,
        email: formData.email,
        phone: formData.phone,
        })

        setSuccess('Trainer updated successfully!')
        setEditingTrainer(null)
        setShowForm(false)
        setFormData({
        firstName: '',
        lastName: '',
        email: '',
        password: '',
        phone: '',
        })

        fetchTrainers()
    } catch (err) {
        setError(err.response?.data?.message || 'Failed to update trainer')
    } finally {
        setUpdating(false)
    }
  }

  const handleEdit = (trainer) => {
    setEditingTrainer(trainer)
    setShowForm(true)
    setError('')
    setSuccess('')

    setFormData({
        firstName: trainer.firstName,
        lastName: trainer.lastName,
        email: trainer.email,
        password: '',
        phone: trainer.phone || '',
    })
  }

  const handleToggleStatus = async (trainer) => {
    try {
      setError('')
      setSuccess('')

      await api.patch(`/trainers/${trainer._id}/status`)

      setSuccess(
        `Trainer ${trainer.isActive ? 'deactivated' : 'activated'} successfully!`
      )

      fetchTrainers()
    } catch (err) {
      setError(
        err.response?.data?.message || 'Failed to update trainer status'
      )
    }
  }
  

  useEffect(() => {
    fetchTrainers()
  }, [])

  const filteredTrainers = trainers.filter((trainer) => {
    const fullName = `${trainer.firstName} ${trainer.lastName}`
    const matchesStatus =
      statusFilter === 'all' ||
      (statusFilter === 'active' ? trainer.isActive : !trainer.isActive)

    return matchesStatus && (
      fullName.toLowerCase().includes(search.toLowerCase()) ||
      trainer.email.toLowerCase().includes(search.toLowerCase()) ||
      (trainer.phone || '').includes(search)
    )
  })

  const totalPages = Math.max(1, Math.ceil(filteredTrainers.length / pageSize))
  const safePage = Math.min(currentPage, totalPages)
  const pageTrainers = filteredTrainers.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize
  )
  const firstVisibleTrainer = filteredTrainers.length
    ? (safePage - 1) * pageSize + 1
    : 0
  const lastVisibleTrainer = Math.min(safePage * pageSize, filteredTrainers.length)

  const activeTrainerCount = trainers.filter((trainer) => trainer.isActive).length
  const inactiveTrainerCount = trainers.length - activeTrainerCount

  return (
    <div className="page-container trainer-page">
        <div className="page-header">
            <div>
                <h1>Trainer Management</h1>
                <p>Manage your gym trainers and their information.</p>
            </div>

            <button
                className="primary-button"
                type="button"
                onClick={() => {
                setShowForm(true)
                setSuccess('')
                setError('')
                }}
            >
                + Add Trainer
            </button>
        </div>
        <section className="trainer-summary-grid" aria-label="Trainer summary">
          <article className="trainer-summary-card">
            <span>Total Trainers</span>
            <strong>{trainers.length}</strong>
            <small>All registered trainers</small>
          </article>
          <article className="trainer-summary-card">
            <span>Active Trainers</span>
            <strong>{activeTrainerCount}</strong>
            <small>Accounts that can log in</small>
          </article>
          <article className="trainer-summary-card">
            <span>Inactive Trainers</span>
            <strong>{inactiveTrainerCount}</strong>
            <small>Deactivated accounts</small>
          </article>
        </section>
        {success && (
          <p className="success-message" role="status">
            {success}
          </p>
        )}

        {showForm && (
            <div className="content-card trainer-form-card">
                <h2>{editingTrainer ? 'Edit Trainer' : 'Add New Trainer'}</h2>

                <form onSubmit={editingTrainer ? handleUpdate : handleSubmit}>
                <div className="form-grid">
                    <div className="form-group">
                    <label>First Name</label>
                    <input
                        type="text"
                        value={formData.firstName}
                        onChange={(e) =>
                        setFormData({ ...formData, firstName: e.target.value })
                        }
                        required
                    />
                    </div>

                    <div className="form-group">
                    <label>Last Name</label>
                    <input
                        type="text"
                        value={formData.lastName}
                        onChange={(e) =>
                        setFormData({ ...formData, lastName: e.target.value })
                        }
                        required
                    />
                    </div>

                    <div className="form-group">
                    <label>Email</label>
                    <input
                        type="email"
                        value={formData.email}
                        onChange={(e) =>
                        setFormData({ ...formData, email: e.target.value })
                        }
                        required
                    />
                    </div>

                    {!editingTrainer && (
                      <div className="form-group">
                        <label>Password</label>
                        <input
                          type="password"
                          value={formData.password}
                          onChange={(e) =>
                            setFormData({ ...formData, password: e.target.value })
                          }
                          minLength={6}
                          required
                        />
                      </div>
                    )}

                    <div className="form-group">
                    <label>Phone</label>
                    <input
                        type="tel"
                        value={formData.phone}
                        onChange={(e) =>
                        setFormData({ ...formData, phone: e.target.value })
                        }
                    />
                    </div>
                </div>

                <div className="form-actions">
                    <button
                    type="button"
                    className="secondary-button"
                    onClick={() => {
                      setShowForm(false)
                      setEditingTrainer(null)
                      setError('')
                      setFormData({
                        firstName: '',
                        lastName: '',
                        email: '',
                        password: '',
                        phone: '',
                      })
                    }}
                    >
                    Cancel
                    </button>

                    <button
                    type="submit"
                    className="primary-button"
                    disabled={submitting}
                    >
                    {editingTrainer
                      ? (updating ? 'Saving...' : 'Save Changes')
                      : (submitting ? 'Creating...' : 'Create Trainer')}
                    </button>
                </div>
                </form>
            </div>
            )}

      <div className="content-card">
        <div className="table-toolbar">
          <input
            type="text"
            placeholder="Search trainers..."
            value={search}
            aria-label="Search trainers"
            onChange={(e) => {
              setSearch(e.target.value)
              setCurrentPage(1)
            }}
          />
          <select
            className="trainer-status-filter"
            aria-label="Filter trainers by status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value)
              setCurrentPage(1)
            }}
          >
            <option value="all">All statuses</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
        </div>

        {loading ? (
          <div className="trainer-state trainer-loading" role="status" aria-live="polite">
            <span className="trainer-loading-spinner" aria-hidden="true" />
            <p>Loading trainers...</p>
          </div>
        ) : error ? (
          <div className="trainer-state trainer-error" role="alert">
            <strong>Unable to load trainers</strong>
            <p>{error}</p>
            <button className="secondary-button" type="button" onClick={fetchTrainers}>
              Try again
            </button>
          </div>
        ) : filteredTrainers.length === 0 ? (
          <div className="trainer-state trainer-empty" role="status">
            <strong>{trainers.length === 0 ? 'No trainers yet' : 'No trainers match these filters'}</strong>
            <p>
              {trainers.length === 0
                ? 'Add a trainer to start managing your coaching team.'
                : 'Try changing your search or status filter.'}
            </p>
            {trainers.length === 0 ? (
              <button
                className="primary-button"
                type="button"
                onClick={() => setShowForm(true)}
              >
                Add Trainer
              </button>
            ) : (
              <button
                className="secondary-button"
                type="button"
                onClick={() => {
                  setSearch('')
                  setStatusFilter('all')
                  setCurrentPage(1)
                }}
              >
                Clear filters
              </button>
            )}
          </div>
        ) : (
          <>
          <div className="table-responsive">
            <table>
              <thead>
                <tr>
                  <th>Trainer</th>
                  <th>Email</th>
                  <th>Phone</th>
                  <th>Status</th>
                  <th>Joined</th>
                  <th>Actions</th>
                </tr>
              </thead>

              <tbody>
                {pageTrainers.map((trainer) => (
                  <tr key={trainer._id}>
                    <td>
                      {trainer.firstName} {trainer.lastName}
                    </td>
                    <td>{trainer.email}</td>
                    <td>{trainer.phone || '—'}</td>
                    <td>
                      <span className={`status-badge ${trainer.isActive ? 'active' : 'inactive'}`}>
                        {trainer.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td>
                      {new Date(trainer.createdAt).toLocaleDateString()}
                    </td>
                    <td>
                      <div className="trainer-actions">
                        <button
                          type="button"
                          className="secondary-button"
                          onClick={() => handleEdit(trainer)}
                        >
                          Edit
                        </button>

                        <button
                          type="button"
                          className={trainer.isActive ? 'deactivate-button' : 'activate-button'}
                          onClick={() => handleToggleStatus(trainer)}
                        >
                          {trainer.isActive ? 'Deactivate' : 'Activate'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="trainer-pagination" aria-label="Trainer list pagination">
            <span>
              Showing {firstVisibleTrainer}–{lastVisibleTrainer} of {filteredTrainers.length} trainers
            </span>
            <div className="trainer-pagination-controls">
              <button
                type="button"
                className="secondary-button"
                onClick={() => setCurrentPage(safePage - 1)}
                disabled={safePage === 1}
              >
                Previous
              </button>
              <span aria-live="polite">Page {safePage} of {totalPages}</span>
              <button
                type="button"
                className="secondary-button"
                onClick={() => setCurrentPage(safePage + 1)}
                disabled={safePage === totalPages}
              >
                Next
              </button>
            </div>
          </div>
          </>
        )}
      </div>
    </div>
  )
}

export default Trainers
