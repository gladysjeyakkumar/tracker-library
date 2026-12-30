
import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import type { TrackerRecord } from '../types'
import { getRecords, ApiError } from '../api/recordsApi'
import { logout } from '../api/authApi'
import PageLayout from '../components/PageLayout'

function RecordsPage() {
  const [params, setParams] = useSearchParams()

  const [records, setRecords] = useState<TrackerRecord[]>([])
const [total, setTotal] = useState(0)
const [loading, setLoading] = useState(true)
const [error, setError] = useState('')
const [retryCount, setRetryCount] = useState(0)

  const search = params.get('q') ?? ''
  const status = params.get('status') ?? 'All'
  const category = params.get('category') ?? 'All'
  const page = Math.max(1, Number(params.get('page') ?? 1))
  const sort = params.get('sort') ?? 'updated-desc'

  const [searchInput, setSearchInput] = useState(search)

  useEffect(() => {
    setSearchInput(search)
  }, [search])

  useEffect(() => {
    if (searchInput === search) return

    const timer = window.setTimeout(() => {
      setParams(previous => {
        const next = new URLSearchParams(previous)
        if (searchInput.trim()) next.set('q', searchInput.trim())
        else next.delete('q')
        next.delete('page')
        return next
      })
    }, 500)

    return () => window.clearTimeout(timer)
  }, [searchInput, search, setParams])

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')

    getRecords({
      search,
      status: status === 'All' ? '' : status as never,
      category: category === 'All' ? '' : category as never,
      page,
      limit: 10,
      sort,
    })
      .then(result => {
        if (!active) return
        setRecords(result.records)
        setTotal(result.total)
      })
      .catch(err => {
        if (!active) return

        if (err instanceof ApiError && err.status === 401) {
          logout()
          setError('Your session has expired. Please sign in again.')
          return
        }

        setError(
          err instanceof ApiError
            ? err.message
            : 'Could not load records.',
        )
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [search, status, category, page, sort, retryCount])

  function updateFilter(key: string, value: string) {
    setParams(previous => {
      const next = new URLSearchParams(previous)
      if (!value || value === 'All') next.delete(key)
      else next.set(key, value)
      next.delete('page')
      return next
    })
  }

  function clearFilters() {
    setSearchInput('')
    setParams({})
  }

  function handleLogout() {
    logout()
    window.location.assign('/login')
  }

  const hasFilters = Boolean(search) ||
    status !== 'All' || category !== 'All'

  const totalPages = Math.max(1, Math.ceil(total / 10))
  const first = total === 0 ? 0 : (page - 1) * 10 + 1
  const last = Math.min(page * 10, total)

  return (
    <PageLayout>
      <header className="page-header">
        <h1>Records</h1>
        <div>
          <Link to="/records/new">New record</Link>
          {' '}
          <button type="button" onClick={handleLogout}>
            Sign out
          </button>
        </div>
      </header>

      <section className="filters" aria-label="Record filters">
        <label>
          Search
          <input
            type="search"
            value={searchInput}
            onChange={event => setSearchInput(event.target.value)}
            placeholder="Search records..."
          />
        </label>

        <label>
          Status
          <select
            value={status}
            onChange={event => updateFilter('status', event.target.value)}
          >
            <option value="All">All</option>
            <option value="new">New</option>
            <option value="in_review">In review</option>
            <option value="approved">Approved</option>
            <option value="fulfilled">Fulfilled</option>
            <option value="rejected">Rejected</option>
          </select>
        </label>

        <label>
          Category
          <select
            value={category}
            onChange={event => updateFilter('category', event.target.value)}
          >
            <option value="All">All</option>
            <option value="hardware">Hardware</option>
            <option value="software">Software</option>
            <option value="access">Access</option>
            <option value="other">Other</option>
          </select>
        </label>

        <label>
          Sort by
          <select
            value={sort}
            onChange={event => updateFilter('sort', event.target.value)}
          >
            <option value="updated-desc">Recently updated</option>
            <option value="updated-asc">Oldest updated</option>
            <option value="title-asc">Title A-Z</option>
            <option value="title-desc">Title Z-A</option>
            <option value="owner-asc">Owner A-Z</option>
            <option value="owner-desc">Owner Z-A</option>
          </select>
        </label>

        {hasFilters && (
          <button type="button" onClick={clearFilters}>
            Clear filters
          </button>
        )}
      </section>

      {loading && <p role="status">Loading records...</p>}

      {error && (
        <div>
          <p role="alert">{error}</p>
          {error.includes('session has expired') ? (
            <Link to="/login">Sign in</Link>
          ) : (
            <button
  type="button"
  onClick={() => setRetryCount(count => count + 1)}
>
  Retry
</button>
          )}
        </div>
      )}

      {!loading && !error && records.length === 0 && (
        <div>
          <p>No records match your filters.</p>
          {hasFilters && (
            <button onClick={clearFilters}>Clear filters</button>
          )}
        </div>
      )}

      {!loading && !error && records.length > 0 && (
        <>
          <table>
            <thead>
              <tr>
                <th>Title</th>
                <th>Owner</th>
                <th>Category</th>
                <th>Status</th>
                <th>Updated</th>
              </tr>
            </thead>
            <tbody>
              {records.map(record => (
                <tr key={record.id}>
                  <td>
                    <Link to={`/records/${record.id}`}>
                      {record.title}
                    </Link>
                  </td>
                  <td>{record.owner}</td>
                  <td>{record.category}</td>
                  <td>{record.status}</td>
                  <td>{record.updatedAt}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="pagination">
            <p>Showing {first}-{last} of {total}</p>

            <button
              disabled={page <= 1}
              onClick={() => updateFilter('page', String(page - 1))}
            >
              Previous
            </button>

            <span>Page {page} of {totalPages}</span>

            <button
              disabled={page >= totalPages}
              onClick={() => updateFilter('page', String(page + 1))}
            >
              Next
            </button>
          </div>
        </>
      )}
    </PageLayout>
  )
}

export default RecordsPage
