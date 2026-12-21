import { test, expect } from '@playwright/test'

test('homepage loads', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'SYSTEM: ASCENSION' })).toBeVisible()
})

test('core navigation and routes load', async ({ page }) => {
  await page.goto('/auth/signin')
  await expect(page.getByRole('heading', { name: 'Sign In' })).toBeVisible()
  await page.goto('/auth/signup')
  await expect(page.getByRole('heading', { name: 'Create Account' })).toBeVisible()
  await page.goto('/demo')
  await expect(page.getByRole('heading', { name: 'Preview the Ascension Loop' })).toBeVisible()
  await page.goto('/auth/reset-password')
  await expect(page.getByRole('heading', { name: 'Reset Password' })).toBeVisible()
})

test('dashboard is protected', async ({ page }) => {
  await page.goto('/dashboard')
  await expect(page).toHaveURL(/\/auth\/signin/)
})

test('public assets return successfully', async ({ request }) => {
  for (const path of ['/manifest.json', '/favicon.ico', '/apple-touch-icon.png']) {
    const response = await request.get(path)
    expect(response.status()).toBe(200)
  }
})
