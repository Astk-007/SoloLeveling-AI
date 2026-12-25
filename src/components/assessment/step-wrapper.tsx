'use client'

import { ArrowLeft, ArrowRight, CheckCircle2, Loader2 } from 'lucide-react'

interface StepWrapperProps {
  stepNumber: number
  totalSteps: number
  title: string
  description: string
  children: React.ReactNode
  onBack: () => void
  onNext: () => void
  isLast: boolean
  isLoading: boolean
  canGoBack: boolean
}

export default function StepWrapper({
  stepNumber,
  totalSteps,
  title,
  description,
  children,
  onBack,
  onNext,
  isLast,
  isLoading,
  canGoBack,
}: StepWrapperProps) {
  return (
    <div className="max-w-2xl w-full space-y-8">
      <div className="flex items-center justify-between mb-2">
        <span className="text-xs font-semibold text-primary uppercase tracking-wider">
          Step {stepNumber} of {totalSteps}
        </span>
        <span className="text-sm text-muted-foreground">{title}</span>
      </div>
      <p className="text-sm text-muted-foreground mb-6">{description}</p>

      <div className="bg-card rounded-xl border border-border p-6">
        {children}
      </div>

      <div className="flex items-center justify-between gap-4">
        <button
          onClick={onBack}
          disabled={!canGoBack || isLoading}
          className="flex items-center gap-2 rounded-lg border border-input bg-background px-4 py-2.5 text-sm font-medium text-foreground hover:bg-accent disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          {canGoBack ? <ArrowLeft className="h-4 w-4" /> : null} Back
        </button>

        <div className="w-12 h-8 rounded-full border border-border flex items-center justify-center text-xs font-medium text-muted-foreground">
          {stepNumber}/{totalSteps}
        </div>

        <button
          onClick={onNext}
          disabled={isLoading}
          className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition-colors"
        >
          {isLoading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : isLast ? (
            <>
              Complete <CheckCircle2 className="h-4 w-4 ml-1" />
            </>
          ) : (
            <>
              Next <ArrowRight className="h-4 w-4 ml-1" />
            </>
          )}
        </button>
      </div>
    </div>
  )
}
