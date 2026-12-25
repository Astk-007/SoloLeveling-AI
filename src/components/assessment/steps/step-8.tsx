'use client'

import { z } from 'zod'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Target } from 'lucide-react'

const schema = z.object({
  fitness_goals: z.array(z.object({
    id: z.string(),
    category: z.enum(['strength', 'endurance', 'mobility', 'body_composition', 'skill', 'health']),
    description: z.string(),
    priority: z.number().int().min(1).max(10),
    target_date: z.string().optional(),
  })).optional().nullable(),
  goal_priorities: z.record(z.string(), z.number()).optional().nullable(),
  goal_time_horizon: z.enum(['1_month', '3_months', '6_months', '1_year', 'ongoing']).optional().nullable(),
})

export type Step8Data = z.infer<typeof schema>

type FitnessGoal = NonNullable<Step8Data['fitness_goals']>[number]

interface Step8Props {
  data: Partial<Step8Data>
  onChange: (data: Partial<Step8Data>) => void
}

export default function Step8({ data, onChange }: Step8Props) {
  const form = useForm<Step8Data>({
    resolver: zodResolver(schema),
    defaultValues: {
      fitness_goals: data.fitness_goals || [],
      goal_priorities: data.goal_priorities || {},
      goal_time_horizon: data.goal_time_horizon || 'ongoing',
    },
  })

  return (
    <form onSubmit={form.handleSubmit((values) => onChange(values))} className="space-y-6">
      <div className="flex items-center gap-3 text-sm text-muted-foreground">
        <Target className="h-5 w-5" />
        <span>Set your fitness goals to personalize your training plan</span>
      </div>

      <div className="space-y-2">
        <label className="block text-sm font-medium text-foreground">Fitness goals</label>
        <p className="text-xs text-muted-foreground mb-3">
          Add goals you want to work toward. Each goal needs a category, description, and priority (1-10).
        </p>

        <div className="space-y-2">
          {((form.getValues('fitness_goals') as Step8Data['fitness_goals']) || []).map((goal, index) => (
            <div key={index} className="grid gap-2 sm:grid-cols-4 p-3 rounded-lg border border-border bg-background">
              <input
                value={goal.id || ''}
                onChange={(e) => {
                  const goals = [...((form.getValues('fitness_goals') as Step8Data['fitness_goals']) || [])]
                  goals[index] = { ...goals[index], id: e.target.value }
                  form.setValue('fitness_goals', goals)
                }}
                placeholder="Goal ID"
                className="px-2 py-1.5 rounded border bg-background text-foreground text-sm"
              />
              <select
                value={goal.category || 'strength'}
                onChange={(e) => {
                  const goals = [...((form.getValues('fitness_goals') as Step8Data['fitness_goals']) || [])]
                  goals[index] = { ...goals[index], category: e.target.value as FitnessGoal['category'] }
                  form.setValue('fitness_goals', goals)
                }}
                className="px-2 py-1.5 rounded border bg-background text-foreground text-sm"
              >
                <option value="strength">Strength</option>
                <option value="endurance">Endurance</option>
                <option value="mobility">Mobility</option>
                <option value="body_composition">Body Composition</option>
                <option value="skill">Skill</option>
                <option value="health">Health</option>
              </select>
              <input
                value={goal.description || ''}
                onChange={(e) => {
                  const goals = [...((form.getValues('fitness_goals') as Step8Data['fitness_goals']) || [])]
                  goals[index] = { ...goals[index], description: e.target.value }
                  form.setValue('fitness_goals', goals)
                }}
                placeholder="Description"
                className="px-2 py-1.5 rounded border bg-background text-foreground text-sm"
              />
              <input
                type="number"
                value={goal.priority || 5}
                min={1}
                max={10}
                onChange={(e) => {
                  const goals = [...((form.getValues('fitness_goals') as Step8Data['fitness_goals']) || [])]
                  goals[index] = { ...goals[index], priority: parseInt(e.target.value) || 5 }
                  form.setValue('fitness_goals', goals)
                }}
                className="px-2 py-1.5 rounded border bg-background text-foreground text-sm w-16"
              />
            </div>
          ))}
        </div>

        <button
          type="button"
          onClick={() => {
            const goals = [...((form.getValues('fitness_goals') as Step8Data['fitness_goals']) || [])]
            goals.push({ id: '', category: 'strength', description: '', priority: 5 })
            form.setValue('fitness_goals', goals)
          }}
          className="text-xs text-primary underline underline-offset-4 hover:text-primary/90"
        >
          + Add goal
        </button>
      </div>

      <div className="space-y-2">
        <label className="block text-sm font-medium text-foreground">Goal time horizon</label>
        <select
          {...form.register('goal_time_horizon')}
          className="w-full pr-4 py-2.5 rounded-lg border bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
        >
          <option value="1_month">1 month</option>
          <option value="3_months">3 months</option>
          <option value="6_months">6 months</option>
          <option value="1_year">1 year</option>
          <option value="ongoing">Ongoing</option>
        </select>
      </div>
    </form>
  )
}
