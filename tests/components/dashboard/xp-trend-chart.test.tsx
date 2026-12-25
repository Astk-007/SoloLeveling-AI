import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import XPTrendChart from '@/components/dashboard/xp-trend-chart'

describe('XPTrendChart', () => {
  it('renders the chart heading', () => {
    render(<XPTrendChart data={[]} />)

    expect(screen.getByRole('heading', { name: /XP Trend/i })).toBeDefined()
  })

  it('renders the empty state when no XP has been earned', () => {
    render(<XPTrendChart data={[]} />)

    expect(
      screen.getByText(/No XP earned yet. Complete quests to start building your progression/i)
    ).toBeDefined()
  })

  it('renders the chart area when XP data is provided', () => {
    render(
      <XPTrendChart data={[
        { date: '2026-01-01', xpAmount: 50 },
        { date: '2026-01-02', xpAmount: 120 },
        { date: '2026-01-03', xpAmount: 80 },
      ]} />
    )

    expect(screen.getByRole('heading', { name: /XP Trend/i })).toBeDefined()
    expect(screen.queryByText(/No XP earned yet/i)).toBeNull()
  })
})
