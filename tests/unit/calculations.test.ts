import { describe, expect, it } from 'vitest'
import { calculateBMI, calculateBMR, calculateTDEE, calculateLevelProgress, validateAssessmentStep1 } from '@/modules/profile/service'
import { calculateReadinessScore } from '@/modules/readiness/service'
import type { HunterProfile } from '@/modules/profile/types'

const baseProfile = {
  id: '00000000-0000-4000-8000-000000000001',
  hunter_name: 'Hunter',
  age: 30,
  timezone: 'UTC',
  preferred_units: 'metric',
  height_cm: 180,
  weight_kg: 80,
  fitness_level: 'beginner',
  training_experience: 'none',
  current_activity: 'moderate_activity',
  created_at: '2026-01-01T00:00:00.000Z',
  updated_at: '2026-01-01T00:00:00.000Z',
} as HunterProfile

describe('profile calculations', () => {
  it('calculates BMI', () => {
    expect(calculateBMI(180, 80)).toBe(24.7)
  })
  it('uses male Mifflin branch', () => {
    expect(calculateBMR({ ...baseProfile, sex: 'male' })).toBe(1780)
  })
  it('uses female Mifflin branch', () => {
    expect(calculateBMR({ ...baseProfile, sex: 'female' })).toBe(1614)
  })
  it('does not assume sex', () => {
    expect(calculateBMR(baseProfile)).toBeNull()
  })
  it('strictly validates activity levels', () => {
    expect(calculateTDEE(1780, 'active')).toBe(3071)
    expect(() => calculateTDEE(1780, 'unknown')).toThrow(/Unsupported activity level/)
  })
  it('validates assessment age', () => {
    expect(validateAssessmentStep1({ hunter_name: 'A', age: 17, timezone: 'UTC', preferred_units: 'metric' }).valid).toBe(false)
  })
  it('calculates level progress', () => {
    expect(calculateLevelProgress(0)).toMatchObject({ level: 1, rank: 'E', xpIntoLevel: 0 })
  })
})

describe('readiness calculations', () => {
  it('scores complete normal check-in', () => {
    const score = calculateReadinessScore({
      sleep_duration_minutes: 480,
      sleep_quality: 4,
      energy_level: 4,
      fatigue_level: 2,
      soreness_level: 2,
      available_time_minutes: 60,
    })
    expect(score.overall).toBeGreaterThanOrEqual(70)
    expect(score.missing_fields).toEqual([])
  })
  it('tracks missing data', () => {
    const score = calculateReadinessScore({})
    expect(score.missing_fields).toHaveLength(4)
    expect(score.uncertainty_score).toBe(100)
  })
  it('rejects invalid ratings', () => {
    expect(() => calculateReadinessScore({ energy_level: 6 })).toThrow()
  })
  it('rejects negative duration', () => {
    expect(() => calculateReadinessScore({ sleep_duration_minutes: -1 })).toThrow()
  })
})
