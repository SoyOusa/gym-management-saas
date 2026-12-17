import { useEffect, useState } from 'react'
import {
  Search,
  Plus,
  Eye,
  Pencil,
  Trash2,
} from 'lucide-react'
import api from '../services/api'

function Classes() {
  const [classes, setClasses] = useState([])
  const [trainers, setTrainers] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')
  const [selectedClass, setSelectedClass] = useState(null)

  const [classForm, setClassForm] = useState({
    name: '',
    description: '',
    trainer: '',
    date: '',
    startTime: '',
    endTime: '',
    capacity: '',
  })

  const [editingClass, setEditingClass] = useState(false)
  const [editForm, setEditForm] = useState({
    name: '',
    description: '',
    trainer: '',
    date: '',
    startTime: '',
    endTime: '',
    capacity: '',
  })

  useEffect(() => {
    fetchClasses()
    fetchTrainers()
  }, [])

  const fetchClasses = async () => {
    try {
      setLoading(true)
      setError('')

      const response = await api.get('/classes')
      setClasses(response.data.classes || [])
    } catch (err) {
      setError(
        err.response?.data?.message || 'Failed to load classes.'
      )
    } finally {
      setLoading(false)
    }
  }

  const fetchTrainers = async () => {
    try {
      const response = await api.get('/users')

      setTrainers(
        (response.data.users || []).filter(
          (user) => user.role === 'trainer'
        )
      )
    } catch (err) {
      console.error('Failed to load trainers:', err)
    }
  }

  const handleCreateClass = async (e) => {
    e.preventDefault()

    try {
      setSaving(true)
      setFormError('')

      const response = await api.post('/classes', {
        ...classForm,
        capacity: Number(classForm.capacity),
      })

      setClasses((prevClasses) => [
        ...prevClasses,
        response.data.class,
      ])

      setShowCreateModal(false)

      setClassForm({
        name: '',
        description: '',
        trainer: '',
        date: '',
        startTime: '',
        endTime: '',
        capacity: '',
      })
    } catch (err) {
      setFormError(
        err.response?.data?.message || 'Failed to create class.'
      )
    } finally {
      setSaving(false)
    }
  }

  const handleEditClass = () => {
    setEditForm({
      name: selectedClass.name || '',
      description: selectedClass.description || '',
      trainer: selectedClass.trainer?._id || '',
      date: selectedClass.date
        ? new Date(selectedClass.date).toISOString().split('T')[0]
        : '',
      startTime: selectedClass.startTime || '',
      endTime: selectedClass.endTime || '',
      capacity: selectedClass.capacity || '',
    })

    setFormError('')
    setEditingClass(true)
  }

  const handleUpdateClass = async (e) => {
    e.preventDefault()

    try {
      setSaving(true)
      setFormError('')

      const response = await api.patch(
        `/classes/${selectedClass._id}`,
        {
          ...editForm,
          capacity: Number(editForm.capacity),
        }
      )

      const updatedClass = response.data.class

      setClasses((prevClasses) =>
        prevClasses.map((gymClass) =>
          gymClass._id === updatedClass._id
            ? updatedClass
            : gymClass
        )
      )

      setSelectedClass(updatedClass)
      setEditingClass(false)
    } catch (err) {
      setFormError(
        err.response?.data?.message || 'Failed to update class.'
      )
    } finally {
      setSaving(false)
    }
  }

  const handleDeleteClass = async (classId) => {
    const confirmed = window.confirm(
      'Are you sure you want to delete this class? This action cannot be undone.'
    )

    if (!confirmed) return

    try {
      setSaving(true)
      setFormError('')

      await api.delete(`/classes/${classId}`)

      setClasses((prevClasses) =>
        prevClasses.filter((gymClass) => gymClass._id !== classId)
      )

      setSelectedClass(null)
      setEditingClass(false)
    } catch (err) {
      setFormError(
        err.response?.data?.message || 'Failed to delete class.'
      )
    } finally {
      setSaving(false)
    }
  }


  const filteredClasses = classes.filter((gymClass) => {
    const className = (gymClass.name || '').toLowerCase()

    const trainerName = `${gymClass.trainer?.firstName || ''} ${gymClass.trainer?.lastName || ''}`.toLowerCase()

    const searchTerm = search.toLowerCase()

    return (
        className.includes(searchTerm) ||
        trainerName.includes(searchTerm)
    )
  })

  return (
    <div className="classes-page">
      <div className="page-header">
        <div>
          <h1>Class Management</h1>
          <p>Manage gym classes, trainers, and schedules.</p>
        </div>

        <button 
          className="class-create-btn"
          onClick={() => {
            setFormError('')
            setShowCreateModal(true)
          }}
        >
          <Plus size={17} />
          Create Class
        </button>
      </div>
      <div className="classes-toolbar">
        <div className="classes-search">
            <Search size={18} />
            <input
            type="text"
            placeholder="Search by class or trainer..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            />
        </div>
      </div>
      <div className="classes-table-container">
        <div className="classes-table-header">
            <h2>All Classes</h2>
            <span>{filteredClasses.length} classes</span>
        </div>

        {loading ? (
            <p className="classes-message">Loading classes...</p>
        ) : error ? (
            <p className="classes-error">{error}</p>
        ) : filteredClasses.length === 0 ? (
            <p className="classes-message">No classes found.</p>
        ) : (
            <div className="table-responsive">
            <table className="classes-table">
                <thead>
                <tr>
                    <th>Class Name</th>
                    <th>Trainer</th>
                    <th>Date</th>
                    <th>Schedule</th>
                    <th>Capacity</th>
                    <th>Action</th>
                </tr>
                </thead>

                <tbody>
                {filteredClasses.map((gymClass) => (
                    <tr key={gymClass._id}>
                    <td className="class-name">
                        {gymClass.name}
                    </td>

                    <td>
                        {gymClass.trainer?.firstName}{' '}
                        {gymClass.trainer?.lastName}
                    </td>

                    <td>
                        {gymClass.date
                        ? new Date(gymClass.date).toLocaleDateString()
                        : '—'}
                    </td>

                    <td>
                        {gymClass.startTime} – {gymClass.endTime}
                    </td>

                    <td>{gymClass.capacity} members</td>

                    <td>
                        <button
                          className="class-view-btn"
                          onClick={() => {
                            setEditingClass(false)
                            setFormError('')
                            setSelectedClass(gymClass)
                          }}
                          title="View class"
                        >
                        <Eye size={17} />
                        </button>
                    </td>
                    </tr>
                ))}
                </tbody>
            </table>
          </div>
        )}
      </div>
      {showCreateModal && (
        <div
          className="member-modal-overlay"
          onClick={() => setShowCreateModal(false)}
        >
          <div
            className="member-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="member-modal-header">
              <h2>Create New Class</h2>
              <button onClick={() => setShowCreateModal(false)}>
                ×
              </button>
            </div>

            {!editingClass && formError && (
              <p className="classes-error">{formError}</p>
            )}

            <form onSubmit={handleCreateClass} className="class-form">
              {formError && (
                <p className="classes-error">{formError}</p>
              )}

              <div className="class-form-group">
                <label>Class Name *</label>
                <input
                  type="text"
                  value={classForm.name}
                  onChange={(e) =>
                    setClassForm({ ...classForm, name: e.target.value })
                  }
                  placeholder="e.g. Morning Yoga"
                  required
                />
              </div>

              <div className="class-form-group">
                <label>Description</label>
                <textarea
                  value={classForm.description}
                  onChange={(e) =>
                    setClassForm({
                      ...classForm,
                      description: e.target.value,
                    })
                  }
                  placeholder="Describe the class..."
                  rows="3"
                />
              </div>

              <div className="class-form-group">
                <label>Trainer *</label>
                <select
                  value={classForm.trainer}
                  onChange={(e) =>
                    setClassForm({ ...classForm, trainer: e.target.value })
                  }
                  required
                >
                  <option value="">Select a trainer</option>

                  {trainers.map((trainer) => (
                    <option key={trainer._id} value={trainer._id}>
                      {trainer.firstName} {trainer.lastName}
                    </option>
                  ))}
                </select>
              </div>

              <div className="class-form-group">
                <label>Class Date *</label>
                <input
                  type="date"
                  value={classForm.date}
                  onChange={(e) =>
                    setClassForm({ ...classForm, date: e.target.value })
                  }
                  required
                />
              </div>

              <div className="class-form-row">
                <div className="class-form-group">
                  <label>Start Time *</label>
                  <input
                    type="time"
                    value={classForm.startTime}
                    onChange={(e) =>
                      setClassForm({
                        ...classForm,
                        startTime: e.target.value,
                      })
                    }
                    required
                  />
                </div>

                <div className="class-form-group">
                  <label>End Time *</label>
                  <input
                    type="time"
                    value={classForm.endTime}
                    onChange={(e) =>
                      setClassForm({
                        ...classForm,
                        endTime: e.target.value,
                      })
                    }
                    required
                  />
                </div>
              </div>

              <div className="class-form-group">
                <label>Capacity *</label>
                <input
                  type="number"
                  min="1"
                  value={classForm.capacity}
                  onChange={(e) =>
                    setClassForm({ ...classForm, capacity: e.target.value })
                  }
                  placeholder="Maximum members"
                  required
                />
              </div>

              <div className="class-form-actions">
                <button
                  type="button"
                  className="subscription-cancel-btn"
                  onClick={() => setShowCreateModal(false)}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="class-create-btn"
                  disabled={saving}
                >
                  {saving ? 'Creating...' : 'Create Class'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {selectedClass && (
        <div
          className="member-modal-overlay"
          onClick={() => setSelectedClass(null)}
        >
          <div
            className="member-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="member-modal-header">
              <h2>Class Details</h2>
              <button 
                onClick={() =>{
                  setSelectedClass(null)
                  setEditingClass(false)
                  setFormError('')
                }}
              >
                ×
              </button>
            </div>

            {!editingClass && formError && (
              <p className="classes-error">{formError}</p>
            )}

            {!editingClass && (
              <div className="subscription-details">
                <div>
                  <span>Class Name</span>
                  <strong>{selectedClass.name}</strong>
                </div>

                <div>
                  <span>Description</span>
                  <strong>{selectedClass.description || 'No description'}</strong>
                </div>

                <div>
                  <span>Trainer</span>
                  <strong>
                    {selectedClass.trainer?.firstName}{' '}
                    {selectedClass.trainer?.lastName}
                  </strong>
                </div>

                <div>
                  <span>Date</span>
                  <strong>
                    {selectedClass.date
                      ? new Date(selectedClass.date).toLocaleDateString()
                      : '—'}
                  </strong>
                </div>

                <div>
                  <span>Start Time</span>
                  <strong>{selectedClass.startTime}</strong>
                </div>

                <div>
                  <span>End Time</span>
                  <strong>{selectedClass.endTime}</strong>
                </div>

                <div>
                  <span>Capacity</span>
                  <strong>{selectedClass.capacity} members</strong>
                </div>
              </div>
            )}

            {!editingClass && (

              <div className="subscription-modal-actions">
                <button
                  className="member-edit-action"
                  onClick={handleEditClass}
                >
                  <Pencil size={16} />
                  Edit Class
                </button>

                <button
                  className="class-delete-btn"
                  onClick={() => handleDeleteClass(selectedClass._id)}
                  disabled={saving}
                >
                  <Trash2 size={16}/>
                  Delete Class
                </button>
              </div>
              )}
          

              {editingClass && (
                <form onSubmit={handleUpdateClass} className="class-form">
                  {formError && (
                    <p className="classes-error">{formError}</p>
                  )}

                  <div className="class-form-group">
                    <label>Class Name *</label>
                    <input
                      type="text"
                      value={editForm.name}
                      onChange={(e) =>
                        setEditForm({ ...editForm, name: e.target.value })
                      }
                      required
                    />
                  </div>

                  <div className="class-form-group">
                    <label>Description</label>
                    <textarea
                      value={editForm.description}
                      onChange={(e) =>
                        setEditForm({ ...editForm, description: e.target.value })
                      }
                      rows="3"
                    />
                  </div>

                  <div className="class-form-group">
                    <label>Trainer *</label>
                    <select
                      value={editForm.trainer}
                      onChange={(e) =>
                        setEditForm({ ...editForm, trainer: e.target.value })
                      }
                      required
                    >
                      <option value="">Select a trainer</option>

                      {trainers.map((trainer) => (
                        <option key={trainer._id} value={trainer._id}>
                          {trainer.firstName} {trainer.lastName}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="class-form-group">
                    <label>Class Date *</label>
                    <input
                      type="date"
                      value={editForm.date}
                      onChange={(e) =>
                        setEditForm({ ...editForm, date: e.target.value })
                      }
                      required
                    />
                  </div>

                  <div className="class-form-row">
                    <div className="class-form-group">
                      <label>Start Time *</label>
                      <input
                        type="time"
                        value={editForm.startTime}
                        onChange={(e) =>
                          setEditForm({ ...editForm, startTime: e.target.value })
                        }
                        required
                      />
                    </div>

                    <div className="class-form-group">
                      <label>End Time *</label>
                      <input
                        type="time"
                        value={editForm.endTime}
                        onChange={(e) =>
                          setEditForm({ ...editForm, endTime: e.target.value })
                        }
                        required
                      />
                    </div>
                  </div>

                  <div className="class-form-group">
                    <label>Capacity *</label>
                    <input
                      type="number"
                      min="1"
                      value={editForm.capacity}
                      onChange={(e) =>
                        setEditForm({ ...editForm, capacity: e.target.value })
                      }
                      required
                    />
                  </div>

                  <div className="class-form-actions">
                    <button
                      type="button"
                      className="subscription-cancel-btn"
                      onClick={() => setEditingClass(false)}
                    >
                      Cancel
                    </button>

                    <button
                      type="submit"
                      className="class-create-btn"
                      disabled={saving}
                    >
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

export default Classes