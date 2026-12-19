
import type { TrackerRecord, Status } from '../types'

const sampleRecords: TrackerRecord[] = Array.from(
  { length: 23 },
  (_, index) => ({
    id: index + 1,
    title: [
      'Laptop Request',
      'Software Installation',
      'Network Access',
      'Keyboard Replacement',
      'Monitor Request',
    ][index % 5],
    description: `Sample tracker record ${index + 1}`,
    owner: `Customer ${index + 1}`,
    category: (['hardware', 'software', 'access', 'other'] as const)[index % 4],
    status: (['new', 'in_review', 'approved', 'fulfilled', 'rejected'] as const)[index % 5],
    updatedAt: `2026-12-${String(17 - (index % 10)).padStart(2, '0')}`,
  })
)

interface GetRecordsParams {
  search: string
  status: string
  category: string
  page: number
  limit: number
  sort?: string
}

type EditableFields = Pick<
  TrackerRecord,
  'title' | 'description' | 'owner' | 'category'
>

export class ApiError extends Error {
  status: number

  constructor(message: string, status: number) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

async function withTimeout<T>(
  operation: Promise<T>,
  timeout = 10000
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined

  try {
    return await Promise.race([
      operation,
      new Promise<T>((_, reject) => {
        timer = setTimeout(
          () => reject(new ApiError('Request timed out', 408)),
          timeout
        )
      }),
    ])
  } finally {
    if (timer) clearTimeout(timer)
  }
}

function validateRecord(record: unknown): record is TrackerRecord {
  if (typeof record !== 'object' || record === null) {
    return false
  }

  const item = record as Record<string, unknown>

  return (
    typeof item.id === 'number' &&
    typeof item.title === 'string' &&
    typeof item.description === 'string' &&
    typeof item.owner === 'string' &&
    typeof item.category === 'string' &&
    typeof item.status === 'string' &&
    typeof item.updatedAt === 'string'
  )
}

function findRecord(id: number): TrackerRecord {
  const record = sampleRecords.find((item) => item.id === id)

  if (!record) {
    throw new ApiError('Record not found', 404)
  }

  if (!validateRecord(record)) {
    throw new ApiError('Invalid record response', 500)
  }

  return record
}

export async function getRecords({
  search,
  status,
  category,
  page,
  limit,
  sort = 'updated-desc',
}: GetRecordsParams) {
  return withTimeout(
    Promise.resolve().then(() => {
      let filtered = [...sampleRecords]

      if (search.trim()) {
        const query = search.trim().toLowerCase()
        filtered = filtered.filter((record) =>
          record.title.toLowerCase().includes(query)
        )
      }

      if (status !== 'All') {
        filtered = filtered.filter((record) => record.status === status)
      }

      if (category !== 'All') {
        filtered = filtered.filter((record) => record.category === category)
      }

      switch (sort) {
        case 'updated-asc':
          filtered.sort((a, b) => a.updatedAt.localeCompare(b.updatedAt))
          break
        case 'title-asc':
          filtered.sort((a, b) => a.title.localeCompare(b.title))
          break
        case 'title-desc':
          filtered.sort((a, b) => b.title.localeCompare(a.title))
          break
        case 'owner-asc':
          filtered.sort((a, b) => a.owner.localeCompare(b.owner))
          break
        case 'owner-desc':
          filtered.sort((a, b) => b.owner.localeCompare(a.owner))
          break
        default:
          filtered.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      }

      const total = filtered.length
      const start = (page - 1) * limit

      return {
        records: filtered.slice(start, start + limit),
        total,
      }
    })
  )
}

export async function getRecord(id: number): Promise<TrackerRecord> {
  return withTimeout(
    Promise.resolve().then(() => findRecord(id))
  )
}

export async function createRecord(
  data: EditableFields
): Promise<TrackerRecord> {
  return withTimeout(
    Promise.resolve().then(() => {
      const newRecord: TrackerRecord = {
        id: Math.max(0, ...sampleRecords.map((record) => record.id)) + 1,
        ...data,
        status: 'new',
        updatedAt: new Date().toISOString().slice(0, 10),
      }

      sampleRecords.unshift(newRecord)
      return newRecord
    })
  )
}

export async function updateRecord(
  id: number,
  changes: Partial<EditableFields>
): Promise<TrackerRecord> {
  return withTimeout(
    Promise.resolve().then(() => {
      const index = sampleRecords.findIndex((record) => record.id === id)

      if (index === -1) {
        throw new ApiError('Record not found', 404)
      }

      sampleRecords[index] = {
        ...sampleRecords[index],
        ...changes,
        updatedAt: new Date().toISOString().slice(0, 10),
      }

      return sampleRecords[index]
    })
  )
}

export async function moveRecord(
  id: number,
  newStatus: Status
): Promise<TrackerRecord> {
  return withTimeout(
    Promise.resolve().then(() => {
      const record = findRecord(id)

      const allowedTransitions: Record<Status, Status[]> = {
        new: ['in_review'],
        in_review: ['approved', 'rejected'],
        approved: ['fulfilled'],
        fulfilled: [],
        rejected: [],
      }

      if (!allowedTransitions[record.status].includes(newStatus)) {
        throw new ApiError(
          'That change is no longer allowed.',
          409
        )
      }

      record.status = newStatus
      record.updatedAt = new Date().toISOString().slice(0, 10)

      return record
    })
  )
}
