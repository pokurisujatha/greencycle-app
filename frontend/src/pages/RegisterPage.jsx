import React, { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { apiFetch, extractApiError } from '../api'

export default function RegisterPage() {
  const [form, setForm] = useState({
    username: '',
    email: '',
    password: '',
    user_type: 'household',
    address: '',
    yard_name: '',
  })
  const [fieldErrors, setFieldErrors] = useState({})
  const [topError, setTopError] = useState('')
  const [loading, setLoading] = useState(false)
  const navigate = useNavigate()

  const handleChange = (e) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setFieldErrors({})
    setTopError('')
    setLoading(true)

    // Never send is_address_verified at register
    const payload = {
      username: form.username,
      email: form.email,
      password: form.password,
      user_type: form.user_type,
      address: form.address,
    }
    if (form.user_type === 'collector') {
      payload.yard_name = form.yard_name
    }

    try {
      const { response, data } = await apiFetch('/api/users/register/', {
        method: 'POST',
        body: JSON.stringify(payload),
      })
      if (!response.ok) {
        if (data && typeof data === 'object' && !data.detail) {
          setFieldErrors(data)
        }
        setTopError(extractApiError(data, 'Could not create account.'))
        setLoading(false)
        return
      }
      // Registration returns a message and no token -> send to /login
      navigate('/login', { state: { registered: true } })
    } catch {
      setTopError('Cannot reach server. Make sure Django is running on port 8000.')
      setLoading(false)
    }
  }

  return (
    <div className="card" style={{ maxWidth: 460, margin: '28px auto' }}>
      <h2 style={{ marginTop: 0 }}>Create GreenCycle Account</h2>
      {topError && <div className="error-banner">{topError}</div>}

      <form onSubmit={handleSubmit}>
        <div className="form-group">
          <label htmlFor="reg-username">Username</label>
          <input
            id="reg-username"
            name="username"
            type="text"
            value={form.username}
            onChange={handleChange}
            required
          />
          {fieldErrors.username && <span className="field-error">{fieldErrors.username[0]}</span>}
        </div>

        <div className="form-group">
          <label htmlFor="reg-email">Email (optional)</label>
          <input
            id="reg-email"
            name="email"
            type="email"
            value={form.email}
            onChange={handleChange}
          />
          {fieldErrors.email && <span className="field-error">{fieldErrors.email[0]}</span>}
        </div>

        <div className="form-group">
          <label htmlFor="reg-password">Password</label>
          <input
            id="reg-password"
            name="password"
            type="password"
            value={form.password}
            onChange={handleChange}
            required
          />
          {fieldErrors.password && <span className="field-error">{fieldErrors.password[0]}</span>}
        </div>

        <div className="form-group">
          <label htmlFor="reg-type">Account Type</label>
          <select id="reg-type" name="user_type" value={form.user_type} onChange={handleChange}>
            <option value="household">Household</option>
            <option value="collector">Collector</option>
          </select>
        </div>

        <div className="form-group">
          <label htmlFor="reg-address">Doorstep Address</label>
          <textarea
            id="reg-address"
            name="address"
            rows={2}
            value={form.address}
            onChange={handleChange}
            required
          />
        </div>

        {form.user_type === 'collector' && (
          <div className="form-group">
            <label htmlFor="reg-yard">Yard Name</label>
            <input
              id="reg-yard"
              name="yard_name"
              type="text"
              value={form.yard_name}
              onChange={handleChange}
              required
            />
          </div>
        )}

        <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={loading}>
          {loading ? 'Creating Account...' : 'Register'}
        </button>
      </form>

      <p style={{ marginTop: 14, fontSize: '0.9rem', textAlign: 'center' }}>
        Already have an account? <Link to="/login">Log in</Link>
      </p>
    </div>
  )
}
