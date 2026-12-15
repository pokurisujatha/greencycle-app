import React, { useState, useEffect, useCallback } from 'react'
import { Link } from 'react-router-dom'
import { ClipLoader } from 'react-spinners'
import { apiFetch, formatRupees, formatWeight, extractApiError } from '../api'
import RetryView from '../components/RetryView'

export default function MyPickupsPage() {
  const [pickups, setPickups] = useState([])
  const [loading, setLoading] = useState(true)
  const [networkError, setNetworkError] = useState(false)
  const [actionError, setActionError] = useState('')

  const loadPickups = useCallback(async () => {
    setLoading(true)
    setNetworkError(false)
    try {
      const { response, data } = await apiFetch('/api/pickups/')
      if (response.ok && Array.isArray(data)) {
        setPickups(data)
      }
    } catch {
      setNetworkError(true)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadPickups()
  }, [loadPickups])

  const handleCancel = async (pickupId) => {
    setActionError('')
    try {
      const { response, data } = await apiFetch(`/api/pickups/${pickupId}/cancel/`, {
        method: 'POST',
      })
      if (!response.ok) {
        setActionError(extractApiError(data, 'Could not cancel pickup.'))
        return
      }
      loadPickups()
    } catch {
      setActionError('Could not reach server.')
    }
  }

  if (networkError) return <RetryView onRetry={loadPickups} />

  if (loading) {
    return (
      <div className="center-box">
        <ClipLoader color="#1b6b3a" size={36} />
      </div>
    )
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <h1 style={{ margin: 0, fontSize: '1.5rem' }}>My Scheduled & Past Pickups</h1>
        <Link to="/pickups/new" className="btn btn-primary">
          + New Pickup
        </Link>
      </div>

      {actionError && <div className="error-banner">{actionError}</div>}

      {pickups.length === 0 ? (
        <div className="card center-box">
          <h3>No pickups yet</h3>
          <p style={{ color: 'var(--muted)' }}>Schedule your first doorstep scrap pickup from the rate card.</p>
          <Link to="/pickups/new" className="btn btn-primary">
            Schedule Pickup
          </Link>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {pickups.map((p) => (
            <div key={p.id} className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
              <div>
                <div className="badges-row" style={{ marginBottom: 6 }}>
                  <strong>Pickup #{p.id}</strong>
                  <span className={`badge badge-status-${p.status}`}>{p.status.toUpperCase()}</span>
                  <span className="badge badge-type">
                    {p.scheduled_for} · {p.slot}
                  </span>
                </div>
                <div style={{ fontSize: '0.9rem', color: 'var(--muted)' }}>
                  {p.items.map((i) => i.material_name).join(', ')}
                </div>
                <div style={{ fontSize: '0.9rem', marginTop: 4 }}>
                  Estimated: <strong>{formatWeight(p.total_estimated_weight_kg)}</strong> (about{' '}
                  {formatRupees(p.total_estimated_credit)}) · Actual:{' '}
                  <strong>{formatWeight(p.total_actual_weight_kg)}</strong> (
                  {formatRupees(p.total_actual_credit)})
                </div>
                {p.status === 'missed' && p.missed_reason && (
                  <div style={{ fontSize: '0.85rem', color: 'var(--danger)', marginTop: 4 }}>
                    Missed reason: {p.missed_reason}
                  </div>
                )}
              </div>

              <div style={{ display: 'flex', gap: 8 }}>
                <Link to={`/pickups/${p.id}`} className="btn btn-outline btn-sm">
                  View Details
                </Link>
                {p.status === 'scheduled' && (
                  <button
                    type="button"
                    className="btn btn-danger btn-sm"
                    onClick={() => handleCancel(p.id)}
                  >
                    Cancel
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
