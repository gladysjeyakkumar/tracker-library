
import { apiRequest, type RecordsResponse } from './request'
import { ApiError } from './errors'
import type { TrackerRecord, Category, Status } from '../types'

interface BackendRecord {
  id: number
  title: string
  description: string
  owner: string
  category: Category
  status: Status
  created_at: string
  updated_at: string
}

interface GetRecordsOptions {
  search?: string
  status?: Status | ''
  category?: Category | ''
  page?: number
  limit?: number
  sort?: string
}

interface RecordInput {
  title: string
  description: string
  category: Category
}

const sortOptions: Record<string, string> = {
  'updated-desc': '-created_at',
  'updated-asc': 'created_at',
  'title-asc': 'title',
  'title-desc': '-title',
}

function mapRecord(record: BackendRecord): TrackerRecord {
  return {
    id: record.id,
    title: record.title,
    description: record.description,
    owner: record.owner,
    category: record.category,
    status: record.status,
    updatedAt: record.updated_at,
  }
}

export async function getRecords(options: GetRecordsOptions = {}) {
  const limit = options.limit ?? 10
  const page = options.page ?? 1

  const params = new URLSearchParams({
    limit: String(limit),
    offset: String((page - 1) * limit),
    sort: sortOptions[options.sort ?? 'updated-desc'] ?? '-id',
  })

  if (options.search?.trim()) {
    params.set('q', options.search.trim())
  }

  if (options.status) {
    params.set('status', options.status)
  }

  if (options.category) {
    params.set('category', options.category)
  }

  const response = await apiRequest<RecordsResponse>(
    `/records?${params.toString()}`,
  )

  return {
    records: (response.items as BackendRecord[]).map(mapRecord),
    total: response.total,
  }
}

export async function getRecord(id: number): Promise<TrackerRecord> {
  const record = await apiRequest<BackendRecord>(`/records/${id}`)
  return mapRecord(record)
}

export async function createRecord(
  data: RecordInput,
): Promise<TrackerRecord> {
  const record = await apiRequest<BackendRecord>('/records', {
    method: 'POST',
    body: JSON.stringify(data),
  })

  return mapRecord(record)
}

export async function updateRecord(
  id: number,
  changes: Partial<RecordInput>,
): Promise<TrackerRecord> {
  const record = await apiRequest<BackendRecord>(`/records/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(changes),
  })

  return mapRecord(record)
}

export async function moveRecord(
  id: number,
  newStatus: Status,
): Promise<TrackerRecord> {
  const record = await apiRequest<BackendRecord>(
    `/records/${id}/transition`,
    {
      method: 'POST',
      body: JSON.stringify({ status: newStatus }),
    },
  )

  return mapRecord(record)
}

export { ApiError }
