'use client'

import { z } from 'zod'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Dumbbell, Wand2 } from 'lucide-react'
import { cn } from '@/lib/utils'

const schema = z.object({
  self_reported_strength: z.record(z.string(), z.enum(['beginner', 'intermediate', 'advanced'])).optional().nullable(),
  comfortable_variants: z.array(z.string()).optional().nullable(),
})

export type Step4Data = z.infer<typeof schema>

interface Step4Props {
  data: Partial<Step4Data>
  onChange: (data: Partial<Step4Data>) => void
}

const movementTypes = ['push', 'pull', 'squat', 'hinge', 'lunge', 'carry', 'core', 'mobility']

export default function Step4({ data, onChange }: Step4Props) {
  const form = useForm<Step4Data>({
    resolver: zodResolver(schema),
    defaultValues: {
      self_reported_strength: data.self_reported_strength || {},
      comfortable_variants: data.comfortable_variants || [],
    },
  })

  const toggleVariant = (variant: string) => {
    const current = form.getValues('comfortable_variants') as string[]
    if (current.includes(variant)) {
      form.setValue('comfortable_variants', current.filter((v) => v !== variant))
    } else {
      form.setValue('comfortable_variants', [...current, variant])
    }
  }

  return (
    <form onSubmit={form.handleSubmit((values) => onChange(values))} className="space-y-6">
      <div className="flex items-center gap-3 text-sm text-muted-foreground">
        <Wand2 className="h-5 w-5" />
        <span>Rate your comfort with different movement patterns</span>
      </div>

      <div className="space-y-2">
        <label className="block text-sm font-medium text-foreground">Comfortable movements</label>
        <div className="grid gap-2 sm:grid-cols-4">
          {movementTypes.map((movement) => {
            const current = form.getValues('comfortable_variants') as string[]
            const isSelected = current.includes(movement)
            return (
              <button
                key={movement}
                type="button"
                onClick={() => toggleVariant(movement)}
                className={cn(
                  'px-3 py-2 rounded-lg text-sm font-medium transition-colors border',
                  isSelected
                    ? 'bg-primary text-primary-foreground border-primary'
                    : 'border-border text-foreground hover:bg-accent'
                )}
              >
                {movement}
              </button>
            )
          })}
        </div>
        <p className="text-xs text-muted-foreground">
          Select all movement patterns you feel comfortable performing.
        </p>
      </div>

      <div className="space-y-2">
        <label className="block text-sm font-medium text-foreground">Self-reported strength by area</label>
        <p className="text-xs text-muted-foreground mb-3">
          Optional: rate your strength in key areas (helps determine starting variants).
        </p>
        <div className="grid gap-2 sm:grid-cols-3">
          {['upper_body', 'lower_body', 'core'].map((area) => (
            <div key={area} className="flex items-center justify-between p-3 rounded-lg border border-border bg-background">
              <span className="text-sm text-muted-foreground">{area.replace('_', ' ')}</span>
              <select
                value={form.getValues('self_reported_strength')?.[area] || 'beginner'}
                onChange={(e) => {
                  const current = { ...(form.getValues('self_reported_strength') as Record<string, 'beginner' | 'intermediate' | 'advanced'>) }
                  current[area] = e.target.value as 'beginner' | 'intermediate' | 'advanced'
                  form.setValue('self_reported_strength', current)
                }}
                className="text-xs rounded border bg-background px-2 py-1 text-foreground"
              >
                <option value="beginner">Beginner</option>
                <option value="intermediate">Intermediate</option>
                <option value="advanced">Advanced</option>
              </select>
            </div>
          ))}
        </div>
      </div>

      <Dumbbell className="h-5 w-5 text-muted-foreground" />
    </form>
  )
}
