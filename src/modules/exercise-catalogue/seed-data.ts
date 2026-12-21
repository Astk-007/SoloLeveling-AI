import type { ExerciseCatalogue } from './types'

// Minimal seed data - will be populated from database in production
export const exerciseSeedData: ExerciseCatalogue[] = []

export function getExerciseById(id: string): ExerciseCatalogue | undefined {
  return exerciseSeedData.find((ex) => ex.id === id)
}

export function getExercisesByCategory(category: ExerciseCatalogue['category']): ExerciseCatalogue[] {
  return exerciseSeedData.filter((ex) => ex.category === category)
}