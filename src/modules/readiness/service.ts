import { CheckIn, CheckInSchema, ReadinessScore, ReadinessLevel } from './types'

export function calculateReadinessScore(checkIn: CheckIn): ReadinessScore {
  const validated = CheckInSchema.parse(checkIn)
  checkIn = validated
  const flags: string[] = []
  const missingFields: string[] = []
  const componentValues: number[] = []
  const componentWeights: number[] = []

  // Sleep score (0-100)
  let sleepScore: number | null = null
  let sleepAvailable = false
  if (checkIn.sleep_duration_minutes !== undefined) {
    const hours = checkIn.sleep_duration_minutes / 60
    if (hours >= 7 && hours <= 9) sleepScore = 100
    else if (hours >= 6 && hours < 7) sleepScore = 75
    else if (hours > 9) sleepScore = 85
    else if (hours >= 5) sleepScore = 50
    else sleepScore = 25
  }
  if (checkIn.sleep_quality !== undefined) {
    const durationScore = sleepScore ?? 50
    sleepScore = Math.round((durationScore + checkIn.sleep_quality * 20) / 2)
  }
  if (checkIn.sleep_duration_minutes !== undefined || checkIn.sleep_quality !== undefined) {
    sleepScore = Math.max(0, Math.min(100, sleepScore ?? 50))
    sleepAvailable = true
  } else {
    missingFields.push('sleep')
  }
  if (!sleepAvailable) sleepScore = null

  // Energy score (1-5 -> 0-100)
  const energyScore = checkIn.energy_level !== undefined ? Math.round((checkIn.energy_level / 5) * 100) : null
  if (!energyScore && energyScore !== 0) missingFields.push('energy')

  // Fatigue score (inverted: 1=high energy, 5=high fatigue)
  const fatigueScore = checkIn.fatigue_level !== undefined ? Math.round(((6 - checkIn.fatigue_level) / 5) * 100) : null
  if (fatigueScore === null) missingFields.push('fatigue')

  // Soreness score (inverted)
  const sorenessScore = checkIn.soreness_level !== undefined ? Math.round(((6 - checkIn.soreness_level) / 5) * 100) : null
  if (sorenessScore === null) missingFields.push('soreness')

  // Pain penalty
  let painPenalty = 0
  if (checkIn.current_pain && checkIn.current_pain.trim().length > 0) {
    painPenalty = 25
    flags.push('pain_reported')
  }
  if (checkIn.changed_limitations && checkIn.changed_limitations.length > 0) {
    painPenalty = Math.max(painPenalty, 40)
    flags.push('new_limitations')
  }

  // Time factor
  const timeFactor = checkIn.available_time_minutes !== undefined
    ? Math.min(1, checkIn.available_time_minutes / 60) // normalize to 60 min
    : 0.5

  // Overall score (weighted average minus penalties)
  const components: Array<[number | null, number]> = [
    [sleepScore, 0.25],
    [energyScore, 0.25],
    [fatigueScore, 0.25],
    [sorenessScore, 0.25],
  ]
  for (const [value, weight] of components) {
    if (value !== null) {
      componentValues.push(value)
      componentWeights.push(weight)
    }
  }
  const availableWeight = componentWeights.reduce((sum, weight) => sum + weight, 0)
  const weightedScore = availableWeight > 0
    ? componentValues.reduce((sum, value, index) => sum + value * componentWeights[index], 0) / availableWeight
    : 50
  const uncertaintyScore = Math.round((missingFields.length / 4) * 100)
  const overall = Math.max(0, Math.round(weightedScore - painPenalty))

  // Determine readiness level

  // Additional flags
  if (checkIn.sleep_duration_minutes !== undefined && checkIn.sleep_duration_minutes < 300) {
    flags.push('very_short_sleep')
  }
  if (checkIn.previous_session_feedback === 'too_difficult') {
    flags.push('previous_too_difficult')
  }
  if (timeFactor < 0.3) {
    flags.push('limited_time')
  }

  return {
    overall,
    sleep: sleepScore ?? 50,
    energy: energyScore ?? 50,
    fatigue: fatigueScore ?? 50,
    soreness: sorenessScore ?? 50,
    pain_penalty: painPenalty,
    time_factor: timeFactor,
    flags,
    missing_fields: missingFields,
    uncertainty_score: uncertaintyScore,
  }
}

export function getReadinessLevel(score: ReadinessScore): ReadinessLevel {
  if (score.overall >= 80) return 'optimal'
  if (score.overall >= 65) return 'good'
  if (score.overall >= 45) return 'moderate'
  if (score.overall >= 25) return 'poor'
  return 'rest_recommended'
}

export function getReadinessRecommendations(score: ReadinessScore): string[] {
  const recs: string[] = []

  if (score.sleep < 60) {
    recs.push('Prioritize sleep hygiene tonight: dark room, cool temperature, no screens 1hr before bed')
  }
  if (score.energy < 50) {
    recs.push('Consider lighter intensity today; focus on movement quality over load')
  }
  if (score.fatigue < 50) {
    recs.push('High fatigue detected; recovery-focused session recommended')
  }
  if (score.soreness < 50) {
    recs.push('Elevated soreness; include extra mobility work and avoid heavy eccentric loading')
  }
  if (score.pain_penalty > 0) {
    recs.push('Pain reported; avoid aggravating movements and consider consulting a professional')
  }
  if (score.time_factor < 0.5) {
    recs.push('Limited time available; abbreviated session with compound movements prioritized')
  }
  if (score.flags.includes('previous_too_difficult')) {
    recs.push('Previous session was too difficult; today\'s plan will use easier variants')
  }

  if (recs.length === 0) {
    recs.push('Good readiness; proceed with planned session')
  }

  return recs
}