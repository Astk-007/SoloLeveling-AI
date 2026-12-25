import { Activity, Clock, Flame, Target } from 'lucide-react'

interface ProgressStatsProps {
  totalQuests: number
  completedQuests: number
  totalXP: number
  totalMinutes: number
}

export default function ProgressStats({
  totalQuests,
  completedQuests,
  totalXP,
  totalMinutes,
}: ProgressStatsProps) {
  const completionRate = totalQuests > 0 ? Math.round((completedQuests / totalQuests) * 100) : 0

  const stats = [
    {
      icon: <Activity className="h-5 w-5" />,
      label: 'Quests',
      value: totalQuests.toString(),
      subtitle: `${completedQuests} completed`,
    },
    {
      icon: <Target className="h-5 w-5" />,
      label: 'Completion Rate',
      value: `${completionRate}%`,
      subtitle: 'of quests finished',
    },
    {
      icon: <Flame className="h-5 w-5" />,
      label: 'Total XP',
      value: totalXP.toLocaleString(),
      subtitle: 'earned',
    },
    {
      icon: <Clock className="h-5 w-5" />,
      label: 'Time Trained',
      value: `${totalMinutes} min`,
      subtitle: 'this period',
    },
  ]

  return (
    <section className="rounded-xl border border-border bg-card p-6">
      <h2 className="text-lg font-bold text-foreground mb-6">Progress Statistics</h2>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat) => (
          <div key={stat.label} className="rounded-lg border border-border p-4">
            <div className="flex items-center gap-3">
              <div className="rounded-lg bg-primary/10 p-2 text-primary">{stat.icon}</div>
              <div>
                <p className="text-sm font-bold text-foreground">{stat.value}</p>
                <p className="text-xs text-muted-foreground">{stat.label}</p>
              </div>
            </div>
            <p className="mt-2 text-xs text-muted-foreground">{stat.subtitle}</p>
          </div>
        ))}
      </div>
    </section>
  )
}
