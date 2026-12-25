'use client'

import { z } from 'zod'
import { useForm } from 'react-hook-form'
import type { UseFormProps, FieldValues } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Loader, Target, User } from 'lucide-react'

type ResolverOf<T extends FieldValues> = NonNullable<UseFormProps<T>['resolver']>

const schema = z.object({
  hunter_name: z.string().min(1, 'Hunter name is required').max(50),
  age: z.coerce.number().int().min(18, 'Must be 18 or older').max(120),
  timezone: z.string().min(1, 'Timezone is required'),
  preferred_units: z.enum(['metric', 'imperial']),
})

export type Step1Data = z.infer<typeof schema>

interface Step1Props {
  data: Partial<Step1Data>
  onChange: (data: Partial<Step1Data>) => void
}

export default function Step1({ data, onChange }: Step1Props) {
  const form = useForm<Step1Data>({
    resolver: zodResolver(schema) as unknown as ResolverOf<Step1Data>,
    defaultValues: {
      hunter_name: data.hunter_name || '',
      age: data.age || 18,
      timezone: data.timezone || 'UTC',
      preferred_units: data.preferred_units || 'metric',
    },
  })

  return (
    <form onSubmit={form.handleSubmit((values) => onChange(values))} className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <label className="block text-sm font-medium text-foreground">Hunter name</label>
          <div className="relative">
            <User className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <input
              {...form.register('hunter_name')}
              placeholder="e.g. Aria"
              className="w-full pl-10 pr-4 py-2.5 rounded-lg border bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
              aria-invalid={!!form.formState.errors.hunter_name}
            />
            {form.formState.errors.hunter_name && (
              <p className="mt-1 text-sm text-destructive">{form.formState.errors.hunter_name.message}</p>
            )}
          </div>
          <p className="text-xs text-muted-foreground">Your display name in the system</p>
        </div>
        <div className="space-y-2">
          <label className="block text-sm font-medium text-foreground">Age</label>
          <input
            {...form.register('age')}
            type="number"
            min={18}
            max={120}
            className="w-full pr-4 py-2.5 rounded-lg border bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
            aria-invalid={!!form.formState.errors.age}
          />
          {form.formState.errors.age && (
            <p className="mt-1 text-sm text-destructive">{form.formState.errors.age.message}</p>
          )}
        </div>
      </div>

      <div className="space-y-2">
        <label className="block text-sm font-medium text-foreground">Timezone</label>
        <select
          {...form.register('timezone')}
          className="w-full pr-4 py-2.5 rounded-lg border bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
        >
          <option value="UTC">UTC</option>
          <option value="America/New_York">Eastern (New York)</option>
          <option value="America/Chicago">Central (Chicago)</option>
          <option value="America/Denver">Mountain (Denver)</option>
          <option value="America/Los_Angeles">Pacific (Los Angeles)</option>
          <option value="Europe/London">London</option>
          <option value="Europe/Berlin">Berlin</option>
          <option value="Asia/Tokyo">Tokyo</option>
          <option value="Australia/Sydney">Sydney</option>
        </select>
        {form.formState.errors.timezone && (
          <p className="mt-1 text-sm text-destructive">{form.formState.errors.timezone.message}</p>
        )}
      </div>

      <div className="space-y-2">
        <label className="block text-sm font-medium text-foreground">Preferred units</label>
        <div className="grid gap-2 sm:grid-cols-2">
          <label className="cursor-pointer">
            <input
              type="radio"
              value="metric"
              checked={form.getValues('preferred_units') === 'metric'}
              onChange={(e) => form.setValue('preferred_units', e.target.value as 'metric' | 'imperial')}
              className="form-radio"
            />
            <div className="flex items-center gap-2">
              <Loader className="h-4 w-4" /> Metric
            </div>
          </label>
          <label className="cursor-pointer">
            <input
              type="radio"
              value="imperial"
              checked={form.getValues('preferred_units') === 'imperial'}
              onChange={(e) => form.setValue('preferred_units', e.target.value as 'metric' | 'imperial')}
              className="form-radio"
            />
            <div className="flex items-center gap-2">
              <Target className="h-4 w-4" /> Imperial
            </div>
          </label>
        </div>
      </div>
    </form>
  )
}
