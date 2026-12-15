import React from 'react'
import { Navigate } from 'react-router-dom'
import { ClipLoader } from 'react-spinners'
import { useAuth } from '../context/AuthContext'

export function ProtectedRoute({ children }) {
  const { user, isUserLoaded } = useAuth()

  if (!isUserLoaded) {
    return (
      <div className="center-box">
        <ClipLoader color="#1b6b3a" size={34} />
        <p>Checking round pass...</p>
      </div>
    )
  }

  if (!user) {
    return <Navigate to="/login" replace />
  }

  return children
}

export function CollectorRoute({ children }) {
  const { user, isUserLoaded } = useAuth()

  if (!isUserLoaded) {
    return (
      <div className="center-box">
        <ClipLoader color="#1b6b3a" size={34} />
        <p>Verifying collector access...</p>
      </div>
    )
  }

  if (!user) {
    return <Navigate to="/login" replace />
  }

  if (user.user_type !== 'collector') {
    return <Navigate to="/materials" replace />
  }

  return children
}
