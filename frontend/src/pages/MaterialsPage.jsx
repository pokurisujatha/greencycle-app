// import React, { useState, useEffect, useCallback } from 'react'
// import { Link } from 'react-router-dom'
// import { ClipLoader } from 'react-spinners'
// import { apiFetch, formatRate } from '../api'
// import { useAuth } from '../context/AuthContext'
// import RetryView from '../components/RetryView'

// export default function MaterialsPage() {
//   const { user, isUserLoaded } = useAuth()

//   const [materialTypes, setMaterialTypes] = useState([])
//   const [materials, setMaterials] = useState([])
//   const [count, setCount] = useState(0)
//   const [totalPages, setTotalPages] = useState(1)

//   // Filter state survives paging
//   const [selectedType, setSelectedType] = useState('')
//   const [selectedGrade, setSelectedGrade] = useState('')
//   const [minRate, setMinRate] = useState('')
//   const [search, setSearch] = useState('')
//   const [ordering, setOrdering] = useState('id')
//   const [page, setPage] = useState(1)

//   // Hazardous strip state
//   const [hazardousItems, setHazardousItems] = useState([])
//   const [hazardousStatus, setHazardousStatus] = useState(null) // 200 | 401

//   const [loading, setLoading] = useState(true)
//   const [networkError, setNetworkError] = useState(false)

//   // Load material types (plain array endpoint)
//   useEffect(() => {
//     let active = true
//     apiFetch('/api/material-types/')
//       .then(({ response, data }) => {
//         if (active && response.ok && Array.isArray(data)) {
//           setMaterialTypes(data)
//         }
//       })
//       .catch(() => {})
//     return () => {
//       active = false
//     }
//   }, [])

//   // Load paginated materials
//   const loadMaterials = useCallback(async () => {
//     setLoading(true)
//     setNetworkError(false)
//     const params = new URLSearchParams()
//     params.set('page', String(page))
//     if (selectedType) params.set('material_type', selectedType)
//     if (selectedGrade) params.set('grade', selectedGrade)
//     if (minRate !== '') params.set('min_rate', minRate)
//     if (search.trim()) params.set('search', search.trim())
//     if (ordering) params.set('ordering', ordering)

//     try {
//       const { response, data } = await apiFetch(`/api/materials/?${params.toString()}`)
//       if (response.ok && data) {
//         setMaterials(data.results || [])
//         setCount(data.count ?? 0)
//         setTotalPages(data.total_pages || 1)
//       }
//     } catch {
//       setNetworkError(true)
//     } finally {
//       setLoading(false)
//     }
//   }, [page, selectedType, selectedGrade, minRate, search, ordering, user])

//   useEffect(() => {
//     if (!isUserLoaded) return
//     loadMaterials()
//   }, [loadMaterials, isUserLoaded])

//   // Load hazardous strip (discovers page_size=10 so all 6 hazardous materials show)
//   useEffect(() => {
//     if (!isUserLoaded) return
//     let active = true
//     apiFetch('/api/materials/?is_hazardous=true&page_size=10')
//       .then(({ response, data }) => {
//         if (!active) return
//         setHazardousStatus(response.status)
//         if (response.ok && data?.results) {
//           setHazardousItems(data.results)
//         } else {
//           setHazardousItems([])
//         }
//       })
//       .catch(() => {})
//     return () => {
//       active = false
//     }
//   }, [user, isUserLoaded])

//   const resetAndFilter = (setter) => (val) => {
//     setPage(1)
//     setter(val)
//   }

//   const clearFilters = () => {
//     setSelectedType('')
//     setSelectedGrade('')
//     setMinRate('')
//     setSearch('')
//     setOrdering('id')
//     setPage(1)
//   }

//   if (networkError) {
//     return <RetryView onRetry={loadMaterials} />
//   }

//   return (
//     <div>
//       <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 14 }}>
//         <div>
//           <h1 style={{ margin: 0, fontSize: '1.6rem' }}>Today&apos;s Scrap Rate Card</h1>
//           <p style={{ margin: '4px 0 0', color: 'var(--muted)' }}>
//             Showing {materials.length} of {count} materials {user ? '(includes hazardous items)' : '(log in to view hazardous items)'}
//           </p>
//         </div>
//         {user?.user_type === 'household' && (
//           <Link to="/pickups/new" className="btn btn-primary">
//             + Schedule a Pickup
//           </Link>
//         )}
//       </div>

