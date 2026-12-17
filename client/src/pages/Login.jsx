
import { useState } from 'react'
import { Dumbbell, Eye, EyeOff } from 'lucide-react'
import api from '../services/api'

function Login({ initialResetToken = '', onPasswordReset }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [view, setView] = useState(initialResetToken ? 'reset' : 'login')
  const [loading, setLoading] = useState(false)
  const [resetLoading, setResetLoading] = useState(false)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')

  const handleLogin = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)

    try {
      const response = await api.post('/auth/login', {
        email,
        password,
      })

      // Temporary: store the token for the next integration step.
      localStorage.setItem('token', response.data.token)
      localStorage.setItem('user', JSON.stringify(response.data.user))

      if (response.data.user.role !== 'admin') {
        setError('This dashboard is only available to administrators.')
        localStorage.removeItem('token')
        localStorage.removeItem('user')
        return
      }

      window.location.href = '/'
    } catch (err) {
      setError(
        err.response?.data?.message || 'Unable to sign in. Please try again.'
      )
    } finally {
      setLoading(false)
    }
  }

  const handleForgotPassword = async (event) => {
    event.preventDefault()
    setError('')
    setNotice('')
    setResetLoading(true)

    try {
      const response = await api.post('/auth/forgot-password', { email })
      setNotice(response.data.message)
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to request a password reset. Please try again.')
    } finally {
      setResetLoading(false)
    }
  }

  const handleResetPassword = async (event) => {
    event.preventDefault()
    setError('')
    setNotice('')
    setResetLoading(true)

    try {
      const response = await api.post('/auth/reset-password', {
        token: initialResetToken,
        password,
        confirmPassword,
      })

      localStorage.removeItem('token')
      localStorage.removeItem('user')
      setNotice(response.data.message)
      setPassword('')
      setConfirmPassword('')
      setView('login')
      window.history.replaceState(null, '', window.location.pathname)
      onPasswordReset?.()
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to reset your password. Please try again.')
    } finally {
      setResetLoading(false)
    }
  }

  const returnToLogin = () => {
    setError('')
    setNotice('')
    setView('login')
  }

  return (
    <div className="login-page">
      <div className="login-card">
        <div className="login-brand">
          <Dumbbell size={30} />
          <span>RISEN GYM</span>
        </div>

        <h1>
          {view === 'login'
            ? 'Welcome back'
            : view === 'forgot'
              ? 'Forgot password?'
              : 'Set a new password'}
        </h1>
        <p>
          {view === 'login'
            ? 'Sign in to manage your gym.'
            : view === 'forgot'
              ? 'Enter your admin email and we’ll send reset instructions.'
              : 'Choose a new password for your RISEN GYM account.'}
        </p>

        {view === 'login' && (
          <form onSubmit={handleLogin}>
            <label htmlFor="email">Email address</label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@example.com"
              autoComplete="username"
              required
            />

            <label htmlFor="password">Password</label>
            <div className="password-field">
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                autoComplete="current-password"
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>

            <button
              className="login-forgot-link"
              type="button"
              onClick={() => {
                setError('')
                setNotice('')
                setView('forgot')
              }}
            >
              Forgot password?
            </button>

            <button className="login-submit" type="submit" disabled={loading}>
              {loading ? 'Signing in...' : 'Sign in'}
            </button>
          </form>
        )}

        {view === 'forgot' && (
          <form onSubmit={handleForgotPassword}>
            <label htmlFor="forgot-email">Email address</label>
            <input
              id="forgot-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@example.com"
              autoComplete="email"
              required
            />
            <button className="login-submit" type="submit" disabled={resetLoading}>
              {resetLoading ? 'Sending instructions...' : 'Send reset instructions'}
            </button>
            <button className="login-back-link" type="button" onClick={returnToLogin}>
              Back to sign in
            </button>
          </form>
        )}

        {view === 'reset' && (
          <form onSubmit={handleResetPassword}>
            <label htmlFor="new-password">New password</label>
            <input
              id="new-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="new-password"
              minLength={6}
              required
            />
            <label htmlFor="confirm-new-password">Confirm new password</label>
            <input
              id="confirm-new-password"
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              autoComplete="new-password"
              minLength={6}
              required
            />
            <button className="login-submit" type="submit" disabled={resetLoading}>
              {resetLoading ? 'Resetting password...' : 'Reset password'}
            </button>
            <button className="login-back-link" type="button" onClick={returnToLogin}>
              Back to sign in
            </button>
          </form>
        )}

        {error && <div className="login-error" role="alert">{error}</div>}
        {notice && <div className="login-notice" role="status">{notice}</div>}
      </div>
    </div>
  )
}

export default Login
