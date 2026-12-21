import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatTime(seconds: number): string {
  const mins = Math.floor(seconds / 60)
  const secs = seconds % 60
  return `${mins}:${secs.toString().padStart(2, '0')}`
}

export function formatDuration(minutes: number): string {
  if (minutes < 60) return `${minutes}m`
  const hours = Math.floor(minutes / 60)
  const mins = minutes % 60
  return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`
}

export function getLocalDate(timezone: string, date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date)
}

export function getLocalDateTime(timezone: string, date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date)
}

export function calculateXPForLevel(level: number): number {
  // 100 + 25 * (level - 1)
  return 100 + 25 * (level - 1)
}

export function calculateTotalXPForLevel(level: number): number {
  // Sum of XP required for all levels up to target
  let total = 0
  for (let i = 1; i <= level; i++) {
    total += calculateXPForLevel(i)
  }
  return total
}

export function getLevelFromXP(totalXP: number): { level: number; xpIntoLevel: number; xpForNextLevel: number } {
  let level = 1
  let xpRemaining = totalXP
  let xpForNext = calculateXPForLevel(level)

  while (xpRemaining >= xpForNext) {
    xpRemaining -= xpForNext
    level++
    xpForNext = calculateXPForLevel(level)
  }

  return {
    level,
    xpIntoLevel: xpRemaining,
    xpForNextLevel: xpForNext,
  }
}

export const HUNTER_RANKS = ['E', 'D', 'C', 'B', 'A', 'S'] as const
export type HunterRank = (typeof HUNTER_RANKS)[number]

export function getRankFromLevel(level: number): HunterRank {
  const rankIndex = Math.min(Math.floor((level - 1) / 5), HUNTER_RANKS.length - 1)
  return HUNTER_RANKS[rankIndex]
}

export function getLevelForRank(rank: HunterRank): number {
  return HUNTER_RANKS.indexOf(rank) * 5 + 1
}

export function generateEventKey(hunterId: string, type: string, referenceId: string, date: Date): string {
  const dateStr = date.toISOString().split('T')[0].replace(/-/g, '')
  return `${hunterId}-${type}-${referenceId}-${dateStr}`
}