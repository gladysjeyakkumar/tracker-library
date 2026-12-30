
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'

import NewRecordPage from './NewRecordPage'
import { createRecord } from '../api/recordsApi'

vi.mock('../api/recordsApi', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('../api/recordsApi')>()

  return {
    ...actual,
    createRecord: vi.fn(),
  }
})

function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/records/new']}>
      <NewRecordPage />
    </MemoryRouter>,
  )
}

describe('NewRecordPage validation', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('shows an error when title is too short', async () => {
    const user = userEvent.setup()

    renderPage()

    await user.type(screen.getByLabelText('Title'), 'AB')
    await user.click(
      screen.getByRole('button', { name: /create record/i }),
    )

    expect(
      await screen.findByText(
        'Title must be between 3 and 120 characters.',
      ),
    ).toBeInTheDocument()

    expect(createRecord).not.toHaveBeenCalled()
  })

  it('does not require an owner field', () => {
    renderPage()

    expect(screen.queryByLabelText('Owner')).not.toBeInTheDocument()
  })

  it('shows an error when description exceeds 2000 characters', async () => {
    const user = userEvent.setup()

    renderPage()

    await user.type(screen.getByLabelText('Title'), 'Laptop Request')
    await user.click(screen.getByLabelText('Description'))

await user.paste('a'.repeat(2001))

    await user.click(
      screen.getByRole('button', { name: /create record/i }),
    )

    expect(
      await screen.findByText(
        'Description must not exceed 2000 characters.',
      ),
    ).toBeInTheDocument()

    expect(createRecord).not.toHaveBeenCalled()
  })
})
