import React from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider } from './context/AuthContext'
import Navbar from './components/Navbar'
import { ProtectedRoute, CollectorRoute } from './components/RouteGuards'

import LoginPage from './pages/LoginPage'
import RegisterPage from './pages/RegisterPage'
import MaterialsPage from './pages/MaterialsPage'
import MaterialDetailPage from './pages/MaterialDetailPage'
import SchedulePickupPage from './pages/SchedulePickupPage'
import MyPickupsPage from './pages/MyPickupsPage'
import PickupDetailPage from './pages/PickupDetailPage'
import EarningsPage from './pages/EarningsPage'
import ProfilePage from './pages/ProfilePage'
import CollectorDashboardPage from './pages/CollectorDashboardPage'
import CollectorRoundPage from './pages/CollectorRoundPage'
import CollectorWeighPage from './pages/CollectorWeighPage'
import CollectorMaterialsPage from './pages/CollectorMaterialsPage'
import NotFoundPage from './pages/NotFoundPage'

export default function App() {
  return (
    <AuthProvider>
      <Navbar />
      <main className="container">
        <Routes>
          <Route path="/" element={<Navigate to="/materials" replace />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/materials" element={<MaterialsPage />} />
          <Route path="/materials/:id" element={<MaterialDetailPage />} />

          <Route
            path="/pickups/new"
            element={
              <ProtectedRoute>
                <SchedulePickupPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/pickups"
            element={
              <ProtectedRoute>
                <MyPickupsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/pickups/:id"
            element={
              <ProtectedRoute>
                <PickupDetailPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/earnings"
            element={
              <ProtectedRoute>
                <EarningsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/profile"
            element={
              <ProtectedRoute>
                <ProfilePage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/collector"
            element={
              <CollectorRoute>
                <CollectorDashboardPage />
              </CollectorRoute>
            }
          />
          <Route
            path="/collector/round"
            element={
              <CollectorRoute>
                <CollectorRoundPage />
              </CollectorRoute>
            }
          />
          <Route
            path="/collector/pickups/:id/weigh"
            element={
              <CollectorRoute>
                <CollectorWeighPage />
              </CollectorRoute>
            }
          />
          <Route
            path="/collector/materials"
            element={
              <CollectorRoute>
                <CollectorMaterialsPage />
              </CollectorRoute>
            }
          />

          <Route path="/not-found" element={<NotFoundPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </main>
    </AuthProvider>
  )
}
