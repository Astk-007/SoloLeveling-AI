import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import ReadinessCard from '@/components/dashboard/readiness-card'
import type { CheckInWithMeta } from '@/modules/readiness/types'
import type { ReadinessScore } from '@/modules/readiness/types'

const readiness: ReadinessScore = {
  overall: 78,
  sleep: 80,
  energy: 85,
  fatigue: 25,
  soreness: 20,
  pain_penalty: 5,
  time_factor: 1,
  flags: ['good_sleep', 'low_soreness'],
  missing_fields: [],
  uncertainty_score: 0,
}

function makeCheckIn(localDate = '2026-01-15'): CheckInWithMeta {
  return { local_date: localDate } as unknown as CheckInWithMeta
}

describe('ReadinessCard', () => {
  it('renders the empty state when no readiness data is available', () => {
    render(<ReadinessCard checkIn={null} readiness={null} readinessLevel={null} />)

    expect(screen.getByRole('heading', { name: /Readiness/i })).toBeDefined()
    expect(screen.getByText(/Complete a daily check-in to estimate your readiness/i)).toBeDefined()
    expect(screen.getAllByText('--')).toHaveLength(3)
    expect(screen.queryByText(/Score: \d+\/100/i)).toBeNull()
  })

  it('renders the score, factor breakdown and flags when readiness data is present', () => {
    render(<ReadinessCard checkIn={makeCheckIn()} readiness={readiness} readinessLevel='good' />)

    expect(screen.getByText(/Good Readiness/i)).toBeDefined()
    expect(screen.getByText(/Score: 78\/100/i)).toBeDefined()
    expect(screen.getByText('80')).toBeDefined() // sleep score
    expect(screen.getByText('85')).toBeDefined() // energy score
    expect(screen.getByText('25')).toBeDefined() // fatigue score
    expect(screen.getByText(/Last updated: 2026-01-15/i)).toBeDefined()
    expect(screen.getByText('good sleep')).toBeDefined()
    expect(screen.getByText('low soreness')).toBeDefined()
  })

  it('renders the empty state when readiness is null even if a check-in exists', () => {
    render(<ReadinessCard checkIn={makeCheckIn()} readiness={null} readinessLevel={null} />)

    expect(screen.getByText(/Complete a daily check-in/i)).toBeDefined()
  })
})
