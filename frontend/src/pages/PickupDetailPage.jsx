import React, { useState, useEffect, useCallback } from 'react'
import { useParams, Link } from 'react-router-dom'
import { ClipLoader } from 'react-spinners'
import { apiFetch, formatRate, formatRupees, formatWeight } from '../api'
import RetryView from '../components/RetryView'

function renderDifference(diffStr) {
  if (diffStr === null || diffStr === undefined) {
    return <span style={{ color: 'var(--muted)' }}>—</span>
  }
  const kg = Number(diffStr)
  if (Number.isNaN(kg)) return '—'
  if (kg > 0) {
    return <span className="diff-positive">+{kg.toFixed(2)} kg more than estimated</span>
  }
  if (kg < 0) {
    return <span className="diff-negative">{(-kg).toFixed(2)} kg less than estimated</span>
  }
  return <span className="diff-zero">0.00 kg exact match</span>
}

export default function PickupDetailPage() {
  const { id } = useParams()
  const [pickup, setPickup] = useState(null)
  const [notFound, setNotFound] = useState(false)
  const [loading, setLoading] = useState(true)
  const [networkError, setNetworkError] = useState(false)

  const loadPickup = useCallback(async () => {
    setLoading(true)
    setNotFound(false)
    setNetworkError(false)
    try {
      const { response, data } = await apiFetch(`/api/pickups/${id}/`)
      if (response.status === 404) {
        setNotFound(true)
      } else if (response.ok && data) {
        setPickup(data)
      }
    } catch {
      setNetworkError(true)
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => {
    loadPickup()
  }, [loadPickup])

  if (networkError) return <RetryView onRetry={loadPickup} />

  if (loading) {
    return (
      <div className="center-box">
        <ClipLoader color="#1b6b3a" size={36} />
      </div>
    )
  }

  if (notFound || !pickup) {
    return (
      <div className="card center-box" style={{ maxWidth: 460, margin: '28px auto' }}>
        <h2>404 — Pickup Not Found</h2>
        <Link to="/pickups" className="btn btn-primary">
          Back to My Pickups
        </Link>
      </div>
    )
  }

  return (
    <div>
      <Link to="/pickups" style={{ fontSize: '0.9rem' }}>
        ← Back to My Pickups
      </Link>

      <div className="card" style={{ marginTop: 12 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
          <div>
            <h1 style={{ margin: 0, fontSize: '1.45rem' }}>Pickup #{pickup.id} — Estimate vs Scale</h1>
            <p style={{ margin: '4px 0 0', color: 'var(--muted)' }}>
              {pickup.scheduled_for} ({pickup.slot}) · Address: {pickup.address}
            </p>
          </div>
          <span className={`badge badge-status-${pickup.status}`} style={{ fontSize: '0.88rem', padding: '5px 12px' }}>
            {pickup.status.toUpperCase()}
          </span>
        </div>

        <div className="table-wrap" style={{ marginTop: 16 }}>
          <table>
            <thead>
              <tr>
                <th>Material</th>
                <th>Frozen Rate</th>
                <th>Estimated Weight</th>
                <th>Actual Weight</th>
                <th>Difference</th>
                <th>Est. Credit</th>
                <th>Actual Credit</th>
              </tr>
            </thead>
            <tbody>
              {pickup.items.map((line) => (
                <tr key={line.id}>
                  <td>
                    <strong>{line.material_name}</strong>
                    <div style={{ fontSize: '0.78rem', color: 'var(--muted)' }}>{line.material_type}</div>
                  </td>
                  <td>{formatRate(line.rate_per_kg)}</td>
                  <td>{formatWeight(line.estimated_weight_kg)}</td>
                  <td>
                    <strong>{formatWeight(line.actual_weight_kg)}</strong>
                  </td>
                  <td>{renderDifference(line.weight_difference_kg)}</td>
                  <td style={{ color: 'var(--muted)' }}>{formatRupees(line.estimated_credit)}</td>
                  <td>
                    <strong>{formatRupees(line.actual_credit)}</strong>
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr style={{ background: 'var(--surface-alt)', fontWeight: 700 }}>
                <td colSpan={2}>Totals</td>
                <td>{formatWeight(pickup.total_estimated_weight_kg)}</td>
                <td>{formatWeight(pickup.total_actual_weight_kg)}</td>
                <td>—</td>
                <td>about {formatRupees(pickup.total_estimated_credit)}</td>
                <td style={{ color: 'var(--primary-dark)', fontSize: '1.05rem' }}>
                  {formatRupees(pickup.total_actual_credit)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </div>
  )
}