//       {/* Filter Panel */}
//       <div className="card filter-panel">
//         <div className="form-group" style={{ marginBottom: 0 }}>
//           <label htmlFor="filter-type">Material Type</label>
//           <select
//             id="filter-type"
//             value={selectedType}
//             onChange={(e) => resetAndFilter(setSelectedType)(e.target.value)}
//           >
//             <option value="">All Types</option>
//             {materialTypes.map((t) => (
//               <option key={t} value={t}>
//                 {t}
//               </option>
//             ))}
//           </select>
//         </div>

//         <div className="form-group" style={{ marginBottom: 0 }}>
//           <label>Grade</label>
//           <div className="grade-pills">
//             {['', 'A', 'B', 'C'].map((g) => (
//               <button
//                 key={g || 'ALL'}
//                 type="button"
//                 className={`grade-pill ${selectedGrade === g ? 'active' : ''}`}
//                 onClick={() => resetAndFilter(setSelectedGrade)(g)}
//               >
//                 {g || 'All'}
//               </button>
//             ))}
//           </div>
//         </div>

//         <div className="form-group" style={{ marginBottom: 0 }}>
//           <label htmlFor="filter-min-rate">₹ per kg and up</label>
//           <input
//             id="filter-min-rate"
//             type="number"
//             min="0"
//             step="1"
//             placeholder="e.g. 20"
//             value={minRate}
//             onChange={(e) => resetAndFilter(setMinRate)(e.target.value)}
//           />
//         </div>

//         <div className="form-group" style={{ marginBottom: 0 }}>
//           <label htmlFor="filter-search">Search Name or Items</label>
//           <input
//             id="filter-search"
//             type="text"
//             placeholder="e.g. bottle, copper..."
//             value={search}
//             onChange={(e) => resetAndFilter(setSearch)(e.target.value)}
//           />
//         </div>

//         <div className="form-group" style={{ marginBottom: 0 }}>
//           <label htmlFor="filter-sort">Sort By</label>
//           <select
//             id="filter-sort"
//             value={ordering}
//             onChange={(e) => resetAndFilter(setOrdering)(e.target.value)}
//           >
//             <option value="id">Default Order</option>
//             <option value="-rate_per_kg">Highest Rate First</option>
//             <option value="rate_per_kg">Lowest Rate First</option>
//             <option value="-rating">Highest Rated</option>
//             <option value="name">Name (A–Z)</option>
//           </select>
//         </div>

//         <div>
//           <button type="button" className="btn btn-outline" style={{ width: '100%' }} onClick={clearFilters}>
//             Reset
//           </button>
//         </div>
//       </div>

//       {/* Grid of Materials */}
//       {loading ? (
//         <div className="center-box">
//           <ClipLoader color="#1b6b3a" size={36} />
//         </div>
//       ) : materials.length === 0 ? (
//         <div className="card center-box">
//           <h3>No materials match this filter</h3>
//           <p style={{ color: 'var(--muted)' }}>
//             {selectedType === 'Glass'
//               ? 'Ravi does not collect Glass right now (0 materials listed under Glass).'
//               : 'Try clearing or widening your filter settings.'}
//           </p>
//         </div>
//       ) : (
//         <div className="grid-cards">
//           {materials.map((m) => (
//             <Link key={m.id} to={`/materials/${m.id}`} className="card material-card" style={{ textDecoration: 'none', color: 'inherit' }}>
//               <img src={m.imageUrl} alt={m.name} />
//               <div className="material-card-body">
//                 <div className="badges-row">
//                   <span className="badge badge-type">{m.material_type}</span>
//                   <span className="badge badge-grade">Grade {m.grade}</span>
//                   {m.is_hazardous && <span className="badge badge-hazard">Hazardous</span>}
//                 </div>
//                 <strong style={{ fontSize: '1.05rem' }}>{m.name}</strong>
//                 <span style={{ fontSize: '0.85rem', color: 'var(--muted)' }}>{m.accepted_items}</span>
//                 <div className="rate-tag">{formatRate(m.rate_per_kg)}</div>
//               </div>
//             </Link>
//           ))}
//         </div>
//       )}

