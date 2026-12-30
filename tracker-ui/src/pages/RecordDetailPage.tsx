
import { useEffect, useState, type ChangeEvent } from 'react'
import {
  Link,
  useLocation,
  useParams,
} from 'react-router-dom'
import {
  getRecord,
  moveRecord,
  ApiError,
} from '../api/recordsApi'
import type { TrackerRecord, Status } from '../types'
import PageLayout from '../components/PageLayout'

function RecordDetailPage() {
  const { id } = useParams()
  const location = useLocation()

  const [record, setRecord] = useState<TrackerRecord | null>(null)
  const [loading, setLoading] = useState(true)
  const [updating, setUpdating] = useState(false)
  const [error, setError] = useState('')

  const message = (
    location.state as { message?: string } | null
  )?.message

  useEffect(() => {
    let active = true

    async function loadRecord() {
      setLoading(true)
      setError('')

      try {
        const data = await getRecord(Number(id))

        if (active) {
          setRecord(data)
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof ApiError
              ? err.message
              : 'Could not load record.',
          )
        }
      } finally {
        if (active) {
          setLoading(false)
        }
      }
    }

    void loadRecord()

    return () => {
      active = false
    }
  }, [id])

  async function handleStatusChange(
    event: ChangeEvent<HTMLSelectElement>,
  ) {
    if (!record || updating) return

    const newStatus = event.target.value as Status

    setUpdating(true)
    setError('')

    try {
      const updated = await moveRecord(record.id, newStatus)
      setRecord(updated)
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Could not update status.',
      )

      try {
        const latest = await getRecord(record.id)
        setRecord(latest)
      } catch {
        // Keep the original update error visible.
      }
    } finally {
      setUpdating(false)
    }
  }

  if (loading) {
    return (
      <PageLayout>
        <h1>Record details</h1>
        <p role="status">Loading record...</p>
      </PageLayout>
    )
  }

  if (!record) {
    return (
      <PageLayout>
        <h1>Record not found</h1>
        <p role="alert">{error || 'Record could not be found.'}</p>
        <Link to="/records">Back to records</Link>
      </PageLayout>
    )
  }

  return (
    <PageLayout>
      <h1>Record details</h1>

      {message && <p role="status">{message}</p>}
      {error && <p role="alert">{error}</p>}

      <div className="details-card">
        <h2>{record.title}</h2>

        <p>
          <strong>Description:</strong>{' '}
          {record.description || 'No description'}
        </p>

        <p>
          <strong>Owner:</strong> {record.owner}
        </p>

        <p>
          <strong>Category:</strong> {record.category}
        </p>

        <p>
          <strong>Status:</strong> {record.status}
        </p>

        <p>
          <strong>Updated:</strong> {record.updatedAt}
        </p>

        <p>
          <strong>ID:</strong> {record.id}
        </p>
      </div>

      <div className="form-group">
        <label htmlFor="status">Change status</label>

        <select
          id="status"
          value={record.status}
          onChange={handleStatusChange}
          disabled={updating}
        >
          <option value="new">New</option>
          <option value="in_review">In review</option>
          <option value="approved">Approved</option>
          <option value="fulfilled">Fulfilled</option>
          <option value="rejected">Rejected</option>
        </select>

        {updating && <p role="status">Updating status...</p>}
      </div>

      <p>
        <Link to={`/records/${record.id}/edit`}>Edit record</Link>
        {' | '}
        <Link to="/records">Back to records</Link>
      </p>
    </PageLayout>
  )
}

export default RecordDetailPage
