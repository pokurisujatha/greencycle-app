import React, { useState, useEffect, useCallback } from 'react'
import { Link } from 'react-router-dom'
import { ClipLoader } from 'react-spinners'
import { apiFetch, formatRupees, formatWeight, extractApiError } from '../api'
import RetryView from '../components/RetryView'

const STATUS_GROUPS = ['scheduled', 'collected', 'weighed', 'credited', 'missed', 'cancelled']

export default function CollectorRoundPage() {
  const [pickups, setPickups] = useState([])
  const [loading, setLoading] = useState(true)
  const [networkError, setNetworkError] = useState(false)
  const [error, setError] = useState('')
  const [missedInputs, setMissedInputs] = useState({})
  const [openMissedId, setOpenMissedId] = useState(null)

  const loadRound = useCallback(async () => {
    setLoading(true)
    setNetworkError(false)
    try {
      const { response, data } = await apiFetch('/api/collector/round/')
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
    loadRound()
  }, [loadRound])

  const changeStatus = async (pickupId, payload) => {
    setError('')
    try {
      const { response, data } = await apiFetch(`/api/collector/pickups/${pickupId}/status/`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      })
      if (!response.ok) {
        setError(extractApiError(data, 'Could not update pickup status.'))
        return
      }
      setOpenMissedId(null)
      loadRound()
    } catch {
      setError('Server unreachable.')
    }
  }

  if (networkError) return <RetryView onRetry={loadRound} />

  if (loading) {
    return (
      <div className="center-box">
        <ClipLoader color="#1b6b3a" size={36} />
      </div>
    )
  }

  return (
    <div>
      <h1 style={{ marginTop: 0, fontSize: '1.55rem' }}>Collector Round Sheet</h1>
      {error && <div className="error-banner">{error}</div>}

      {STATUS_GROUPS.map((group) => {
        const groupPickups = pickups.filter((p) => p.status === group)
        return (
          <section key={group} style={{ marginBottom: 24 }}>
            <h2 style={{ fontSize: '1.15rem', textTransform: 'capitalize' }}>
              {group} ({groupPickups.length})
            </h2>

            {groupPickups.length === 0 ? (
              <p style={{ color: 'var(--muted)', fontSize: '0.9rem' }}>None in {group}.</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {groupPickups.map((p) => (
                  <div key={p.id} className="card">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                      <div>
                        <strong>
                          Pickup #{p.id} — {p.household_username}
                        </strong>{' '}
                        <span className="badge badge-type">
                          {p.scheduled_for} · {p.slot}
                        </span>
                        <div style={{ fontSize: '0.86rem', color: 'var(--muted)' }}>{p.address}</div>
                        <div style={{ fontSize: '0.88rem', marginTop: 4 }}>
                          Est: {formatWeight(p.total_estimated_weight_kg)} ({formatRupees(p.total_estimated_credit)}) ·
                          Actual: {formatWeight(p.total_actual_weight_kg)} ({formatRupees(p.total_actual_credit)})
                        </div>
                        {p.missed_reason && (
                          <div style={{ fontSize: '0.84rem', color: 'var(--danger)' }}>
                            Reason: {p.missed_reason}
                          </div>
                        )}
                      </div>

                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                        {p.status === 'scheduled' && (
                          <>
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              onClick={() => changeStatus(p.id, { status: 'collected' })}
                            >
                              Mark Collected
                            </button>
                            <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              onClick={() => setOpenMissedId(openMissedId === p.id ? null : p.id)}
                            >
                              Mark Missed
                            </button>
                          </>
                        )}

                        {p.status === 'collected' && (
                          <Link to={`/collector/pickups/${p.id}/weigh`} className="btn btn-amber btn-sm">
                            Weigh at Scale
                          </Link>
                        )}

                        {p.status === 'weighed' && (
                          <>
                            <Link to={`/collector/pickups/${p.id}/weigh`} className="btn btn-outline btn-sm">
                              Re-weigh
                            </Link>
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              onClick={() => changeStatus(p.id, { status: 'credited' })}
                            >
                              Mark Credited
                            </button>
                          </>
                        )}
                      </div>
                    </div>

                    {openMissedId === p.id && (
                      <div style={{ marginTop: 10, display: 'flex', gap: 8 }}>
                        <input
                          type="text"
                          placeholder="Enter reason (e.g. nobody home)..."
                          value={missedInputs[p.id] || ''}
                          onChange={(e) =>
                            setMissedInputs((prev) => ({ ...prev, [p.id]: e.target.value }))
                          }
                        />
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          onClick={() =>
                            changeStatus(p.id, {
                              status: 'missed',
                              missed_reason: missedInputs[p.id] || '',
                            })
                          }
                        >
                          Save Missed
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        )
      })}
    </div>
  )
}
