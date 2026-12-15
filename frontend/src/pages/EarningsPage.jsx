import React, { useState, useEffect, useCallback } from 'react'
import { Link } from 'react-router-dom'
import { ClipLoader } from 'react-spinners'
import { apiFetch, formatRupees, formatWeight } from '../api'
import RetryView from '../components/RetryView'

export default function EarningsPage() {
  const [earnings, setEarnings] = useState(null)
  const [loading, setLoading] = useState(true)
  const [networkError, setNetworkError] = useState(false)

  const loadEarnings = useCallback(async () => {
    setLoading(true)
    setNetworkError(false)
    try {
      const { response, data } = await apiFetch('/api/earnings/')
      if (response.ok && data) {
        setEarnings(data)
      }
    } catch {
      setNetworkError(true)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadEarnings()
  }, [loadEarnings])

  if (networkError) return <RetryView onRetry={loadEarnings} />

  if (loading || !earnings) {
    return (
      <div className="center-box">
        <ClipLoader color="#1b6b3a" size={36} />
      </div>
    )
  }

  return (
    <div>
      <h1 style={{ marginTop: 0, fontSize: '1.55rem' }}>My Scrap Earnings & Guess Accuracy</h1>

      <div className="tiles-grid">
        <div className="tile-card">
          <div className="tile-label">Credited Balance</div>
          <div className="tile-value" style={{ color: 'var(--primary)' }}>
            {formatRupees(earnings.credit_balance)}
          </div>
          <div style={{ fontSize: '0.82rem', color: 'var(--muted)', marginTop: 4 }}>
            Sum of settled (credited) pickups.
          </div>
        </div>

        <div className="tile-card">
          <div className="tile-label">Pending Credit</div>
          <div className="tile-value" style={{ color: 'var(--amber)' }}>
            {formatRupees(earnings.pending_credit)}
          </div>
          <div style={{ fontSize: '0.82rem', color: 'var(--muted)', marginTop: 4 }}>
            Weighed at your door, awaiting final settlement.
          </div>
        </div>

        <div className="tile-card">
          <div className="tile-label">Estimate Accuracy</div>
          <div className="tile-value">{earnings.estimate_accuracy_percent}%</div>
          <div style={{ fontSize: '0.82rem', color: 'var(--muted)', marginTop: 4 }}>
            Shows whether your guesses lean higher or lower than the scale overall.
          </div>
        </div>

        <div className="tile-card">
          <div className="tile-label">Avg Absolute Difference</div>
          <div className="tile-value">{earnings.avg_abs_difference_kg} kg</div>
          <div style={{ fontSize: '0.82rem', color: 'var(--muted)', marginTop: 4 }}>
            Shows how far off any single line guess is on average, regardless of direction.
          </div>
        </div>
      </div>

      <div className="card">
        <h3 style={{ marginTop: 0 }}>Recent Pickups</h3>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Pickup</th>
                <th>Date</th>
                <th>Status</th>
                <th>Est. Weight</th>
                <th>Actual Weight</th>
                <th>Credit</th>
              </tr>
            </thead>
            <tbody>
              {earnings.recent_pickups.map((p) => (
                <tr key={p.id}>
                  <td>
                    <Link to={`/pickups/${p.id}`}>#{p.id}</Link>
                  </td>
                  <td>{p.scheduled_for}</td>
                  <td>
                    <span className={`badge badge-status-${p.status}`}>{p.status}</span>
                  </td>
                  <td>{formatWeight(p.total_estimated_weight_kg)}</td>
                  <td>{formatWeight(p.total_actual_weight_kg)}</td>
                  <td>
                    <strong>{formatRupees(p.total_actual_credit)}</strong>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
