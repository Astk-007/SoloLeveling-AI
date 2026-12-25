'use client'

import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  type XAxisTickContentProps,
} from 'recharts'

interface QuestStatusChartProps {
  data: Array<{ date: string; completed: number; total: number }>
}

const DATE_FORMAT = (props: XAxisTickContentProps) => {
  const d = new Date(String(props.payload.value) + 'T00:00:00')
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

export default function QuestStatusChart({ data }: QuestStatusChartProps) {
  const totalCompleted = data.reduce((sum, d) => sum + d.completed, 0)
  const totalQuests = data.reduce((sum, d) => sum + d.total, 0)

  return (
    <section className="rounded-xl border border-border bg-card p-6">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2 className="text-lg font-bold text-foreground">Quest Completion</h2>
          <p className="text-xs text-muted-foreground">
            {totalCompleted} of {totalQuests} quests completed
          </p>
        </div>
      </div>
      <div className="h-64 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 20, right: 20, bottom: 20, left: 0 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} className="text-border" />
            <XAxis
              dataKey="date"
              tick={DATE_FORMAT}
              axisLine={false}
              tickLine={false}
              tickMargin={8}
              className="text-muted-foreground"
            />
            <YAxis axisLine={false} tickLine={false} tickMargin={8} className="text-muted-foreground" />
            <Tooltip
              content={({ active, payload }) => {
                if (!active || !payload || payload.length === 0) return null
                const entry = payload[0].payload as { date: string; completed: number }
                return (
                  <div className="p-3 rounded-lg border border-border bg-card shadow-sm">
                    <p className="text-xs text-muted-foreground">{entry.date}</p>
                    <p className="text-sm font-bold text-foreground">
                      {entry.completed} quest completed
                    </p>
                  </div>
                )
              }}
            />
            <Legend verticalAlign="top" align="right" height={36} />
            <Bar
              name="Completed"
              dataKey="completed"
              fill="#10b981"
              radius={[4, 4, 0, 0]}
              barSize={20}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
      {totalQuests === 0 && (
        <div className="mt-4 flex flex-col items-center justify-center py-8 text-center">
          <p className="text-sm text-muted-foreground">
            No quests yet. Generate your first quest to begin.
          </p>
        </div>
      )}
    </section>
  )
}
