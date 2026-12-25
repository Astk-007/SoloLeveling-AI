import { describe, expect, it, beforeEach, afterEach, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import QuestCard from '@/components/dashboard/quest-card'
import type { Quest } from '@/modules/planning/types'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }),
  usePathname: () => '/dashboard',
  useSearchParams: () => new URLSearchParams(),
}))

const baseQuest: Quest = {
  id: 'quest-1',
  hunter_id: 'hunter-1',
  plan_version: 1,
  local_date: '2026-01-15',
  title: 'Test Quest',
  purpose: 'Test purpose',
  source_evidence: [],
  activity_ids: [],
  prescription: {
    warmup: [],
    main: [],
    cooldown: [],
    total_estimated_minutes: 30,
  },
  estimated_total_minutes: 30,
  completion_criteria: {},
  xp_budget: 50,
  status: 'generated',
  explanation: 'Why this quest',
  created_at: '2026-01-15T00:00:00Z',
  updated_at: '2026-01-15T00:00:00Z',
}

function renderCard(quest: Quest | null, fetchMock: ReturnType<typeof vi.fn>) {
  const onQuestUpdated = vi.fn()
  globalThis.fetch = fetchMock as unknown as typeof fetch
  return render(<QuestCard quest={quest} onQuestUpdated={onQuestUpdated} />)
}

beforeEach(() => {
  vi.spyOn(window, 'alert').mockImplementation(() => {})
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('QuestCard', () => {
  it('renders the empty state with a generate button', () => {
    const fetchMock = vi.fn()
    renderCard(null, fetchMock)

    expect(screen.getByText(/No quest available yet/i)).toBeDefined()
    expect(screen.getByRole('button', { name: /Generate Daily Quest/i })).toBeDefined()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('generates a quest when the generate button is clicked', async () => {
    const fetchMock = vi.fn()
    fetchMock.mockResolvedValue({ ok: true, json: async () => ({ data: { quests: [] } }) })
    renderCard(null, fetchMock)

    fireEvent.click(screen.getByRole('button', { name: /Generate Daily Quest/i }))

    // One call to generate, one call to refresh the quest afterwards.
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2))
    expect(fetchMock).toHaveBeenCalledWith('/api/quests', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    })
  })

  it('renders a generated quest with an accept button', async () => {
    const fetchMock = vi.fn()
    fetchMock
      .mockResolvedValueOnce({ ok: true, json: async () => ({ data: { quests: [] } }) })
      .mockResolvedValue({ ok: true, json: async () => ({ data: { quests: [baseQuest] } }) })
    renderCard({ ...baseQuest, status: 'generated' }, fetchMock)

    expect(screen.getByText('Test Quest')).toBeDefined()
    expect(screen.getByText('Generated')).toBeDefined()

    fireEvent.click(screen.getByRole('button', { name: /Accept Quest/i }))

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2))
    expect(fetchMock).toHaveBeenCalledWith('/api/quests/quest-1/action', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'accept' }),
    })
  })

  it('starts a session for an accepted quest', async () => {
    const fetchMock = vi.fn()
    fetchMock.mockResolvedValue({ ok: true, json: async () => ({ data: { quests: [] } }) })
    renderCard({ ...baseQuest, status: 'accepted' }, fetchMock)

    fireEvent.click(screen.getByRole('button', { name: /Start Session/i }))

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2))
    expect(fetchMock).toHaveBeenCalledWith('/api/quests/quest-1/action', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'start' }),
    })
  })

  it('completes a quest when the complete button is clicked', async () => {
    const fetchMock = vi.fn()
    fetchMock.mockResolvedValue({ ok: true, json: async () => ({ data: { quests: [] } }) })
    renderCard({ ...baseQuest, status: 'in_progress' }, fetchMock)

    fireEvent.click(screen.getByRole('button', { name: /Complete/i }))

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2))
    expect(fetchMock).toHaveBeenCalledWith('/api/quests/quest-1/action', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'complete', outcome: 'completed' }),
    })
  })
})
