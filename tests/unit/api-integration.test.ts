import { describe, expect, it, afterEach, beforeEach, vi } from 'vitest'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { NextRequest } from 'next/server'
import { getDb, closeDb } from '@/lib/db'

/* ------------------------------------------------------------------ */
/* Mocks                                                               */
/* ------------------------------------------------------------------ */

// Mock next/headers cookies() so getCurrentUser() can read the session cookie
let mockSessionCookie = ''
vi.mock('next/headers', () => ({
  cookies: vi.fn(() => ({
    get: (name: string) => {
      if (name === 'ascension_session' && mockSessionCookie) {
        return { value: mockSessionCookie }
      }
      return undefined
    },
    set: vi.fn(),
    delete: vi.fn(),
    has: vi.fn(),
    keys: vi.fn(() => []),
    getAll: vi.fn(() => []),
  })),
}))

// Mock rate limit so it never blocks tests
vi.mock('@/lib/auth-security', async (importActual) => {
  const actual = await importActual<typeof import('@/lib/auth-security')>()
  return {
    ...actual,
    checkRateLimit: vi.fn(() => true),
  }
})

/* ------------------------------------------------------------------ */
/* Test helpers                                                        */
/* ------------------------------------------------------------------ */

let testDbPath: string

function setDbPath(p: string) {
  testDbPath = p
  process.env.ASCENSION_DB_PATH = p
}

beforeEach(() => {
  setDbPath(path.join(os.tmpdir(), `ascension-api-${Math.random().toString(36).slice(2)}.db`))
  closeDb()
  mockSessionCookie = ''
})

afterEach(() => {
  closeDb()
  try { fs.unlinkSync(testDbPath) } catch {}
  delete process.env.ASCENSION_DB_PATH
  mockSessionCookie = ''
  vi.restoreAllMocks()
})

async function runMigrations() {
  const { runMigrations } = await import('@/lib/db')
  runMigrations(getDb())
}

async function signup(email: string, password: string, hunterName = 'Aria', age = 25) {
  const { POST } = await import('@/app/api/auth/signup/route')
  const req = new NextRequest('http://localhost/api/auth/signup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password, hunterName, age }),
  })
  const res = await POST(req as unknown as NextRequest)
  const setCookie = res.headers.get('set-cookie')
  if (setCookie) {
    const match = setCookie.match(/ascension_session=([^;]+)/)
    if (match) mockSessionCookie = match[1]
  }
  return res
}

async function signin(email: string, password: string) {
  const { POST } = await import('@/app/api/auth/signin/route')
  const req = new NextRequest('http://localhost/api/auth/signin', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  })
  const res = await POST(req as unknown as NextRequest)
  const setCookie = res.headers.get('set-cookie')
  if (setCookie) {
    const match = setCookie.match(/ascension_session=([^;]+)/)
    if (match) mockSessionCookie = match[1]
  }
  return res
}

async function signout() {
  const { POST } = await import('@/app/api/auth/signout/route')
  const req = new NextRequest('http://localhost/api/auth/signout', {
    method: 'POST',
    headers: { Cookie: mockSessionCookie ? `ascension_session=${mockSessionCookie}` : '' },
  })
  return POST(req as unknown as NextRequest)
}

/* ------------------------------------------------------------------ */
/* Auth                                                                */
/* ------------------------------------------------------------------ */

