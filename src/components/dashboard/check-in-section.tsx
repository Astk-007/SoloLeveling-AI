'use client'

import { useState } from 'react'
import type { CheckInWithMeta } from '@/modules/readiness/types'
import CheckInForm from './check-in-form'

interface CheckInSectionProps {
  checkIn: CheckInWithMeta | null
}

export default function CheckInSection({ checkIn }: CheckInSectionProps) {
  const [editing, setEditing] = useState(false)

  return (
    <section className="mt-8 rounded-xl border border-border bg-card p-6 md:p-8">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2 className="text-lg font-bold text-foreground">Daily Check-In</h2>
          <p className="text-sm text-muted-foreground">
            Record how you feel each day to keep your readiness score current.
          </p>
        </div>
        {checkIn && !editing && (
          <button
            onClick={() => setEditing(true)}
            className="text-xs text-primary underline underline-offset-4 hover:text-primary/90"
          >
            Update check-in
          </button>
        )}
      </div>
      {!checkIn ? (
        <CheckInForm existing={null} onSaved={() => {}} />
      ) : editing ? (
        <CheckInForm existing={checkIn} onSaved={() => {}} />
      ) : (
        <div className="text-sm text-muted-foreground">
          Check-in recorded for {checkIn.local_date}. Your readiness is shown above.
        </div>
      )}
    </section>
  )
}
