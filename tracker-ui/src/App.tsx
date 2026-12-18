
import { useEffect, useState, type FormEvent } from 'react'
import type { TrackerRecord, Category, Status } from './types'
import {
  getRecords,
  createRecord,
  updateRecord,
  moveRecord,
} from './api/mockApi'
import './App.css'

const categories: Category[] = ['hardware', 'software', 'access', 'other']

const statuses: Status[] = [
  'new',
  'in_review',
  'approved',
  'fulfilled',
  'rejected',
]

const PAGE_SIZE = 10

type SortOption =
  | 'updated-desc'
  | 'updated-asc'
  | 'title-asc'
  | 'title-desc'
  | 'owner-asc'
  | 'owner-desc'

function formatStatus(status: Status) {
  return status.replace('_', ' ').replace(/\b\w/g, (letter) =>
    letter.toUpperCase()
  )
}

function App() {
  const [records, setRecords] = useState<TrackerRecord[]>([])
  const [total, setTotal] = useState(0)

  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('All')
  const [category, setCategory] = useState('All')
  const [sort, setSort] = useState<SortOption>('updated-desc')
  const [page, setPage] = useState(1)

  const [selectedRecord, setSelectedRecord] =
    useState<TrackerRecord | null>(null)

  const [showForm, setShowForm] = useState(false)
  const [isEditing, setIsEditing] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [owner, setOwner] = useState('')
  const [formCategory, setFormCategory] = useState<Category>('hardware')

  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)

  useEffect(() => {
    let active = true

    async function loadRecords() {
      try {
        const result = await getRecords({
          search,
          status,
          category,
          sort,
          page,
          limit: PAGE_SIZE,
        })

        if (active) {
          setRecords(result.records)
          setTotal(result.total)
        }
      } catch {
        if (active) setError('Could not load records.')
      }
    }

    loadRecords()

    return () => {
      active = false
    }
  }, [search, status, category, sort, page, refreshKey])

  function refreshList() {
    setRefreshKey((value) => value + 1)
  }

  function resetForm() {
    setTitle('')
    setDescription('')
    setOwner('')
    setFormCategory('hardware')
    setError('')
  }

  function openNewForm() {
    resetForm()
    setSelectedRecord(null)
    setIsEditing(false)
    setShowForm(true)
    setMessage('')
  }

  function openEditForm() {
    if (!selectedRecord) return

    setTitle(selectedRecord.title)
    setDescription(selectedRecord.description)
    setOwner(selectedRecord.owner)
    setFormCategory(selectedRecord.category)
    setError('')
    setIsEditing(true)
    setShowForm(true)
    setMessage('')
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setMessage('')

    const cleanTitle = title.trim()
    const cleanDescription = description.trim()
    const cleanOwner = owner.trim()

    if (cleanTitle.length < 3 || cleanTitle.length > 120) {
      setError('Title must be between 3 and 120 characters.')
      return
    }

    if (cleanDescription.length > 2000) {
      setError('Description must not exceed 2000 characters.')
      return
    }

    if (!cleanOwner || cleanOwner.length > 80) {
      setError('Owner must be between 1 and 80 characters.')
      return
    }

    setSubmitting(true)

    try {
      if (isEditing && selectedRecord) {
        const changes: Partial<
          Pick<TrackerRecord, 'title' | 'description' | 'owner' | 'category'>
        > = {}

        if (cleanTitle !== selectedRecord.title) changes.title = cleanTitle
        if (cleanDescription !== selectedRecord.description) {
          changes.description = cleanDescription
        }
        if (cleanOwner !== selectedRecord.owner) changes.owner = cleanOwner
        if (formCategory !== selectedRecord.category) {
          changes.category = formCategory
        }

        const updated = await updateRecord(selectedRecord.id, changes)
        setSelectedRecord(updated)
        setMessage('Record updated')
      } else {
        const created = await createRecord({
          title: cleanTitle,
          description: cleanDescription,
          owner: cleanOwner,
          category: formCategory,
        })

        setSelectedRecord(created)
        setMessage('Record created')
      }

      setShowForm(false)
      refreshList()
    } catch {
      setError('Could not save the record.')
    } finally {
      setSubmitting(false)
    }
  }

  async function handleMove(newStatus: Status) {
    if (!selectedRecord) return

    setError('')
    setMessage('')

    try {
      const updated = await moveRecord(selectedRecord.id, newStatus)
      setSelectedRecord(updated)
      setMessage('Status updated')
      refreshList()
    } catch {
      setError('That change is no longer allowed.')
    }
  }

  function goBack() {
    setSelectedRecord(null)
    setShowForm(false)
    setError('')
    setMessage('')
    refreshList()
  }

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const first = total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1
  const last = Math.min(page * PAGE_SIZE, total)

  return (
    <main className="app-container">
      <header className="page-header">
        <div>
          <h1>Records</h1>
          <p>Manage and track your records.</p>
        </div>

        {!showForm && !selectedRecord && (
          <button className="primary-button" onClick={openNewForm}>
            New record
          </button>
        )}
      </header>

      {message && <p role="status" className="success-message">{message}</p>}

      {error && !showForm && <p role="alert" className="error-message">{error}</p>}

      {showForm && (
        <section className="form-card">
          <h2>{isEditing ? 'Edit record' : 'New record'}</h2>

          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label htmlFor="title">Title</label>
              <input id="title" value={title} onChange={(e) => setTitle(e.target.value)} />
            </div>

            <div className="form-group">
              <label htmlFor="description">Description</label>
              <textarea id="description" value={description} onChange={(e) => setDescription(e.target.value)} />
            </div>

            <div className="form-group">
              <label htmlFor="owner">Owner</label>
              <input id="owner" value={owner} onChange={(e) => setOwner(e.target.value)} />
            </div>

            <div className="form-group">
              <label htmlFor="form-category">Category</label>
              <select id="form-category" value={formCategory} onChange={(e) => setFormCategory(e.target.value as Category)}>
                {categories.map((item) => (
                  <option key={item} value={item}>{item}</option>
                ))}
              </select>
            </div>

            {error && <p role="alert" className="error-message">{error}</p>}

            <div className="form-buttons">
              <button className="primary-button" type="submit" disabled={submitting}>
                {submitting ? 'Saving...' : isEditing ? 'Save changes' : 'Create record'}
              </button>
              <button className="secondary-button" type="button" onClick={() => setShowForm(false)} disabled={submitting}>
                Cancel
              </button>
            </div>
          </form>
        </section>
      )}

      {!showForm && selectedRecord && (
        <section className="details-view">
          <button className="secondary-button" onClick={goBack}>Back to records</button>

          <div className="details-card">
            <h2>{selectedRecord.title}</h2>
            <p><strong>Description:</strong> {selectedRecord.description || 'No description'}</p>
            <p><strong>Owner:</strong> {selectedRecord.owner}</p>
            <p><strong>Category:</strong> {selectedRecord.category}</p>
            <p><strong>Status:</strong> {formatStatus(selectedRecord.status)}</p>
            <p><strong>Updated:</strong> {selectedRecord.updatedAt}</p>
            <p><strong>ID:</strong> {selectedRecord.id}</p>
          </div>

          {error && <p role="alert" className="error-message">{error}</p>}

          <div className="workflow-buttons">
            {selectedRecord.status === 'new' && (
              <button className="primary-button" onClick={() => handleMove('in_review')}>
                Move to In review
              </button>
            )}

            {selectedRecord.status === 'in_review' && (
              <>
                <button className="primary-button" onClick={() => handleMove('approved')}>
                  Move to Approved
                </button>
                <button className="secondary-button" onClick={() => handleMove('rejected')}>
                  Move to Rejected
                </button>
              </>
            )}

            {selectedRecord.status === 'approved' && (
              <button className="primary-button" onClick={() => handleMove('fulfilled')}>
                Move to Fulfilled
              </button>
            )}
          </div>

          <button className="primary-button" onClick={openEditForm}>Edit record</button>
        </section>
      )}

      {!showForm && !selectedRecord && (
        <section className="records-section">
          <div className="filters">
            <div className="form-group">
              <label htmlFor="search">Search</label>
              <input id="search" type="search" value={search} placeholder="Search records..." onChange={(e) => { setSearch(e.target.value); setPage(1) }} />
            </div>

            <div className="form-group">
              <label htmlFor="status-filter">Status</label>
              <select id="status-filter" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1) }}>
                <option value="All">All</option>
                {statuses.map((item) => <option key={item} value={item}>{formatStatus(item)}</option>)}
              </select>
            </div>

            <div className="form-group">
              <label htmlFor="category-filter">Category</label>
              <select id="category-filter" value={category} onChange={(e) => { setCategory(e.target.value); setPage(1) }}>
                <option value="All">All</option>
                {categories.map((item) => <option key={item} value={item}>{item}</option>)}
              </select>
            </div>

            <div className="form-group">
              <label htmlFor="sort">Sort</label>
              <select id="sort" value={sort} onChange={(e) => { setSort(e.target.value as SortOption); setPage(1) }}>
                <option value="updated-desc">Recently updated</option>
                <option value="updated-asc">Oldest updated</option>
                <option value="title-asc">Title A-Z</option>
                <option value="title-desc">Title Z-A</option>
                <option value="owner-asc">Owner A-Z</option>
                <option value="owner-desc">Owner Z-A</option>
              </select>
            </div>
          </div>

          <div className="table-wrapper">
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
                {records.length === 0 ? (
                  <tr><td colSpan={5}>No records found.</td></tr>
                ) : records.map((record) => (
                  <tr key={record.id}>
                    <td>
                      <button className="link-button" onClick={() => { setSelectedRecord(record); setMessage(''); setError('') }}>
                        {record.title}
                      </button>
                    </td>
                    <td>{record.owner}</td>
                    <td>{record.category}</td>
                    <td>{formatStatus(record.status)}</td>
                    <td>{record.updatedAt}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="pagination">
            <p>Showing {first}-{last} of {total}</p>

            <div className="pagination-buttons">
              <button className="secondary-button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                Previous page
              </button>

              <span>Page {page} of {totalPages}</span>

              <button className="secondary-button" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
                Next page
              </button>
            </div>
          </div>
        </section>
      )}
    </main>
  )
}

export default App
