// Migration script: Supabase → CloudBase
// Run with: node migrate_data.mjs

import { createClient } from '@supabase/supabase-js';
import cloudbase from '@cloudbase/js-sdk';

// ========== Supabase ==========
const SUPABASE_URL = 'https://ajjvkfayhnoblgmqymca.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_vlW5c-_M3MxpzNAzfHahHg_nZ2Om51b';
const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// ========== CloudBase ==========
const ENV_ID = 'my-buddy-project-5fkmbwoce13e960';
const ACCESS_KEY = 'eyJhbGciOiJSUzI1NiIsImtpZCI6IjlkMWRjMzFlLWI0ZDAtNDQ4Yi1hNzZmLWIwY2M2M2Q4MTQ5OCJ9.eyJpc3MiOiJodHRwczovL215LWJ1ZGR5LXByb2plY3QtNWZrbWJ3b2NlMTNlOTYwLmFwLXNoYW5naGFpLnRjYi1hcGkudGVuY2VudGNsb3VkYXBpLmNvbSIsInN1YiI6ImFub24iLCJhdWQiOiJteS1idWRkeS1wcm9qZWN0LTVma21id29jZTEzZTk2MCIsImV4cCI6NDA3NzkxNzQ5MywiaWF0IjoxNzc0MjM0MjkzLCJub25jZSI6ImNlSGVuTVE0VGZ1eHNEMzhNMDVFdGciLCJhdF9oYXNoIjoiY2VIZW5NUTRUZnV4c0QzOE0wNUV0ZyIsIm5hbWUiOiJBbm9ueW1vdXMiLCJzY29wZSI6ImFub255bW91cyIsInByb2plY3RfaWQiOiJteS1idWRkeS1wcm9qZWN0LTVma21id29jZTEzZTk2MCIsIm1ldGEiOnsicGxhdGZvcm0iOiJQdWJsaXNoYWJsZUtleSJ9LCJ1c2VyX3R5cGUiOiIiLCJjbGllbnRfdHlwZSI6ImNsaWVudF91c2VyIiwiaXNfc3lzdGVtX2FkbWluIjpmYWxzZX0.g10GHB4NSUvoF0MaltBxMUFJntVOgCXDXZtrJl7gUydF_HqBzIRcvtgAHjVQJEcQdxqGQHudSInnmz-_a2yPJVT4-XD9P7QYogLYavu0VGRux4_3YHYTXv_dB83kXZb_X0Cvn66bgdUz4AvjT8wjnlzhNwUtqaojRevsJLxSN-fUwOx4WGdiUrqOybcKITNUBVPCl9RECCsLLbIrNRRT0pn0aQWntNNJ9SPi7XS7bD4vqYtGNi_WvOv05MTFKEgzLQ-B_qDxoG8Dvmzf-vLFHn31-sHOI0HFB3h-fz6ZYxJnZtHIje2kjrjfbCVR0oma8kqpOKPXw5rfmVsdd9twRA';

const app = cloudbase.init({
  env: ENV_ID,
  region: 'ap-shanghai',
  accessKey: ACCESS_KEY,
  auth: { detectSessionInUrl: true },
});

const auth = app.auth;
const db = app.database();

async function migrate() {
  // CloudBase anonymous login first
  console.log('🔑 Logging into CloudBase...');
  await auth.signInAnonymously();
  console.log('✅ CloudBase login success');

  // ========== 1. Migrate topic_packs ==========
  console.log('\n📦 Migrating topic_packs...');
  const { data: packs, error: packsError } = await supabase
    .from('topic_packs')
    .select('*')
    .order('active_from', { ascending: true });

  if (packsError) {
    console.error('❌ Failed to fetch topic_packs from Supabase:', packsError);
  } else if (packs && packs.length > 0) {
    for (const pack of packs) {
      const doc = {
        packId: pack.pack_id,
        activeFrom: new Date(pack.active_from).getTime(),
        topics: pack.topics || []
      };
      try {
        await db.collection('topic_packs').add(doc);
        console.log(`  ✅ Migrated pack: ${pack.pack_id} (${doc.topics.length} topics)`);
      } catch (e) {
        console.error(`  ❌ Failed to migrate pack ${pack.pack_id}:`, e);
      }
    }
    console.log(`📦 topic_packs done: ${packs.length} records`);
  } else {
    console.log('  ℹ️  No topic_packs found in Supabase');
  }

  // ========== 2. Migrate star_wishes ==========
  console.log('\n💬 Migrating star_wishes...');
  let offset = 0;
  const batchSize = 500;
  let totalMigrated = 0;

  while (true) {
    const { data: wishes, error: wishesError } = await supabase
      .from('star_wishes')
      .select('*')
      .order('created_at', { ascending: true })
      .range(offset, offset + batchSize - 1);

    if (wishesError) {
      console.error('❌ Failed to fetch star_wishes:', wishesError);
      break;
    }

    if (!wishes || wishes.length === 0) break;

    for (const wish of wishes) {
      const doc = {
        starId: wish.star_id,
        text: wish.text || wish.content || '',
        uid: wish.user_id || wish.author || 'unknown',
        topicPackId: wish.topic_pack_id || 'default',
        topicZh: wish.topic_zh || '',
        topicEn: wish.topic_en || '',
        createdAt: wish.created_at ? new Date(wish.created_at).getTime() : Date.now(),
      };
      try {
        await db.collection('star_wishes').add(doc);
        totalMigrated++;
      } catch (e) {
        console.error(`  ❌ Failed to migrate wish for star ${wish.star_id}:`, e);
      }
    }

    console.log(`  🔄 Batch migrated: ${wishes.length} messages (total: ${totalMigrated})`);
    offset += batchSize;

    if (wishes.length < batchSize) break;
  }

  console.log(`\n✅ Migration complete! ${totalMigrated} messages migrated.`);
}

migrate().catch(console.error);