describe('auth API', () => {
  it('signs up a new user and auto-creates a session', async () => {
    await runMigrations()
    const res = await signup('aria@example.com', 'password123', 'Aria', 25)
    expect(res.status).toBe(200)
    const body = await res.json()
    expect(body.success).toBe(true)
    expect(body.data.userId).toBeDefined()
    // Session cookie is set by signup
    expect(mockSessionCookie).toBeTruthy()
    // DB persistence
    const db = getDb()
    const row = db.prepare('SELECT * FROM users WHERE email = ?').get('aria@example.com')
    expect(row).toBeDefined()
  })

  it('rejects duplicate email on signup', async () => {
    await runMigrations()
    await signup('aria@example.com', 'password123', 'Aria', 25)
    const res = await signup('aria@example.com', 'password123', 'Aria2', 26)
    expect(res.status).toBe(400)
  })

  it('rejects invalid signup input', async () => {
    await runMigrations()
    const res = await signup('not-an-email', 'short', 'A', 150)
    expect(res.status).toBe(400)
  })

  it('signs in with valid credentials', async () => {
    await runMigrations()
    await signup('aria@example.com', 'password123', 'Aria', 25)
    const res = await signin('aria@example.com', 'password123')
    expect(res.status).toBe(200)
    const body = await res.json()
    expect(body.success).toBe(true)
    expect(body.data.authenticated).toBe(true)
    expect(body.data.user.email).toBe('aria@example.com')
    expect(mockSessionCookie).toBeTruthy()
  })

  it('rejects wrong password', async () => {
    await runMigrations()
    await signup('aria@example.com', 'password123', 'Aria', 25)
    const res = await signin('aria@example.com', 'wrongpassword')
    expect(res.status).toBe(401)
  })

  it('rejects unknown email on signin', async () => {
    await runMigrations()
    const res = await signin('nobody@example.com', 'password123')
    expect(res.status).toBe(401)
  })

  it('signs out and clears session cookie', async () => {
    await runMigrations()
    await signup('aria@example.com', 'password123', 'Aria', 25)
    await signin('aria@example.com', 'password123')
    const res = await signout()
    expect(res.status).toBe(200)
    mockSessionCookie = ''
    // After signout, unauthenticated routes should reject
    const { POST: checkinPost } = await import('@/app/api/checkin/route')
    const req = new NextRequest('http://localhost/api/checkin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sleep_duration_minutes: 480 }),
    })
    const res2 = await checkinPost(req as unknown as NextRequest)
    expect(res2.status).toBe(401)
  })
})

/* ------------------------------------------------------------------ */
/* Check-in                                                            */
/* ------------------------------------------------------------------ */

describe('check-in API', () => {
  let authToken: string

  beforeEach(async () => {
    await runMigrations()
    await signup('aria@example.com', 'password123', 'Aria', 25)
    await signin('aria@example.com', 'password123')
    authToken = mockSessionCookie!
  })

  it('returns empty when no check-in exists for today', async () => {
    const { GET } = await import('@/app/api/checkin/route')
    const res = await GET()
    expect(res.status).toBe(200)
    const body = await res.json()
    expect(body.success).toBe(true)
    expect(body.data.checkIn).toBeNull()
  })

  it('creates a check-in for today', async () => {
    const { POST } = await import('@/app/api/checkin/route')
    const req = new NextRequest('http://localhost/api/checkin', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: `ascension_session=${authToken}`,
      },
      body: JSON.stringify({
        sleep_duration_minutes: 480,
        sleep_quality: 4,
        energy_level: 5,
        fatigue_level: 3,
        soreness_level: 2,
        current_pain: '',
        changed_limitations: [],
        available_time_minutes: 60,
        previous_session_feedback: 'none',
      }),
    })
    const res = await POST(req as unknown as NextRequest)
    const body = await res.json()
    expect(res.status).toBe(200)
    expect(body.data.checkIn.sleep_duration_minutes).toBe(480)
    expect(body.data.checkIn.sleep_quality).toBe(4)
    // Verify DB persistence
    const db = getDb()
    const count = db.prepare('SELECT COUNT(*) AS c FROM daily_checkins').get() as { c: number }
    expect(count.c).toBe(1)
  })

  it('rejects missing required number fields', async () => {
    const { POST } = await import('@/app/api/checkin/route')
    const req = new NextRequest('http://localhost/api/checkin', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: `ascension_session=${authToken}`,
      },
      body: JSON.stringify({ sleep_duration_minutes: 'not-a-number' }),
    })
    const res = await POST(req as unknown as NextRequest)
    expect(res.status).toBe(400)
  })

  it('rejects unauthenticated requests', async () => {
    mockSessionCookie = ''
    const { POST } = await import('@/app/api/checkin/route')
    const req = new NextRequest('http://localhost/api/checkin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sleep_duration_minutes: 480 }),
    })
    const res = await POST(req as unknown as NextRequest)
    expect(res.status).toBe(401)
  })

  it('updates existing check-in for same date (idempotent)', async () => {
    const { POST } = await import('@/app/api/checkin/route')
    const post = (body: Record<string, unknown>) => {
      const req = new NextRequest('http://localhost/api/checkin', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: `ascension_session=${authToken}`,
        },
        body: JSON.stringify(body),
      })
      return POST(req as unknown as NextRequest)
    }

    await post({ sleep_duration_minutes: 480, sleep_quality: 4, energy_level: 5, fatigue_level: 3, soreness_level: 2, current_pain: '', changed_limitations: [], available_time_minutes: 60, previous_session_feedback: 'none' })
    const res = await post({ sleep_duration_minutes: 420, sleep_quality: 5, energy_level: 5, fatigue_level: 2, soreness_level: 1, current_pain: '', changed_limitations: [], available_time_minutes: 30, previous_session_feedback: 'none' })
    expect(res.status).toBe(200)
    const body = await res.json()
    expect(body.data.checkIn.sleep_duration_minutes).toBe(420)
    const db = getDb()
    const count = db.prepare('SELECT COUNT(*) AS c FROM daily_checkins').get() as { c: number }
    expect(count.c).toBe(1)
  })
})

