'use client'

import { z } from 'zod'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Building, Dumbbell, Home, List, Sunrise } from 'lucide-react'
import { cn } from '@/lib/utils'

const schema = z.object({
  equipment: z.array(z.string()).optional().nullable(),
  training_location: z.enum(['home', 'gym', 'outdoor', 'mixed']).optional().nullable(),
  movement_preferences: z.array(z.string()).optional().nullable(),
  disliked_exercises: z.array(z.string()).optional().nullable(),
})

export type Step5Data = z.infer<typeof schema>

interface Step5Props {
  data: Partial<Step5Data>
  onChange: (data: Partial<Step5Data>) => void
}

const equipmentOptions = [
  { value: 'none', label: 'None (bodyweight only)', icon: Dumbbell },
  { value: 'resistance_bands', label: 'Resistance bands', icon: Dumbbell },
  { value: 'dumbbells', label: 'Dumbbells', icon: Dumbbell },
  { value: 'kettlebells', label: 'Kettlebells', icon: Dumbbell },
  { value: 'barbell', label: 'Barbell', icon: Dumbbell },
  { value: 'pull_up_bar', label: 'Pull-up bar', icon: Dumbbell },
  { value: 'dip_bars', label: 'Dip bars', icon: Dumbbell },
  { value: 'suspension_trainer', label: 'Suspension trainer', icon: Dumbbell },
  { value: 'cardio_machine', label: 'Cardio machine', icon: Dumbbell },
  { value: 'yoga_mat', label: 'Yoga mat', icon: Dumbbell },
  { value: 'foam_roller', label: 'Foam roller', icon: Dumbbell },
]

const locationOptions = [
  { value: 'home', label: 'Home', icon: Home },
  { value: 'gym', label: 'Gym', icon: Building },
  { value: 'outdoor', label: 'Outdoor', icon: Sunrise },
  { value: 'mixed', label: 'Mixed', icon: List },
]

const preferenceOptions = ['push', 'pull', 'squat', 'hinge', 'lunge', 'carry', 'core', 'mobility', 'cardio_steady', 'cardio_intervals']

export default function Step5({ data, onChange }: Step5Props) {
  const form = useForm<Step5Data>({
    resolver: zodResolver(schema),
    defaultValues: {
      equipment: data.equipment || [],
      training_location: data.training_location || 'home',
      movement_preferences: data.movement_preferences || [],
      disliked_exercises: data.disliked_exercises || [],
    },
  })

  const toggleArray = (field: keyof Step5Data, value: string) => {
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
        <label className="block text-sm font-medium text-foreground">Available equipment</label>
        <div className="grid gap-2 sm:grid-cols-3">
          {equipmentOptions.map((opt) => {
            const current = (form.getValues('equipment') as string[]) || []
            const isSelected = current.includes(opt.value)
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => toggleArray('equipment', opt.value)}
                className={cn(
                  'flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-colors border',
                  isSelected
                    ? 'bg-primary text-primary-foreground border-primary'
                    : 'border-border text-foreground hover:bg-accent'
                )}
              >
                <opt.icon className="h-4 w-4" />
                {opt.label}
              </button>
            )
          })}
        </div>
      </div>

      <div className="space-y-2">
        <label className="block text-sm font-medium text-foreground">Training location</label>
        <div className="grid gap-2 sm:grid-cols-2">
          {locationOptions.map((opt) => (
            <label key={opt.value} className="cursor-pointer group block">
              <input
                type="radio"
                value={opt.value}
                checked={form.getValues('training_location') === opt.value}
                onChange={(e) =>
                  form.setValue('training_location', e.target.value as z.infer<typeof schema>['training_location'])
                }
                className="form-radio peer"
              />
              <div className={cn(
                'flex items-center gap-2 p-3 rounded-lg border transition-colors',
                form.getValues('training_location') === opt.value
                  ? 'bg-primary text-primary-foreground border-primary'
                  : 'border-border text-foreground group-hover:bg-accent/50'
              )}>
                <opt.icon className="h-4 w-4" />
                <span>{opt.label}</span>
              </div>
            </label>
          ))}
        </div>
      </div>

      <div className="space-y-2">
        <label className="block text-sm font-medium text-foreground">Movement preferences</label>
        <div className="grid gap-2 sm:grid-cols-4">
          {preferenceOptions.map((pref) => {
            const current = (form.getValues('movement_preferences') as string[]) || []
            const isSelected = current.includes(pref)
            return (
              <button
                key={pref}
                type="button"
                onClick={() => toggleArray('movement_preferences', pref)}
                className={cn(
                  'px-3 py-2 rounded-lg text-sm font-medium transition-colors border',
                  isSelected
                    ? 'bg-primary text-primary-foreground border-primary'
                    : 'border-border text-foreground hover:bg-accent'
                )}
              >
                {pref.replace('_', ' ')}
              </button>
            )
          })}
        </div>
        <p className="text-xs text-muted-foreground">
          Select the types of movement you enjoy or want to prioritize.
        </p>
      </div>

      <div className="space-y-2">
        <label className="block text-sm font-medium text-foreground">Disliked exercises</label>
        <input
          {...form.register('disliked_exercises')}
          type="text"
          placeholder="e.g. burpees, running"
          className="w-full pr-4 py-2.5 rounded-lg border bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
          onChange={(e) => {
            const val = e.target.value
            const items = val.split(',').map((s) => s.trim()).filter(Boolean)
            form.setValue('disliked_exercises', items)
          }}
        />
        <p className="text-xs text-muted-foreground">
          Comma-separated list of exercises you would like to avoid.
        </p>
      </div>
    </form>
  )
}
