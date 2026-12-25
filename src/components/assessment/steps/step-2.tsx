'use client'

import { z } from 'zod'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Dumbbell, Scale } from 'lucide-react'

const schema = z.object({
  height_cm: z.number().positive().optional().nullable(),
  weight_kg: z.number().positive().optional().nullable(),
})

export type Step2Data = z.infer<typeof schema>

interface Step2Props {
  data: Partial<Step2Data>
  onChange: (data: Partial<Step2Data>) => void
}

export default function Step2({ data, onChange }: Step2Props) {
  const form = useForm<Step2Data>({
    resolver: zodResolver(schema),
    defaultValues: {
      height_cm: data.height_cm || undefined,
      weight_kg: data.weight_kg || undefined,
    },
  })

  return (
    <form onSubmit={form.handleSubmit((values) => onChange(values))} className="space-y-6">
      <div className="flex items-center gap-3 text-sm text-muted-foreground">
        <Scale className="h-5 w-5" />
        <span>Physical measurements are optional but improve recommendation accuracy.</span>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <label className="block text-sm font-medium text-foreground">Height (cm)</label>
          <div className="relative">
            <Dumbbell className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <input
              {...form.register('height_cm')}
              type="number"
              min={1}
              placeholder="e.g. 175"
              className="w-full pl-10 pr-4 py-2.5 rounded-lg border bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>
        </div>
        <div className="space-y-2">
          <label className="block text-sm font-medium text-foreground">Weight (kg)</label>
          <div className="relative">
            <Scale className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <input
              {...form.register('weight_kg')}
              type="number"
              min={1}
              step="0.1"
              placeholder="e.g. 70"
              className="w-full pl-10 pr-4 py-2.5 rounded-lg border bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>
        </div>
      </div>

      <p className="text-xs text-muted-foreground">
        Used for BMI, BMR, and TDEE calculations. Leave blank to skip.
      </p>
    </form>
  )
}
