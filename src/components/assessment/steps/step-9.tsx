'use client'

import { z } from 'zod'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Leaf, Wheat } from 'lucide-react'
import { cn } from '@/lib/utils'

const schema = z.object({
  dietary_preferences: z.array(z.string()).optional().nullable(),
  food_allergies: z.array(z.string()).optional().nullable(),
})

export type Step9Data = z.infer<typeof schema>

interface Step9Props {
  data: Partial<Step9Data>
  onChange: (data: Partial<Step9Data>) => void
}

const dietOptions = ['vegetarian', 'vegan', 'keto', 'paleo', 'mediterranean', 'pescatarian', 'halal', 'kosher', 'other']
const allergyOptions = ['peanuts', 'tree_nuts', 'dairy', 'eggs', 'wheat', 'soy', 'fish', 'shellfish', 'other']

export default function Step9({ data, onChange }: Step9Props) {
  const form = useForm<Step9Data>({
    resolver: zodResolver(schema),
    defaultValues: {
      dietary_preferences: data.dietary_preferences || [],
      food_allergies: data.food_allergies || [],
    },
  })

  const toggleArray = (field: keyof Step9Data, value: string) => {
    const current = (form.getValues(field) as string[]) || []
    if (current.includes(value)) {
      form.setValue(field, current.filter((v) => v !== value))
    } else {
      form.setValue(field, [...current, value])
    }
  }

  return (
    <form onSubmit={form.handleSubmit((values) => onChange(values))} className="space-y-6">
      <div className="space-y-2">
        <div className="flex items-center gap-3">
          <Leaf className="h-5 w-5 text-muted-foreground" />
          <label className="block text-sm font-medium text-foreground">Dietary preferences</label>
        </div>
        <div className="grid gap-2 sm:grid-cols-4">
          {dietOptions.map((opt) => {
            const current = (form.getValues('dietary_preferences') as string[]) || []
            const isSelected = current.includes(opt)
            return (
              <button
                key={opt}
                type="button"
                onClick={() => toggleArray('dietary_preferences', opt)}
                className={cn(
                  'px-3 py-2 rounded-lg text-sm font-medium transition-colors border',
                  isSelected
                    ? 'bg-primary text-primary-foreground border-primary'
                    : 'border-border text-foreground hover:bg-accent'
                )}
              >
                {opt}
              </button>
            )
          })}
        </div>
      </div>

      <div className="space-y-2">
        <div className="flex items-center gap-3">
          <Wheat className="h-5 w-5 text-muted-foreground" />
          <label className="block text-sm font-medium text-foreground">Food allergies</label>
        </div>
        <div className="grid gap-2 sm:grid-cols-4">
          {allergyOptions.map((opt) => {
            const current = (form.getValues('food_allergies') as string[]) || []
            const isSelected = current.includes(opt)
            return (
              <button
                key={opt}
                type="button"
                onClick={() => toggleArray('food_allergies', opt)}
                className={cn(
                  'px-3 py-2 rounded-lg text-sm font-medium transition-colors border',
                  isSelected
                    ? 'bg-destructive text-destructive-foreground border-destructive'
                    : 'border-border text-foreground hover:bg-accent'
                )}
              >
                {opt.replace('_', ' ')}
              </button>
            )
          })}
        </div>
        <p className="text-xs text-muted-foreground mt-2">
          Important for safety considerations in your training plan.
        </p>
      </div>
    </form>
  )
}
