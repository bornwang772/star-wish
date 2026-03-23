import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = 'https://ajjvkfayhnoblgmqymca.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_vlW5c-_M3MxpzNAzfHahHg_nZ2Om51b';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// Generate a persistent anonymous user ID stored in localStorage
function getOrCreateUserId(): string {
  const KEY = 'star_wish_uid';
  let uid = localStorage.getItem(KEY);
  if (!uid) {
    uid = crypto.randomUUID();
    localStorage.setItem(KEY, uid);
  }
  return uid;
}

let currentUid: string | null = null;

export async function initAuth(): Promise<string> {
  currentUid = getOrCreateUserId();
  return currentUid;
}

export function getUid(): string | null {
  return currentUid;
}

export interface StarWishDoc {
  id?: string;
  star_id: number;
  text: string;
  user_id: string;
  topic_pack_id?: string;
  topic_zh?: string;
  topic_en?: string;
  created_at?: string;
}

export interface TopicDoc {
  zh: string;
  en: string;
}

export interface TopicPackDoc {
  pack_id: string;
  topics: TopicDoc[];
}

// Load the currently active topic pack based on active_from time
export async function loadActiveTopicPack(): Promise<TopicPackDoc | null> {
  try {
    const { data, error } = await supabase
      .from('topic_packs')
      .select('pack_id, topics, active_from')
      .lte('active_from', new Date().toISOString())
      .order('active_from', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error) {
      console.error('Load active pack error:', error);
      return null;
    }
    return data;
  } catch (error) {
    console.error('Load active pack error:', error);
    return null;
  }
}

// Insert a new topic pack (Requires RLS INSERT permission)
export async function insertTopicPack(packId: string, activeFrom: string, topics: TopicDoc[]): Promise<boolean> {
  try {
    const { error } = await supabase
      .from('topic_packs')
      .insert({
        pack_id: packId,
        active_from: activeFrom,
        topics: topics
      });

    if (error) {
      console.error('Insert pack error:', error);
      return false;
    }
    return true;
  } catch (e) {
    console.error('Insert pack error:', e);
    return false;
  }
}

// Append topics to the currently active topic pack
export async function appendToActiveTopicPack(packId: string, newTopics: TopicDoc[]): Promise<boolean> {
  try {
    const { data: currentPack, error: fetchError } = await supabase
      .from('topic_packs')
      .select('topics')
      .eq('pack_id', packId)
      .single();

    if (fetchError || !currentPack) {
      console.error('Append fetch pack error:', fetchError);
      return false;
    }

    const updatedTopics = [...(currentPack.topics || []), ...newTopics];

    const { error: updateError } = await supabase
      .from('topic_packs')
      .update({ topics: updatedTopics })
      .eq('pack_id', packId);

    if (updateError) {
      console.error('Append update pack error:', updateError);
      return false;
    }
    return true;
  } catch (err) {
    console.error('Append pack error:', err);
    return false;
  }
}

// Load all messages for a specific star in a specific topic pack
export async function loadStarMessages(starId: number, packId: string): Promise<StarWishDoc[]> {
  try {
    const { data, error } = await supabase
      .from('star_wishes')
      .select('*')
      .eq('star_id', starId)
      .eq('topic_pack_id', packId)
      .order('created_at', { ascending: true })
      .limit(100);

    if (error) {
      console.error('Load messages error:', error);
      return [];
    }
    return data || [];
  } catch (error) {
    console.error('Load messages error:', error);
    return [];
  }
}

// Save a new message
export async function saveMessage(starId: number, text: string, packId: string, topicZh: string, topicEn: string): Promise<StarWishDoc | null> {
  const uid = getUid();
  if (!uid) return null;

  const doc = {
    star_id: starId,
    text,
    user_id: uid,
    topic_pack_id: packId,
    topic_zh: topicZh,
    topic_en: topicEn
  };

  try {
    const { data, error } = await supabase
      .from('star_wishes')
      .insert(doc)
      .select()
      .single();

    if (error) {
      console.error('Save message error:', error);
      return null;
    }
    return data;
  } catch (error) {
    console.error('Save message error:', error);
    return null;
  }
}

// Get list of star IDs that have messages (for glowing)
export async function getGlowingStarIds(): Promise<Set<number>> {
  try {
    const { data, error } = await supabase
      .from('star_wishes')
      .select('star_id')
      .limit(1000);

    if (error) {
      console.error('Get glowing stars error:', error);
      return new Set();
    }

    const ids = new Set<number>();
    (data || []).forEach((doc: any) => {
      ids.add(doc.star_id);
    });
    return ids;
  } catch (error) {
    console.error('Get glowing stars error:', error);
    return new Set();
  }
}
