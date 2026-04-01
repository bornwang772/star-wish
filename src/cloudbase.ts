import cloudbase from '@cloudbase/js-sdk';

const ENV_ID = 'my-buddy-project-5fkmbwoce13e960';
const REGION = 'ap-shanghai';
const ACCESS_KEY = 'eyJhbGciOiJSUzI1NiIsImtpZCI6IjlkMWRjMzFlLWI0ZDAtNDQ4Yi1hNzZmLWIwY2M2M2Q4MTQ5OCJ9.eyJpc3MiOiJodHRwczovL215LWJ1ZGR5LXByb2plY3QtNWZrbWJ3b2NlMTNlOTYwLmFwLXNoYW5naGFpLnRjYi1hcGkudGVuY2VudGNsb3VkYXBpLmNvbSIsInN1YiI6ImFub24iLCJhdWQiOiJteS1idWRkeS1wcm9qZWN0LTVma21id29jZTEzZTk2MCIsImV4cCI6NDA3NzkxNzQ5MywiaWF0IjoxNzc0MjM0MjkzLCJub25jZSI6ImNlSGVuTVE0VGZ1eHNEMzhNMDVFdGciLCJhdF9oYXNoIjoiY2VIZW5NUTRUZnV4c0QzOE0wNUV0ZyIsIm5hbWUiOiJBbm9ueW1vdXMiLCJzY29wZSI6ImFub255bW91cyIsInByb2plY3RfaWQiOiJteS1idWRkeS1wcm9qZWN0LTVma21id29jZTEzZTk2MCIsIm1ldGEiOnsicGxhdGZvcm0iOiJQdWJsaXNoYWJsZUtleSJ9LCJ1c2VyX3R5cGUiOiIiLCJjbGllbnRfdHlwZSI6ImNsaWVudF91c2VyIiwiaXNfc3lzdGVtX2FkbWluIjpmYWxzZX0.g10GHB4NSUvoF0MaltBxMUFJntVOgCXDXZtrJl7gUydF_HqBzIRcvtgAHjVQJEcQdxqGQHudSInnmz-_a2yPJVT4-XD9P7QYogLYavu0VGRux4_3YHYTXv_dB83kXZb_X0Cvn66bgdUz4AvjT8wjnlzhNwUtqaojRevsJLxSN-fUwOx4WGdiUrqOybcKITNUBVPCl9RECCsLLbIrNRRT0pn0aQWntNNJ9SPi7XS7bD4vqYtGNi_WvOv05MTFKEgzLQ-B_qDxoG8Dvmzf-vLFHn31-sHOI0HFB3h-fz6ZYxJnZtHIje2kjrjfbCVR0oma8kqpOKPXw5rfmVsdd9twRA';

const app = cloudbase.init({
  env: ENV_ID,
  region: REGION,
  accessKey: ACCESS_KEY,
  auth: { detectSessionInUrl: true },
});

const auth = app.auth;
const db = app.database();
const _ = db.command;

let currentUid: string | null = null;

export async function initAuth(): Promise<string> {
  try {
    const { data, error } = await auth.getSession();
    if (data?.session?.user) {
      currentUid = data.session.user.id;
      return currentUid;
    }
  } catch (e) {
    // Not logged in, proceed with anonymous login
  }

  const { data, error } = await auth.signInAnonymously();
  if (error) {
    console.error('Anonymous login failed:', error);
    throw error;
  }
  
  const session = await auth.getSession();
  currentUid = session.data?.session?.user?.id || null;
  return currentUid || '';
}

export function getUid(): string | null {
  return currentUid;
}

// ========== interfaces matching supabase.ts ==========

