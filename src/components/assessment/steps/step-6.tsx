'use client'

import { z } from 'zod'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Clock, Sun } from 'lucide-react'
import { cn } from '@/lib/utils'

const schema = z.object({
  total_daily_time_minutes: z.number().int().positive().optional().nullable(),
  workout_time_budget_minutes: z.number().int().positive().optional().nullable(),
  preferred_training_days: z.array(z.number().int().min(0).max(6)).optional().nullable(),
  rest_day_preferences: z.enum(['fixed_days', 'flexible', 'active_recovery', 'complete_rest']).optional().nullable(),
})

export type Step6Data = z.infer<typeof schema>

interface Step6Props {
  data: Partial<Step6Data>
  onChange: (data: Partial<Step6Data>) => void
}

const days = [
  { value: 0, label: 'Sun', icon: Sun },
  { value: 1, label: 'Mon' },
  { value: 2, label: 'Tue' },
  { value: 3, label: 'Wed' },
  { value: 4, label: 'Thu' },
  { value: 5, label: 'Fri' },
  { value: 6, label: 'Sat' },
]

export default function Step6({ data, onChange }: Step6Props) {
  const form = useForm<Step6Data>({
    resolver: zodResolver(schema),
    defaultValues: {
      total_daily_time_minutes: data.total_daily_time_minutes || undefined,
      workout_time_budget_minutes: data.workout_time_budget_minutes || undefined,
      preferred_training_days: data.preferred_training_days || [],
      rest_day_preferences: data.rest_day_preferences || 'flexible',
    },
  })

  const toggleDay = (day: number) => {
    const current = (form.getValues('preferred_training_days') as number[]) || []
    if (current.includes(day)) {
      form.setValue('preferred_training_days', current.filter((d) => d !== day))
    } else {
      form.setValue('preferred_training_days', [...current, day])
    }
  }

  return (
    <form onSubmit={form.handleSubmit((values) => onChange(values))} className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <label className="block text-sm font-medium text-foreground">Total daily time available (minutes)</label>
          <div className="relative">
            <Clock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <input
              {...form.register('total_daily_time_minutes')}
              type="number"
              min={1}
              placeholder="e.g. 120"
              className="w-full pl-10 pr-4 py-2.5 rounded-lg border bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>
          <p className="text-xs text-muted-foreground">Total time you can dedicate to wellness daily</p>
        </div>
        <div className="space-y-2">
          <label className="block text-sm font-medium text-foreground">Workout time budget (minutes)</label>
          <div className="relative">
            <Clock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <input
              {...form.register('workout_time_budget_minutes')}
              type="number"
              min={1}
              placeholder="e.g. 45"
              className="w-full pl-10 pr-4 py-2.5 rounded-lg border bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>
          <p className="text-xs text-muted-foreground">Typical time per workout session</p>
        </div>
      </div>

      <div className="space-y-2">
        <label className="block text-sm font-medium text-foreground">Preferred training days</label>
        <div className="grid gap-2">
          {days.map((day) => {
            const current = (form.getValues('preferred_training_days') as number[]) || []
            const isSelected = current.includes(day.value)
            return (
              <button
                key={day.value}
                type="button"
                onClick={() => toggleDay(day.value)}
                className={cn(
                  'aspect-square rounded-lg text-sm font-medium transition-colors border flex items-center justify-center',
                  isSelected
                    ? 'bg-primary text-primary-foreground border-primary'
                    : 'border-border text-foreground hover:bg-accent'
                )}
              >
                {day.label}
              </button>
            )
          })}
        </div>
      </div>

      <div className="space-y-2">
        <label className="block text-sm font-medium text-foreground">Rest day preference</label>
        <select
          {...form.register('rest_day_preferences')}
          className="w-full pr-4 py-2.5 rounded-lg border bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
        >
          <option value="fixed_days">Fixed rest days</option>
          <option value="flexible">Flexible</option>
          <option value="active_recovery">Active recovery</option>
          <option value="complete_rest">Complete rest</option>
        </select>
      </div>
    </form>
  )
}