/* ------------------------------------------------------------------ */
/* Assessment                                                          */
/* ------------------------------------------------------------------ */

describe('assessment API', () => {
  let authToken: string

  beforeEach(async () => {
    await runMigrations()
    await signup('aria@example.com', 'password123', 'Aria', 25)
    await signin('aria@example.com', 'password123')
    authToken = mockSessionCookie!
  })

  it('returns the profile created during signup', async () => {
    const { GET } = await import('@/app/api/assessment/route')
    const res = await GET()
    expect(res.status).toBe(200)
    const body = await res.json()
    expect(body.success).toBe(true)
    expect(body.data.profile).not.toBeNull()
    expect(body.data.profile.hunter_name).toBe('Aria')
  })

  it('creates an assessment profile', async () => {
    const { POST } = await import('@/app/api/assessment/route')
    const req = new NextRequest('http://localhost/api/assessment', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: `ascension_session=${authToken}`,
      },
      body: JSON.stringify({
        step: 1,
        data: { hunter_name: 'Aria', age: 25, sex: 'female' },
      }),
    })
    const res = await POST(req as unknown as NextRequest)
    expect(res.status).toBe(200)
    const body = await res.json()
    expect(body.success).toBe(true)
    expect(body.data.profile.hunter_name).toBe('Aria')
    expect(body.data.profile.age).toBe(25)
    // DB persistence
    const db = getDb()
    const count = db.prepare('SELECT COUNT(*) AS c FROM hunter_profiles').get() as { c: number }
    expect(count.c).toBe(1)
  })

  it('rejects invalid assessment data', async () => {
    const { POST } = await import('@/app/api/assessment/route')
    const req = new NextRequest('http://localhost/api/assessment', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: `ascension_session=${authToken}`,
      },
      body: JSON.stringify({ step: 0, data: {} }),
    })
    const res = await POST(req as unknown as NextRequest)
    expect(res.status).toBe(400)
  })

  it('rejects unauthenticated requests', async () => {
    mockSessionCookie = ''
    const { GET } = await import('@/app/api/assessment/route')
    const res = await GET()
    expect(res.status).toBe(401)
  })
})

/* ------------------------------------------------------------------ */
/* Quests                                                              */
/* ------------------------------------------------------------------ */

