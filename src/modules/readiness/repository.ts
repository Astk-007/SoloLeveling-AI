import { createClient } from '@/lib/supabase/server'
import { CheckIn, CheckInWithMeta } from './types'

export async function getCheckIn(hunterId: string, localDate: string): Promise<CheckInWithMeta | null> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('daily_checkins')
    .select('*')
    .eq('hunter_id', hunterId)
    .eq('local_date', localDate)
    .single()

  if (error) {
    if (error.code === 'PGRST116') return null
    throw error
  }

  return data as CheckInWithMeta
}

export async function getRecentCheckIns(hunterId: string, days: number): Promise<CheckInWithMeta[]> {
  const supabase = await createClient()
  const cutoffDate = new Date()
  cutoffDate.setDate(cutoffDate.getDate() - days)
  const cutoffStr = cutoffDate.toISOString().split('T')[0]

  const { data, error } = await supabase
    .from('daily_checkins')
    .select('*')
    .eq('hunter_id', hunterId)
    .gte('local_date', cutoffStr)
    .order('local_date', { ascending: false })

  if (error) throw error
  return (data || []) as CheckInWithMeta[]
}

export async function upsertCheckIn(hunterId: string, localDate: string, checkIn: CheckIn): Promise<CheckInWithMeta> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('daily_checkins')
    .upsert({
      hunter_id: hunterId,
      local_date: localDate,
      ...checkIn,
    })
    .select()
    .single()

  if (error) throw error
  return data as CheckInWithMeta
}

export async function deleteCheckIn(hunterId: string, localDate: string): Promise<void> {
  const supabase = await createClient()
  const { error } = await supabase
    .from('daily_checkins')
    .delete()
    .eq('hunter_id', hunterId)
    .eq('local_date', localDate)

  if (error) throw error
}