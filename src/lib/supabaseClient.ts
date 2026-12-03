import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { HomeGeoFence, SOSEvent, TrustedContact } from '../types/safety';

export function normalizeSupabaseUrl(rawUrl?: string): string {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) return '';
  try {
    const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const parsed = new URL(withScheme);
    return parsed.origin;
  } catch {
    return trimmed
      .replace(/\/+(rest|functions|auth|storage)\/v\d+\/?.*$/i, '')
      .replace(/\/+$/, '');
  }
}

export const cleanSupabaseUrl = normalizeSupabaseUrl(
  import.meta.env.VITE_SUPABASE_URL as string | undefined
);
export const supabaseAnonKey = (
  (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined) || ''
).trim();

export const isSupabaseConfigured = Boolean(cleanSupabaseUrl && supabaseAnonKey);

export const supabase: SupabaseClient | null =
  cleanSupabaseUrl && supabaseAnonKey ? createClient(cleanSupabaseUrl, supabaseAnonKey) : null;

export interface SyncBackupPayload {
  deviceId: string;
  contacts: TrustedContact[];
  sosHistory: SOSEvent[];
  homeGeoFence: HomeGeoFence | null;
  updatedAt: string;
}

export function getOrCreateDeviceId(): string {
  const key = 'saferoute_device_id';
  let existing = localStorage.getItem(key);
  if (!existing) {
    existing = 'sr_' + Math.random().toString(36).slice(2, 11) + Date.now().toString(36);
    localStorage.setItem(key, existing);
  }
  return existing;
}

export async function syncSafetyBackupToSupabase(
  payload: Omit<SyncBackupPayload, 'deviceId' | 'updatedAt'>
): Promise<{ ok: boolean; message: string }> {
  if (!supabase) {
    return {
      ok: false,
      message: 'Local storage active. Add VITE_SUPABASE_URL & VITE_SUPABASE_ANON_KEY for cloud sync.',
    };
  }

  try {
    const deviceId = getOrCreateDeviceId();
    const { error } = await supabase.from('saferoute_backups').upsert(
      {
        device_id: deviceId,
        contacts: payload.contacts,
        sos_history: payload.sosHistory,
        home_geofence: payload.homeGeoFence,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'device_id' }
    );

    if (error) {
      return { ok: false, message: error.message };
    }
    return { ok: true, message: 'Synced to Supabase Vault' };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'Cloud sync unavailable; local data preserved.',
    };
  }
}
