'use client'

import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  type XAxisTickContentProps,
} from 'recharts'

interface SessionActivityChartProps {
  data: Array<{ date: string; sessions: number; minutes: number }>
}

const DATE_FORMAT = (props: XAxisTickContentProps) => {
  const d = new Date(String(props.payload.value) + 'T00:00:00')
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

export default function SessionActivityChart({ data }: SessionActivityChartProps) {
  const totalSessions = data.reduce((sum, d) => sum + d.sessions, 0)
  const totalMinutes = data.reduce((sum, d) => sum + d.minutes, 0)

  return (
    <section className="rounded-xl border border-border bg-card p-6">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2 className="text-lg font-bold text-foreground">Session Activity</h2>
          <p className="text-xs text-muted-foreground">
            {totalSessions} sessions &middot; {totalMinutes} min trained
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
                const entry = payload[0].payload as { date: string; sessions: number; minutes: number }
                return (
                  <div className="p-3 rounded-lg border border-border bg-card shadow-sm">
                    <p className="text-xs text-muted-foreground">{entry.date}</p>
                    <p className="text-sm font-bold text-foreground">
                      {entry.sessions} session &middot; {entry.minutes} min
                    </p>
                  </div>
                )
              }}
            />
            <Bar name="Sessions" dataKey="sessions" fill="#3b82f6" radius={[4, 4, 0, 0]} barSize={20} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      {totalSessions === 0 && (
        <div className="mt-4 flex flex-col items-center justify-center py-8 text-center">
          <p className="text-sm text-muted-foreground">
            No sessions logged yet. Start a session from your daily quest.
          </p>
        </div>
      )}
    </section>
  )
}
