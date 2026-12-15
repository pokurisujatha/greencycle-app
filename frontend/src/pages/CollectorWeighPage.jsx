import React, { useState, useEffect, useCallback } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { ClipLoader } from 'react-spinners'
import { apiFetch, formatRate, formatRupees, formatWeight, extractApiError } from '../api'
import RetryView from '../components/RetryView'

export default function CollectorWeighPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [pickup, setPickup] = useState(null)
  const [weights, setWeights] = useState({})
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [networkError, setNetworkError] = useState(false)

  const loadPickup = useCallback(async () => {
    setLoading(true)
    setNetworkError(false)
    try {
      const { response, data } = await apiFetch(`/api/collector/pickups/${id}/`)
      if (response.ok && data) {
        setPickup(data)
        const initial = {}
        data.items.forEach((line) => {
          initial[line.id] = line.actual_weight_kg !== null ? String(line.actual_weight_kg) : ''
        })
        setWeights(initial)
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

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setSubmitting(true)

    // Send line.id (unique to this visit), never material id
    const payload = {
      items: pickup.items.map((line) => ({
        id: line.id,
        actual_weight_kg: weights[line.id],
      })),
    }

    try {
      const { response, data } = await apiFetch(`/api/collector/pickups/${id}/weigh/`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      })
      if (!response.ok) {
        setError(extractApiError(data, 'Could not save scale weights.'))
        setSubmitting(false)
        return
      }
      navigate('/collector/round')
    } catch {
      setError('Server unreachable.')
      setSubmitting(false)
    }
  }

  if (networkError) return <RetryView onRetry={loadPickup} />

  if (loading || !pickup) {
    return (
      <div className="center-box">
        <ClipLoader color="#1b6b3a" size={36} />
      </div>
    )
  }

  const totalActualCredit = pickup.items.reduce((sum, line) => {
    const raw = weights[line.id]
    if (raw === '' || raw === undefined) return sum
    const num = Number(raw)
    if (Number.isNaN(num) || num < 0) return sum
    return sum + Number(line.rate_per_kg) * num
  }, 0)

  return (
    <div className="card" style={{ maxWidth: 820, margin: '20px auto' }}>
      <Link to="/collector/round" style={{ fontSize: '0.9rem' }}>
        ← Back to Round Sheet
      </Link>

      <h1 style={{ margin: '10px 0 4px', fontSize: '1.5rem' }}>
        Weigh Pickup #{pickup.id} — {pickup.household_username}
      </h1>
      <p style={{ color: 'var(--muted)', marginTop: 0 }}>
        {pickup.scheduled_for} ({pickup.slot}) · {pickup.address}
      </p>

      {error && <div className="error-banner">{error}</div>}

      <form onSubmit={handleSubmit}>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Line ID</th>
                <th>Material</th>
                <th>Frozen Rate</th>
                <th>Household Estimate</th>
                <th>Scale Weight (kg)</th>
                <th>Live Difference</th>
                <th>Line Payout</th>
              </tr>
            </thead>
            <tbody>
              {pickup.items.map((line) => {
                const rawVal = weights[line.id]
                const hasVal = rawVal !== '' && rawVal !== undefined && !Number.isNaN(Number(rawVal))
                const actNum = hasVal ? Number(rawVal) : null
                const estNum = Number(line.estimated_weight_kg)
                const diff = actNum !== null ? actNum - estNum : null
                const payout = actNum !== null ? Number(line.rate_per_kg) * actNum : null

                return (
                  <tr key={line.id}>
                    <td>#{line.id}</td>
                    <td>
                      <strong>{line.material_name}</strong>
                    </td>
                    <td>{formatRate(line.rate_per_kg)}</td>
                    <td>{formatWeight(line.estimated_weight_kg)}</td>
                    <td style={{ width: 140 }}>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        required
                        value={weights[line.id] ?? ''}
                        onChange={(e) =>
                          setWeights((prev) => ({ ...prev, [line.id]: e.target.value }))
                        }
                      />
                    </td>
                    <td>
                      {diff === null ? (
                        <span style={{ color: 'var(--muted)' }}>—</span>
                      ) : diff > 0 ? (
                        <span className="diff-positive">+{diff.toFixed(2)} kg more</span>
                      ) : diff < 0 ? (
                        <span className="diff-negative">{(-diff).toFixed(2)} kg less</span>
                      ) : (
                        <span className="diff-zero">0.00 kg exact</span>
                      )}
                    </td>
                    <td>
                      <strong>{formatRupees(payout)}</strong>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 18 }}>
          <div>
            Estimated total: <strong>{formatRupees(pickup.total_estimated_credit)}</strong>
          </div>
          <div style={{ fontSize: '1.15rem' }}>
            Scale payout total: <strong>{formatRupees(totalActualCredit)}</strong>
          </div>
        </div>

        <button type="submit" className="btn btn-primary" style={{ marginTop: 14 }} disabled={submitting}>
          {submitting ? 'Saving Scale Figures...' : 'Save Weights & Mark Weighed'}
        </button>
      </form>
    </div>
  )
}
