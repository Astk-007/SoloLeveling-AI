'use client'

import { z } from 'zod'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Activity, Dumbbell, Trophy } from 'lucide-react'

const schema = z.object({
  fitness_level: z.enum(['never_exercised', 'beginner', 'intermediate', 'advanced', 'athlete']),
  training_experience: z.enum(['none', 'some_self_taught', 'structured_programs', 'personal_trainer', 'competitive_sports']),
  current_activity: z.enum(['sedentary', 'light_activity', 'moderate_activity', 'active', 'very_active']),
})

export type Step3Data = z.infer<typeof schema>

interface Step3Props {
  data: Partial<Step3Data>
  onChange: (data: Partial<Step3Data>) => void
}

const fitnessOptions: { value: z.infer<typeof schema>['fitness_level']; label: string; icon: React.FC<{ className?: string }> }[] = [
  { value: 'never_exercised', label: 'Never exercised', icon: Trophy },
  { value: 'beginner', label: 'Beginner', icon: Dumbbell },
  { value: 'intermediate', label: 'Intermediate', icon: Dumbbell },
  { value: 'advanced', label: 'Advanced', icon: Dumbbell },
  { value: 'athlete', label: 'Athlete', icon: Trophy },
]

const experienceOptions: { value: z.infer<typeof schema>['training_experience']; label: string }[] = [
  { value: 'none', label: 'None' },
  { value: 'some_self_taught', label: 'Some self-taught' },
  { value: 'structured_programs', label: 'Structured programs' },
  { value: 'personal_trainer', label: 'Personal trainer' },
  { value: 'competitive_sports', label: 'Competitive sports' },
]

const activityOptions: { value: z.infer<typeof schema>['current_activity']; label: string }[] = [
  { value: 'sedentary', label: 'Sedentary (desk job, little movement)' },
  { value: 'light_activity', label: 'Light activity (light walking, standing)' },
  { value: 'moderate_activity', label: 'Moderate activity (regular walking, light labor)' },
  { value: 'active', label: 'Active (regular exercise, active job)' },
  { value: 'very_active', label: 'Very active (intense training, physical job)' },
]

export default function Step3({ data, onChange }: Step3Props) {
  const form = useForm<Step3Data>({
    resolver: zodResolver(schema),
    defaultValues: {
      fitness_level: data.fitness_level || 'beginner',
      training_experience: data.training_experience || 'none',
      current_activity: data.current_activity || 'sedentary',
    },
  })

  return (
    <form onSubmit={form.handleSubmit((values) => onChange(values))} className="space-y-6">
      <div className="space-y-2">
        <label className="block text-sm font-medium text-foreground">Current fitness level</label>
        <div className="grid gap-2 sm:grid-cols-3">
          {fitnessOptions.map((opt) => (
            <label key={opt.value} className="cursor-pointer group">
              <input
                type="radio"
                value={opt.value}
                checked={form.getValues('fitness_level') === opt.value}
                onChange={(e) =>
                  form.setValue('fitness_level', e.target.value as z.infer<typeof schema>['fitness_level'])
                }
                className="form-radio"
              />
              <div className="flex flex-col items-center gap-2 p-3 rounded-lg border transition-colors group-hover:border-primary/50">
                <opt.icon className="h-5 w-5 text-muted-foreground group-hover:text-primary" />
                <span className="text-sm font-medium">{opt.label}</span>
              </div>
            </label>
          ))}
        </div>
        {form.formState.errors.fitness_level && (
          <p className="mt-1 text-sm text-destructive">{form.formState.errors.fitness_level.message}</p>
        )}
      </div>

      <div className="space-y-2">
        <label className="block text-sm font-medium text-foreground">Training experience</label>
        <select
          {...form.register('training_experience')}
          className="w-full pr-4 py-2.5 rounded-lg border bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
        >
          {experienceOptions.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      <div className="space-y-2">
        <label className="block text-sm font-medium text-foreground">Daily activity level</label>
        <select
          {...form.register('current_activity')}
          className="w-full pr-4 py-2.5 rounded-lg border bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
        >
          {activityOptions.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      <Activity className="h-5 w-5 text-muted-foreground" />
    </form>
  )
}
