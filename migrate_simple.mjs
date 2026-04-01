// Simple migration: reads dump and writes to CloudBase
// Run: node migrate_simple.mjs

import { readFileSync } from 'fs';
import cloudbase from '@cloudbase/js-sdk';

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

async function run() {
  console.log('🔑 Logging into CloudBase...');
  await auth.signInAnonymously();
  console.log('✅ CloudBase login success');

  const dump = JSON.parse(readFileSync('/tmp/supabase_dump.json', 'utf-8'));

  // 1. Migrate topic_packs
  console.log(`\n📦 Migrating ${dump.packs.length} topic_packs...`);
  for (const pack of dump.packs) {
    const doc = {
      packId: pack.pack_id,
      activeFrom: new Date(pack.active_from).getTime(),
      topics: pack.topics || []
    };
    const result = await db.collection('topic_packs').add(doc);
    if (typeof result.code === 'string') {
      console.error(`  ❌ Failed: ${pack.pack_id}`, result);
    } else {
      console.log(`  ✅ ${pack.pack_id} (${doc.topics.length} topics)`);
    }
  }

  // 2. Migrate star_wishes
  console.log(`\n💬 Migrating ${dump.wishes.length} star_wishes...`);
  for (const wish of dump.wishes) {
    const doc = {
      starId: wish.star_id,
      text: wish.text || wish.content || '',
      uid: wish.user_id || wish.author || 'unknown',
      topicPackId: wish.topic_pack_id || 'default',
      topicZh: wish.topic_zh || '',
      topicEn: wish.topic_en || '',
      createdAt: wish.created_at ? new Date(wish.created_at).getTime() : Date.now(),
    };
    const result = await db.collection('star_wishes').add(doc);
    if (typeof result.code === 'string') {
      console.error(`  ❌ Failed star ${wish.star_id}`, result);
    } else {
      console.log(`  ✅ star_id=${wish.star_id}`);
    }
  }

  console.log('\n🎉 Migration complete!');
  process.exit(0);
}

run().catch(e => { console.error(e); process.exit(1); });