//       {/* Pager */}
//       {totalPages > 1 && (
//         <div className="pager">
//           <button
//             type="button"
//             className="btn btn-outline btn-sm"
//             disabled={page <= 1}
//             onClick={() => setPage((p) => Math.max(1, p - 1))}
//           >
//             Previous
//           </button>
//           <span>
//             Page <strong>{page}</strong> of <strong>{totalPages}</strong>
//           </span>
//           <button
//             type="button"
//             className="btn btn-outline btn-sm"
//             disabled={page >= totalPages}
//             onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
//           >
//             Next
//           </button>
//         </div>
//       )}

//       {/* Hazardous Materials Strip */}
//       <section style={{ marginTop: 34 }}>
//         <h2>Hazardous Materials Shelf ({hazardousItems.length})</h2>
//         {hazardousStatus === 401 ? (
//           <div className="info-banner">
//             <strong>Log in required (401):</strong> Hazardous materials (batteries, CFL tubes, paint tins, pesticide
//             containers, medicine blister packs) require an account. <Link to="/login">Log in</Link> to inspect rates and
//             handling notes.
//           </div>
//         ) : (
//           <div className="grid-cards">
//             {hazardousItems.map((m) => (
//               <Link key={m.id} to={`/materials/${m.id}`} className="card material-card" style={{ textDecoration: 'none', color: 'inherit' }}>
//                 <img src={m.imageUrl} alt={m.name} />
//                 <div className="material-card-body">
//                   <div className="badges-row">
//                     <span className="badge badge-type">{m.material_type}</span>
//                     <span className="badge badge-hazard">Hazardous</span>
//                   </div>
//                   <strong>{m.name}</strong>
//                   <span style={{ fontSize: '0.82rem', color: 'var(--danger)' }}>{m.handling_note}</span>
//                   <div className="rate-tag">{formatRate(m.rate_per_kg)}</div>
//                 </div>
//               </Link>
//             ))}
//           </div>
//         )}
//       </section>
//     </div>
//   )
// }



import React, { useState, useEffect, useCallback } from 'react'
import { Link } from 'react-router-dom'
import { ClipLoader } from 'react-spinners'
import { apiFetch, formatRate } from '../api'
import { useAuth } from '../context/AuthContext'
import RetryView from '../components/RetryView'

const DEFAULT_MATERIAL_TYPES = ['E-Waste', 'Glass', 'Metal', 'Paper', 'Plastic']

