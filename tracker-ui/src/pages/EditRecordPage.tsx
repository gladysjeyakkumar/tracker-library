
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { getRecord, updateRecord, ApiError } from '../api/mockApi'
import type { Category, TrackerRecord } from '../types'
import PageLayout from '../components/PageLayout'

function EditRecordPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const titleRef = useRef<HTMLInputElement>(null)

  const [record, setRecord] = useState<TrackerRecord | null>(null)
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [owner, setOwner] = useState('')
  const [category, setCategory] = useState<Category>('hardware')

  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let active = true

    async function load() {
      try {
        const data = await getRecord(Number(id))

        if (!active) return

        setRecord(data)
        setTitle(data.title)
        setDescription(data.description)
        setOwner(data.owner)
        setCategory(data.category)
      } catch {
        if (active) setError('Could not load record.')
      } finally {
        if (active) setLoading(false)
      }
    }

    void load()

    return () => {
      active = false
    }
  }, [id])

  function validate() {
    if (title.trim().length < 3 || title.trim().length > 120) {
      setError('Title must be between 3 and 120 characters.')
      titleRef.current?.focus()
      return false
    }

    if (description.trim().length > 2000) {
      setError('Description must not exceed 2000 characters.')
      return false
    }

    if (!owner.trim() || owner.trim().length > 80) {
      setError('Owner must be between 1 and 80 characters.')
      return false
    }

    return true
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')

    if (!record || !validate()) return

    setSaving(true)

    try {
      const updated = await updateRecord(record.id, {
        title: title.trim(),
        description: description.trim(),
        owner: owner.trim(),
        category,
      })

      navigate(`/records/${updated.id}`, {
        state: { message: 'Record updated' },
      })
    } catch (err) {
      setError(
        err instanceof ApiError && err.status === 404
          ? 'Record not found.'
          : 'Could not update record.'
      )
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <PageLayout>
        <h1>Edit record</h1>
        <p role="status">Loading records</p>
      </PageLayout>
    )
  }

  if (!record) {
    return (
      <PageLayout>
        <h1>Page not found</h1>
        <p role="alert">{error}</p>
        <Link to="/records">Back to records</Link>
      </PageLayout>
    )
  }

  return (
    <PageLayout>
      <h1>Edit record</h1>

      {error && <p role="alert">{error}</p>}

      <form onSubmit={handleSubmit}>
        <label htmlFor="title">Title</label>
        <input
          ref={titleRef}
          id="title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />

        <label htmlFor="description">Description</label>
        <textarea
          id="description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />

        <label htmlFor="owner">Owner</label>
        <input
          id="owner"
          value={owner}
          onChange={(e) => setOwner(e.target.value)}
        />

        <label htmlFor="category">Category</label>
        <select
          id="category"
          value={category}
          onChange={(e) => setCategory(e.target.value as Category)}
        >
          <option value="hardware">Hardware</option>
          <option value="software">Software</option>
          <option value="access">Access</option>
          <option value="other">Other</option>
        </select>

        <button type="submit" disabled={saving}>
          {saving ? 'Saving...' : 'Save changes'}
        </button>

        <Link to={`/records/${record.id}`}>Cancel</Link>
      </form>
    </PageLayout>
  )
}

export default EditRecordPage
