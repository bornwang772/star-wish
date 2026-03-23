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

export interface StarWishDoc {
  _id?: string;
  starId: number;
  text: string;
  uid: string;
  createdAt: number;
}

// Load all messages for a specific star
export async function loadStarMessages(starId: number): Promise<StarWishDoc[]> {
  try {
    const result = await db.collection('star_wishes')
      .where({ starId })
      .orderBy('createdAt', 'asc')
      .limit(100)
      .get();

    if (typeof result.code === 'string') {
      console.error('Load messages error:', result);
      return [];
    }
    return (result.data || []) as StarWishDoc[];
  } catch (error) {
    console.error('Load messages error:', error);
    return [];
  }
}

// Save a new message
export async function saveMessage(starId: number, text: string): Promise<StarWishDoc | null> {
  const uid = getUid();
  if (!uid) return null;

  const doc: Omit<StarWishDoc, '_id'> = {
    starId,
    text,
    uid,
    createdAt: Date.now(),
  };

  try {
    const result = await db.collection('star_wishes').add(doc);
    if (typeof result.code === 'string') {
      console.error('Save message error:', result);
      return null;
    }
    return { ...doc, _id: result.id } as StarWishDoc;
  } catch (error) {
    console.error('Save message error:', error);
    return null;
  }
}

// Get list of star IDs that have messages (for glowing)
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