describe('quests API', () => {
  let authToken: string

  beforeEach(async () => {
    await runMigrations()
    await signup('aria@example.com', 'password123', 'Aria', 25)
    await signin('aria@example.com', 'password123')
    authToken = mockSessionCookie!
  })

  it('returns empty quest list when none exist', async () => {
    const { GET } = await import('@/app/api/quests/route')
    const req = new NextRequest('http://localhost/api/quests', {
      headers: { Cookie: `ascension_session=${authToken}` },
    })
    const res = await GET(req as unknown as NextRequest)
    expect(res.status).toBe(200)
    const body = await res.json()
    expect(Array.isArray(body.data?.quests ?? body.quests)).toBe(true)
    expect((body.data?.quests ?? body.quests).length).toBe(0)
  })

  it('generates quests for today', async () => {
    const { POST } = await import('@/app/api/quests/route')
    const req = new NextRequest('http://localhost/api/quests', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: `ascension_session=${authToken}`,
      },
      body: JSON.stringify({ regenerate: false }),
    })
    const res = await POST(req as unknown as NextRequest)
    expect(res.status).toBe(200)
    const body = await res.json()
    expect(body.success).toBe(true)
    expect(body.data.quest).toBeDefined()
  })

  it('rejects unauthenticated requests', async () => {
    mockSessionCookie = ''
    const { GET } = await import('@/app/api/quests/route')
    const req = new NextRequest('http://localhost/api/quests')
    const res = await GET(req as unknown as NextRequest)
    expect(res.status).toBe(401)
  })
})

/* ------------------------------------------------------------------ */
/* Progress                                                            */
/* ------------------------------------------------------------------ */

describe('progress API', () => {
  let authToken: string

  beforeEach(async () => {
    await runMigrations()
    await signup('aria@example.com', 'password123', 'Aria', 25)
    await signin('aria@example.com', 'password123')
    authToken = mockSessionCookie!
  })

  it('returns empty progress history', async () => {
    const { GET } = await import('@/app/api/progress/route')
    const req = new NextRequest('http://localhost/api/progress?range=30', {
      headers: { Cookie: `ascension_session=${authToken}` },
    })
    const res = await GET(req as unknown as NextRequest)
    expect(res.status).toBe(200)
    const body = await res.json()
    expect(body.success).toBe(true)
    expect(body.data.progress).toMatchObject({ level: 1 })
  })

  it('rejects unauthenticated requests', async () => {
    mockSessionCookie = ''
    const { GET } = await import('@/app/api/progress/route')
    const req = new NextRequest('http://localhost/api/progress')
    const res = await GET(req as unknown as NextRequest)
    expect(res.status).toBe(401)
  })
})

/* ------------------------------------------------------------------ */
/* Profile                                                             */
/* ------------------------------------------------------------------ */

describe('profile API', () => {
  beforeEach(async () => {
    await runMigrations()
    await signup('aria@example.com', 'password123', 'Aria', 25)
    await signin('aria@example.com', 'password123')
  })

  it('returns the profile created during signup', async () => {
    const { GET } = await import('@/app/api/profile/route')
    const res = await GET()
    expect(res.status).toBe(200)
    const body = await res.json()
    expect(body.success).toBe(true)
    expect(body.data.profile).not.toBeNull()
    expect(body.data.profile.hunter_name).toBe('Aria')
  })

  it('rejects unauthenticated requests', async () => {
    mockSessionCookie = ''
    const { GET } = await import('@/app/api/profile/route')
    const res = await GET()
    expect(res.status).toBe(401)
  })
})

/* ------------------------------------------------------------------ */
/* Session logs                                                        */
/* ------------------------------------------------------------------ */

describe('session logs API', () => {
  beforeEach(async () => {
    await runMigrations()
    await signup('aria@example.com', 'password123', 'Aria', 25)
    await signin('aria@example.com', 'password123')
  })

  it('returns empty session log list', async () => {
    const { GET } = await import('@/app/api/session-logs/route')
    const res = await GET()
    expect(res.status).toBe(200)
    const body = await res.json()
    expect(Array.isArray(body.data?.logs ?? body.logs)).toBe(true)
  })

  it('rejects unauthenticated requests', async () => {
    mockSessionCookie = ''
    const { GET } = await import('@/app/api/session-logs/route')
    const res = await GET()
    expect(res.status).toBe(401)
  })
})

/* ------------------------------------------------------------------ */
/* Auth recovery & reset-password                                      */
/* ------------------------------------------------------------------ */

