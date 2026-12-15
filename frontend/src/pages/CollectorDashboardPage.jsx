import React, { useState, useEffect, useCallback } from 'react'
import { ClipLoader } from 'react-spinners'
import { apiFetch, formatRupees } from '../api'
import RetryView from '../components/RetryView'

export default function CollectorDashboardPage() {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [networkError, setNetworkError] = useState(false)

  const loadDashboard = useCallback(async () => {
    setLoading(true)
    setNetworkError(false)
    try {
      const { response, data: body } = await apiFetch('/api/collector/dashboard/')
      if (response.ok && body) {
        setData(body)
      }
    } catch {
      setNetworkError(true)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadDashboard()
  }, [loadDashboard])

  if (networkError) return <RetryView onRetry={loadDashboard} />

  if (loading || !data) {
    return (
      <div className="center-box">
        <ClipLoader color="#1b6b3a" size={36} />
      </div>
    )
  }

  const { tiles, estimate_accuracy_percent, avg_abs_difference_kg, daily_kilos, status_breakdown, kilos_by_material } = data
  const maxDayKg = Math.max(...daily_kilos.map((d) => Number(d.kilos)), 1)

  return (
    <div>
      <h1 style={{ marginTop: 0, fontSize: '1.6rem' }}>Collector Yard Dashboard</h1>

      {/* Ten+ summary tiles printed straight from server */}
      <div className="tiles-grid">
        <div className="tile-card">
          <div className="tile-label">Total Pickups</div>
          <div className="tile-value">{tiles.total_pickups}</div>
        </div>
        <div className="tile-card">
          <div className="tile-label">Scheduled</div>
          <div className="tile-value">{tiles.scheduled_pickups}</div>
        </div>
        <div className="tile-card">
          <div className="tile-label">Collected</div>
          <div className="tile-value">{tiles.collected_pickups}</div>
        </div>
        <div className="tile-card">
          <div className="tile-label">Weighed (Unpaid)</div>
          <div className="tile-value">{tiles.weighed_pickups}</div>
        </div>
        <div className="tile-card">
          <div className="tile-label">Credited</div>
          <div className="tile-value">{tiles.credited_pickups}</div>
        </div>
        <div className="tile-card">
          <div className="tile-label">Missed</div>
          <div className="tile-value">{tiles.missed_pickups}</div>
        </div>
        <div className="tile-card">
          <div className="tile-label">Total Kilos Weighed</div>
          <div className="tile-value">{tiles.total_kilos_weighed} kg</div>
        </div>
        <div className="tile-card">
          <div className="tile-label">Total Credited</div>
          <div className="tile-value">{formatRupees(tiles.total_credited_amount)}</div>
        </div>
        <div className="tile-card">
          <div className="tile-label">Pending Payout</div>
          <div className="tile-value">{formatRupees(tiles.pending_payout_amount)}</div>
        </div>
        <div className="tile-card">
          <div className="tile-label">Estimate Accuracy</div>
          <div className="tile-value">{estimate_accuracy_percent}%</div>
        </div>
        <div className="tile-card">
          <div className="tile-label">Avg Abs Difference</div>
          <div className="tile-value">{avg_abs_difference_kg} kg</div>
        </div>
        <div className="tile-card">
          <div className="tile-label">Households Served</div>
          <div className="tile-value">{tiles.households_served}</div>
        </div>
      </div>

      {/* Seven-bar chart of kilos weighed per day (always 7 bars) */}
      <div className="card" style={{ marginBottom: 20 }}>
        <h3 style={{ marginTop: 0 }}>Kilos Weighed — Last 7 Days</h3>
        <div className="seven-bars">
          {daily_kilos.map((bar) => {
            const pct = Math.round((Number(bar.kilos) / maxDayKg) * 100)
            return (
              <div key={bar.date} className="bar-col">
                <span className="bar-val">{bar.kilos} kg</span>
                <div className="bar-fill" style={{ height: `${Math.max(pct, 4)}%` }} />
                <span className="bar-lbl">{bar.label}</span>
              </div>
            )
          })}
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: 16 }}>
        {/* Status breakdown */}
        <div className="card">
          <h3 style={{ marginTop: 0 }}>Round Status Breakdown</h3>
          <table>
            <thead>
              <tr>
                <th>Status</th>
                <th>Pickups</th>
              </tr>
            </thead>
            <tbody>
              {status_breakdown.map((s) => (
                <tr key={s.status}>
                  <td>
                    <span className={`badge badge-status-${s.status}`}>{s.status}</span>
                  </td>
                  <td>
                    <strong>{s.count}</strong>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Kilos by material (Glass absent when 0 weighed) */}
        <div className="card">
          <h3 style={{ marginTop: 0 }}>Kilos Weighed by Material Type</h3>
          {kilos_by_material.length === 0 ? (
            <p style={{ color: 'var(--muted)' }}>No materials weighed yet.</p>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>Material Type</th>
                  <th>Weighed Total</th>
                </tr>
              </thead>
              <tbody>
                {kilos_by_material.map((row) => (
                  <tr key={row.material_type}>
                    <td>{row.material_type}</td>
                    <td>
                      <strong>{row.kilos} kg</strong>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  )
}
