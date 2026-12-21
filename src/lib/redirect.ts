const ALLOWED_REDIRECTS = new Set([
  '/dashboard',
  '/demo',
  '/auth/reset-password',
])

export function safeRedirect(value: string | null, fallback = '/dashboard'): string {
  if (!value) return fallback
  if (!value.startsWith('/') || value.startsWith('//') || value.includes('\\')) return fallback
  if (value.includes('\u0000') || value.includes('\r') || value.includes('\n')) return fallback

  const path = value.split('?')[0]
  return ALLOWED_REDIRECTS.has(path) ? value : fallback
}
