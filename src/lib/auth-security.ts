import { NextRequest, NextResponse } from 'next/server'

const buckets = new Map<string, { count: number; resetAt: number }>()


export function checkRateLimit(request: NextRequest, action: string, limit = 5, windowMs = 60_000): boolean {
  const forwarded = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
  const ip = forwarded || request.headers.get('x-real-ip') || 'local'
  const key = `${action}:${ip}`
  const now = Date.now()
  const bucket = buckets.get(key)
  if (!bucket || bucket.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs })
    return true
  }
  if (bucket.count >= limit) return false
  bucket.count += 1
  return true
}

export function publicError(code: string, message: string, status: number, request?: NextRequest) {
  const correlationId = request?.headers.get('x-correlation-id') || crypto.randomUUID()
  return NextResponse.json(
    { error: { code, message, correlationId } },
    { status, headers: { 'x-correlation-id': correlationId } }
  )
}
