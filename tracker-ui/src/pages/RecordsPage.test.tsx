
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'

import RecordsPage from './RecordsPage'
import { getRecords } from '../api/recordsApi'
import type { TrackerRecord } from '../types'

vi.mock('../api/recordsApi', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('../api/recordsApi')>()

  return {
    ...actual,
    getRecords: vi.fn(),
  }
})

const mockRecord: TrackerRecord = {
  id: 1,
  title: 'Laptop Request',
  description: 'Need a new laptop',
  owner: 'Customer 1',
  category: 'hardware',
  status: 'new',
  updatedAt: '2026-12-17',
}

function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/records']}>
      <RecordsPage />
    </MemoryRouter>,
  )
}

describe('RecordsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('displays records successfully', async () => {
    vi.mocked(getRecords).mockResolvedValue({
      records: [mockRecord],
      total: 1,
    })

    renderPage()

    expect(
      await screen.findByRole('link', { name: 'Laptop Request' }),
    ).toBeInTheDocument()

    expect(screen.getByText('Customer 1')).toBeInTheDocument()
  })

  it('displays empty state when no records exist', async () => {
    vi.mocked(getRecords).mockResolvedValue({
      records: [],
      total: 0,
    })

    renderPage()

    expect(
      await screen.findByText('No records match your filters.'),
    ).toBeInTheDocument()
  })

  it('displays error when API request fails', async () => {
    vi.mocked(getRecords).mockRejectedValue(
      new Error('Network error'),
    )

    renderPage()

    expect(
      await screen.findByRole('alert'),
    ).toHaveTextContent('Could not load records.')

    expect(
      screen.getByRole('button', { name: 'Retry' }),
    ).toBeInTheDocument()
  })

  it('retries the request when Retry is clicked', async () => {
    const user = userEvent.setup()

    vi.mocked(getRecords)
      .mockRejectedValueOnce(new Error('Network error'))
      .mockResolvedValueOnce({
        records: [mockRecord],
        total: 1,
      })

    renderPage()

    await screen.findByRole('alert')

    await user.click(
      screen.getByRole('button', { name: 'Retry' }),
    )

    expect(
      await screen.findByRole('link', { name: 'Laptop Request' }),
    ).toBeInTheDocument()
  })
})
