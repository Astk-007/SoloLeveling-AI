import { getDb, runMigrations, serializeJson, deserializeJson } from '@/lib/db'
import { ExerciseCatalogue } from '@/modules/exercise-catalogue/types'
import {
  FocusArea,
  QuestType,
  PlanQuestPrescription,
  Quest,
  PlanResult,
  EligibilityFilters,
  SelectedActivity,
} from './types'
import { getExercisesByCategories, getExercisesByEquipment } from '@/modules/exercise-catalogue/seed-data'
import { calculateReadinessScore, getReadinessLevel } from '@/modules/readiness/service'
import type { HunterProfile } from '@/modules/profile/types'
import type { CheckInWithMeta } from '@/modules/readiness/types'
import { randomBytes } from 'crypto'
import { getLocalDate } from '@/lib/utils'

const QUEST_XP_BUDGETS: Record<QuestType, number> = {
  training: 150,
  recovery: 75,
  development: 100,
  mixed: 125,
}


function generateId(): string {
  return randomBytes(16).toString('hex')
}

function nowISO(): string {
  return new Date().toISOString()
}

/**
 * Selects appropriate warmup exercises based on profile and available equipment.
 */
function selectWarmup(
  profile: HunterProfile,
  availableEquipment: string[],
  variant: string
): SelectedActivity[] {
  const warmupExercises = getExercisesByCategories(['warmup'])
    .filter((ex) => getExercisesByEquipment([...availableEquipment, 'none']).includes(ex))
  const filtered = warmupExercises.filter((ex) =>
    ex.dose_options.some((d) => d.variant === variant)
  )

  return filtered.slice(0, 3).map((ex, index) => {
    const dose = ex.dose_options.find((d) => d.variant === variant)!
    return {
      exercise: ex,
      variant,
      dose,
      reason: 'Gentle warmup to prepare joints and raise heart rate',
      order: index,
    }
  })
}

/**
 * Selects main strength/conditioning exercises based on focus area and profile.
 */
function selectMain(
  focusArea: FocusArea,
  profile: HunterProfile,
  availableEquipment: string[],
  variant: string,
  count: number
): SelectedActivity[] {
  const categoryMap: Record<FocusArea, ExerciseCatalogue['category'][]> = {
    strength_upper_push: ['strength_upper_push'],
    strength_upper_pull: ['strength_upper_pull'],
    strength_lower_squat: ['strength_lower_squat'],
    strength_lower_hinge: ['strength_lower_hinge'],
    strength_lower_lunge: ['strength_lower_lunge'],
    strength_core: ['strength_core'],
    strength_carry: ['strength_carry'],
    mobility: ['mobility'],
    cardio_steady: ['cardio_steady'],
    cardio_intervals: ['cardio_intervals'],
    recovery: ['recovery'],
  }

  const categories = categoryMap[focusArea]
  const allExercises = getExercisesByCategories(categories)
  const withEquipment = getExercisesByEquipment([...availableEquipment, 'none'])
  const eligible = allExercises.filter((ex) => withEquipment.includes(ex))
  const withVariant = eligible.filter((ex) =>
    ex.dose_options.some((d) => d.variant === variant)
  )

  return withVariant.slice(0, count).map((ex, index) => {
    const dose = ex.dose_options.find((d) => d.variant === variant)!
    return {
      exercise: ex,
      variant,
      dose,
      reason: `Primary ${focusArea.replace(/_/g, ' ')} movement`,
      order: index,
    }
  })
}

/**
 * Selects cooldown/recovery exercises.
 */
function selectCooldown(
  profile: HunterProfile,
  availableEquipment: string[],
  variant: string
): SelectedActivity[] {
  const recoveryExercises = getExercisesByCategories(['recovery', 'mobility'])
    .filter((ex) => getExercisesByEquipment([...availableEquipment, 'none']).includes(ex))
  const filtered = recoveryExercises.filter((ex) =>
    ex.dose_options.some((d) => d.variant === variant)
  )

  return filtered.slice(0, 3).map((ex, index) => {
    const dose = ex.dose_options.find((d) => d.variant === variant)!
    return {
      exercise: ex,
      variant,
      dose,
      reason: 'Gentle cooldown to aid recovery and flexibility',
      order: index,
    }
  })
}

/**
 * Builds a PlanQuestPrescription from selected activities.
 */
