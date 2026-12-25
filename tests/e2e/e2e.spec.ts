import { test, expect, type Page } from '@playwright/test'
import { join } from 'node:path'
import Database from 'better-sqlite3'
import { hash } from 'bcryptjs'
import { createHash, randomBytes } from 'node:crypto'

// E2E tests run against a dedicated SQLite database so user/personal data in
// data/ascension.db is never touched by test runs. Mirrors playwright.config.ts.
const E2E_DB_PATH = join(process.cwd(), 'data', 'ascension-e2e.db')
const BASE_URL = 'http://127.0.0.1:3000'

const createdUsers: string[] = []

function openDb() {
  const db = new Database(E2E_DB_PATH)
  db.pragma('busy_timeout = 10000')
  db.pragma('foreign_keys = ON')
  return db
}

interface AssessmentStatus {
  data: { completedSteps: number[] }
}

/**
 * Seed a hunter account directly in the E2E database (bypasses auth rate
 * limits) and return its credentials. Keeps ids for cleanup.
 */
async function seedUser(
  page: Page,
  overrides: { email?: string; password?: string; hunterName?: string } = {},
) {
  // Warm up the dev server so its first request runs migrations on the E2E DB.
  await page.request.get('/')
  const db = openDb()
  try {
    const id = randomBytes(16).toString('hex')
    const email = overrides.email ?? `e2e-${Date.now()}-${Math.random().toString(36).slice(2)}@example.test`
    const password = overrides.password ?? 'SecurePass123'
    const hunterName = overrides.hunterName ?? `E2E Hunter ${id.slice(0, 6)}`
    const passwordHash = await hash(password, 12)
    db.prepare("INSERT INTO users (id, email, password_hash, hunter_name, role, email_verified) VALUES (?, ?, ?, ?, 'user', 1)").run(
      id,
      email,
      passwordHash,
      hunterName,
    )
    db.prepare(
      "INSERT INTO hunter_profiles (id, hunter_name, age, timezone, preferred_units, fitness_level, training_experience, current_activity) VALUES (?, ?, 18, 'UTC', 'metric', 'beginner', 'none', 'sedentary')",
    ).run(id, hunterName)
    createdUsers.push(id)
    return { id, email, password, hunterName }
  } finally {
    db.close()
  }
}

async function createSessionToken(userId: string): Promise<string> {
  const db = openDb()
  try {
    const token = randomBytes(32).toString('hex')
    const tokenHash = createHash('sha256').update(token).digest('hex')
    const id = randomBytes(16).toString('hex')
    const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString()
    db.prepare('INSERT INTO sessions (id, user_id, token_hash, expires_at) VALUES (?, ?, ?, ?)').run(
      id,
      userId,
      tokenHash,
      expiresAt,
    )
    return token
  } finally {
    db.close()
  }
}

async function authenticatePage(page: Page, user: { id: string }) {
  const token = await createSessionToken(user.id)
  await page.context().addCookies([
    { name: 'ascension_session', value: token, url: BASE_URL, path: '/', httpOnly: true, sameSite: 'Lax' },
  ])
}

test.afterEach(async () => {
  if (createdUsers.length === 0) return
  const db = openDb()
  try {
    const tx = db.transaction(() => {
      for (const id of createdUsers) {
        db.prepare('DELETE FROM xp_ledger WHERE hunter_id = ?').run(id)
        db.prepare('DELETE FROM session_logs WHERE hunter_id = ?').run(id)
        db.prepare('DELETE FROM quests WHERE hunter_id = ?').run(id)
        db.prepare('DELETE FROM daily_checkins WHERE hunter_id = ?').run(id)
        db.prepare('DELETE FROM sessions WHERE user_id = ?').run(id)
        db.prepare('DELETE FROM hunter_profiles WHERE id = ?').run(id)
        db.prepare('DELETE FROM users WHERE id = ?').run(id)
      }
      createdUsers.length = 0
    })
    tx()
  } finally {
    db.close()
  }
})

/** Locate a form field by its visible label text (labels are not linked via htmlFor). */
function field(page: Page, label: string) {
  return page.locator(
    `xpath=//label[normalize-space(.)="${label}"]/following-sibling::div[1]//*[self::input or self::select or self::textarea]`,
  )
}