export interface StarWishDoc {
  _id?: string;
  id?: string; // alias for compatibility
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

// ========== Topic Packs ==========

export async function loadActiveTopicPack(): Promise<TopicPackDoc | null> {
  try {
    const now = Date.now();
    const result = await db.collection('topic_packs')
      .where({
        activeFrom: _.lte(now)
      })
      .orderBy('activeFrom', 'desc')
      .limit(1)
      .get();

    if (typeof result.code === 'string' || !result.data || result.data.length === 0) {
      return null;
    }

    const doc = result.data[0];
    return {
      pack_id: doc.packId,
      topics: doc.topics || []
    };
  } catch (error) {
    console.error('Load active pack error:', error);
    return null;
  }
}

export async function insertTopicPack(packId: string, activeFrom: string, topics: TopicDoc[]): Promise<boolean> {
  try {
    const result = await db.collection('topic_packs').add({
      packId,
      activeFrom: new Date(activeFrom).getTime(),
      topics
    });

    if (typeof result.code === 'string') {
      console.error('Insert pack error:', result);
      return false;
    }
    return true;
  } catch (e) {
    console.error('Insert pack error:', e);
    return false;
  }
}

export async function appendToActiveTopicPack(packId: string, newTopics: TopicDoc[]): Promise<boolean> {
  try {
    const result = await db.collection('topic_packs')
      .where({ packId })
      .limit(1)
      .get();

    if (typeof result.code === 'string' || !result.data || result.data.length === 0) {
      console.error('Append fetch pack error: pack not found');
      return false;
    }

    const currentDoc = result.data[0];
    const updatedTopics = [...(currentDoc.topics || []), ...newTopics];

    const updateResult = await db.collection('topic_packs')
      .where({ packId })
      .update({
        topics: updatedTopics
      });

    if (typeof updateResult.code === 'string') {
      console.error('Append update pack error:', updateResult);
      return false;
    }
    return true;
  } catch (err) {
    console.error('Append pack error:', err);
    return false;
  }
}

// ========== Messages ==========

export async function loadStarMessages(starId: number, packId: string): Promise<StarWishDoc[]> {
  try {
    const result = await db.collection('star_wishes')
      .where({
        starId,
        topicPackId: packId
      })
      .orderBy('createdAt', 'asc')
      .limit(100)
      .get();

    if (typeof result.code === 'string') {
      console.error('Load messages error:', result);
      return [];
    }

    // Map CloudBase field names to the interface expected by App.tsx
    return (result.data || []).map((doc: any) => ({
      id: doc._id,
      star_id: doc.starId,
      text: doc.text,
      user_id: doc.uid,
      topic_pack_id: doc.topicPackId,
      topic_zh: doc.topicZh,
      topic_en: doc.topicEn,
      created_at: doc.createdAt ? new Date(doc.createdAt).toISOString() : undefined,
    }));
  } catch (error) {
    console.error('Load messages error:', error);
    return [];
  }
}

export async function saveMessage(starId: number, text: string, packId: string, topicZh: string, topicEn: string): Promise<StarWishDoc | null> {
  const uid = getUid();
  if (!uid) return null;

  const doc = {
    starId,
    text,
    uid,
    topicPackId: packId,
    topicZh: topicZh,
    topicEn: topicEn,
    createdAt: Date.now(),
  };

  try {
    const result = await db.collection('star_wishes').add(doc);
    if (typeof result.code === 'string') {
      console.error('Save message error:', result);
      return null;
    }
    return {
      id: result.id,
      star_id: starId,
      text,
      user_id: uid,
      topic_pack_id: packId,
      topic_zh: topicZh,
      topic_en: topicEn,
      created_at: new Date(doc.createdAt).toISOString(),
    };
  } catch (error) {
    console.error('Save message error:', error);
    return null;
  }
}

export async function getGlowingStarIds(): Promise<Set<number>> {
  try {
    const result = await db.collection('star_wishes')
      .field({ starId: true })
      .limit(1000)
      .get();

    if (typeof result.code === 'string') {
      return new Set();
    }

    const ids = new Set<number>();
    (result.data || []).forEach((doc: any) => {
      ids.add(doc.starId);
    });
    return ids;
  } catch (error) {
    console.error('Get glowing stars error:', error);
    return new Set();
  }
}

export { db };
