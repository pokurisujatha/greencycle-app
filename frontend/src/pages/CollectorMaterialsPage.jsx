import React, { useState, useEffect, useCallback } from 'react'
import { ClipLoader } from 'react-spinners'
import { apiFetch, formatRate, extractApiError } from '../api'
import RetryView from '../components/RetryView'

export default function CollectorMaterialsPage() {
  const [materials, setMaterials] = useState([])
  const [loading, setLoading] = useState(true)
  const [networkError, setNetworkError] = useState(false)
  const [editingRates, setEditingRates] = useState({})
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  const loadMaterials = useCallback(async () => {
    setLoading(true)
    setNetworkError(false)
    try {
      const { response, data } = await apiFetch('/api/collector/materials/')
      if (response.ok && Array.isArray(data)) {
        setMaterials(data)
        const rates = {}
        data.forEach((m) => {
          rates[m.id] = String(m.rate_per_kg)
        })
        setEditingRates(rates)
      }
    } catch {
      setNetworkError(true)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadMaterials()
  }, [loadMaterials])

  const handleRateSave = async (materialId) => {
    setMessage('')
    setError('')
    try {
      const { response, data } = await apiFetch(`/api/collector/materials/${materialId}/`, {
        method: 'PATCH',
        body: JSON.stringify({ rate_per_kg: editingRates[materialId] }),
      })
      if (!response.ok) {
        setError(extractApiError(data, 'Could not update rate.'))
        return
      }
      setMessage(`Updated ${data.name} rate to ${formatRate(data.rate_per_kg)}. Existing scheduled pickups keep their frozen rates.`)
      loadMaterials()
    } catch {
      setError('Server unreachable.')
    }
  }

  if (networkError) return <RetryView onRetry={loadMaterials} />

  if (loading) {
    return (
      <div className="center-box">
        <ClipLoader color="#1b6b3a" size={36} />
      </div>
    )
  }

  return (
    <div>
      <h1 style={{ marginTop: 0, fontSize: '1.55rem' }}>Collector Rate Card Management</h1>
      <p style={{ color: 'var(--muted)' }}>
        Update today&apos;s per-kg rates. Previously scheduled pickup lines keep their frozen rates.
      </p>

      {message && <div className="success-banner">{message}</div>}
      {error && <div className="error-banner">{error}</div>}

      <div className="card table-wrap">
        <table>
          <thead>
            <tr>
              <th>Preview</th>
              <th>Material</th>
              <th>Type / Grade</th>
              <th>Open Lines</th>
              <th>Kilos Collected</th>
              <th>Rate (₹ / kg)</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {materials.map((m) => (
              <tr key={m.id}>
                <td>
                  {/* Collector endpoint returns snake_case image_url */}
                  <img
                    src={m.image_url}
                    alt={m.name}
                    style={{ width: 54, height: 40, objectFit: 'cover', borderRadius: 6 }}
                  />
                </td>
                <td>
                  <strong>{m.name}</strong>
                  {m.is_hazardous && (
                    <span className="badge badge-hazard" style={{ marginLeft: 6 }}>
                      Hazardous
                    </span>
                  )}
                </td>
                <td>
                  {m.material_type} · Grade {m.grade}
                </td>
                <td>{m.open_lines_count}</td>
                <td>{m.kilos_collected} kg</td>
                <td style={{ width: 130 }}>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    value={editingRates[m.id] ?? ''}
                    onChange={(e) =>
                      setEditingRates((prev) => ({ ...prev, [m.id]: e.target.value }))
                    }
                  />
                </td>
                <td>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => handleRateSave(m.id)}
                  >
                    Save Rate
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
