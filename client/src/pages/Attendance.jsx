import { useEffect, useState } from 'react'
import { Users, UserCheck, UserX, TrendingUp } from 'lucide-react'
import api from '../services/api'

function Attendance() {
  const [summary, setSummary] = useState({
    total: 0,
    present: 0,
    absent: 0,
    attendanceRate: 0,
  })

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [classes, setClasses] = useState([])
  const [enrollments, setEnrollments] = useState([])
  const [selectedClass, setSelectedClass] = useState('')
  const [attendance, setAttendance] = useState([])
  const [editingAttendance, setEditingAttendance] = useState(null)
  const [updatingAttendance, setUpdatingAttendance] = useState(false)
  const [markingAttendance, setMarkingAttendance] = useState(false)
  const [attendanceMessage, setAttendanceMessage] = useState({
    text: '',
    type: '',
  })
    
  const classEnrollments = enrollments.filter(
    (enrollment) => enrollment.gymClass?._id === selectedClass
  )

  const fetchClasses = async () => {
    try {
        const response = await api.get('/classes')

        console.log('Classes API response:', response.data)
        setClasses(response.data.classes || [])
    } catch (err) {
        setError(
        err.response?.data?.message || 'Failed to load classes.'
        )
    }
  }   

  const fetchEnrollments = async () => {
    try {
        const response = await api.get('/enrollments/all')
        console.log('Enrollments API response:', response.data)
        setEnrollments(response.data.enrollments || [])
    } catch (err) {
        setError(
        err.response?.data?.message || 'Failed to load enrollments.'
        )
    }
  }

  const fetchClassAttendance = async (classId) => {
    try {
        const response = await api.get(`/attendance/class/${classId}`)

        setAttendance(response.data.attendance || [])
    } catch (err) {
        setAttendanceMessage({
        text: err.response?.data?.message || 'Failed to load class attendance.',
        type: 'error',
        })
    }
  }

    const handleMarkAttendance = async (memberId, status) => {
        try {
            setMarkingAttendance(true)

            setAttendanceMessage({
            text: '',
            type: '',
            })

            const response = await api.post('/attendance', {
            memberId,
            classId: selectedClass,
            status,
            })

            setAttendance((prev) => [
            ...prev,
            response.data.attendance,
            ])

            setAttendanceMessage({
            text: response.data.message || 'Attendance recorded successfully.',
            type: 'success',
            })

            const summaryResponse = await api.get('/attendance/summary')
            setSummary(summaryResponse.data)

        } catch (err) {
            setAttendanceMessage({
            text: err.response?.data?.message || 'Failed to record attendance.',
            type: 'error',
            })
        } finally {
            setMarkingAttendance(false)
        }
    }
    
    const handleUpdateAttendance = async (attendanceId, status) => {
      try {
        setUpdatingAttendance(true)

        setAttendanceMessage({ text: '', type: '' })

        await api.patch(`/attendance/${attendanceId}`, { status })

        setAttendance((prev) =>
          prev.map((record) =>
            record._id === attendanceId
              ? { ...record, status }
              : record
          )
        )

        setAttendanceMessage({
          text: 'Attendance updated successfully.',
          type: 'success',
        })

        const summaryResponse = await api.get('/attendance/summary')
        setSummary(summaryResponse.data)

      } catch (err) {
        setAttendanceMessage({
          text: err.response?.data?.message || 'Failed to update attendance.',
          type: 'error',
        })
      } finally {
        setUpdatingAttendance(false)
        setEditingAttendance(null)
      }
    }

  useEffect(() => {
    const fetchSummary = async () => {
      try {
        const response = await api.get('/attendance/summary')
        setSummary(response.data)
      } catch (err) {
        setError(
          err.response?.data?.message ||
          'Failed to load attendance summary.'
        )
      } finally {
        setLoading(false)
      }
    }

    fetchSummary()
    fetchClasses()
    fetchEnrollments()
  }, [])

  if (loading) {
    return <p>Loading attendance...</p>
  }

  return (
    <div className="attendance-page">
      <div className="page-header">
        <div>
          <h1>Attendance Management</h1>
          <p>Track and manage gym class attendance.</p>
        </div>
      </div>

      {error && <p className="classes-error">{error}</p>}

      <div className="attendance-summary-grid">
        <div className="attendance-summary-card">
          <Users />
          <span>Total Records</span>
          <h2>{summary.total}</h2>
        </div>

        <div className="attendance-summary-card">
          <UserCheck />
          <span>Present</span>
          <h2>{summary.present}</h2>
        </div>

        <div className="attendance-summary-card">
          <UserX />
          <span>Absent</span>
          <h2>{summary.absent}</h2>
        </div>

        <div className="attendance-summary-card">
          <TrendingUp />
          <span>Attendance Rate</span>
          <h2>{summary.attendanceRate}%</h2>
        </div>
      </div>
      <div className="attendance-class-selector">
        <label htmlFor="attendanceClass">Select Gym Class</label>

        <select
            id="attendanceClass"
            value={selectedClass}
            onChange={(e) => {
                const classId = e.target.value

                setSelectedClass(classId)
                setAttendance([])
                setAttendanceMessage({ text: '', type: ''})

                if (classId) {
                    fetchClassAttendance(classId)
                }
            }}
        >
            <option value="">Choose a class</option>

            {classes.map((gymClass) => (
            <option key={gymClass._id} value={gymClass._id}>
                {gymClass.name}
            </option>
            ))}
        </select>
      </div>

      {selectedClass && (
        <div className="attendance-members-section">
            <h2>Enrolled Members</h2>

            {classEnrollments.length === 0 ? (
            <p>No members enrolled in this class.</p>
            ) : (
            <div className="attendance-members-list">
                {classEnrollments.map((enrollment) => {
                    const memberAttendance = attendance.find(
                        (record) =>
                        (record.member?._id || record.member) === enrollment.member?._id
                    )

                    return (
                        <div key={enrollment._id} className="attendance-member-card">
                        <div>
                            <strong>
                            {enrollment.member?.firstName}{' '}
                            {enrollment.member?.lastName}
                            </strong>
                            <p>{enrollment.member?.email}</p>
                        </div>
                          {memberAttendance ? (
                            <div className="attendance-recorded-actions">
                              <div className={`attendance-status ${memberAttendance.status}`}>
                                {memberAttendance.status === 'present' ? 'Present' : 'Absent'}
                              </div>

                              <button
                                className="attendance-edit-btn"
                                onClick={() => setEditingAttendance(memberAttendance)}
                              >
                                Edit
                              </button>
                            </div>
                          ) : (
                            <div className="attendance-actions">
                                <button
                                className="attendance-present-btn"
                                onClick={() =>
                                    handleMarkAttendance(enrollment.member._id, 'present')
                                }
                                disabled={markingAttendance}
                                >
                                Present
                                </button>

                                <button
                                className="attendance-absent-btn"
                                onClick={() =>
                                    handleMarkAttendance(enrollment.member._id, 'absent')
                                }
                                disabled={markingAttendance}
                                >
                                Absent
                                </button>
                            </div>
                        )}
                        </div>
                      
                    )
                })}
            </div>
            )}
            
            {editingAttendance && (
              <div className="attendance-edit-form">
                <h3>Edit Attendance</h3>

                <p>
                  Change attendance status for this member.
                </p>

                <div className="attendance-edit-actions">
                  <button
                    className="attendance-present-btn"
                    onClick={() =>
                      handleUpdateAttendance(editingAttendance._id, 'present')
                    }
                    disabled={updatingAttendance}
                  >
                    Mark Present
                  </button>

                  <button
                    className="attendance-absent-btn"
                    onClick={() =>
                      handleUpdateAttendance(editingAttendance._id, 'absent')
                    }
                    disabled={updatingAttendance}
                  >
                    Mark Absent
                  </button>

                  <button
                    className="attendance-cancel-btn"
                    onClick={() => setEditingAttendance(null)}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
            
        </div>
      )}
    </div>
  )
}

export default Attendance