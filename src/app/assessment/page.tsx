'use client'

import { useEffect, useState, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { Loader2, AlertCircle, CheckCircle2, Clock } from 'lucide-react'
import StepWrapper from '@/components/assessment/step-wrapper'
import Step1 from '@/components/assessment/steps/step-1'
import Step2 from '@/components/assessment/steps/step-2'
import Step3 from '@/components/assessment/steps/step-3'
import Step4 from '@/components/assessment/steps/step-4'
import Step5 from '@/components/assessment/steps/step-5'
import Step6 from '@/components/assessment/steps/step-6'
import Step7 from '@/components/assessment/steps/step-7'
import Step8 from '@/components/assessment/steps/step-8'
import Step9 from '@/components/assessment/steps/step-9'
import Step10 from '@/components/assessment/steps/step-10'
import Step11 from '@/components/assessment/steps/step-11'

const TOTAL_STEPS = 11

type StepComponentProps = {
  data: Record<string, unknown>
  onChange: (data: Record<string, unknown>) => void
}

type StepComponent = React.ComponentType<StepComponentProps>

const stepComponents: Record<number, StepComponent> = {
  1: Step1 as unknown as StepComponent,
  2: Step2 as unknown as StepComponent,
  3: Step3 as unknown as StepComponent,
  4: Step4 as unknown as StepComponent,
  5: Step5 as unknown as StepComponent,
  6: Step6 as unknown as StepComponent,
  7: Step7 as unknown as StepComponent,
  8: Step8 as unknown as StepComponent,
  9: Step9 as unknown as StepComponent,
  10: Step10 as unknown as StepComponent,
  11: Step11 as unknown as StepComponent,
}

const stepConfig: Record<number, { title: string; description: string }> = {
  1: { title: 'Personal Info', description: 'Hunter name, age, timezone, and units.' },
  2: { title: 'Measurements', description: 'Height and weight for BMI/BMR calculations.' },
  3: { title: 'Fitness Background', description: 'Fitness level, training experience, and activity.' },
  4: { title: 'Strengths & Variants', description: 'Comfortable movements and self-rated strength.' },
  5: { title: 'Equipment & Location', description: 'Available gear and where you train.' },
  6: { title: 'Time & Schedule', description: 'Daily time budget and preferred training days.' },
  7: { title: 'Sleep Patterns', description: 'Typical sleep and wake times, sleep quality.' },
  8: { title: 'Fitness Goals', description: 'Strength, endurance, mobility, and other goals.' },
  9: { title: 'Diet & Allergies', description: 'Dietary preferences and food allergies.' },
  10: { title: 'Injuries & Limits', description: 'Physical limitations and movements to avoid.' },
  11: { title: 'Personal Development', description: 'Study, reading, focus, and skill goals.' },
}

interface AssessmentStatus {
  profile: Record<string, unknown>
  completedSteps: number[]
  lastCompleted: number
  nextStep: number
  isComplete: boolean
}

export default function AssessmentPage() {
  const router = useRouter()
  const [status, setStatus] = useState<AssessmentStatus | null>(null)
  const [currentStep, setCurrentStep] = useState<number>(1)
  const [stepData, setStepData] = useState<Record<number, Record<string, unknown>>>({})
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const StepComponent = stepComponents[currentStep]
  const config = stepConfig[currentStep]

  const fetchStatus = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await fetch('/api/assessment', { method: 'GET' })
      if (!res.ok) throw new Error('Failed to load assessment')
      const result = await res.json()
      setStatus(result.data)
      setCurrentStep(result.data.nextStep)
    } catch {
      setError('Unable to load assessment status')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchStatus()
  }, [fetchStatus])

  const saveStep = useCallback(
    async (step: number, data: Record<string, unknown>) => {
    setSaving(true)
    setError(null)
    try {
      const res = await fetch('/api/assessment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ step, data }),
      })
      if (!res.ok) throw new Error('Failed to save step')
      const result = await res.json()
      setStepData((prev) => ({ ...prev, [step]: result.data.profile }))
      // Refresh status to get updated next step
      await fetchStatus()
    } catch {
      setError('Unable to save assessment step')
    } finally {
      setSaving(false)
    }
  }, [fetchStatus])

  const handleBack = () => {
    setError(null)
    setCurrentStep((prev) => Math.max(1, prev - 1))
  }

  const handleComplete = async (data: Record<string, unknown>) => {
    setError(null)
    await saveStep(currentStep, data)
    router.push('/dashboard')
    router.refresh()
  }

  if (loading) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="text-sm text-muted-foreground">Loading assessment...</p>
        </div>
      </main>
    )
  }

  if (error) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-background">
        <div className="max-w-md w-full p-4">
          <div className="rounded-xl border border-destructive bg-destructive/10 p-6 text-center">
            <AlertCircle className="h-8 w-8 mx-auto text-destructive mb-3" />
            <h2 className="text-lg font-bold text-foreground">Unable to load assessment</h2>
            <p className="text-sm text-muted-foreground">{error}</p>
            <button
              onClick={fetchStatus}
              className="mt-4 inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
            >
              <Clock className="h-4 w-4" /> Retry
            </button>
          </div>
        </div>
      </main>
    )
  }

  if (!status) return null

  // If already complete, redirect to dashboard
  if (status.isComplete) {
    router.push('/dashboard')
    router.refresh()
    return null
  }

  const isLast = currentStep === TOTAL_STEPS
  const canGoBack = currentStep > 1

  return (
    <main className="min-h-screen bg-background px-4 py-8">
      <div className="mx-auto max-w-3xl">
        <div className="flex items-center justify-between mb-8">
          <div>
            <p className="text-sm font-semibold text-primary uppercase tracking-wider">Assessment</p>
            <h1 className="text-3xl font-bold text-foreground">Hunter Assessment</h1>
            <p className="text-sm text-muted-foreground">
              Complete all 11 steps to build your personalized training profile.
            </p>
          </div>
          <div className="flex items-center gap-2 text-sm font-medium">
            {status.completedSteps.length}/{TOTAL_STEPS} steps
          </div>
        </div>

        <StepWrapper
          stepNumber={currentStep}
          totalSteps={TOTAL_STEPS}
          title={config.title}
          description={config.description}
          onBack={handleBack}
          onNext={async () => {
            await saveStep(currentStep, stepData[currentStep] || {})
            if (currentStep < TOTAL_STEPS) {
              // saveStep refreshes status via fetchStatus, which already advances the
              // active step to the next incomplete step. Advance one step from the
              // step that was just saved so an uncompleted step is never skipped.
              setCurrentStep(Math.min(currentStep + 1, TOTAL_STEPS))
            }
          }}
          isLast={isLast}
          isLoading={saving}
          canGoBack={canGoBack}
        >
          {isLast ? (
            <div className="text-center py-8">
              <CheckCircle2 className="h-12 w-12 text-primary mx-auto mb-4" />
              <h2 className="text-xl font-bold text-foreground">Assessment Complete</h2>
              <p className="text-sm text-muted-foreground mb-6">
                Your hunter profile is ready. Your journey begins now.
              </p>
              <button
                onClick={() => handleComplete(stepData[currentStep] || {})}
                className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition-colors"
              >
                Finish <CheckCircle2 className="h-4 w-4 ml-1" />
              </button>
            </div>
          ) : (
            <StepComponent
              data={stepData[currentStep] || {}}
              onChange={(d) => setStepData((prev) => ({ ...prev, [currentStep]: d }))}
            />
          )}
        </StepWrapper>
      </div>
    </main>
  )
}
