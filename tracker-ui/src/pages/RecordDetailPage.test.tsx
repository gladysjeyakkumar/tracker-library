
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Routes, Route } from 'react-router-dom'

import RecordDetailPage from './RecordDetailPage'
import { getRecord, moveRecord, ApiError } from '../api/recordsApi'
import type { TrackerRecord } from '../types'

vi.mock('../api/recordsApi', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('../api/recordsApi')>()

  return {
    ...actual,
    getRecord: vi.fn(),
    moveRecord: vi.fn(),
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
    <MemoryRouter initialEntries={['/records/1']}>
      <Routes>
        <Route path="/records/:id" element={<RecordDetailPage />} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('RecordDetailPage status conflict', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('shows an error when the status change is rejected with 409', async () => {
    const user = userEvent.setup()

    vi.mocked(getRecord).mockResolvedValue(mockRecord)

    vi.mocked(moveRecord).mockRejectedValue(
      new ApiError('That change is no longer allowed.', 409),
    )

    renderPage()

    const statusSelect = await screen.findByLabelText('Change status')

    await user.selectOptions(statusSelect, 'fulfilled')

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'That change is no longer allowed.',
    )

    expect(moveRecord).toHaveBeenCalled()
    expect(getRecord).toHaveBeenCalledTimes(2)
  })
})
