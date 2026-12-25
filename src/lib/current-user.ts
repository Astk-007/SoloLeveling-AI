import { cookies } from 'next/headers'
import { getDb, runMigrations } from '@/lib/db'
import { validateSession } from '@/lib/auth'

const SESSION_COOKIE_NAME = 'ascension_session'

/**
 * Returns the currently authenticated user by validating the session cookie.
 * Safe to call from Server Components and API routes. Returns null when no
 * valid session exists.
 */
export async function getCurrentUser() {
  const cookieStore = cookies()
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value

  if (!token) return null

  const db = getDb()
  runMigrations(db)
  const validated = validateSession(db, token)
  if (!validated) return null

  return validated.user
}

export type CurrentUser = Awaited<ReturnType<typeof getCurrentUser>>
