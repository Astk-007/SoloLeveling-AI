'use client'

import { z } from 'zod'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Moon, Sun } from 'lucide-react'
import { cn } from '@/lib/utils'

const schema = z.object({
  typical_sleep_time: z.string().optional().nullable(),
  typical_wake_time: z.string().optional().nullable(),
  sleep_quality: z.enum(['very_poor', 'poor', 'fair', 'good', 'excellent']).optional().nullable(),
})

export type Step7Data = z.infer<typeof schema>

interface Step7Props {
  data: Partial<Step7Data>
  onChange: (data: Partial<Step7Data>) => void
}

const qualityOptions = [
  { value: 'very_poor', label: 'Very poor' },
  { value: 'poor', label: 'Poor' },
  { value: 'fair', label: 'Fair' },
  { value: 'good', label: 'Good' },
  { value: 'excellent', label: 'Excellent' },
]

export default function Step7({ data, onChange }: Step7Props) {
  const form = useForm<Step7Data>({
    resolver: zodResolver(schema),
    defaultValues: {
      typical_sleep_time: data.typical_sleep_time || '',
      typical_wake_time: data.typical_wake_time || '',
      sleep_quality: data.sleep_quality || 'fair',
    },
  })

  return (
    <form onSubmit={form.handleSubmit((values) => onChange(values))} className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <Moon className="h-4 w-4 text-muted-foreground" />
            <label className="block text-sm font-medium text-foreground">Typical sleep time</label>
          </div>
          <input
            {...form.register('typical_sleep_time')}
            type="time"
            className="w-full pr-4 py-2.5 rounded-lg border bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
          />
        </div>
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <Sun className="h-4 w-4 text-muted-foreground" />
            <label className="block text-sm font-medium text-foreground">Typical wake time</label>
          </div>
          <input
            {...form.register('typical_wake_time')}
            type="time"
            className="w-full pr-4 py-2.5 rounded-lg border bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
          />
        </div>
      </div>

      <div className="space-y-2">
        <label className="block text-sm font-medium text-foreground">Typical sleep quality</label>
        <div className="grid gap-2 sm:grid-cols-3">
          {qualityOptions.map((opt) => (
            <label key={opt.value} className="cursor-pointer group block">
              <input
                type="radio"
                value={opt.value}
                checked={form.getValues('sleep_quality') === opt.value}
                onChange={(e) =>
                  form.setValue('sleep_quality', e.target.value as z.infer<typeof schema>['sleep_quality'])
                }
                className="form-radio peer"
              />
              <div className={cn(
                'p-3 rounded-lg border transition-colors text-center',
                form.getValues('sleep_quality') === opt.value
                  ? 'bg-primary text-primary-foreground border-primary'
                  : 'border-border text-foreground group-hover:bg-accent/50'
              )}>
                <span className="text-xs font-medium">{opt.label}</span>
              </div>
            </label>
          ))}
        </div>
      </div>

      <p className="text-xs text-muted-foreground">
        Sleep patterns help determine readiness scores and optimal training times.
      </p>
    </form>
  )
}
