import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Routes, Route } from 'react-router-dom'

import RecordDetailPage from './RecordDetailPage'
import * as api from '../api/mockApi'
import type { TrackerRecord } from '../types'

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
    vi.restoreAllMocks()
  })

  it('shows an error when the status change is rejected with 409', async () => {
    const user = userEvent.setup()

    vi.spyOn(api, 'getRecord').mockResolvedValue(mockRecord)

    vi.spyOn(api, 'moveRecord').mockRejectedValue(
      new api.ApiError('That change is no longer allowed.', 409),
    )

    renderPage()

    const statusSelect = await screen.findByLabelText('Change status')

    await user.selectOptions(statusSelect, 'fulfilled')

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'That change is no longer allowed.',
    )

    expect(api.moveRecord).toHaveBeenCalled()
    expect(api.getRecord).toHaveBeenCalledTimes(2)
  })
})