import { describe, expect, it, beforeEach, afterEach, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import CheckInForm from '@/components/dashboard/check-in-form'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }),
  usePathname: () => '/dashboard',
  useSearchParams: () => new URLSearchParams(),
}))

const checkInPayload = {
  id: 'checkin-1',
  hunter_id: 'hunter-1',
  local_date: '2026-01-15',
  sleep_duration_minutes: 480,
  sleep_quality: 4,
  energy_level: 4,
  fatigue_level: 2,
  soreness_level: 2,
  available_time_minutes: 60,
  previous_session_feedback: 'appropriate',
  created_at: '2026-01-15T08:00:00Z',
  updated_at: '2026-01-15T08:00:00Z',
}

const readinessPayload = { overall: 72 }

function renderForm(onSaved = vi.fn()) {
  const fetchMock = vi.fn()
  globalThis.fetch = fetchMock as unknown as typeof fetch
  return {
    fetchMock,
    utils: render(<CheckInForm existing={null} onSaved={onSaved} />),
  }
}

beforeEach(() => {
  vi.spyOn(window, 'alert').mockImplementation(() => {})
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('CheckInForm', () => {
  it('renders the check-in form with all rating groups', () => {
    const { utils } = renderForm()

    expect(screen.getByRole('heading', { name: /Daily check-in/i })).toBeDefined()
    expect(screen.getByPlaceholderText('e.g. 7')).toBeDefined() // sleep duration
    expect(screen.getAllByRole('button', { name: '1' })[0]).toBeDefined()
    expect(screen.getByPlaceholderText('e.g. 45')).toBeDefined() // available time
    expect(screen.getByRole('button', { name: /Save check-in/i })).toBeDefined()
    utils.unmount()
  })

  it('submits a valid check-in and shows the saved state', async () => {
    const onSaved = vi.fn()
    const { fetchMock, utils } = renderForm(onSaved)
    fetchMock.mockResolvedValue({
      ok: true,
      json: async () => ({ data: { checkIn: checkInPayload, readiness: readinessPayload } }),
    })

    const duration = screen.getByPlaceholderText('e.g. 7') as HTMLInputElement
    fireEvent.change(duration, { target: { value: '480' } })
    const time = screen.getByPlaceholderText('e.g. 45') as HTMLInputElement
    fireEvent.change(time, { target: { value: '60' } })

    // The first '4' button is the sleep-quality rating (1-5 scale).
    fireEvent.click(screen.getAllByRole('button', { name: '4' })[0])
    fireEvent.click(screen.getByRole('button', { name: /Save check-in/i }))

    await waitFor(() =>
      expect(screen.getByRole('heading', { name: /Check-in saved/i })).toBeDefined()
    )

    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(fetchMock).toHaveBeenCalledWith('/api/checkin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sleep_duration_minutes: 480,
        sleep_quality: 4,
        current_pain: '',
        changed_limitations: [],
        available_time_minutes: 60,
      }),
    })
    expect(onSaved).toHaveBeenCalledWith(checkInPayload, readinessPayload)
    expect(screen.queryByText(/Save check-in/i)).toBeNull()

    utils.unmount()
  })

  it('shows an alert and keeps the form when the API responds with an error', async () => {
    const onSaved = vi.fn()
    const { fetchMock } = renderForm(onSaved)
    fetchMock.mockResolvedValue({
      ok: false,
      json: async () => ({ error: { message: 'Check-in already exists for today' } }),
    })

    const duration = screen.getByPlaceholderText('e.g. 7') as HTMLInputElement
    fireEvent.change(duration, { target: { value: '480' } })
    const time = screen.getByPlaceholderText('e.g. 45') as HTMLInputElement
    fireEvent.change(time, { target: { value: '60' } })
    fireEvent.click(screen.getAllByRole('button', { name: '4' })[0])
    const form = screen.getByPlaceholderText('e.g. 7').closest('form')!
    fireEvent.submit(form)

    await waitFor(() => expect(window.alert).toHaveBeenCalledTimes(1))
    expect(window.alert).toHaveBeenCalledWith('Check-in already exists for today')
    expect(onSaved).not.toHaveBeenCalled()
    expect(screen.getByRole('heading', { name: /Daily check-in/i })).toBeDefined()
  })

  it('does not submit when values fail validation', () => {
    const { fetchMock } = renderForm()
    fetchMock.mockResolvedValue({ ok: true, json: async () => ({ data: {} }) })

    const duration = screen.getByPlaceholderText('e.g. 7') as HTMLInputElement
    fireEvent.change(duration, { target: { value: '480' } })

    fireEvent.click(screen.getByRole('button', { name: /Save check-in/i }))

    expect(fetchMock).not.toHaveBeenCalled()
    expect(screen.queryByText(/Check-in saved/i)).toBeNull()
  })
})
