import { Activity } from 'lucide-react'
import type { SessionLogRow } from '@/modules/quest-lifecycle/types'

interface RecentActivityProps {
  logs: SessionLogRow[]
  loading?: boolean
  error?: string | null
}

export default function RecentActivity({ logs, loading, error }: RecentActivityProps) {
  if (loading) {
    return (
      <section className="rounded-xl border border-border bg-card p-6">
        <div className="flex items-center gap-3 mb-4">
          <Activity className="h-5 w-5 animate-spin text-muted-foreground" />
          <h2 className="text-lg font-bold text-foreground">Recent Activity</h2>
        </div>
        <div className="h-32 flex items-center justify-center text-muted-foreground">
          Loading activity...
        </div>
      </section>
    )
  }

  if (error) {
    return (
      <section className="rounded-xl border border-border bg-card p-6">
        <div className="flex items-center gap-3 mb-4">
          <Activity className="h-5 w-5 text-muted-foreground" />
          <h2 className="text-lg font-bold text-foreground">Recent Activity</h2>
        </div>
        <div className="rounded-lg border border-destructive bg-destructive/10 p-3 text-sm text-destructive">
          {error}
        </div>
      </section>
    )
  }

  return (
    <section className="rounded-xl border border-border bg-card p-6">
      <div className="flex items-center gap-3 mb-4">
        <Activity className="h-5 w-5 text-primary" />
        <h2 className="text-lg font-bold text-foreground">Recent Activity</h2>
      </div>
      {logs.length === 0 ? (
        <div className="h-32 flex flex-col items-center justify-center text-center">
          <p className="text-sm text-muted-foreground mb-2">No recent activity</p>
          <p className="text-xs text-muted-foreground">
            Complete a quest session to see your activity here.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-border text-muted-foreground">
                <th className="pb-3 font-medium">Activity</th>
                <th className="pb-3 font-medium text-right">Status</th>
                <th className="pb-3 font-medium text-right">Duration</th>
                <th className="pb-3 font-medium text-right">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/50">
              {logs.map((log) => (
                <tr key={log.id}>
                  <td className="py-3 text-foreground">{log.activity_id}</td>
                  <td className="py-3 text-right">
                    <span
                      className={`rounded-full border px-2 py-0.5 text-xs ${
                        log.status === 'completed'
                          ? 'border-green-400/30 bg-green-400/10 text-green-400'
                          : log.status === 'in_progress'
                          ? 'border-primary/30 bg-primary/10 text-primary'
                          : log.status === 'paused'
                          ? 'border-yellow-400/30 bg-yellow-400/10 text-yellow-400'
                          : 'border-muted-foreground/30 bg-muted-foreground/10 text-muted-foreground'
                      }`}
                    >
                      {log.status.replace(/_/g, ' ')}
                    </span>
                  </td>
                  <td className="py-3 text-right text-muted-foreground">
                    {log.duration_seconds ? `${Math.round(log.duration_seconds / 60)} min` : '—'}
                  </td>
                  <td className="py-3 text-right text-muted-foreground">
                    {new Date(log.started_at).toLocaleDateString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
