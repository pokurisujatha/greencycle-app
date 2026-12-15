import React from 'react'
import { Link } from 'react-router-dom'

export default function NotFoundPage() {
  return (
    <div className="card center-box" style={{ maxWidth: 460, margin: '36px auto' }}>
      <h1>404 — Page Not Found</h1>
      <p style={{ color: 'var(--muted)' }}>That screen does not exist in the GreenCycle yard.</p>
      <Link to="/materials" className="btn btn-primary">
        Go to Rate Card
      </Link>
    </div>
  )
}
