import { useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { createRecord } from '../api/mockApi'
import type { Category } from '../types'
import PageLayout from '../components/PageLayout'

function NewRecordPage() {
  const navigate = useNavigate()
  const titleRef = useRef<HTMLInputElement>(null)

  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [owner, setOwner] = useState('')
  const [category, setCategory] = useState<Category>('hardware')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')

    const cleanTitle = title.trim()
    const cleanDescription = description.trim()
    const cleanOwner = owner.trim()

    if (cleanTitle.length < 3 || cleanTitle.length > 120) {
      setError('Title must be between 3 and 120 characters.')
      titleRef.current?.focus()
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

    setSaving(true)

    try {
      const created = await createRecord({
        title: cleanTitle,
        description: cleanDescription,
        owner: cleanOwner,
        category,
      })

      navigate(`/records/${created.id}`, {
        state: { message: 'Record created' },
      })
    } catch {
      setError('Could not create record.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <PageLayout>
      <h1>New record</h1>

      {error && <p role="alert">{error}</p>}

      <form onSubmit={handleSubmit}>
        <div className="form-group">
          <label htmlFor="title">Title</label>
          <input
            ref={titleRef}
            id="title"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
          />
        </div>

        <div className="form-group">
          <label htmlFor="description">Description</label>
          <textarea
            id="description"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
          />
        </div>

        <div className="form-group">
          <label htmlFor="owner">Owner</label>
          <input
            id="owner"
            value={owner}
            onChange={(event) => setOwner(event.target.value)}
          />
        </div>

        <div className="form-group">
          <label htmlFor="category">Category</label>
          <select
            id="category"
            value={category}
            onChange={(event) =>
              setCategory(event.target.value as Category)
            }
          >
            <option value="hardware">Hardware</option>
            <option value="software">Software</option>
            <option value="access">Access</option>
            <option value="other">Other</option>
          </select>
        </div>

        <button type="submit" disabled={saving}>
          {saving ? 'Creating...' : 'Create record'}
        </button>

        <Link to="/records">Cancel</Link>
      </form>
    </PageLayout>
  )
}

export default NewRecordPage