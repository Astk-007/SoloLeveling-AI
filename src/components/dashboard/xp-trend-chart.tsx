'use client'

import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Area,
  type XAxisTickContentProps,
} from 'recharts'

interface XPTrendChartProps {
  data: Array<{ date: string; xpAmount: number }>
}

const DATE_FORMAT = (props: XAxisTickContentProps) => {
  const d = new Date(String(props.payload.value) + 'T00:00:00')
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

export default function XPTrendChart({ data }: XPTrendChartProps) {
  const hasData = data.some((d) => d.xpAmount > 0)

  return (
    <section className="rounded-xl border border-border bg-card p-6">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-bold text-foreground">XP Trend</h2>
        <p className="text-xs text-muted-foreground">Last 30 days</p>
      </div>
      <div className="h-64 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data}>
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
                const entry = payload[0].payload as { date: string; xpAmount: number }
                return (
                  <div className="p-3 rounded-lg border border-border bg-card shadow-sm">
                    <p className="text-xs text-muted-foreground">{entry.date}</p>
                    <p className="text-sm font-bold text-foreground">
                      +{entry.xpAmount} XP
                    </p>
                  </div>
                )
              }}
            />
            {hasData ? (
              <>
                <Area type="monotone" dataKey="xpAmount" fill="#3b82f6" fillOpacity={0.1} stroke="none" />
                <Line
                  type="monotone"
                  dataKey="xpAmount"
                  stroke="#3b82f6"
                  strokeWidth={2}
                  dot={{ fill: '#3b82f6', strokeWidth: 2, r: 4 }}
                />
              </>
            ) : null}
          </LineChart>
        </ResponsiveContainer>
      </div>
      {!hasData && (
        <div className="mt-4 flex flex-col items-center justify-center py-8 text-center">
          <p className="text-sm text-muted-foreground">
            No XP earned yet. Complete quests to start building your progression.
          </p>
        </div>
      )}
    </section>
  )
}
