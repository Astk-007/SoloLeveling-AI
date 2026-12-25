'use client'

import { z } from 'zod'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { AlertTriangle, ShieldAlert } from 'lucide-react'
import { cn } from '@/lib/utils'

const schema = z.object({
  injuries: z.array(z.object({
    area: z.string(),
    description: z.string(),
    severity: z.enum(['mild', 'moderate', 'severe']),
    professional_advice: z.string().optional(),
    date_onset: z.string().optional(),
  })).optional().nullable(),
  pain_notes: z.string().optional().nullable(),
  physical_limitations: z.array(z.string()).optional().nullable(),
  movements_to_avoid: z.array(z.string()).optional().nullable(),
  professional_restrictions: z.array(z.string()).optional().nullable(),
})

export type Step10Data = z.infer<typeof schema>

interface Step10Props {
  data: Partial<Step10Data>
  onChange: (data: Partial<Step10Data>) => void
}

const limitationOptions = ['running', 'jumping', 'overhead_press', 'squatting', 'deadlifting', 'twisting', 'kneeling', 'other']

export default function Step10({ data, onChange }: Step10Props) {
  const form = useForm<Step10Data>({
    resolver: zodResolver(schema),
    defaultValues: {
      injuries: data.injuries || [],
      pain_notes: data.pain_notes || '',
      physical_limitations: data.physical_limitations || [],
      movements_to_avoid: data.movements_to_avoid || [],
      professional_restrictions: data.professional_restrictions || [],
    },
  })

  const toggleArray = (field: keyof Step10Data, value: string) => {
    const current = (form.getValues(field) as string[]) || []
    if (current.includes(value)) {
      form.setValue(field, current.filter((v) => v !== value))
    } else {
      form.setValue(field, [...current, value])
    }
  }

  return (
    <form onSubmit={form.handleSubmit((values) => onChange(values))} className="space-y-6">
      <div className="flex items-center gap-3 text-sm text-muted-foreground">
        <AlertTriangle className="h-5 w-5" />
        <span>Injuries, limitations, and restrictions help keep you safe</span>
      </div>

      <div className="space-y-2">
        <label className="block text-sm font-medium text-foreground">Physical limitations</label>
        <div className="grid gap-2 sm:grid-cols-4">
          {limitationOptions.map((opt) => {
            const current = (form.getValues('physical_limitations') as string[]) || []
            const isSelected = current.includes(opt)
            return (
              <button
                key={opt}
                type="button"
                onClick={() => toggleArray('physical_limitations', opt)}
                className={cn(
                  'px-3 py-2 rounded-lg text-sm font-medium transition-colors border',
                  isSelected
                    ? 'bg-primary text-primary-foreground border-primary'
                    : 'border-border text-foreground hover:bg-accent'
                )}
              >
                {opt.replace('_', ' ')}
              </button>
            )
          })}
        </div>
      </div>

      <div className="space-y-2">
        <label className="block text-sm font-medium text-foreground">Movements to avoid</label>
        <input
          {...form.register('movements_to_avoid')}
          type="text"
          placeholder="e.g. heavy overhead pressing, deep squats"
          className="w-full pr-4 py-2.5 rounded-lg border bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
          onChange={(e) => {
            const val = e.target.value
            const items = val.split(',').map((s) => s.trim()).filter(Boolean)
            form.setValue('movements_to_avoid', items)
          }}
        />
      </div>

      <div className="space-y-2">
        <label className="block text-sm font-medium text-foreground">Pain notes</label>
        <textarea
          {...form.register('pain_notes')}
          rows={3}
          placeholder="Describe any current pain or discomfort"
          className="w-full pr-4 py-2.5 rounded-lg border bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
        />
      </div>

      <div className="space-y-2">
        <label className="block text-sm font-medium text-foreground">Professional restrictions</label>
        <input
          {...form.register('professional_restrictions')}
          type="text"
          placeholder="e.g. doctor's clearance required"
          className="w-full pr-4 py-2.5 rounded-lg border bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
          onChange={(e) => {
            const val = e.target.value
            const items = val.split(',').map((s) => s.trim()).filter(Boolean)
            form.setValue('professional_restrictions', items)
          }}
        />
      </div>

      <div className="rounded-lg border border-border p-4 bg-background/50">
        <div className="flex items-start gap-3">
          <ShieldAlert className="h-5 w-5 text-muted-foreground mt-0.5" />
          <div>
            <p className="text-sm font-medium text-foreground">Safety first</p>
            <p className="text-xs text-muted-foreground">
              If you have any injuries or medical conditions, please consult a healthcare professional before starting a new training program.
            </p>
          </div>
        </div>
      </div>
    </form>
  )
}
