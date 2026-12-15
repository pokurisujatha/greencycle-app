import React from 'react'
import { NavLink, Link, useNavigate } from 'react-router-dom'
import { FaRecycle } from 'react-icons/fa'
import { useAuth } from '../context/AuthContext'
import { formatRupees } from '../api'

export default function Navbar() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  const handleLogout = async () => {
    await logout()
    navigate('/login')
  }

  const isCollector = user?.user_type === 'collector'

  return (
    <header className="navbar">
      <div className="navbar-inner">
        <Link to="/materials" className="brand">
          <FaRecycle size={22} />
          <span>GreenCycle</span>
        </Link>

        <nav className="nav-links">
          <NavLink to="/materials" className="nav-link">
            Rate Card
          </NavLink>

          {user && !isCollector && (
            <>
              <NavLink to="/pickups/new" className="nav-link">
                Schedule Pickup
              </NavLink>
              <NavLink to="/pickups" className="nav-link" end>
                My Pickups
              </NavLink>
              <NavLink to="/earnings" className="nav-link">
                My Earnings
              </NavLink>
            </>
          )}

          {isCollector && (
            <>
              <NavLink to="/collector" className="nav-link" end>
                Dashboard
              </NavLink>
              <NavLink to="/collector/round" className="nav-link">
                Round Sheet
              </NavLink>
              <NavLink to="/collector/materials" className="nav-link">
                My Rate Card
              </NavLink>
            </>
          )}

          {user ? (
            <>
              {!isCollector && (
                <Link to="/earnings" className="balance-pill" title="Credited Balance">
                  Balance: {formatRupees(user.credit_balance)}
                </Link>
              )}
              <NavLink to="/profile" className="nav-link">
                {user.username}
              </NavLink>
              <button type="button" onClick={handleLogout} className="btn btn-outline btn-sm">
                Logout
              </button>
            </>
          ) : (
            <>
              <NavLink to="/login" className="nav-link">
                Login
              </NavLink>
              <NavLink to="/register" className="btn btn-primary btn-sm">
                Register
              </NavLink>
            </>
          )}
        </nav>
      </div>
    </header>
  )
}
