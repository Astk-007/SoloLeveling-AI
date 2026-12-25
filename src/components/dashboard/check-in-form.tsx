'use client'

import { useState } from 'react'
import { useForm } from 'react-hook-form'
import type { UseFormProps, FieldValues } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useRouter } from 'next/navigation'
import { CheckIn, CheckInWithMeta } from '@/modules/readiness/types'
import { cn } from '@/lib/utils'

const formSchema = z.object({
  sleep_duration_minutes: z.coerce.number().int().nonnegative().optional(),
  sleep_quality: z.coerce.number().int().min(1).max(5).optional(),
  energy_level: z.coerce.number().int().min(1).max(5).optional(),
  fatigue_level: z.coerce.number().int().min(1).max(5).optional(),
  soreness_level: z.coerce.number().int().min(1).max(5).optional(),
  current_pain: z.string().optional(),
  changed_limitations: z.array(z.string()).optional(),
  available_time_minutes: z.coerce.number().int().positive().optional(),
  previous_session_feedback: z
    .enum(['easy', 'appropriate', 'too_difficult', 'none'])
    .optional(),
})

type ResolverOf<T extends FieldValues> = NonNullable<UseFormProps<T>['resolver']>

type CheckInFormValues = z.infer<typeof formSchema>

interface CheckInFormProps {
  existing: CheckInWithMeta | null
  onSaved: (checkIn: CheckIn, readiness: { overall: number }) => void
}

const feedbackOptions: { value: 'none' | 'easy' | 'appropriate' | 'too_difficult'; label: string }[] = [
  { value: 'none', label: 'None' },
  { value: 'easy', label: 'Easy' },
  { value: 'appropriate', label: 'Appropriate' },
  { value: 'too_difficult', label: 'Too difficult' },
]

function RatingField({
  label,
  hint,
  value,
  onChange,
}: {
  label: string
  hint: string
  value: number | undefined
  onChange: (value: number | undefined) => void
}) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <label className="text-sm font-medium text-foreground">{label}</label>
        <span className="text-xs text-muted-foreground">{hint}</span>
      </div>
      <div className="grid grid-cols-5 gap-2">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => onChange(n)}
            className={cn(
              'aspect-square rounded-lg border flex items-center justify-center text-sm font-medium transition-colors',
              value === n
                ? 'bg-primary text-primary-foreground border-primary'
                : 'border-border text-foreground hover:bg-accent'
            )}
          >
            {n}
          </button>
        ))}
      </div>
    </div>
  )
}

