import React, { createContext, useContext, useState, useEffect, useCallback } from 'react'
import { apiFetch, getAccessToken, getRefreshToken, saveTokens, clearTokens } from '../api'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [isUserLoaded, setIsUserLoaded] = useState(false)

  const refreshProfile = useCallback(async () => {
    const token = getAccessToken()
    if (!token) {
      setUser(null)
      setIsUserLoaded(true)
      return null
    }
    try {
      const { response, data } = await apiFetch('/api/users/profile/')
      if (response.ok && data) {
        setUser(data)
        setIsUserLoaded(true)
        return data
      } else {
        clearTokens()
        setUser(null)
        setIsUserLoaded(true)
        return null
      }
    } catch {
      // Network down — keep loaded state so routes don't hang forever
      setIsUserLoaded(true)
      return null
    }
  }, [])

  useEffect(() => {
    refreshProfile()
  }, [refreshProfile])

  const login = async (access, refresh) => {
    saveTokens(access, refresh)
    setIsUserLoaded(false)
    return await refreshProfile()
  }

  const logout = async () => {
    const refresh = getRefreshToken()
    try {
      await apiFetch('/api/users/logout/', {
        method: 'POST',
        body: JSON.stringify({ refresh }),
      })
    } catch {
      // Proceed to clear cookies even if offline
    }
    clearTokens()
    setUser(null)
    setIsUserLoaded(true)
  }

  return (
    <AuthContext.Provider value={{ user, isUserLoaded, login, logout, refreshProfile }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => useContext(AuthContext)
