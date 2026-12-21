import { createClient } from '@/lib/supabase/server'
import { HunterProfile, HunterProfileSchema } from './types'

function toDbProfilePayload(profile: Partial<HunterProfile>) {
  const { gender, ...rest } = profile
  return {
    ...rest,
    ...(rest.sex === undefined && gender !== undefined ? { sex: gender } : {}),
  }
}

export async function getProfile(hunterId: string): Promise<HunterProfile | null> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('hunter_profiles')
    .select('*')
    .eq('id', hunterId)
    .single()

  if (error) {
    if (error.code === 'PGRST116') return null // No rows returned
    throw error
  }

  return HunterProfileSchema.parse(data)
}

export async function createProfile(profile: HunterProfile): Promise<HunterProfile> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('hunter_profiles')
    .insert(toDbProfilePayload(profile))
    .select()
    .single()

  if (error) throw error
  return HunterProfileSchema.parse(data)
}

export async function updateProfile(hunterId: string, updates: Partial<HunterProfile>): Promise<HunterProfile> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('hunter_profiles')
    .update({ ...toDbProfilePayload(updates), updated_at: new Date().toISOString() })
    .eq('id', hunterId)
    .select()
    .single()

  if (error) throw error
  return HunterProfileSchema.parse(data)
}

export async function deleteProfile(hunterId: string): Promise<void> {
  const supabase = await createClient()
  const { error } = await supabase
    .from('hunter_profiles')
    .delete()
    .eq('id', hunterId)

  if (error) throw error
}

export async function profileExists(hunterId: string): Promise<boolean> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('hunter_profiles')
    .select('id')
    .eq('id', hunterId)
    .single()

  if (error) {
    if (error.code === 'PGRST116') return false
    throw error
  }
  return !!data
}