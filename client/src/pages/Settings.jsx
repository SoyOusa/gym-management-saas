import { useEffect, useState } from 'react'
import api from '../services/api'
import { Eye, EyeOff } from 'lucide-react'

function Settings() {
  const [formData, setFormData] = useState({
    gymName: '',
    email: '',
    phone: '',
    address: '',
  })

  const [adminForm, setAdminForm] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
  })

const [adminSaving, setAdminSaving] = useState(false)
const [adminError, setAdminError] = useState('')
const [adminSuccess, setAdminSuccess] = useState('')
const [passwordForm, setPasswordForm] = useState({
  currentPassword: '',
  newPassword: '',
  confirmPassword: '',
})

const [passwordSaving, setPasswordSaving] = useState(false)
const [showCurrentPassword, setShowCurrentPassword] = useState(false)
const [showNewPassword, setShowNewPassword] = useState(false)
const [showConfirmPassword, setShowConfirmPassword] = useState(false)
const [passwordError, setPasswordError] = useState('')
const [passwordSuccess, setPasswordSuccess] = useState('')

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  useEffect(() => {
    const fetchSettings = async () => {
      try {
        const response = await api.get('/gym-settings')
        setFormData(response.data.settings)

        const adminResponse = await api.get('/users/admin/profile')
        setAdminForm(adminResponse.data.user)
      } catch (err) {
        setError(
          err.response?.data?.message || 'Failed to load gym settings.'
        )
      } finally {
        setLoading(false)
      }
    }

    fetchSettings()
  }, [])

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    })
  }

  const handleAdminChange = (e) => {
    setAdminForm({
      ...adminForm,
      [e.target.name]: e.target.value,
    })
  }

  const handleSubmit = async (e) => {
    e.preventDefault()

    try {
      setSaving(true)
      setError('')
      setSuccess('')

      const response = await api.patch('/gym-settings', formData)

      setFormData(response.data.settings)
      setSuccess('Gym profile updated successfully.')
    } catch (err) {
      setError(
        err.response?.data?.message || 'Failed to update gym settings.'
      )
    } finally {
      setSaving(false)
    }
  }

  const handleAdminSubmit = async (e) => {
    e.preventDefault()

    try {
      setAdminSaving(true)
      setAdminError('')
      setAdminSuccess('')

      const response = await api.patch(
        '/users/admin/profile',
        adminForm
      )

      setAdminForm(response.data.user)
      setAdminSuccess('Admin profile updated successfully.')
    } catch (err) {
      setAdminError(
        err.response?.data?.message || 'Failed to update admin profile.'
      )
    } finally {
      setAdminSaving(false)
    }
  }

  const handlePasswordChange = (e) => {
    setPasswordForm({
      ...passwordForm,
      [e.target.name]: e.target.value,
    })
  }

  const handlePasswordSubmit = async (e) => {
    e.preventDefault()

    try {
      setPasswordSaving(true)
      setPasswordError('')
      setPasswordSuccess('')

      const response = await api.patch(
        '/auth/change-password',
        passwordForm
      )

      setPasswordSuccess(response.data.message)

      setPasswordForm({
        currentPassword: '',
        newPassword: '',
        confirmPassword: '',
      })
    } catch (err) {
      setPasswordError(
        err.response?.data?.message || 'Failed to change password.'
      )
    } finally {
      setPasswordSaving(false)
    }
  }

  if (loading) {
    return <p>Loading settings...</p>
  }

  return (
    <div className="settings-page">
      <div className="page-header">
        <div>
          <h1>Settings</h1>
          <p>Manage your gym information and preferences.</p>
        </div>
      </div>

      <div className="settings-card">
        <div className="settings-card-header">
          <h2>Gym Profile</h2>
          <p>Update your gym's basic information.</p>
        </div>

        {error && <p className="settings-error">{error}</p>}
        {success && <p className="settings-success">{success}</p>}

        <form onSubmit={handleSubmit} className="settings-form">
          <div className="settings-form-group">
            <label htmlFor="gymName">Gym Name</label>
            <input
              id="gymName"
              name="gymName"
              type="text"
              value={formData.gymName}
              onChange={handleChange}
              required
            />
          </div>

          <div className="settings-form-group">
            <label htmlFor="email">Gym Email</label>
            <input
              id="email"
              name="email"
              type="email"
              value={formData.email}
              onChange={handleChange}
            />
          </div>

          <div className="settings-form-group">
            <label htmlFor="phone">Phone Number</label>
            <input
              id="phone"
              name="phone"
              type="text"
              value={formData.phone}
              onChange={handleChange}
            />
          </div>

          <div className="settings-form-group">
            <label htmlFor="address">Gym Address</label>
            <textarea
              id="address"
              name="address"
              rows="3"
              value={formData.address}
              onChange={handleChange}
            />
          </div>

          <button
            type="submit"
            className="settings-save-btn"
            disabled={saving}
          >
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </form>
            </div>

      <div className="settings-card" id="admin-profile-settings">
        <div className="settings-card-header">
          <h2>Admin Profile</h2>
          <p>Manage your administrator account information.</p>
        </div>

        {adminError && (
          <p className="settings-error">{adminError}</p>
        )}

        {adminSuccess && (
          <p className="settings-success">{adminSuccess}</p>
        )}

        <form onSubmit={handleAdminSubmit} className="settings-form">
          <div className="settings-form-group">
            <label htmlFor="firstName">First Name</label>
            <input
              id="firstName"
              name="firstName"
              type="text"
              value={adminForm.firstName}
              onChange={handleAdminChange}
              required
            />
          </div>

          <div className="settings-form-group">
            <label htmlFor="lastName">Last Name</label>
            <input
              id="lastName"
              name="lastName"
              type="text"
              value={adminForm.lastName}
              onChange={handleAdminChange}
              required
            />
          </div>

          <div className="settings-form-group">
            <label htmlFor="adminEmail">Email Address</label>
            <input
              id="adminEmail"
              name="email"
              type="email"
              value={adminForm.email}
              onChange={handleAdminChange}
              required
            />
          </div>

          <div className="settings-form-group">
            <label htmlFor="adminPhone">Phone Number</label>
            <input
              id="adminPhone"
              name="phone"
              type="text"
              value={adminForm.phone || ''}
              onChange={handleAdminChange}
            />
          </div>

          <button
            type="submit"
            className="settings-save-btn"
            disabled={adminSaving}
          >
            {adminSaving ? 'Saving...' : 'Update Admin Profile'}
          </button>
        </form>
      </div>
      <div className="settings-card">
        <div className="settings-card-header">
          <h2>Change Password</h2>
          <p>Update your administrator account password.</p>
        </div>

        {passwordError && (
          <p className="settings-error">{passwordError}</p>
        )}

        {passwordSuccess && (
          <p className="settings-success">{passwordSuccess}</p>
        )}

        <form onSubmit={handlePasswordSubmit} className="settings-form">
          <div className="settings-form-group">
            <label htmlFor="currentPassword">Current Password</label>
            <div className="password-input-wrapper">
              <input
                id="currentPassword"
                name="currentPassword"
                type={showCurrentPassword ? 'text' : 'password'}
                value={passwordForm.currentPassword}
                onChange={handlePasswordChange}
                required
              />

              <button
                type="button"
                className="password-toggle-btn"
                onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                aria-label={showCurrentPassword ? 'Hide password' : 'Show password'}
              >
                {showCurrentPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>

          <div className="settings-form-group">
            <label htmlFor="newPassword">New Password</label>
            <div className="password-input-wrapper">
              <input
                id="newPassword"
                name="newPassword"
                type={showNewPassword ? 'text' : 'password'}
                value={passwordForm.newPassword}
                onChange={handlePasswordChange}
                minLength="6"
                required
              />

              <button
                type="button"
                className="password-toggle-btn"
                onClick={() => setShowNewPassword(!showNewPassword)}
                aria-label={showNewPassword ? 'Hide password' : 'Show password'}
              >
                {showNewPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>

          <div className="settings-form-group">
            <label htmlFor="confirmPassword">Confirm New Password</label>
            <div className="password-input-wrapper">
              <input
                id="confirmPassword"
                name="confirmPassword"
                type={showConfirmPassword ? 'text' : 'password'}
                value={passwordForm.confirmPassword}
                onChange={handlePasswordChange}
                minLength="6"
                required
              />

              <button
                type="button"
                className="password-toggle-btn"
                onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
              >
                {showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            className="settings-save-btn"
            disabled={passwordSaving}
          >
            {passwordSaving ? 'Updating...' : 'Change Password'}
          </button>
        </form>
      </div>
    </div>
  )
}

export default Settings