function buildPrescription(
  warmup: SelectedActivity[],
  main: SelectedActivity[],
  cooldown: SelectedActivity[],
  development: SelectedActivity[] | undefined,
  estimatedMinutes: number
): PlanQuestPrescription {
  const toPrescriptionItem = (activity: SelectedActivity, order: number) => ({
    exercise_id: activity.exercise.id,
    variant: activity.variant,
    dose: activity.dose,
    order,
  })

  return {
    warmup: warmup.map((a, i) => ({ ...toPrescriptionItem(a, i), order: i })),
    main: main.map((a, i) => ({ ...toPrescriptionItem(a, i), order: i })),
    cooldown: cooldown.map((a, i) => ({ ...toPrescriptionItem(a, i), order: i })),
    development: development
      ? development.map((a, i) => ({ ...toPrescriptionItem(a, i), order: i }))
      : undefined,
    total_estimated_minutes: estimatedMinutes,
  }
}

/**
 * Determines the appropriate exercise variant (beginner/intermediate/advanced)
 * based on the hunter's fitness level and training experience.
 */
function determineVariant(profile: HunterProfile): string {
  const fitness = profile.fitness_level
  const experience = profile.training_experience

  if (fitness === 'never_exercised' || experience === 'none') return 'beginner'
  if (fitness === 'beginner' || experience === 'some_self_taught') return 'beginner'
  if (fitness === 'intermediate' || experience === 'structured_programs') return 'intermediate'
  if (fitness === 'advanced' || experience === 'personal_trainer') return 'advanced'
  if (fitness === 'athlete' || experience === 'competitive_sports') return 'advanced'
  return 'beginner'
}

/**
 * Determines the focus area based on profile goals and readiness.
 */
function determineFocusArea(
  profile: HunterProfile,
  readiness: ReturnType<typeof calculateReadinessScore>
): FocusArea {
  const goals = profile.fitness_goals ?? []
  const hasStrengthGoal = goals.some((g) => g.category === 'strength')
  const hasEnduranceGoal = goals.some((g) => g.category === 'endurance')
  const hasMobilityGoal = goals.some((g) => g.category === 'mobility')

  // If readiness is poor or rest recommended, prioritize recovery/mobility
  const level = getReadinessLevel(readiness)
  if (level === 'rest_recommended' || level === 'poor') {
    return 'recovery'
  }
  if (level === 'moderate') {
    return hasMobilityGoal ? 'mobility' : 'strength_core'
  }

  // Good or optimal readiness
  if (hasStrengthGoal) {
    // Cycle through strength focus areas based on profile experience
    const experience = profile.training_experience
    if (experience === 'none' || experience === 'some_self_taught') {
      return 'strength_upper_push'
    }
    return 'strength_lower_squat'
  }
  if (hasEnduranceGoal) return 'cardio_steady'
  if (hasMobilityGoal) return 'mobility'

  // Default balanced focus
  return 'strength_core'
}

/**
 * Estimates total minutes for a prescription.
 */
function estimateMinutes(
  warmup: SelectedActivity[],
  main: SelectedActivity[],
  cooldown: SelectedActivity[],
  development: SelectedActivity[] | undefined
): number {
  const sum = (activities: SelectedActivity[]) =>
    activities.reduce((acc, a) => acc + a.exercise.expected_duration_minutes, 0)
  let total = sum(warmup) + sum(main) + sum(cooldown)
  if (development) total += sum(development)
  return Math.max(total, 5)
}

/**
 * Generates a daily quest for a hunter based on their profile, readiness,
 * and available equipment. Purely rule-based — no generative AI involved.
 */
