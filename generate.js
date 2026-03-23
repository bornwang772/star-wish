import fs from 'fs';

const items = [
  { zh: "一台永不没电的相机", en: "a camera that never runs out of battery" },
  { zh: "一整箱的盲盒", en: "a whole box of blind boxes" },
  { zh: "一部能预知明天的手机", en: "a phone that can predict tomorrow" },
  { zh: "一把能隐形的伞", en: "an invisible umbrella" },
  { zh: "一瓶让人说真话的药水", en: "a potion of truth" },
  { zh: "一张可以飞的魔毯", en: "a flying magic carpet" },
  { zh: "一个装满回忆的玻璃罐", en: "a glass jar full of memories" },
  { zh: "一台能倒流五秒的怀表", en: "a pocket watch that rewinds 5s" },
  { zh: "一袋可以种出云朵的种子", en: "a bag of cloud seeds" },
  { zh: "一根能画出真实物品的画笔", en: "a magic paintbrush" },
  { zh: "一本空白的未来日记", en: "a blank diary of the future" },
  { zh: "一个装满星星的瓶子", en: "a bottle full of stars" }
];

const places = [
  { zh: "无人岛的灯塔", en: "a lighthouse on a deserted island" },
  { zh: "赛博朋克的霓虹夜市", en: "a cyberpunk neon night market" },
  { zh: "深海的玻璃观景房", en: "an underwater glass room" },
  { zh: "月球背面的游乐园", en: "an amusement park on the moon" },
  { zh: "悬浮在半空的城堡", en: "a castle floating in mid-air" },
  { zh: "充满魔法的对角巷", en: "a magical alleyway" },
  { zh: "长满发光蘑菇的古老森林", en: "an ancient glowing forest" },
  { zh: "极光下的玻璃冰屋", en: "a glass igloo under the aurora" },
  { zh: "时间静止的博物馆", en: "a museum where time stands still" },
  { zh: "世界尽头的咖啡馆", en: "a cafe at the end of the world" },
  { zh: "云端的图书馆", en: "a library in the clouds" },
  { zh: "永不天亮的城市", en: "a city where dawn never breaks" }
];

const animals = [
  { zh: "会说话的拉布拉多", en: "a talking Labrador" },
  { zh: "拥有人类智商的企鹅", en: "a genius penguin" },
  { zh: "打着领结的猫头鹰", en: "an owl wearing a bowtie" },
  { zh: "可以变色的变色龙", en: "a vivid chameleon" },
  { zh: "懒洋洋的水豚", en: "a lazy capybara" },
  { zh: "喜欢收集宝石的乌鸦", en: "a gem-collecting crow" },
  { zh: "半透明的小狗", en: "a translucent puppy" },
  { zh: "脾气暴躁的橘猫", en: "a grumpy orange cat" },
  { zh: "能听懂音乐的海豚", en: "a musical dolphin" },
  { zh: "每天送花的松鼠", en: "a flower-bringing squirrel" },
  { zh: "带着护目镜的柯基", en: "a corgi wearing goggles" },
  { zh: "打着哈欠的小熊猫", en: "a yawning red panda" }
];

let pool = [];

for (const item of items) {
  for (const place of places) {
    for (const animal of animals) {
       pool.push({
         zh: `假如我们带上${item.zh}去${place.zh}，却遇到了一只${animal.zh}，你觉得谁会先跑？`,
         en: `If we took ${item.en} to ${place.en} but met ${animal.en}, who do you think would run first?`
       });
       pool.push({
         zh: `在${place.zh}里，如果${animal.zh}偷走了你的${item.zh}，你会怎么哄它还给你？`,
         en: `In ${place.en}, if ${animal.en} stole your ${item.en}, how would you coax it back?`
       });
       pool.push({
         zh: `要是有一只${animal.zh}要用${item.zh}跟你换入场券去${place.zh}，你会同意吗？`,
         en: `If ${animal.en} offered you ${item.en} for a ticket to ${place.en}, would you agree?`
       });
    }
  }
}

// 12 * 12 * 12 * 3 = 5184 unique entries.
for (let i = pool.length - 1; i > 0; i--) {
  const j = Math.floor(Math.random() * (i + 1));
  [pool[i], pool[j]] = [pool[j], pool[i]];
}

const final1000 = pool.slice(0, 1000);

fs.writeFileSync('topics_1000.json', JSON.stringify(final1000, null, 2), 'utf-8');
console.log('Successfully generated exactly 1000 topics!');