async function pickRadio(page: Page, name: string) {
  await page.getByRole('radio', { name }).check()
}

/** Submit the current step's form (step forms have no submit button). */
async function submitCurrentStep(page: Page) {
  await page.locator('form').first().evaluate((form: HTMLFormElement) => form.requestSubmit())
}

async function goToNextStep(page: Page, step: number) {
  await page.getByRole('button', { name: 'Next' }).click()
  await expect(page.getByText(`Step ${step} of 11`)).toBeVisible()
}

async function completedSteps(page: Page): Promise<number[]> {
  const res = await page.request.get('/api/assessment')
  const json = (await res.json()) as AssessmentStatus
  return json.data.completedSteps
}

test.describe('Phase 4 TASK 4 — Playwright E2E', () => {
  test.describe.configure({ mode: 'serial' })

  test('authentication workflow: register, duplicate email, sign in, persistence, sign out, protected routes', async ({
    page,
  }) => {
    const email = `e2e-auth-${Date.now()}@example.test`
    const password = 'SecurePass123'

    // Registration
    await page.goto('/auth/signup')
    await expect(page.getByRole('heading', { name: 'Create Account' })).toBeVisible()
    await page.getByLabel('Hunter name').fill('Aria')
    await page.getByLabel('Age').fill('25')
    await page.getByLabel('Email').fill(email)
    await page.getByLabel('Password').fill(password)
    await page.getByRole('button', { name: 'Create Account' }).click()
    await expect(page).toHaveURL(/\/dashboard/)
    await expect(page.getByText(/Welcome back, Aria/)).toBeVisible()

    // Duplicate email rejection
    await page.goto('/auth/signup')
    await page.getByLabel('Hunter name').fill('Aria')
    await page.getByLabel('Age').fill('25')
    await page.getByLabel('Email').fill(email)
    await page.getByLabel('Password').fill(password)
    await page.getByRole('button', { name: 'Create Account' }).click()
    await expect(page.getByText(/already exists/i)).toBeVisible()
    await expect(page).toHaveURL(/\/auth\/signup/)

    // Sign in
    await page.goto('/auth/signin')
    await expect(page.getByRole('heading', { name: 'Sign In' })).toBeVisible()
    await page.getByLabel('Email').fill(email)
    await page.getByRole('textbox', { name: 'Password' }).fill(password)
    await page.getByRole('button', { name: 'Sign In' }).click()
    await expect(page).toHaveURL(/\/dashboard/)
    await expect(page.getByText(/Welcome back, Aria/)).toBeVisible()

    // Invalid password rejection
    await page.goto('/auth/signin')
    await page.getByLabel('Email').fill(email)
    await page.getByRole('textbox', { name: 'Password' }).fill('WrongPassword123')
    await page.getByRole('button', { name: 'Sign In' }).click()
    console.log('DEBUG URL after wrong-password click:', page.url())
    console.log('DEBUG HAS ALERT ROLE:', (await page.content()).includes('role="alert"'))
    console.log('DEBUG HAS ERROR TEXT:', (await page.content()).includes('email or password is incorrect'))
    await page.screenshot({ path: 'tmp_wrong_pw.png', fullPage: true })
    await expect(page.getByRole('alert', { name: /email or password is incorrect/ })).toContainText('email or password is incorrect')
    await expect(page).toHaveURL(/\/auth\/signin/)

    // Session persistence across reload
    await page.reload()
    await expect(page).toHaveURL(/\/dashboard/)
    await expect(page.getByText(/Welcome back, Aria/)).toBeVisible()

    // Sign out
    await page.getByRole('button', { name: 'Sign Out' }).click()
    await expect(page.getByRole('heading', { name: 'SYSTEM: ASCENSION' })).toBeVisible()
    await expect(page).toHaveURL('/')

    // Protected route redirects unauthenticated users to sign in
    await page.goto('/dashboard')
    await expect(page).toHaveURL(/\/auth\/signin/)
  })

  test('assessment workflow: validation, all 11 steps, back/forward, resume, completion', async ({
    page,
  }) => {
    const user = await seedUser(page)
    await authenticatePage(page, user)

    await page.goto('/assessment')
    await expect(page.getByRole('heading', { name: 'Hunter Assessment' })).toBeVisible()

    // Input validation: age below 18 is rejected when the step is submitted
    await field(page, 'Hunter name').fill('Aria')
    await field(page, 'Age').fill('17')
    await page.locator('select').first().selectOption('UTC')
    await pickRadio(page, 'Metric')
    await submitCurrentStep(page)
    await expect(page.getByText('Must be 18 or older')).toBeVisible()
    await expect(page.getByText('Step 1 of 11')).toBeVisible()

    await field(page, 'Age').fill('25')
    await submitCurrentStep(page)
    await expect(page.getByText('Must be 18 or older')).not.toBeVisible()

    // Step 1: personal info — saved to the server
    await goToNextStep(page, 2)
    expect(await completedSteps(page)).toContain(1)

    // Step 2: measurements
    await field(page, 'Height (cm)').fill('175')
    await field(page, 'Weight (kg)').fill('70')
    await submitCurrentStep(page)
    await goToNextStep(page, 3)

    // Step 3: fitness background
    await pickRadio(page, 'Beginner')
    await pickRadio(page, 'None')
    await pickRadio(page, 'Sedentary (desk job, little movement)')
    await submitCurrentStep(page)
    await goToNextStep(page, 4)

    // Step 4: strengths & variants
    await page.getByRole('button', { name: 'push' }).click()
    await page.locator('select').first().selectOption('intermediate')
    await submitCurrentStep(page)

    // Backward navigation, then forward again
    await page.getByRole('button', { name: 'Back' }).click()
    await expect(page.getByText('Step 3 of 11')).toBeVisible()
    await goToNextStep(page, 4)

    // Step 5: equipment & location
    await page.getByRole('button', { name: 'Dumbbells' }).click()
    await field(page, 'Disliked exercises').fill('burpees')
    await submitCurrentStep(page)
    await goToNextStep(page, 6)

    // Step 6: time & schedule
    await field(page, 'Total daily time available (minutes)').fill('120')
    await field(page, 'Workout time budget (minutes)').fill('45')
    await page.getByRole('button', { name: 'Mon' }).click()
    await page.locator('select').first().selectOption('flexible')
    await submitCurrentStep(page)
    await goToNextStep(page, 7)

    // Step 7: sleep patterns
    await page.locator('input[type="time"]').first().fill('23:00')
    await page.locator('input[type="time"]').nth(1).fill('07:00')
    await pickRadio(page, 'Good')
    await submitCurrentStep(page)
    await goToNextStep(page, 8)

    // Step 8: fitness goals
    await page.getByRole('button', { name: '+ Add goal' }).click()
    await page.getByPlaceholder('Goal ID').fill('g1')
    await page.getByPlaceholder('Description').fill('Build baseline strength')
    await page.locator('input[type="number"]').first().fill('5')
    await page.locator('select').first().selectOption('strength')
    await page.locator('select').nth(1).selectOption('3 months')
    await submitCurrentStep(page)
    await goToNextStep(page, 9)

    // Step 9: diet & allergies
    await page.getByRole('button', { name: 'vegetarian' }).click()
    await page.getByRole('button', { name: 'peanuts' }).click()
    await submitCurrentStep(page)
    await goToNextStep(page, 10)

    // Step 10: injuries & limits
    await page.getByRole('button', { name: 'running' }).click()
    await field(page, 'Movements to avoid').fill('heavy overhead pressing')
    await submitCurrentStep(page)
    await goToNextStep(page, 11)
    await expect(page.getByRole('button', { name: 'Finish' })).toBeVisible()

    // Resume after reload: the server sends us back to the incomplete final step
    await page.reload()
    await expect(page.getByText('Step 11 of 11')).toBeVisible()

    // Step 11: personal development, then complete the assessment
    await page.getByRole('button', { name: '+ Add goal' }).click()
    await page.getByPlaceholder('Goal ID').fill('dev-1')
    await page.getByPlaceholder('Description').fill('Read nightly')
    await page.locator('input[type="number"]').first().fill('5')
    await page.locator('select').first().selectOption('study')
    await submitCurrentStep(page)
    await page.getByRole('button', { name: 'Finish' }).click()
    await expect(page).toHaveURL(/\/dashboard/)
    await expect(page.getByText(/Welcome back, Aria/)).toBeVisible()

    // Profile persisted: every step was saved to the server
    expect(await completedSteps(page)).toContain(11)
  })

  test('daily check-in workflow: valid save, invalid rejection, persistence', async ({ page }) => {
    const user = await seedUser(page)
    await authenticatePage(page, user)

    await page.goto('/dashboard')
    await expect(page.getByRole('heading', { name: 'Hunter Dashboard' })).toBeVisible()

    const dialogs: string[] = []
    page.on('dialog', (dialog) => {
      // dialog.message is a property in some Playwright versions, a method in others.
      const rawMessage = dialog.message
      const message = typeof rawMessage === 'function' ? rawMessage() : rawMessage
      dialogs.push(message)
      void dialog.dismiss().catch(() => {})
    })

    // Invalid info is rejected (available time must be positive)
    await field(page, 'Available training time (minutes)').fill('')
    await page.getByRole('button', { name: 'Save check-in' }).click()
    expect(dialogs.length).toBeGreaterThan(0)

    // Valid check-in saves and the dashboard updates
    await field(page, 'Sleep duration').fill('420')
    await field(page, 'Available training time (minutes)').fill('60')
    await page.getByRole('button', { name: 'Save check-in' }).click()
    await expect(page.getByRole('heading', { name: 'Check-in saved' })).toBeVisible()
    await expect(page.getByText(/Score: \d+\/100/)).toBeVisible()

    // Persistence across reload
    await page.reload()
    await expect(page.getByText(/Check-in recorded for/)).toBeVisible()
    await expect(page.getByText(/Score: \d+\/100/)).toBeVisible()
  })

  test('quest workflow: generate, accept, session lifecycle, complete, XP, duplicate prevention', async ({
    page,
  }) => {
    const user = await seedUser(page)
    await authenticatePage(page, user)

    await page.goto('/dashboard')
    await expect(page.getByText('No quest available yet')).toBeVisible()

    // Generate
    await page.getByRole('button', { name: 'Generate Daily Quest' }).click()
    await expect(page.getByText('Generated')).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Daily Quest' })).toBeVisible()

    const questsRes = await page.request.get('/api/quests')
    const questId = (await questsRes.json()).data.quests[0].id

    // Accept
    await page.getByRole('button', { name: 'Accept Quest' }).click()
    await expect(page.getByText('Accepted')).toBeVisible()

    // Start quest
    await page.getByRole('button', { name: 'Start Session' }).click()
    await expect(page.getByRole('heading', { name: 'Training Session' })).toBeVisible()

    // Session lifecycle: start, pause, resume, finish
    await page.getByRole('button', { name: 'Start session' }).click()
    await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible()
    await page.getByRole('button', { name: 'Pause' }).click()
    await expect(page.getByRole('button', { name: 'Resume' })).toBeVisible()
    await page.getByRole('button', { name: 'Resume' }).click()
    await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible()
    await page.getByRole('button', { name: 'Finish session' }).click()
    await expect(page.getByText(/Session completed in/)).toBeVisible()

    // Complete quest and verify XP reward
    await page.getByRole('button', { name: 'Complete' }).click()
    const xpText = await page.getByText(/\d+ XP awarded/).first().innerText()
    const xpAwarded = /\d+/.exec(xpText)?.[0]
    expect(xpAwarded).toBeTruthy()

    // Persistence across reload
    await page.reload()
    await expect(page.getByRole('heading', { name: 'Hunter Dashboard' })).toBeVisible()
    await expect(page.getByText('Completed')).toBeVisible()
    await expect(page.getByText(`${xpAwarded!} XP`)).toBeVisible()

    // Duplicate XP award for the same quest is prevented
    const duplicate = await page.request.post(`/api/quests/${questId}/action`, {
      data: { action: 'complete', outcome: 'completed' },
    })
    expect(duplicate.status()).toBe(409)

    // Invalid action is rejected
    const invalid = await page.request.post(`/api/quests/${questId}/action`, {
      data: { action: 'bogus' },
    })
    expect(invalid.status()).toBe(400)
  })

  test('dashboard and progress pages show real user data', async ({ page }) => {
    const user = await seedUser(page)
    await authenticatePage(page, user)

    await page.goto('/dashboard')
    await expect(page.getByRole('heading', { name: 'Hunter Dashboard' })).toBeVisible()
    await expect(page.getByText(/Welcome back,/)).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Hunter Rank' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Readiness' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Daily Quest' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Sign Out' })).toBeVisible()

    await page.getByRole('button', { name: 'Sign Out' }).click()
    await expect(page.getByRole('heading', { name: 'SYSTEM: ASCENSION' })).toBeVisible()
    await expect(page).toHaveURL('/')
  })

  test('progress page loads charts for a signed-in user', async ({ page }) => {
    const user = await seedUser(page)
    await authenticatePage(page, user)

    await page.goto('/progress')
    await expect(page.getByText('SYSTEM // PROGRESS')).toBeVisible()
    await expect(page.locator('svg').first()).toBeVisible()
  })

  test('security: protected routes, user isolation, invalid requests', async ({
    page,
    browser,
    request,
  }) => {
    // Unauthenticated users cannot access protected pages
    await page.goto('/dashboard')
    await expect(page).toHaveURL(/\/auth\/signin/)

    const checkin = await request.get('/api/checkin')
    expect(checkin.status()).toBe(401)

    // Invalid sign-in payload rejected
    const badSignin = await request.post('/api/auth/signin', {
      data: { email: 'not-an-email', password: 'x' },
    })
    expect(badSignin.status()).toBe(400)

    // Users cannot act on another user's quest
    const userA = await seedUser(page)
    const userB = await seedUser(page)
    await authenticatePage(page, userA)
    await page.goto('/dashboard')
    await page.getByRole('button', { name: 'Generate Daily Quest' }).click()
    await expect(page.getByText('Generated')).toBeVisible()
    const questsRes = await page.request.get('/api/quests')
    const questId = (await questsRes.json()).data.quests[0].id

    const contextB = await browser.newContext()
    try {
      const pageB = await contextB.newPage()
      await authenticatePage(pageB, userB)
      const resB = await pageB.request.post(`/api/quests/${questId}/action`, {
        data: { action: 'complete', outcome: 'completed' },
      })
      expect(resB.status()).toBe(404)
    } finally {
      await contextB.close()
    }
  })

  test('restart and persistence: user info, quests, XP and progress survive a reload', async ({
    page,
  }) => {
    const user = await seedUser(page)
    await authenticatePage(page, user)

    await page.goto('/dashboard')
    await field(page, 'Sleep duration').fill('420')
    await field(page, 'Available training time (minutes)').fill('60')
    await page.getByRole('button', { name: 'Save check-in' }).click()
    await expect(page.getByRole('heading', { name: 'Check-in saved' })).toBeVisible()

    await page.getByRole('button', { name: 'Generate Daily Quest' }).click()
    await expect(page.getByText('Generated')).toBeVisible()
    await page.getByRole('button', { name: 'Accept Quest' }).click()
    await expect(page.getByText('Accepted')).toBeVisible()
    await page.getByRole('button', { name: 'Start Session' }).click()
    await page.getByRole('button', { name: 'Start session' }).click()
    await page.getByRole('button', { name: 'Finish session' }).click()
    await expect(page.getByText(/Session completed in/)).toBeVisible()
    await page.getByRole('button', { name: 'Complete' }).click()
    const xpText = await page.getByText(/\d+ XP awarded/).first().innerText()
    const xpAwarded = /\d+/.exec(xpText)?.[0]
    expect(xpAwarded).toBeTruthy()

    // Simulate a server restart by reloading: all data lives in SQLite
    await page.reload()
    await expect(page.getByRole('heading', { name: 'Hunter Dashboard' })).toBeVisible()
    await expect(page.getByText(/Welcome back,/)).toBeVisible()
    await expect(page.getByText(/Check-in recorded for/)).toBeVisible()
    await expect(page.getByText('Completed')).toBeVisible()
    await expect(page.getByText(`${xpAwarded!} XP`)).toBeVisible()
  })
})
