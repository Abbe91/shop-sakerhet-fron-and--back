import 'server-only';

import { supabaseAdmin } from '@/lib/supabase/admin';
import { matchesSegment, isCampaignEligible, type SegmentCriteria } from '@/lib/marketing/segment';
import { listSubscribers, toProjection } from './subscribers';

export interface Segment {
  id: string;
  name: string;
  description: string;
  criteria: SegmentCriteria;
  isPreset: boolean;
  matched: number;
  eligible: number;
}

export async function listSegments(): Promise<Segment[]> {
  if (!supabaseAdmin) return [];
  const { data } = await supabaseAdmin.from('segments').select('id, name, description, criteria, is_preset').order('is_preset', { ascending: false }).order('name');
  const segs = (data ?? []) as { id: string; name: string; description: string; criteria: SegmentCriteria; is_preset: boolean }[];

  // Count once over all contacts.
  const rows = await listSubscribers();
  const projections = rows.map(toProjection);
  return segs.map((s) => {
    let matched = 0, eligible = 0;
    for (const p of projections) {
      if (matchesSegment(p, s.criteria)) { matched += 1; if (isCampaignEligible(p)) eligible += 1; }
    }
    return { id: s.id, name: s.name, description: s.description, criteria: s.criteria ?? {}, isPreset: s.is_preset, matched, eligible };
  });
}

export async function getSegment(id: string): Promise<{ id: string; name: string; description: string; criteria: SegmentCriteria; isPreset: boolean } | null> {
  if (!supabaseAdmin) return null;
  const { data } = await supabaseAdmin.from('segments').select('id, name, description, criteria, is_preset').eq('id', id).maybeSingle();
  if (!data) return null;
  const s = data as { id: string; name: string; description: string; criteria: SegmentCriteria; is_preset: boolean };
  return { id: s.id, name: s.name, description: s.description, criteria: s.criteria ?? {}, isPreset: s.is_preset };
}
