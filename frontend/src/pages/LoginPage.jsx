import React, { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { apiFetch, extractApiError } from '../api'
import { useAuth } from '../context/AuthContext'

export default function LoginPage() {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const { login } = useAuth()
  const navigate = useNavigate()

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      const { response, data } = await apiFetch('/api/users/login/', {
        method: 'POST',
        body: JSON.stringify({ username, password }),
      })
      if (!response.ok) {
        setError(extractApiError(data, 'Invalid username or password.'))
        setLoading(false)
        return
      }
      const profile = await login(data.access, data.refresh)
      if (profile?.user_type === 'collector') {
        navigate('/collector')
      } else {
        navigate('/materials')
      }
    } catch {
      setError('Cannot reach server. Make sure Django is running on port 8000.')
      setLoading(false)
    }
  }

  return (
    <div className="card" style={{ maxWidth: 420, margin: '28px auto' }}>
      <h2 style={{ marginTop: 0 }}>Log In to GreenCycle</h2>
      <p style={{ color: 'var(--muted)', fontSize: '0.9rem' }}>
        Sample accounts (password <code>secret123</code>): <strong>Meena</strong> (verified),{' '}
        <strong>Kiran</strong> (unverified), <strong>Ravi</strong> (collector).
      </p>

      {error && <div className="error-banner">{error}</div>}

      <form onSubmit={handleSubmit}>
        <div className="form-group">
          <label htmlFor="login-username">Username</label>
          <input
            id="login-username"
            type="text"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            required
          />
        </div>
        <div className="form-group">
          <label htmlFor="login-password">Password</label>
          <input
            id="login-password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </div>
        <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={loading}>
          {loading ? 'Signing in...' : 'Log In'}
        </button>
      </form>

      <p style={{ marginTop: 14, fontSize: '0.9rem', textAlign: 'center' }}>
        New household? <Link to="/register">Create an account</Link>
      </p>
    </div>
  )
}