export async function generateDailyQuest(
  hunterId: string,
  localDate?: string
): Promise<{ quest: Quest; planResult: PlanResult }> {
  const db = getDb()
  runMigrations(db)

  const date = localDate ?? getLocalDate('UTC')

  // Fetch profile
  const profileRow = db
    .prepare('SELECT * FROM hunter_profiles WHERE id = ?')
    .get(hunterId) as Record<string, unknown> | undefined

  if (!profileRow) {
    throw new Error('Hunter profile not found')
  }

  const profile = {
    ...profileRow,
    equipment: deserializeJson(profileRow.equipment as string | null),
    movement_preferences: deserializeJson(profileRow.movement_preferences as string | null),
    disliked_exercises: deserializeJson(profileRow.disliked_exercises as string | null),
    injuries: deserializeJson(profileRow.injuries as string | null),
    physical_limitations: deserializeJson(profileRow.physical_limitations as string | null),
    movements_to_avoid: deserializeJson(profileRow.movements_to_avoid as string | null),
    professional_restrictions: deserializeJson(profileRow.professional_restrictions as string | null),
    fitness_goals: deserializeJson(profileRow.fitness_goals as string | null),
    goal_priorities: deserializeJson(profileRow.goal_priorities as string | null),
    dietary_preferences: deserializeJson(profileRow.dietary_preferences as string | null),
    food_allergies: deserializeJson(profileRow.food_allergies as string | null),
    personal_dev_goals: deserializeJson(profileRow.personal_dev_goals as string | null),
    comfortable_variants: deserializeJson(profileRow.comfortable_variants as string | null),
    self_reported_strength: deserializeJson(profileRow.self_reported_strength as string | null),
  } as HunterProfile

  // Fetch recent check-ins for readiness
  const recentCheckIns = db
    .prepare('SELECT * FROM daily_checkins WHERE hunter_id = ? ORDER BY local_date DESC LIMIT 7')
    .all(hunterId) as Record<string, unknown>[]

  const firstRow = recentCheckIns[0] as Record<string, unknown> | undefined
  const latestCheckIn = firstRow
    ? ({
        id: firstRow.id as string,
        hunter_id: firstRow.hunter_id as string,
        local_date: firstRow.local_date as string,
        sleep_duration_minutes: firstRow.sleep_duration_minutes as number | null,
        sleep_quality: firstRow.sleep_quality as number | null,
        energy_level: firstRow.energy_level as number | null,
        fatigue_level: firstRow.fatigue_level as number | null,
        soreness_level: firstRow.soreness_level as number | null,
        current_pain: firstRow.current_pain as string | null,
        changed_limitations: deserializeJson(firstRow.changed_limitations as string | null),
        available_time_minutes: firstRow.available_time_minutes as number | null,
        previous_session_feedback: firstRow.previous_session_feedback as
          | 'easy'
          | 'appropriate'
          | 'too_difficult'
          | 'none'
          | null,
        created_at: firstRow.created_at as string,
      } as CheckInWithMeta)
    : null

  const readiness = latestCheckIn ? calculateReadinessScore(latestCheckIn) : null
  const readinessLevel = readiness ? getReadinessLevel(readiness) : 'moderate'

  // Determine available equipment
  const availableEquipment = (profile.equipment ?? []).filter(
    (e) => e !== 'none'
  )

  // Determine variant and focus area
  const variant = determineVariant(profile)
  const focusArea = readiness ? determineFocusArea(profile, readiness) : 'strength_core'

  // Build eligibility filters
  const restrictions = [
    ...(profile.movements_to_avoid ?? []),
    ...(profile.professional_restrictions ?? []),
  ]
  const eligibilityFilters: EligibilityFilters = {
    allowed_categories: ['strength_upper_push', 'strength_upper_pull', 'strength_lower_squat', 'strength_lower_hinge', 'strength_lower_lunge', 'strength_core', 'strength_carry', 'mobility', 'cardio_steady', 'cardio_intervals', 'recovery'],
    max_impact_level: readinessLevel === 'poor' || readinessLevel === 'rest_recommended' ? 'low' : 'high',
    excluded_restrictions: restrictions,
    excluded_movements: profile.movements_to_avoid ?? [],
    available_equipment: availableEquipment,
    max_duration_minutes: profile.workout_time_budget_minutes ?? 60,
    focus_area: focusArea === 'recovery' ? 'recovery' : undefined,
  }

  // Select activities
  const warmup = selectWarmup(profile, availableEquipment, variant)
  const mainCount = readinessLevel === 'optimal' ? 4 : readinessLevel === 'good' ? 3 : 2
  const main = selectMain(focusArea, profile, availableEquipment, variant, mainCount)
  const cooldown = selectCooldown(profile, availableEquipment, variant)

  const prescription = buildPrescription(warmup, main, cooldown, undefined, estimateMinutes(warmup, main, cooldown, undefined))

  const questType: QuestType = readinessLevel === 'rest_recommended' || readinessLevel === 'poor' ? 'recovery' : 'training'

  const quest: Quest = {
    id: generateId(),
    hunter_id: hunterId,
    plan_version: 1,
    local_date: date,
    title: `${focusArea.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())} Quest`,
    purpose: `Rule-based ${questType} session tailored to ${readinessLevel} readiness`,
    source_evidence: [],
    activity_ids: [...warmup, ...main, ...cooldown].map((a) => a.exercise.id),
    prescription,
    estimated_total_minutes: prescription.total_estimated_minutes,
    completion_criteria: {
      warmup_completed: false,
      main_completed: false,
      cooldown_completed: false,
    },
    xp_budget: QUEST_XP_BUDGETS[questType],
    status: 'generated',
    ai_narrative: undefined,
    explanation: `Generated a ${questType} quest for ${focusArea} focus. Readiness: ${readinessLevel} (${readiness?.overall ?? 'N/A'}/100). Variant: ${variant}.`,
    created_at: nowISO(),
    updated_at: nowISO(),
  }

  const planResult: PlanResult = {
    quests: [quest],
    explanation: quest.explanation,
    focus_area: focusArea,
    eligibility_filters: eligibilityFilters,
    selected_activities: [...warmup, ...main, ...cooldown],
    total_estimated_minutes: prescription.total_estimated_minutes,
    plan_version: 1,
  }

  return { quest, planResult }
}

