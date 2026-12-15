import React from 'react'
import { useAuth } from '../context/AuthContext'
import { formatRupees } from '../api'

export default function ProfilePage() {
  const { user } = useAuth()

  if (!user) return null

  return (
    <div className="card" style={{ maxWidth: 540, margin: '24px auto' }}>
      <h1 style={{ marginTop: 0, fontSize: '1.5rem' }}>My Account</h1>
      <p>
        <strong>Username:</strong> {user.username}
      </p>
      <p>
        <strong>Email:</strong> {user.email || '—'}
      </p>
      <p>
        <strong>Role:</strong> {user.user_type}
      </p>
      <p>
        <strong>Address:</strong> {user.address || '—'}
      </p>
      <p>
        <strong>Address Verified:</strong>{' '}
        {user.is_address_verified ? (
          <span className="badge badge-status-credited">Yes (Hazardous materials enabled)</span>
        ) : (
          <span className="badge badge-status-missed">No (Collector verification needed for hazardous items)</span>
        )}
      </p>
      {user.user_type === 'collector' ? (
        <p>
          <strong>Yard Name:</strong> {user.yard_name}
        </p>
      ) : (
        <p>
          <strong>Credited Balance:</strong> {formatRupees(user.credit_balance)}
        </p>
      )}
    </div>
  )
}