export default function MaterialsPage() {
  const { user, isUserLoaded } = useAuth()

  const [materialTypes, setMaterialTypes] = useState(DEFAULT_MATERIAL_TYPES)
  const [materials, setMaterials] = useState([])
  const [count, setCount] = useState(0)
  const [totalPages, setTotalPages] = useState(1)

  // Draft inputs in the filter panel
  const [draftType, setDraftType] = useState('')
  const [draftGrade, setDraftGrade] = useState('')
  const [draftMinRate, setDraftMinRate] = useState('')
  const [draftSearch, setDraftSearch] = useState('')
  const [draftOrdering, setDraftOrdering] = useState('id')

  // Applied filter state (survives paging)
  const [selectedType, setSelectedType] = useState('')
  const [selectedGrade, setSelectedGrade] = useState('')
  const [minRate, setMinRate] = useState('')
  const [search, setSearch] = useState('')
  const [ordering, setOrdering] = useState('id')
  const [page, setPage] = useState(1)

  // Hazardous strip state
  const [hazardousItems, setHazardousItems] = useState([])
  const [hazardousStatus, setHazardousStatus] = useState(null)

  const [loading, setLoading] = useState(true)
  const [networkError, setNetworkError] = useState(false)

  // Load material types from /api/material-types/ (plain array endpoint)
  const loadMaterialTypes = useCallback(async () => {
    try {
      const { response, data } = await apiFetch('/api/material-types/')
      if (response.ok && Array.isArray(data) && data.length > 0) {
        setMaterialTypes(data)
      }
    } catch {
      setMaterialTypes(DEFAULT_MATERIAL_TYPES)
    }
  }, [])

  useEffect(() => {
    loadMaterialTypes()
  }, [loadMaterialTypes])

  // Load paginated materials
  const loadMaterials = useCallback(async () => {
    setLoading(true)
    setNetworkError(false)
    const params = new URLSearchParams()
    params.set('page', String(page))
    if (selectedType) params.set('material_type', selectedType)
    if (selectedGrade) params.set('grade', selectedGrade)
    if (minRate !== '') params.set('min_rate', minRate)
    if (search.trim()) params.set('search', search.trim())
    if (ordering) params.set('ordering', ordering)

    try {
      const { response, data } = await apiFetch(`/api/materials/?${params.toString()}`)
      if (response.ok && data) {
        setMaterials(data.results || [])
        setCount(data.count ?? 0)
        setTotalPages(data.total_pages || 1)
      }
    } catch {
      setNetworkError(true)
    } finally {
      setLoading(false)
    }
  }, [page, selectedType, selectedGrade, minRate, search, ordering, user])

  useEffect(() => {
    if (!isUserLoaded) return
    loadMaterials()
  }, [loadMaterials, isUserLoaded])

  // Load hazardous strip
  useEffect(() => {
    if (!isUserLoaded) return
    let active = true
    apiFetch('/api/materials/?is_hazardous=true&page_size=10')
      .then(({ response, data }) => {
        if (!active) return
        setHazardousStatus(response.status)
        if (response.ok && data?.results) {
          setHazardousItems(data.results)
        } else {
          setHazardousItems([])
        }
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [user, isUserLoaded])

  const applyFilters = (e) => {
    if (e) e.preventDefault()
    setPage(1)
    setSelectedType(draftType)
    setSelectedGrade(draftGrade)
    setMinRate(draftMinRate)
    setSearch(draftSearch)
    setOrdering(draftOrdering)
  }

  const clearFilters = () => {
    setDraftType('')
    setDraftGrade('')
    setDraftMinRate('')
    setDraftSearch('')
    setDraftOrdering('id')

    setSelectedType('')
    setSelectedGrade('')
    setMinRate('')
    setSearch('')
    setOrdering('id')
    setPage(1)
  }

  if (networkError) {
    return (
      <RetryView
        onRetry={() => {
          loadMaterialTypes()
          loadMaterials()
        }}
      />
    )
  }

  return (
    <div>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 10,
          marginBottom: 14,
        }}
      >
        <div>
          <h1 style={{ margin: 0, fontSize: '1.6rem' }}>Today's Scrap Rate Card</h1>
          <p style={{ margin: '4px 0 0', color: 'var(--muted)' }}>
            Showing {materials.length} of {count} materials{' '}
            {user ? '(includes hazardous items)' : '(log in to view hazardous items)'}
          </p>
        </div>
        {user?.user_type === 'household' && (
          <Link to="/pickups/new" className="btn btn-primary">
            + Schedule a Pickup
          </Link>
        )}
      </div>

      {/* Filter Panel with Apply & Reset */}
      <form className="card filter-panel" onSubmit={applyFilters}>
        <div className="form-group" style={{ marginBottom: 0 }}>
          <label htmlFor="filter-type">Material Type</label>
          <select
            id="filter-type"
            value={draftType}
            onChange={(e) => {
              const val = e.target.value
              setDraftType(val)
              setSelectedType(val)
              setPage(1)
            }}
          >
            <option value="">All Types</option>
            {materialTypes.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>

        <div className="form-group" style={{ marginBottom: 0 }}>
          <label>Grade</label>
          <div className="grade-pills">
            {['', 'A', 'B', 'C'].map((g) => (
              <button
                key={g || 'ALL'}
                type="button"
                className={`grade-pill ${draftGrade === g ? 'active' : ''}`}
                onClick={() => {
                  setDraftGrade(g)
                  setSelectedGrade(g)
                  setPage(1)
                }}
              >
                {g || 'All'}
              </button>
            ))}
          </div>
        </div>

        <div className="form-group" style={{ marginBottom: 0 }}>
          <label htmlFor="filter-min-rate">₹ per kg and up</label>
          <input
            id="filter-min-rate"
            type="number"
            min="0"
            step="1"
            placeholder="e.g. 20"
            value={draftMinRate}
            onChange={(e) => setDraftMinRate(e.target.value)}
          />
        </div>

        <div className="form-group" style={{ marginBottom: 0 }}>
          <label htmlFor="filter-search">Search Name or Items</label>
          <input
            id="filter-search"
            type="text"
            placeholder="e.g. bottle, copper..."
            value={draftSearch}
            onChange={(e) => setDraftSearch(e.target.value)}
          />
        </div>

        <div className="form-group" style={{ marginBottom: 0 }}>
          <label htmlFor="filter-sort">Sort By</label>
          <select
            id="filter-sort"
            value={draftOrdering}
            onChange={(e) => {
              const val = e.target.value
              setDraftOrdering(val)
              setOrdering(val)
              setPage(1)
            }}
          >
            <option value="id">Default Order</option>
            <option value="-rate_per_kg">Highest Rate First</option>
            <option value="rate_per_kg">Lowest Rate First</option>
            <option value="-rating">Highest Rated</option>
            <option value="name">Name (A–Z)</option>
          </select>
        </div>

        <div style={{ display: 'flex', gap: 8 }}>
          <button type="submit" className="btn btn-primary" style={{ flex: 1 }}>
            Apply
          </button>
          <button type="button" className="btn btn-outline" style={{ flex: 1 }} onClick={clearFilters}>
            Reset
          </button>
        </div>
      </form>

      {/* Grid of Materials */}
      {loading ? (
        <div className="center-box">
          <ClipLoader color="#1b6b3a" size={36} />
        </div>
      ) : materials.length === 0 ? (
        <div className="card center-box">
          <h3>No materials match this filter</h3>
          <p style={{ color: 'var(--muted)' }}>
            {selectedType === 'Glass'
              ? 'Ravi does not collect Glass right now (0 materials listed under Glass).'
              : 'Try clearing or widening your filter settings.'}
          </p>
        </div>
      ) : (
        <div className="grid-cards">
          {materials.map((m) => (
            <Link
              key={m.id}
              to={`/materials/${m.id}`}
              className="card material-card"
              style={{ textDecoration: 'none', color: 'inherit' }}
            >
              <img src={m.imageUrl} alt={m.name} />
              <div className="material-card-body">
                <div className="badges-row">
                  <span className="badge badge-type">{m.material_type}</span>
                  <span className="badge badge-grade">Grade {m.grade}</span>
                  {m.is_hazardous && <span className="badge badge-hazard">Hazardous</span>}
                </div>
                <strong style={{ fontSize: '1.05rem' }}>{m.name}</strong>
                <span style={{ fontSize: '0.85rem', color: 'var(--muted)' }}>{m.accepted_items}</span>
                <div className="rate-tag">{formatRate(m.rate_per_kg)}</div>
              </div>
            </Link>
          ))}
        </div>
      )}

      {/* Pager */}
      {totalPages > 1 && (
        <div className="pager">
          <button
            type="button"
            className="btn btn-outline btn-sm"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            Previous
          </button>
          <span>
            Page <strong>{page}</strong> of <strong>{totalPages}</strong>
          </span>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
          >
            Next
          </button>
        </div>
      )}

      {/* Hazardous Materials Strip */}
      <section style={{ marginTop: 34 }}>
        <h2>Hazardous Materials Shelf ({hazardousItems.length})</h2>
        {hazardousStatus === 401 ? (
          <div className="info-banner">
            <strong>Log in required (401):</strong> Hazardous materials (batteries, CFL tubes, paint tins, pesticide
            containers, medicine blister packs) require an account. <Link to="/login">Log in</Link> to inspect rates and
            handling notes.
          </div>
        ) : (
          <div className="grid-cards">
            {hazardousItems.map((m) => (
              <Link
                key={m.id}
                to={`/materials/${m.id}`}
                className="card material-card"
                style={{ textDecoration: 'none', color: 'inherit' }}
              >
                <img src={m.imageUrl} alt={m.name} />
                <div className="material-card-body">
                  <div className="badges-row">
                    <span className="badge badge-type">{m.material_type}</span>
                    <span className="badge badge-hazard">Hazardous</span>
                  </div>
                  <strong>{m.name}</strong>
                  <span style={{ fontSize: '0.82rem', color: 'var(--danger)' }}>{m.handling_note}</span>
                  <div className="rate-tag">{formatRate(m.rate_per_kg)}</div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