export default function CheckInForm({ existing, onSaved }: CheckInFormProps) {
  const router = useRouter()
  const [isSaving, setIsSaving] = useState(false)
  const [saved, setSaved] = useState<{ checkIn: CheckIn; readiness: { overall: number } } | null>(null)

  const form = useForm<CheckInFormValues>({
    resolver: zodResolver(formSchema) as unknown as ResolverOf<CheckInFormValues>,
    defaultValues: {
      sleep_duration_minutes: existing?.sleep_duration_minutes ?? undefined,
      sleep_quality: existing?.sleep_quality ?? undefined,
      energy_level: existing?.energy_level ?? undefined,
      fatigue_level: existing?.fatigue_level ?? undefined,
      soreness_level: existing?.soreness_level ?? undefined,
      current_pain: existing?.current_pain ?? '',
      changed_limitations: existing?.changed_limitations ?? [],
      available_time_minutes: existing?.available_time_minutes ?? undefined,
      previous_session_feedback: existing?.previous_session_feedback ?? undefined,
    },
  })

  const onSubmit = async (values: CheckInFormValues) => {
    setIsSaving(true)
    try {
      const res = await fetch('/api/checkin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(values),
      })
      const result = await res.json()
      if (!res.ok) throw new Error(result.error?.message || 'Failed to save check-in')
      setSaved(result.data)
      onSaved(result.data.checkIn, result.data.readiness)
      router.refresh()
    } catch (error) {
      alert(error instanceof Error ? error.message : 'Failed to save check-in')
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <section className="rounded-xl border border-border bg-card p-6 md:p-8">
      {saved ? (
        <>
          <div className="flex items-center gap-3 mb-4">
            <span className="rounded-lg bg-primary/10 p-3 text-primary">
              <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
            </span>
            <div>
              <h2 className="text-lg font-bold text-foreground">Check-in saved</h2>
              <p className="text-sm text-muted-foreground">
                Your check-in has been recorded and your readiness updated.
              </p>
            </div>
          </div>
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => {
                setSaved(null)
                form.reset({
                  sleep_duration_minutes: existing?.sleep_duration_minutes ?? undefined,
                  sleep_quality: existing?.sleep_quality ?? undefined,
                  energy_level: existing?.energy_level ?? undefined,
                  fatigue_level: existing?.fatigue_level ?? undefined,
                  soreness_level: existing?.soreness_level ?? undefined,
                  current_pain: existing?.current_pain ?? '',
                  changed_limitations: existing?.changed_limitations ?? [],
                  available_time_minutes: existing?.available_time_minutes ?? undefined,
                  previous_session_feedback: existing?.previous_session_feedback ?? undefined,
                })
              }}
              className="text-xs text-primary underline underline-offset-4 hover:text-primary/90"
            >
              Edit again
            </button>
          </div>
        </>
      ) : (
        <>
          <div className="flex items-center gap-3 mb-6">
            <span className="rounded-lg bg-primary/10 p-3 text-primary">
              <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </span>
            <div>
              <h2 className="text-lg font-bold text-foreground">
                {existing ? 'Update check-in' : 'Daily check-in'}
              </h2>
              <p className="text-sm text-muted-foreground">
                How are you feeling today? This shapes your recommended session and readiness score.
              </p>
            </div>
          </div>

          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-sm font-medium text-foreground">Sleep duration</label>
                  <span className="text-xs text-muted-foreground">Hours slept last night</span>
                </div>
                <input
                  {...form.register('sleep_duration_minutes')}
                  type="number"
                  min={0}
                  step={1}
                  placeholder="e.g. 7"
                  className="w-full pr-4 py-2.5 rounded-lg border bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>
              <RatingField
                label="Sleep quality"
                hint="1 = poor, 5 = great"
                value={form.getValues('sleep_quality')}
                onChange={(v) => form.setValue('sleep_quality', v)}
              />
              <RatingField
                label="Energy"
                hint="1 = drained, 5 = energetic"
                value={form.getValues('energy_level')}
                onChange={(v) => form.setValue('energy_level', v)}
              />
              <RatingField
                label="Fatigue"
                hint="1 = fresh, 5 = exhausted"
                value={form.getValues('fatigue_level')}
                onChange={(v) => form.setValue('fatigue_level', v)}
              />
              <RatingField
                label="Soreness"
                hint="1 = none, 5 = very sore"
                value={form.getValues('soreness_level')}
                onChange={(v) => form.setValue('soreness_level', v)}
              />
            </div>

            <div className="space-y-2">
              <label className="block text-sm font-medium text-foreground">Available training time (minutes)</label>
              <input
                {...form.register('available_time_minutes')}
                type="number"
                min={1}
                placeholder="e.g. 45"
                className="w-full pr-4 py-2.5 rounded-lg border bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
              />
              <p className="text-xs text-muted-foreground">
                How much time you have for training today.
              </p>
            </div>

            <div className="space-y-2">
              <label className="block text-sm font-medium text-foreground">Previous session feedback</label>
              <div className="grid gap-2 sm:grid-cols-4">
                {feedbackOptions.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => form.setValue('previous_session_feedback', opt.value)}
                    className={cn(
                      'px-3 py-2 rounded-lg border text-sm font-medium transition-colors',
                      form.getValues('previous_session_feedback') === opt.value
                        ? 'bg-primary text-primary-foreground border-primary'
                        : 'border-border text-foreground hover:bg-accent'
                    )}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <label className="block text-sm font-medium text-foreground">Current pain or discomfort</label>
              <textarea
                {...form.register('current_pain')}
                rows={2}
                placeholder="Describe any pain you are feeling right now"
                className="w-full pr-4 py-2.5 rounded-lg border bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </div>

            <div className="space-y-2">
              <label className="block text-sm font-medium text-foreground">New limitations or restrictions</label>
              <input
                {...form.register('changed_limitations')}
                type="text"
                placeholder="e.g. lower back tightness, avoid running"
                className="w-full pr-4 py-2.5 rounded-lg border bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                onChange={(e) => {
                  const val = e.target.value
                  const items = val.split(',').map((s) => s.trim()).filter(Boolean)
                  form.setValue('changed_limitations', items)
                }}
              />
              <p className="text-xs text-muted-foreground">
                Comma-separated list of any new limitations since your last check-in.
              </p>
            </div>

            <button
              type="submit"
              disabled={isSaving}
              className={cn(
                'inline-flex items-center gap-2 rounded-lg px-6 py-2.5 text-sm font-medium transition-colors disabled:opacity-60',
                isSaving ? 'bg-muted text-muted-foreground' : 'bg-primary text-primary-foreground hover:bg-primary/90'
              )}
            >
              {isSaving ? 'Saving...' : existing ? 'Update check-in' : 'Save check-in'}
            </button>
          </form>
        </>
      )}
    </section>
  )
}
