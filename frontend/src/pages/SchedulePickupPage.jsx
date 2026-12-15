import React, { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { apiFetch, formatRate, formatRupees } from '../api'
import { useAuth } from '../context/AuthContext'
import RetryView from '../components/RetryView'

export default function SchedulePickupPage() {
  const { user } = useAuth()
  const navigate = useNavigate()

  const tomorrow = new Date(Date.now() + 86400000).toISOString().split('T')[0]
  const [scheduledFor, setScheduledFor] = useState(tomorrow)
  const [slot, setSlot] = useState('morning')
  const [lines, setLines] = useState([{ material: '', estimated_weight_kg: '' }])

  const [allMaterials, setAllMaterials] = useState([])
  const [topError, setTopError] = useState('')
  const [itemsError, setItemsError] = useState('')
  const [lineErrors, setLineErrors] = useState([])
  const [submitting, setSubmitting] = useState(false)
  const [networkError, setNetworkError] = useState(false)

  const loadAllMaterials = useCallback(async () => {
    setNetworkError(false)
    try {
      const { response, data } = await apiFetch('/api/materials/?page_size=100')
      if (response.ok && data?.results) {
        setAllMaterials(data.results)
        if (data.results.length > 0) {
          setLines((prev) =>
            prev.map((l, idx) =>
              idx === 0 && !l.material ? { ...l, material: String(data.results[0].id) } : l,
            ),
          )
        }
      }
    } catch {
      setNetworkError(true)
    }
  }, [])

  useEffect(() => {
    loadAllMaterials()
  }, [loadAllMaterials])

  const materialMap = Object.fromEntries(allMaterials.map((m) => [String(m.id), m]))

  const addLine = () => {
    if (lines.length >= 5) return
    const defaultMat = allMaterials[0] ? String(allMaterials[0].id) : ''
    setLines((prev) => [...prev, { material: defaultMat, estimated_weight_kg: '' }])
  }

  const removeLine = (index) => {
    setLines((prev) => prev.filter((_, idx) => idx !== index))
    setLineErrors((prev) => prev.filter((_, idx) => idx !== index))
  }

  const updateLine = (index, field, value) => {
    setLines((prev) => prev.map((line, idx) => (idx === index ? { ...line, [field]: value } : line)))
  }

  // Running estimate total
  const runningEstimate = lines.reduce((sum, line) => {
    const mat = materialMap[String(line.material)]
    const wt = Number(line.estimated_weight_kg)
    if (!mat || Number.isNaN(wt) || wt <= 0) return sum
    return sum + Number(mat.rate_per_kg) * wt
  }, 0)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setTopError('')
    setItemsError('')
    setLineErrors([])
    setSubmitting(true)

    const payload = {
      scheduled_for: scheduledFor,
      slot,
      items: lines.map((l) => ({
        material: l.material ? Number(l.material) : null,
        estimated_weight_kg: l.estimated_weight_kg,
      })),
    }

    try {
      const { response, data } = await apiFetch('/api/pickups/', {
        method: 'POST',
        body: JSON.stringify(payload),
      })

      if (response.status === 401) {
        setTopError('Please log in to schedule hazardous materials.')
        setSubmitting(false)
        return
      }
      if (response.status === 403) {
        setTopError(data?.detail || 'Hazardous materials need a verified address.')
        setSubmitting(false)
        return
      }
      if (response.status === 409) {
        setTopError(data?.detail || 'You already have a pickup scheduled for that day. Choose another date.')
        setSubmitting(false)
        return
      }
      if (!response.ok) {
        if (data?.items) {
          if (typeof data.items[0] === 'string') {
            setItemsError(data.items[0])
          } else {
            setLineErrors(data.items)
          }
        }
        if (data?.detail) {
          setTopError(data.detail)
        } else if (data?.scheduled_for) {
          setTopError(data.scheduled_for[0])
        }
        setSubmitting(false)
        return
      }

      navigate(`/pickups/${data.id}`)
    } catch {
      setTopError('Could not reach the server. Check that Django is running.')
      setSubmitting(false)
    }
  }

  if (networkError) return <RetryView onRetry={loadAllMaterials} />

  return (
    <div className="card" style={{ maxWidth: 780, margin: '20px auto' }}>
      <h1 style={{ marginTop: 0, fontSize: '1.5rem' }}>Schedule a Doorstep Pickup</h1>
      <p style={{ color: 'var(--muted)', fontSize: '0.92rem' }}>
        Doorstep address: <strong>{user?.address || 'Not set'}</strong>{' '}
        {user?.is_address_verified ? (
          <span className="badge badge-status-credited">Verified Address</span>
        ) : (
          <span className="badge badge-status-collected">Unverified Address (no hazardous items)</span>
        )}
      </p>

      {topError && <div className="error-banner">{topError}</div>}

      <form onSubmit={handleSubmit}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
          <div className="form-group">
            <label htmlFor="pickup-date">Pickup Date</label>
            <input
              id="pickup-date"
              type="date"
              value={scheduledFor}
              onChange={(e) => setScheduledFor(e.target.value)}
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="pickup-slot">Time Slot</label>
            <select id="pickup-slot" value={slot} onChange={(e) => setSlot(e.target.value)}>
              <option value="morning">Morning (8 AM – 12 PM)</option>
              <option value="afternoon">Afternoon (12 PM – 4 PM)</option>
              <option value="evening">Evening (4 PM – 7 PM)</option>
            </select>
          </div>
        </div>

        <h3 style={{ marginBottom: 8 }}>Scrap Lines (up to 5 materials, minimum 3.00 kg total)</h3>

        {lines.map((line, idx) => {
          const mat = materialMap[String(line.material)]
          const wt = Number(line.estimated_weight_kg)
          const lineEst = mat && wt > 0 ? Number(mat.rate_per_kg) * wt : 0
          const err = lineErrors[idx] || {}

          return (
            <div
              key={idx}
              style={{
                border: '1px solid var(--border)',
                borderRadius: 8,
                padding: 12,
                marginBottom: 10,
                background: 'var(--bg)',
              }}
            >
              <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr auto', gap: 10, alignItems: 'end' }}>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label>Material</label>
                  <select
                    value={line.material}
                    onChange={(e) => updateLine(idx, 'material', e.target.value)}
                  >
                    <option value="">-- Choose material --</option>
                    {allMaterials.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name} ({formatRate(m.rate_per_kg)}){m.is_hazardous ? ' [Hazardous]' : ''}
                      </option>
                    ))}
                  </select>
                  {err.material && <span className="field-error">{err.material}</span>}
                </div>

                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label>Estimated kg</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="e.g. 5.00"
                    value={line.estimated_weight_kg}
                    onChange={(e) => updateLine(idx, 'estimated_weight_kg', e.target.value)}
                  />
                  {err.estimated_weight_kg && <span className="field-error">{err.estimated_weight_kg}</span>}
                </div>

                <div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--muted)' }}>About</div>
                  <strong>{formatRupees(lineEst)}</strong>
                </div>

                <div>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => removeLine(idx)}
                    disabled={lines.length === 1}
                  >
                    Remove
                  </button>
                </div>
              </div>
            </div>
          )
        })}

        {itemsError && <div className="error-banner">{itemsError}</div>}

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 12, flexWrap: 'wrap', gap: 10 }}>
          <button
            type="button"
            className="btn btn-outline"
            onClick={addLine}
            disabled={lines.length >= 5}
          >
            + Add Another Material ({lines.length}/5)
          </button>

          <div style={{ fontSize: '1.1rem' }}>
            Running estimate: <strong>about {formatRupees(runningEstimate)}</strong>
          </div>
        </div>

        <p style={{ fontSize: '0.84rem', color: 'var(--muted)', marginTop: 12 }}>
          Your guess helps Ravi bring the right bag size. Final payout is calculated from the collector&apos;s hanging scale at your door.
        </p>

        <button type="submit" className="btn btn-primary" style={{ marginTop: 6 }} disabled={submitting}>
          {submitting ? 'Scheduling...' : 'Confirm Pickup'}
        </button>
      </form>
    </div>
  )
}
