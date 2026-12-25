'use client'

import { z } from 'zod'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { BookOpen, RefreshCw } from 'lucide-react'

const schema = z.object({
  personal_dev_goals: z.array(z.object({
    id: z.string(),
    category: z.enum(['study', 'reading', 'focus', 'reflection', 'skill']),
    description: z.string(),
    target_frequency: z.string().optional(),
    target_duration_minutes: z.number().optional(),
  })).optional().nullable(),
})

export type Step11Data = z.infer<typeof schema>

type PersonalDevGoal = NonNullable<Step11Data['personal_dev_goals']>[number]

interface Step11Props {
  data: Partial<Step11Data>
  onChange: (data: Partial<Step11Data>) => void
}

export default function Step11({ data, onChange }: Step11Props) {
  const form = useForm<Step11Data>({
    resolver: zodResolver(schema),
    defaultValues: {
      personal_dev_goals: data.personal_dev_goals || [],
    },
  })

  return (
    <form onSubmit={form.handleSubmit((values) => onChange(values))} className="space-y-6">
      <div className="flex items-center gap-3 text-sm text-muted-foreground">
        <BookOpen className="h-5 w-5" />
        <span>Personal development goals complement your physical training</span>
      </div>

      <div className="space-y-2">
        <label className="block text-sm font-medium text-foreground">Personal development goals</label>
        <p className="text-xs text-muted-foreground mb-3">
          Optional goals for study, reading, focus, reflection, or skill-building.
        </p>

        <div className="space-y-2">
          {((form.getValues('personal_dev_goals') as Step11Data['personal_dev_goals']) || []).map(
            (goal, index) => (
              <div key={index} className="grid gap-2 sm:grid-cols-4 p-3 rounded-lg border border-border bg-background">
              <input
                value={goal.id || ''}
                onChange={(e) => {
                  const goals = [
                    ...((form.getValues('personal_dev_goals') as Step11Data['personal_dev_goals']) || []),
                  ]
                  goals[index] = { ...goals[index], id: e.target.value }
                  form.setValue('personal_dev_goals', goals)
                }}
                placeholder="Goal ID"
                className="px-2 py-1.5 rounded border bg-background text-foreground text-sm"
              />
              <select
                value={goal.category || 'study'}
                onChange={(e) => {
                  const goals = [
                    ...((form.getValues('personal_dev_goals') as Step11Data['personal_dev_goals']) || []),
                  ]
                  goals[index] = {
                    ...goals[index],
                    category: e.target.value as PersonalDevGoal['category'],
                  }
                  form.setValue('personal_dev_goals', goals)
                }}
                className="px-2 py-1.5 rounded border bg-background text-foreground text-sm"
              >
                <option value="study">Study</option>
                <option value="reading">Reading</option>
                <option value="focus">Focus</option>
                <option value="reflection">Reflection</option>
                <option value="skill">Skill</option>
              </select>
              <input
                value={goal.description || ''}
                onChange={(e) => {
                  const goals = [
                    ...((form.getValues('personal_dev_goals') as Step11Data['personal_dev_goals']) || []),
                  ]
                  goals[index] = { ...goals[index], description: e.target.value }
                  form.setValue('personal_dev_goals', goals)
                }}
                placeholder="Description"
                className="px-2 py-1.5 rounded border bg-background text-foreground text-sm"
              />
              <input
                type="number"
                value={goal.target_duration_minutes || 30}
                min={1}
                onChange={(e) => {
                  const goals = [
                    ...((form.getValues('personal_dev_goals') as Step11Data['personal_dev_goals']) || []),
                  ]
                  goals[index] = {
                    ...goals[index],
                    target_duration_minutes: parseInt(e.target.value) || 30,
                  }
                  form.setValue('personal_dev_goals', goals)
                }}
                className="px-2 py-1.5 rounded border bg-background text-foreground text-sm w-20"
              />
            </div>
          )
          )}
        </div>

        <button
          type="button"
          onClick={() => {
            const goals = [
              ...((form.getValues('personal_dev_goals') as Step11Data['personal_dev_goals']) || []),
            ]
            goals.push({ id: '', category: 'study', description: '', target_duration_minutes: 30 })
            form.setValue('personal_dev_goals', goals)
          }}
          className="text-xs text-primary underline underline-offset-4 hover:text-primary/90"
        >
          + Add goal
        </button>
      </div>

      <RefreshCw className="h-5 w-5 text-muted-foreground" />
    </form>
  )
}