/**
 * Saves a generated quest to the database.
 */
export async function saveQuest(quest: Quest): Promise<void> {
  const db = getDb()
  runMigrations(db)

  const insert = db.prepare(
    `INSERT INTO quests (
      id, hunter_id, plan_version, local_date, title, purpose,
      source_evidence, activity_ids, prescription, estimated_total_minutes,
      completion_criteria, allowed_alternatives, xp_budget, status,
      ai_narrative, explanation, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  )

  insert.run(
    quest.id,
    quest.hunter_id,
    quest.plan_version,
    quest.local_date,
    quest.title,
    quest.purpose,
    serializeJson(quest.source_evidence),
    serializeJson(quest.activity_ids),
    serializeJson(quest.prescription),
    quest.estimated_total_minutes,
    serializeJson(quest.completion_criteria),
    serializeJson(quest.allowed_alternatives),
    quest.xp_budget,
    quest.status,
    quest.ai_narrative ?? null,
    quest.explanation,
    quest.created_at,
    quest.updated_at
  )
}

/**
 * Gets all quests for a hunter on a specific date.
 */
export async function getQuestsForDate(hunterId: string, localDate: string): Promise<Quest[]> {
  const db = getDb()
  runMigrations(db)

  const rows = db
    .prepare('SELECT * FROM quests WHERE hunter_id = ? AND local_date = ? ORDER BY created_at DESC')
    .all(hunterId, localDate) as Record<string, unknown>[]

  return rows.map((row) => deserializeQuest(row))
}

/**
 * Gets the most recent quest for a hunter.
 */
export async function getLatestQuest(hunterId: string): Promise<Quest | null> {
  const db = getDb()
  runMigrations(db)

  const row = db
    .prepare('SELECT * FROM quests WHERE hunter_id = ? ORDER BY created_at DESC LIMIT 1')
    .get(hunterId) as Record<string, unknown> | undefined

  if (!row) return null
  return deserializeQuest(row)
}

/**
 * Updates a quest's status.
 */
export async function updateQuestStatus(
  questId: string,
  status: Quest['status']
): Promise<void> {
  const db = getDb()
  runMigrations(db)

  db.prepare(
    'UPDATE quests SET status = ?, updated_at = ? WHERE id = ?'
  ).run(status, nowISO(), questId)
}

/**
 * Deserializes a quest row from the database.
 */
export function deserializeQuest(row: Record<string, unknown>): Quest {
  return {
    id: row.id as string,
    hunter_id: row.hunter_id as string,
    plan_version: row.plan_version as number,
    local_date: row.local_date as string,
    title: row.title as string,
    purpose: row.purpose as string,
    source_evidence: deserializeJson(row.source_evidence as string | null) ?? [],
    activity_ids: deserializeJson(row.activity_ids as string | null) ?? [],
    prescription: deserializeJson(row.prescription as string | null) as PlanQuestPrescription,
    estimated_total_minutes: row.estimated_total_minutes as number,
    completion_criteria: deserializeJson(row.completion_criteria as string | null) ?? {},
    allowed_alternatives: deserializeJson(row.allowed_alternatives as string | null),
    xp_budget: row.xp_budget as number,
    status: row.status as Quest['status'],
    ai_narrative: row.ai_narrative as string | null,
    explanation: row.explanation as string,
    created_at: row.created_at as string,
    updated_at: row.updated_at as string,
  } as Quest
}

export const PlanningModule = {
  name: 'planning',
  version: '0.1.0',
  generateDailyQuest,
  saveQuest,
  getQuestsForDate,
  getLatestQuest,
  updateQuestStatus,
}
