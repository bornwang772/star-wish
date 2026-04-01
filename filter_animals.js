import fs from 'fs';
const dumpPath = '/tmp/supabase_dump.json';

if (!fs.existsSync(dumpPath)) {
  console.error('Run dump first!');
  process.exit(1);
}

const dump = JSON.parse(fs.readFileSync(dumpPath, 'utf-8'));
const keywords = ['动物','猫','狗','鸟','鱼','兔','鸡','鸭','猪','牛','羊','马','蛇','虫','蝴蝶','蚂蚁','恐龙','鲸','海豚','宠物','企鹅','乌鸦','柯基','拉布拉多','水豚','熊猫','animal','cat','dog','bird','fish','pet','dinosaur','whale','dolphin','penguin'];

dump.packs.forEach(pack => {
  const before = pack.topics.length;
  const filtered = pack.topics.filter(t => {
    const text = (t.zh + t.en).toLowerCase();
    return !keywords.some(k => text.includes(k));
  });
  console.log(`${pack.pack_id}: ${before} -> ${filtered.length} (removed ${before - filtered.length})`);
  const doc = { packId: pack.pack_id, activeFrom: new Date(pack.active_from).getTime(), topics: filtered };
  fs.writeFileSync(`/tmp/pack_clean_${pack.pack_id}.json`, JSON.stringify([doc])); // Wrap in array for mcporter
});
console.log('Done writing clean packs.');
