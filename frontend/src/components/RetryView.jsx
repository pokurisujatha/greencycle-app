import React from 'react'

export default function RetryView({ message = 'Could not reach the GreenCycle server.', onRetry }) {
  return (
    <div className="card center-box" style={{ maxWidth: 480, margin: '32px auto' }}>
      <h3>Yard Server Offline</h3>
      <p style={{ color: 'var(--muted)' }}>{message}</p>
      {onRetry && (
        <button type="button" className="btn btn-primary" onClick={onRetry}>
          Retry Connection
        </button>
      )}
    </div>
  )
}
