import Cookies from 'js-cookie'

export const BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000'
export const apiUrl = (path) => `${BASE_URL}${path}`

const ACCESS_TOKEN_KEY = 'jwt_token'
const REFRESH_TOKEN_KEY = 'refresh_token'

export const getAccessToken = () => Cookies.get(ACCESS_TOKEN_KEY)
export const getRefreshToken = () => Cookies.get(REFRESH_TOKEN_KEY)

export const saveTokens = (access, refresh) => {
  if (access) Cookies.set(ACCESS_TOKEN_KEY, access, { expires: 30 })
  if (refresh) Cookies.set(REFRESH_TOKEN_KEY, refresh, { expires: 30 })
}

export const clearTokens = () => {
  Cookies.remove(ACCESS_TOKEN_KEY)
  Cookies.remove(REFRESH_TOKEN_KEY)
}

export const formatRate = (rateStr) => {
  const num = Number(rateStr)
  if (Number.isNaN(num)) return '₹0.00 / kg'
  return `₹${num.toFixed(2)} / kg`
}

export const formatRupees = (val) => {
  if (val === null || val === undefined) return '—'
  const num = Number(val)
  if (Number.isNaN(num)) return '₹0.00'
  return `₹${num.toFixed(2)}`
}

export const formatWeight = (val) => {
  if (val === null || val === undefined) return '—'
  const num = Number(val)
  if (Number.isNaN(num)) return '—'
  return `${num.toFixed(2)} kg`
}

export const extractApiError = (data, fallback = 'Something went wrong.') => {
  if (!data) return fallback
  if (typeof data === 'string') return data
  if (data.detail) return String(data.detail)
  if (data.message) return String(data.message)
  if (typeof data === 'object') {
    const firstKey = Object.keys(data)[0]
    if (firstKey) {
      const val = data[firstKey]
      if (Array.isArray(val) && val.length > 0) {
        return `${firstKey}: ${val[0]}`
      }
      if (typeof val === 'string') {
        return `${firstKey}: ${val}`
      }
    }
  }
  return fallback
}

export async function apiFetch(path, options = {}) {
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  }

  const token = getAccessToken()
  if (token !== undefined && token !== '') {
    headers.Authorization = `Bearer ${token}`
  }

  const response = await fetch(apiUrl(path), {
    ...options,
    headers,
  })

  let data = null
  if (response.status !== 204 && response.status !== 205) {
    const text = await response.text()
    if (text) {
      try {
        data = JSON.parse(text)
      } catch {
        data = { detail: text }
      }
    }
  }

  return { response, data }
}