describe('auth recovery API', () => {
  beforeEach(async () => {
    await runMigrations()
  })

  it('creates a recovery token for existing user', async () => {
    await signup('aria@example.com', 'password123', 'Aria', 25)
    const { POST } = await import('@/app/api/auth/recovery/route')
    const req = new NextRequest('http://localhost/api/auth/recovery', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'aria@example.com' }),
    })
    const res = await POST(req as unknown as NextRequest)
    expect(res.status).toBe(200)
    const body = await res.json()
    expect(body.success).toBe(true)
    expect(body.data.resetToken).toBeTruthy()
    // Verify DB persistence
    const db = getDb()
    const userRow = db.prepare('SELECT id FROM users WHERE email = ?').get('aria@example.com') as { id: string } | undefined
    expect(userRow).toBeDefined()
    const count = db.prepare("SELECT COUNT(*) AS c FROM password_reset_tokens WHERE user_id = ?").get(userRow!.id) as { c: number }
    expect(count.c).toBe(1)
  })

  it('returns 200 for unknown email on recovery (does not reveal email existence)', async () => {
    const { POST } = await import('@/app/api/auth/recovery/route')
    const req = new NextRequest('http://localhost/api/auth/recovery', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'nobody@example.com' }),
    })
    const res = await POST(req as unknown as NextRequest)
    expect(res.status).toBe(200)
  })

  it('rejects invalid email on recovery', async () => {
    const { POST } = await import('@/app/api/auth/recovery/route')
    const req = new NextRequest('http://localhost/api/auth/recovery', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'not-an-email' }),
    })
    const res = await POST(req as unknown as NextRequest)
    expect(res.status).toBe(400)
  })
})

describe('reset-password API', () => {
  beforeEach(async () => {
    await runMigrations()
    await signup('aria@example.com', 'password123', 'Aria', 25)
  })

  it('resets password with valid token', async () => {
    const { POST: recoveryPost } = await import('@/app/api/auth/recovery/route')
    const recoveryReq = new NextRequest('http://localhost/api/auth/recovery', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'aria@example.com' }),
    })
    const recoveryRes = await recoveryPost(recoveryReq as unknown as NextRequest)
    const { data: { resetToken } } = await recoveryRes.json()

    const { POST } = await import('@/app/api/auth/reset-password/route')
    const req = new NextRequest('http://localhost/api/auth/reset-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: resetToken, password: 'newpassword456' }),
    })
    const res = await POST(req as unknown as NextRequest)
    expect(res.status).toBe(200)

    // Verify new password works
    const signinRes = await signin('aria@example.com', 'newpassword456')
    expect(signinRes.status).toBe(200)
  })

  it('rejects invalid token', async () => {
    const { POST } = await import('@/app/api/auth/reset-password/route')
    const req = new NextRequest('http://localhost/api/auth/reset-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: 'invalid-token', password: 'newpassword456' }),
    })
    const res = await POST(req as unknown as NextRequest)
    expect(res.status).toBe(400)
  })
})

/* ------------------------------------------------------------------ */
/* User isolation                                                      */
/* ------------------------------------------------------------------ */

describe('user isolation', () => {
  it('user A cannot access user B check-ins', async () => {
    await runMigrations()
    await signup('aria@example.com', 'password123', 'Aria', 25)
    await signin('aria@example.com', 'password123')
    const tokenA = mockSessionCookie!

    await signup('beta@example.com', 'password123', 'Beta', 30)
    await signin('beta@example.com', 'password123')
    const tokenB = mockSessionCookie!

    // User B creates a check-in
    const { POST } = await import('@/app/api/checkin/route')
    const post = (token: string, body: Record<string, unknown>) => {
      const req = new NextRequest('http://localhost/api/checkin', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: `ascension_session=${token}`,
        },
        body: JSON.stringify(body),
      })
      return POST(req as unknown as NextRequest)
    }
    await post(tokenB, { sleep_duration_minutes: 420, sleep_quality: 5, energy_level: 7, fatigue_level: 2, soreness_level: 1, current_pain: '', changed_limitations: [], available_time_minutes: 30 })

    // User A fetches check-ins — should see none
    mockSessionCookie = tokenA
    const { GET } = await import('@/app/api/checkin/route')
    const res = await GET()
    const body = await res.json()
    expect(body.data.checkIn).toBeNull()
  })
})
