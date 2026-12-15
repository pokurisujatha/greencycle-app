import React, { useState, useEffect, useCallback } from 'react'
import { useParams, Link } from 'react-router-dom'
import { ClipLoader } from 'react-spinners'
import { apiFetch, formatRate } from '../api'
import { useAuth } from '../context/AuthContext'
import RetryView from '../components/RetryView'

export default function MaterialDetailPage() {
  const { id } = useParams()
  const { user, isUserLoaded } = useAuth()
  const [material, setMaterial] = useState(null)
  const [notFound, setNotFound] = useState(false)
  const [loading, setLoading] = useState(true)
  const [networkError, setNetworkError] = useState(false)

  const loadDetail = useCallback(async () => {
    setLoading(true)
    setNotFound(false)
    setNetworkError(false)
    try {
      const { response, data } = await apiFetch(`/api/materials/${id}/`)
      if (response.status === 404) {
        setNotFound(true)
      } else if (response.ok && data) {
        setMaterial(data)
      }
    } catch {
      setNetworkError(true)
    } finally {
      setLoading(false)
    }
  }, [id, user])

  useEffect(() => {
    if (!isUserLoaded) return
    loadDetail()
  }, [loadDetail, isUserLoaded])

  if (networkError) return <RetryView onRetry={loadDetail} />

  if (loading) {
    return (
      <div className="center-box">
        <ClipLoader color="#1b6b3a" size={36} />
      </div>
    )
  }

  if (notFound || !material) {
    return (
      <div className="card center-box" style={{ maxWidth: 480, margin: '30px auto' }}>
        <h2>404 — Material Not Found</h2>
        <p style={{ color: 'var(--muted)' }}>
          This material does not exist or requires a logged-in round pass to view.
        </p>
        <Link to="/materials" className="btn btn-primary">
          Back to Rate Card
        </Link>
      </div>
    )
  }

  return (
    <div className="card" style={{ maxWidth: 740, margin: '20px auto' }}>
      <Link to="/materials" style={{ fontSize: '0.9rem' }}>
        ← Back to Rate Card
      </Link>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 20, marginTop: 14 }}>
        <img
          src={material.imageUrl}
          alt={material.name}
          style={{ width: '100%', height: 220, objectFit: 'cover', borderRadius: 8 }}
        />

        <div>
          <div className="badges-row" style={{ marginBottom: 8 }}>
            <span className="badge badge-type">{material.material_type}</span>
            <span className="badge badge-grade">Grade {material.grade}</span>
            {material.is_hazardous && <span className="badge badge-hazard">Hazardous</span>}
          </div>

          <h1 style={{ margin: '0 0 8px', fontSize: '1.5rem' }}>{material.name}</h1>
          <div style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--primary)', marginBottom: 12 }}>
            {formatRate(material.rate_per_kg)}
          </div>

          <p>
            <strong>Accepted items:</strong> {material.accepted_items}
          </p>
          <p>
            <strong>Quality rating:</strong> {material.rating} / 5.0
          </p>

          {material.is_hazardous && (
            <div className="error-banner">
              <strong>Special Handling Note:</strong> {material.handling_note}
            </div>
          )}

          {user?.user_type === 'household' && (
            <Link to="/pickups/new" className="btn btn-primary">
              Include in a Pickup
            </Link>
          )}
        </div>
      </div>
    </div>
  )
}
