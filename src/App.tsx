/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Send, X, Sparkles, Loader2, Lock } from 'lucide-react';
import { initAuth, getUid, loadStarMessages, saveMessage, getGlowingStarIds, loadActiveTopicPack, insertTopicPack, appendToActiveTopicPack, type StarWishDoc, type TopicPackDoc } from './cloudbase';

const W = 4000;
const NUM_STARS = 1000;

function hashCode(str: string): number {
  let hash = 0;
  for (let i = 0, len = str.length; i < len; i++) {
    let chr = str.charCodeAt(i);
    hash = (hash << 5) - hash + chr;
    hash |= 0;
  }
  return Math.abs(hash);
}

const FALLBACK_TOPICS = [
  { zh: "如果人类可以冬眠，你会选择在哪个世纪醒来？", en: "If humans could hibernate, which century would you wake up in?" },
  { zh: "假如重力突然消失5分钟，你第一件事做什么？", en: "If gravity disappeared for 5 minutes, what's the first thing you'd do?" },
  { zh: "如果云朵是有味道的，你觉得今天的云是什么味？", en: "If clouds had flavors, what would today's cloud taste like?" },
  { zh: "如果可以给地球换一个颜色，你会换成什么？", en: "If you could change the Earth's color, what would it be?" },
  { zh: "假如动物都会说话，你最不想和哪种动物聊天？", en: "If animals could talk, which one would you avoid chatting with?" },
  { zh: "如果你的梦境可以被录制下来当电影看，票房会高吗？", en: "If your dreams were recorded as movies, would they be blockbusters?" },
  { zh: "外星人突然造访地球，要求你推荐一道地球美食，你会选什么？", en: "Aliens visit Earth and ask for one dish. What do you recommend?" },
  { zh: "如果时间可以像录像带一样倒退，你想回到哪个瞬间？", en: "If time could rewind like a tape, which moment would you return to?" },
  { zh: "假如你可以拥有一个无用的超能力，你希望是什么？", en: "If you could have a useless superpower, what would it be?" },
  { zh: "如果所有的植物都会发光，夜晚的世界会是什么样？", en: "If all plants glowed, what would the night world look like?" },
  { zh: "如果你是一颗星星，你觉得自己在宇宙中是什么性格？", en: "If you were a star, what would your personality be in the universe?" },
  { zh: "假如明天世界末日，你今天晚上吃什么？", en: "If the world ends tomorrow, what's for dinner tonight?" },
  { zh: "如果情绪有颜色，你现在的颜色是什么？", en: "If emotions had colors, what color are you right now?" },
  { zh: "如果你可以和十年前的自己通一分钟电话，你会说什么？", en: "If you had a 1-minute call with your past self from 10 years ago, what would you say?" },
  { zh: "假如你可以变成任何一种自然现象，你希望是什么？", en: "If you could become any natural phenomenon, what would you be?" },
  { zh: "如果有一扇任意门，你现在最想去哪里？", en: "If you had a magic door to anywhere, where would you go right now?" },
  { zh: "假如你可以和历史上的任何一个人共进晚餐，你会选谁？", en: "If you could have dinner with any historical figure, who would it be?" },
  { zh: "如果你能听懂一种物品的语言，你希望是什么？", en: "If you could understand the language of one object, what would it be?" },
  { zh: "如果每天可以多出第25个小时，你会用来做什么？", en: "If there were a 25th hour every day, how would you spend it?" },
  { zh: "假如你可以把一段记忆存进漂流瓶，你会存哪一段？", en: "If you could put one memory in a message in a bottle, which would it be?" }
];

export interface Message {
  id: string;
  text: string;
  user_id: string; // Using user_id directly from Supabase
}

export interface StarData {
  id: number;
  x: number;
  y: number;
  size: number;
  phase: number;
  speed: number;
  topic: { zh: string, en: string };
  messages: Message[];
  isGlowing: boolean;
  connections: number[];
  animState: 'idle' | 'falling' | 'returning';
  animProgress: number;
  animStartX: number;
  animStartY: number;
  animCurveDir: number;
}

const drawStar = (
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  alpha: number,
  isGlowing: boolean
) => {
  ctx.save();
  ctx.beginPath();
  ctx.translate(x, y);
  for (let i = 0; i < 4; i++) {
    ctx.lineTo(0, -radius);
    ctx.quadraticCurveTo(0, 0, radius, 0);
    ctx.rotate(Math.PI / 2);
  }
  ctx.closePath();
  if (isGlowing) {
    ctx.fillStyle = `rgba(255, 215, 0, ${alpha})`;
    ctx.shadowColor = 'rgba(255, 215, 0, 0.8)';
    ctx.shadowBlur = 15;
  } else {
    ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`;
    ctx.shadowBlur = 0;
  }
  ctx.fill();
  ctx.restore();
};

const getBezier = (p0: number, p1: number, p2: number, t: number) => {
  return (1 - t) * (1 - t) * p0 + 2 * (1 - t) * t * p1 + t * t * p2;
};

const PASSWORD_NORMAL = '0114';
const PASSWORD_ADMIN = '1221';

function PasswordGate({ onUnlock }: { onUnlock: (isAdmin: boolean) => void }) {
  const [digits, setDigits] = useState<string[]>(['', '', '', '']);
  const [shake, setShake] = useState(false);
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

  useEffect(() => {
    inputRefs.current[0]?.focus();
  }, []);

  const handleChange = (index: number, value: string) => {
    if (!/^\d*$/.test(value)) return;
    const newDigits = [...digits];
    newDigits[index] = value.slice(-1);
    setDigits(newDigits);

    if (value && index < 3) {
      inputRefs.current[index + 1]?.focus();
    }

    // Check password when all digits entered
    if (index === 3 && value) {
      const code = [...newDigits.slice(0, 3), value.slice(-1)].join('');
      if (code === PASSWORD_NORMAL) {
        setTimeout(() => onUnlock(false), 300);
      } else if (code === PASSWORD_ADMIN) {
        setTimeout(() => onUnlock(true), 300);
      } else {
        setShake(true);
        setTimeout(() => {
          setShake(false);
          setDigits(['', '', '', '']);
          inputRefs.current[0]?.focus();
        }, 500);
      }
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent) => {
    if (e.key === 'Backspace' && !digits[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  const handlePaste = (e: React.ClipboardEvent) => {
    const pastedData = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 4);
    if (pastedData.length === 4) {
      e.preventDefault();
      setDigits(pastedData.split(''));
      if (pastedData === PASSWORD_NORMAL) {
        setTimeout(() => onUnlock(false), 300);
      } else if (pastedData === PASSWORD_ADMIN) {
        setTimeout(() => onUnlock(true), 300);
      } else {
        setShake(true);
        setTimeout(() => {
          setShake(false);
          setDigits(['', '', '', '']);
          inputRefs.current[0]?.focus();
        }, 500);
      }
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 bg-[#05050a] flex flex-col items-center justify-center z-50"
    >
      {/* Floating particles background */}
      <div className="absolute inset-0 overflow-hidden">
        {Array.from({ length: 30 }).map((_, i) => (
          <motion.div
            key={i}
            className="absolute w-1 h-1 rounded-full bg-white/20"
            style={{
              left: `${Math.random() * 100}%`,
              top: `${Math.random() * 100}%`,
            }}
            animate={{
              y: [0, -30, 0],
              opacity: [0.1, 0.4, 0.1],
            }}
            transition={{
              duration: 3 + Math.random() * 4,
              repeat: Infinity,
              delay: Math.random() * 3,
            }}
          />
        ))}
      </div>

      <motion.div
        initial={{ y: 20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ delay: 0.2 }}
        className="relative z-10 flex flex-col items-center"
      >
        <motion.div
          className="mb-8 p-4 rounded-full border border-white/10 bg-white/5"
          animate={{ boxShadow: ['0 0 20px rgba(255,215,0,0)', '0 0 20px rgba(255,215,0,0.15)', '0 0 20px rgba(255,215,0,0)'] }}
          transition={{ duration: 3, repeat: Infinity }}
        >
          <Lock className="text-white/60" size={28} />
        </motion.div>

        <h1 className="text-white/80 text-lg font-extralight tracking-[0.3em] mb-2">
          星 空 密 码
        </h1>
        <p className="text-white/30 text-xs font-extralight tracking-widest mb-10">
          输入密码，开启星空之旅
        </p>

        <motion.div
          className="flex gap-4"
          animate={shake ? { x: [-12, 12, -8, 8, -4, 4, 0] } : {}}
          transition={{ duration: 0.4 }}
        >
          {digits.map((digit, i) => (
            <input
              key={i}
              ref={(el) => { inputRefs.current[i] = el; }}
              type="tel"
              inputMode="numeric"
              maxLength={1}
              value={digit}
              onChange={(e) => handleChange(i, e.target.value)}
              onKeyDown={(e) => handleKeyDown(i, e)}
              onPaste={handlePaste}
              aria-label={`Digit ${i + 1}`}
              className={`w-14 h-16 text-center text-2xl font-light rounded-xl border bg-white/5 text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-white/30 transition-all duration-300 ${
                shake
                  ? 'border-red-400/50 bg-red-500/10'
                  : digit
                    ? 'border-yellow-400/30 bg-yellow-500/5 shadow-[0_0_15px_rgba(255,215,0,0.1)]'
                    : 'border-white/10'
              }`}
            />
          ))}
        </motion.div>

        <motion.p
          className="mt-8 text-white/20 text-[10px] tracking-[0.2em] font-extralight"
          animate={{ opacity: [0.2, 0.5, 0.2] }}
          transition={{ duration: 4, repeat: Infinity }}
        >
          ✦ ENTER THE STARLIGHT ✦
        </motion.p>
      </motion.div>
    </motion.div>
  );
}

function WelcomeScreen({ onComplete }: { onComplete: () => void }) {
  useEffect(() => {
    // 增加停留时间，让文字消失得更慢、更从容
    const timer = setTimeout(onComplete, 4500); 
    return () => clearTimeout(timer);
  }, [onComplete]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 1.5, ease: 'easeInOut' }} // 消失过程变慢变柔和
      className="fixed inset-0 bg-[#05050a] flex items-center justify-center z-50 overflow-hidden"
    >
      <div className="text-center relative">
        {/* 背景柔和光晕，增加精致感 */}
        <motion.div 
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.5, duration: 2 }}
          className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[30vw] h-[30vw] min-w-[300px] bg-amber-500/5 blur-[80px] rounded-full pointer-events-none"
        />

        <motion.h1
          initial={{ opacity: 0, y: 15, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ delay: 0.3, duration: 1.5, ease: 'easeOut' }}
          className="text-4xl md:text-5xl font-thin text-white tracking-[0.15em] relative z-10"
        >
          hi{' '}
          <span className="bg-gradient-to-r from-yellow-100 via-amber-200 to-yellow-100 bg-clip-text text-transparent drop-shadow-[0_0_15px_rgba(251,191,36,0.3)]">
            susie
          </span>
        </motion.h1>

        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 1.5, duration: 1.5 }}
          className="mt-8 flex items-center justify-center gap-3 relative z-10"
        >
          <motion.span
            className="text-white/40 text-xs md:text-sm font-light tracking-[0.4em]"
            animate={{ opacity: [0.3, 0.8, 0.3] }}
            transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
          >
            ✦ 星空为你而亮 ✦
          </motion.span>
        </motion.div>

        {/* Sparkle dots - slower and more delicate */}
        {Array.from({ length: 6 }).map((_, i) => (
          <motion.div
            key={i}
            className="absolute w-[2px] h-[2px] rounded-full bg-yellow-200/40"
            style={{
              left: `${20 + Math.random() * 60}%`,
              top: `${20 + Math.random() * 60}%`,
            }}
            initial={{ opacity: 0, scale: 0 }}
            animate={{ opacity: [0, 0.6, 0], scale: [0, 1, 0] }}
            transition={{
              duration: 2,
              delay: 0.5 + i * 0.4,
              repeat: Infinity,
              repeatDelay: 3,
            }}
          />
        ))}
      </div>
    </motion.div>
  );
}

function AdminPanel({ onClose, activePack }: { onClose: () => void; activePack: TopicPackDoc | null }) {
  const [inputText, setInputText] = useState('');
  const [apiKey, setApiKey] = useState(() => localStorage.getItem('admin_gemini_key') || '');
  const [publishing, setPublishing] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const handlePublish = async (isAppend: boolean) => {
    try {
      setErrorMsg('');
      setStatusMsg('');
      const lines = inputText.split('\\n').map(l => l.trim()).filter(l => l);
      if (lines.length === 0) {
        throw new Error('请输入至少一行中文问题。');
      }
      if (!apiKey) {
        throw new Error('必须输入大模型 API Key 才能自动翻译。');
      }
      if (isAppend && !activePack) {
        throw new Error('当前没有生效的星空题包，无法追加，请使用"发布全新赛季"。');
      }

      setPublishing(true);
      localStorage.setItem('admin_gemini_key', apiKey);
      setStatusMsg('🚀 正在调用 Gemini 返回翻译并格式化...');

      const prompt = `Translate the following Chinese questions to English, and return a JSON array of objects. Each object must have "zh" and "en" string properties. 
Only return the valid JSON, no markdown formatting, no extra text.
Questions:
${lines.join('\\n')}`;

      // Call Gemini 2.5 Flash API
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          contents: [{
            parts: [{ text: prompt }]
          }],
          generationConfig: {
            temperature: 0.3
          }
        })
      });

      if (!res.ok) {
        const err = await res.text();
        throw new Error(`Gemini 请求失败 (状态码: ${res.status}): ${err}`);
      }

      const data = await res.json();
      let aiText = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
      
      // Attempt to clean markdown backticks if AI still includes them
      if (aiText.startsWith('\`\`\`json')) aiText = aiText.substring(7);
      if (aiText.startsWith('\`\`\`')) aiText = aiText.substring(3);
      if (aiText.endsWith('\`\`\`')) aiText = aiText.substring(0, aiText.length - 3);
      aiText = aiText.trim();

      let parsed;
      try {
        parsed = JSON.parse(aiText);
      } catch (e: any) {
        throw new Error('AI 返回的数据无法解析为 JSON，请重试。返回内容: ' + aiText);
      }
      
      if (!Array.isArray(parsed) || parsed.length === 0) {
        throw new Error('翻译结果格式不对，必须是数组。');
      }

      if (isAppend) {
        setStatusMsg('🪐 正在追加至当前星空...');
        const dbRes = await appendToActiveTopicPack(activePack!.pack_id, parsed);
        if (dbRes) {
          alert('追加成功！共新增了 ' + parsed.length + ' 道新题，仅新留言会受影响。页面即将刷新！');
          window.location.reload();
        } else {
          throw new Error('Supabase 追加失败。请确认是否开启了 topics_packs 的 UPDATE RLS 权限。');
        }
      } else {
        setStatusMsg('🪐 正在保存至全新星空...');
        const now = new Date();
        const pad = (n: number) => n.toString().padStart(2, '0');
        const packId = `pack_${now.getFullYear()}${pad(now.getMonth()+1)}${pad(now.getDate())}_${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
        
        const dbRes = await insertTopicPack(packId, now.toISOString(), parsed);
        if (dbRes) {
          alert('发布成功！新赛季已开启，共上传了 ' + parsed.length + ' 道题。页面即将刷新！');
          window.location.reload();
        } else {
          throw new Error('Supabase 写入失败。请确认是否开启了 topics_packs 的 INSERT RLS 权限。');
        }
      }
    } catch (e: any) {
      setErrorMsg(e.message);
      setStatusMsg('');
    } finally {
      setPublishing(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div className="bg-[#111116] border border-white/10 rounded-2xl p-6 w-full max-w-lg shadow-2xl flex flex-col items-center">
        <div className="w-full flex justify-between items-center mb-4">
          <h2 className="text-white text-lg font-light tracking-widest">后台发布中心 (AI 加持)</h2>
          <button onClick={onClose} className="text-white/50 hover:text-white transition-colors" disabled={publishing}>
            <X size={24} />
          </button>
        </div>
        
        <div className="w-full mb-4">
          <label className="text-white/40 text-xs mb-1 block">Gemini API Key (存储在本地)</label>
          <input
            type="password"
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            className="w-full bg-white/5 border border-white/10 rounded-lg p-2 text-white/80 text-sm focus:outline-none focus:border-white/30"
            placeholder="AIzaSy..."
          />
        </div>

        <p className="w-full text-white/40 text-xs mb-2 font-light leading-relaxed">
          直接输入中文问题，**每行一道题**。<br/>
          你可以选择【追加问题】（不影响已有的老星星）或者【重置新赛季】（清空当前话题大洗牌）。
        </p>
        <textarea
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          className="w-full h-40 bg-white/5 border border-white/10 rounded-xl p-3 text-white/80 text-sm leading-relaxed focus:outline-none focus:border-white/30 mb-4 resize-none"
          placeholder="假如可以选择重来，你希望能保留什么记忆？\\n如果我们能一起去火星，你第一件事想干嘛？\\n..."
        />
        
        {statusMsg && <p className="w-full text-blue-400 text-xs mb-4 text-center">{statusMsg}</p>}
        {errorMsg && <p className="w-full text-red-400 text-xs mb-4">{errorMsg}</p>}
        
        <div className="w-full flex gap-3">
          <button
            onClick={() => handlePublish(true)}
            disabled={publishing || !inputText.trim() || !apiKey.trim()}
            className="flex-1 py-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-white text-sm font-light tracking-widest transition-colors disabled:opacity-50 flex justify-center items-center gap-2"
          >
            {publishing ? <Loader2 className="animate-spin" size={16} /> : '追加到当前星空'}
          </button>
          
          <button
            onClick={() => handlePublish(false)}
            disabled={publishing || !inputText.trim() || !apiKey.trim()}
            className="flex-1 py-3 rounded-xl bg-blue-600/80 hover:bg-blue-600 border border-blue-400/50 text-white text-sm font-light tracking-widest transition-colors disabled:opacity-50 flex justify-center items-center gap-2"
          >
            {publishing ? <Loader2 className="animate-spin" size={16} /> : '发布重置全新赛季'}
          </button>
        </div>
      </div>
    </motion.div>
  );
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const starsRef = useRef<StarData[]>([]);
  const cameraXRef = useRef(0);
  const isDraggingRef = useRef(false);
  const lastXRef = useRef(0);
  const velocityRef = useRef(0);
  const touchStartRef = useRef({ x: 0, y: 0 });
  const chatVisibleRef = useRef(false);

  const [appPhase, setAppPhase] = useState<'locked' | 'welcome' | 'app'>('locked');
  const [chatVisible, setChatVisible] = useState(false);
  const [selectedStar, setSelectedStar] = useState<StarData | null>(null);
  const [inputValue, setInputValue] = useState('');
  const [language, setLanguage] = useState<'en' | 'zh'>('zh');
  const [authReady, setAuthReady] = useState(false);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [sending, setSending] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [showAdminPanel, setShowAdminPanel] = useState(false);
  const activePackRef = useRef<TopicPackDoc | null>(null);


  // Sync ref
  useEffect(() => {
    chatVisibleRef.current = chatVisible;
  }, [chatVisible]);

  // Init CloudBase auth + stars
  useEffect(() => {
    const height = window.innerHeight;
    const stars: StarData[] = Array.from({ length: NUM_STARS }).map((_, i) => ({
      id: i,
      x: Math.random() * W,
      y: Math.random() * (height * 0.75),
      size: Math.random() * 2 + 1,
      phase: Math.random() * Math.PI * 2,
      speed: Math.random() * 0.01 + 0.005,
      topic: FALLBACK_TOPICS[Math.floor(Math.random() * FALLBACK_TOPICS.length)],
      messages: [],
      isGlowing: false,
      connections: [],
      animState: 'idle',
      animProgress: 0,
      animStartX: 0,
      animStartY: 0,
      animCurveDir: Math.random() > 0.5 ? 1 : -1,
    }));
    stars.forEach((star) => {
      star.connections = stars
        .filter((s) => s.id !== star.id)
        .map((s) => {
          let dx = Math.abs(s.x - star.x);
          if (dx > W / 2) dx = W - dx;
          const dy = s.y - star.y;
          return { id: s.id, dist: Math.sqrt(dx * dx + dy * dy) };
        })
        .sort((a, b) => a.dist - b.dist)
        .slice(0, 2)
        .map((n) => n.id);
    });

    starsRef.current = stars;

    // Init auth and load glowing stars & topics
    initAuth().then(async () => {
      setAuthReady(true);
      try {
        const [glowIds, activePack] = await Promise.all([
          getGlowingStarIds(),
          loadActiveTopicPack(),
        ]);
        activePackRef.current = activePack;
        starsRef.current.forEach((star) => {
          if (glowIds.has(star.id)) {
            star.isGlowing = true;
          }
          if (activePack && activePack.topics.length > 0) {
            const index = hashCode(`${activePack.pack_id}_${star.id}`) % activePack.topics.length;
            star.topic = activePack.topics[index];
          }
        });
      } catch (e) {
        console.error('Failed to load initial data:', e);
      }
    }).catch((e) => {
      console.error('Auth init failed:', e);
      setAuthReady(true); // Still allow using the app
    });
  }, []);

  // Canvas loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationFrameId: number;

    const handleResize = () => {
      const dpr = window.devicePixelRatio || 1;
      const screenW = window.innerWidth;
      const screenH = window.innerHeight;
      canvas.width = screenW * dpr;
      canvas.height = screenH * dpr;
      ctx.resetTransform();
      ctx.scale(dpr, dpr);
    };
    window.addEventListener('resize', handleResize);
    handleResize();

    const render = () => {
      const screenW = window.innerWidth;
      const screenH = window.innerHeight;

      ctx.clearRect(0, 0, screenW, screenH);

      if (!isDraggingRef.current) {
        cameraXRef.current -= velocityRef.current;
        velocityRef.current *= 0.92;
        cameraXRef.current += 0.1;
      }
      cameraXRef.current = ((cameraXRef.current % W) + W) % W;

      // Draw ground (Earth Wireframe)
      const earthRadius = screenW * 0.8;
      const earthCx = screenW / 2;
      const earthCy = screenH + earthRadius - 150;

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
      ctx.lineWidth = 1;

      for (let i = 0; i < 5; i++) {
        ctx.beginPath();
        ctx.arc(earthCx, earthCy, earthRadius - i * 40, Math.PI + 0.2, Math.PI * 2 - 0.2);
        ctx.stroke();
      }

      for (let i = -6; i <= 6; i++) {
        ctx.beginPath();
        const angle = -Math.PI / 2 + (i * 0.12);
        const startX = earthCx + Math.cos(angle) * earthRadius;
        const startY = earthCy + Math.sin(angle) * earthRadius;
        ctx.moveTo(startX, startY);
        ctx.quadraticCurveTo(earthCx + i * 80, earthCy - earthRadius / 2, earthCx, earthCy);
        ctx.stroke();
      }

      // Draw connections
      ctx.setLineDash([2, 4]);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.lineWidth = 1;
      starsRef.current.forEach((star) => {
        if (star.animState !== 'idle') return;
        let dx = star.x - cameraXRef.current;
        dx = ((dx % W) + W) % W;
        if (dx > W / 2) dx -= W;
        const screenX = screenW / 2 + dx;

        if (screenX > -50 && screenX < screenW + 50) {
          star.connections.forEach((nId) => {
            const neighbor = starsRef.current[nId];
            if (neighbor.animState !== 'idle') return;
            let ndx = neighbor.x - cameraXRef.current;
            ndx = ((ndx % W) + W) % W;
            if (ndx > W / 2) ndx -= W;
            const nScreenX = screenW / 2 + ndx;
            const nScreenY = neighbor.y;

            if (Math.abs(nScreenX - screenX) < screenW / 2) {
              ctx.beginPath();
              ctx.moveTo(screenX, star.y);
              ctx.lineTo(nScreenX, nScreenY);
              ctx.stroke();
            }
          });
        }
      });
      ctx.setLineDash([]);

      // Draw stars
      starsRef.current.forEach((star) => {
        let currentScreenX = 0;
        let currentScreenY = 0;

        star.phase += star.speed;
        const alpha = Math.abs(Math.sin(star.phase)) * 0.8 + 0.2;

        if (star.animState === 'idle') {
          let dx = star.x - cameraXRef.current;
          dx = ((dx % W) + W) % W;
          if (dx > W / 2) dx -= W;
          currentScreenX = screenW / 2 + dx;
          currentScreenY = star.y;
          if (currentScreenX < -50 || currentScreenX > screenW + 50) return;
        } else {
          if (star.animState === 'falling') {
            star.animProgress += 0.02;
            if (star.animProgress >= 1) {
              star.animProgress = 1;
              if (!chatVisibleRef.current) {
                setChatVisible(true);
                setSelectedStar({ ...star });
                // Load messages from database
                handleLoadMessages(star.id);
              }
            }
            const t = star.animProgress;
            const startX = star.animStartX;
            const startY = star.animStartY;
            const endX = screenW / 2;
            const endY = screenH - 150;
            const midX = (startX + endX) / 2;
            const midY = (startY + endY) / 2;
            const perpX = -(endY - startY);
            const perpY = (endX - startX);
            const len = Math.sqrt(perpX * perpX + perpY * perpY) || 1;
            const curveAmount = 200 * star.animCurveDir;
            const cpX = midX + (perpX / len) * curveAmount;
            const cpY = midY + (perpY / len) * curveAmount;
            currentScreenX = getBezier(startX, cpX, endX, t);
            currentScreenY = getBezier(startY, cpY, endY, t);

            const tailT = Math.max(0, t - 0.15);
            const tailX = getBezier(startX, cpX, endX, tailT);
            const tailY = getBezier(startY, cpY, endY, tailT);
            ctx.beginPath();
            const gradient = ctx.createLinearGradient(tailX, tailY, currentScreenX, currentScreenY);
            gradient.addColorStop(0, 'rgba(255,255,255,0)');
            gradient.addColorStop(1, star.isGlowing ? 'rgba(255,215,0,0.8)' : 'rgba(255,255,255,0.8)');
            ctx.strokeStyle = gradient;
            ctx.lineWidth = 2;
            ctx.moveTo(tailX, tailY);
            ctx.lineTo(currentScreenX, currentScreenY);
            ctx.stroke();

          } else if (star.animState === 'returning') {
            star.animProgress += 0.015;
            if (star.animProgress >= 1) {
              star.animState = 'idle';
            }
            const t = 1 - Math.pow(1 - star.animProgress, 3);
            let dx = star.x - cameraXRef.current;
            dx = ((dx % W) + W) % W;
            if (dx > W / 2) dx -= W;
            const destX = screenW / 2 + dx;
            const destY = star.y;
            const startX = screenW / 2;
            const startY = screenH - 150;
            const midX = (startX + destX) / 2;
            const midY = (startY + destY) / 2;
            const perpX = -(destY - startY);
            const perpY = (destX - startX);
            const len = Math.sqrt(perpX * perpX + perpY * perpY) || 1;
            const curveAmount = 200 * star.animCurveDir;
            const cpX = midX + (perpX / len) * curveAmount;
            const cpY = midY + (perpY / len) * curveAmount;
            currentScreenX = getBezier(startX, cpX, destX, t);
            currentScreenY = getBezier(startY, cpY, destY, t);
          }
        }

        drawStar(ctx, currentScreenX, currentScreenY, star.size * 2, alpha, star.isGlowing);
      });

      animationFrameId = requestAnimationFrame(render);
    };
    render();

    return () => {
      cancelAnimationFrame(animationFrameId);
      window.removeEventListener('resize', handleResize);
    };
  }, [appPhase]);

  // Load messages from database when star is selected
  const handleLoadMessages = useCallback(async (starId: number) => {
    setLoadingMessages(true);
    try {
      const packId = activePackRef.current?.pack_id || 'default';
      const docs = await loadStarMessages(starId, packId);
      
      let anchorTopic = null;
      if (docs.length > 0 && docs[0].topic_zh && docs[0].topic_en) {
        anchorTopic = { zh: docs[0].topic_zh, en: docs[0].topic_en };
      }

      const messages: Message[] = docs.map((doc: StarWishDoc) => ({
          id: doc.id || String(Math.random()),
          text: doc.text,
          user_id: doc.user_id,
        }));

      const star = starsRef.current.find((s) => s.id === starId);
      if (star) {
        star.messages = messages;
        if (anchorTopic) {
          star.topic = anchorTopic;
        }
      }
      setSelectedStar(prev => prev ? { 
        ...prev, 
        messages, 
        ...(anchorTopic ? { topic: anchorTopic } : {}) 
      } : null);
    } catch (e) {
      console.error('Failed to load messages:', e);
    } finally {
      setLoadingMessages(false);
    }
  }, []);

  const handlePointerDown = (e: React.PointerEvent) => {
    isDraggingRef.current = true;
    lastXRef.current = e.clientX;
    velocityRef.current = 0;
    touchStartRef.current = { x: e.clientX, y: e.clientY };
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isDraggingRef.current) return;
    const dx = e.clientX - lastXRef.current;
    cameraXRef.current -= dx * 2;
    velocityRef.current = dx * 2;
    lastXRef.current = e.clientX;
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    isDraggingRef.current = false;
    const dist = Math.sqrt(
      Math.pow(e.clientX - touchStartRef.current.x, 2) +
        Math.pow(e.clientY - touchStartRef.current.y, 2)
    );
    if (dist < 10) {
      handleClick(e.clientX, e.clientY);
    }
  };

  const handleClick = useCallback(
    (clientX: number, clientY: number) => {
      if (chatVisibleRef.current) return;

      const screenW = window.innerWidth;
      let clickedStar: StarData | null = null;
      let minDist = 30;

      starsRef.current.forEach((star) => {
        if (star.animState !== 'idle') return;
        let dx = star.x - cameraXRef.current;
        dx = ((dx % W) + W) % W;
        if (dx > W / 2) dx -= W;
        const screenX = screenW / 2 + dx;
        const screenY = star.y;
        const dist = Math.sqrt(Math.pow(screenX - clientX, 2) + Math.pow(screenY - clientY, 2));
        if (dist < minDist) {
          minDist = dist;
          clickedStar = star;
        }
      });

      if (clickedStar) {
        clickedStar.animState = 'falling';
        clickedStar.animProgress = 0;
        let dx = clickedStar.x - cameraXRef.current;
        dx = ((dx % W) + W) % W;
        if (dx > W / 2) dx -= W;
        clickedStar.animStartX = screenW / 2 + dx;
        clickedStar.animStartY = clickedStar.y;
      }
    },
    []
  );

  const handleSend = async () => {
    const text = inputValue.trim();
    if (!text || sending || !selectedStar) return;

    setInputValue('');
    setSending(true);

    // Add optimistic message
    const tempId = 'temp-' + Date.now();
    const newMessage: Message = {
      id: tempId,
      text: text,
      user_id: getUid() || 'unknown',
    };

    const star = starsRef.current.find((s) => s.id === selectedStar.id);
    if (star) {
      star.messages = [...star.messages, newMessage];
      star.isGlowing = true;
    }

    setSelectedStar(prev => prev ? {
      ...prev,
      messages: [...prev.messages, newMessage],
    } : null);

    // Save to database
    try {
      const packId = activePackRef.current?.pack_id || 'default';
      await saveMessage(selectedStar.id, text, packId, selectedStar.topic.zh, selectedStar.topic.en);
    } catch (e) {
      console.error('Failed to save message:', e);
    } finally {
      setSending(false);
    }
  };

  const handleClose = () => {
    setChatVisible(false);
    const star = starsRef.current.find((s) => s.id === selectedStar?.id);
    if (star) {
      star.animState = 'returning';
      star.animProgress = 0;
    }
    setSelectedStar(null);
  };

  return (
    <div className="relative w-full h-screen bg-noise">
      <AnimatePresence mode="wait">
        {appPhase === 'locked' && (
          <PasswordGate onUnlock={(isAdminUser) => {
            setIsAdmin(isAdminUser);
            setAppPhase('welcome');
          }} />
        )}
        {appPhase === 'welcome' && (
          <WelcomeScreen onComplete={() => setAppPhase('app')} />
        )}
      </AnimatePresence>

      {appPhase === 'app' && (
        <>
          <canvas
            ref={canvasRef}
            className="fixed inset-0 w-full h-full touch-none"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
          />

          <button
            onClick={() => setLanguage(l => l === 'en' ? 'zh' : 'en')}
            className="fixed top-4 left-4 md:top-6 md:left-6 z-40 px-3 py-1.5 rounded-full border border-white/20 text-white/70 hover:text-white hover:border-white/50 transition-colors text-[10px] font-extralight tracking-widest backdrop-blur-md"
          >
            {language === 'en' ? '中文' : 'EN'}
          </button>

          {isAdmin && (
            <button
              onClick={() => setShowAdminPanel(true)}
              className="fixed top-4 right-4 md:top-6 md:right-6 z-40 px-4 py-1.5 rounded-full bg-blue-600/30 hover:bg-blue-600/50 border border-blue-400/30 text-white text-xs font-light tracking-widest backdrop-blur-md transition-all cursor-pointer"
            >
              换题库 (Admin)
            </button>
          )}

          <AnimatePresence>
            {showAdminPanel && <AdminPanel onClose={() => setShowAdminPanel(false)} activePack={activePackRef.current} />}
          </AnimatePresence>

          <AnimatePresence>
            {chatVisible && selectedStar && (
              <motion.div
                initial={{ opacity: 0, y: '100%' }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: '100%' }}
                transition={{ type: 'spring', damping: 25, stiffness: 200 }}
                className="fixed bottom-0 left-0 w-full max-h-[85dvh] bg-[#0a0a0f]/90 backdrop-blur-xl border-t border-white/10 rounded-t-[2rem] p-6 pb-12 flex flex-col shadow-[0_-10px_40px_rgba(0,0,0,0.5)] z-10"
              >
                <div className="flex justify-between items-center mb-6">
                  <div className="flex items-center gap-2">
                    <Sparkles className="text-white/80" size={20} />
                    <h2 className="text-lg font-light text-white tracking-widest">
                      {language === 'en' ? 'Cosmic Whisper' : '星空对话'}
                    </h2>
                  </div>
                  <button
                    onClick={handleClose}
                    className="text-white/50 hover:text-white transition-colors p-2 -mr-2"
                  >
                    <X size={24} />
                  </button>
                </div>

                <div className="flex-1 overflow-y-auto mb-4 space-y-4 pr-2 scrollbar-hide flex flex-col">
                  {/* Topic Bubble */}
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="bg-white/10 border border-white/20 rounded-2xl p-4 text-white/90 text-sm leading-relaxed font-light tracking-wide self-start w-fit max-w-[85%]"
                  >
                    <span className="block text-xs text-white/50 mb-2 tracking-widest font-extralight">
                      {language === 'en' ? 'A question from the stars:' : '来自星空的提问：'}
                    </span>
                    {selectedStar.topic[language]}
                  </motion.div>

                  {/* Loading indicator */}
                  {loadingMessages && (
                    <div className="flex items-center justify-center py-4">
                      <Loader2 className="text-white/40 animate-spin" size={20} />
                      <span className="text-white/40 text-sm ml-2 font-light">
                        {language === 'en' ? 'Loading messages...' : '加载留言中...'}
                      </span>
                    </div>
                  )}

                  {selectedStar.messages.map((msg) => (
                    <motion.div
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      key={msg.id}
                      className={`break-words border rounded-2xl p-4 text-sm leading-relaxed font-light tracking-wide w-fit max-w-[85%] ${
                        msg.user_id === getUid()
                          ? 'bg-white/10 border-white/20 text-white self-end ml-auto'
                          : 'bg-purple-500/10 border-purple-400/20 text-white/80 self-start'
                      }`}
                    >
                      {msg.user_id !== getUid() && (
                        <span className="block text-[10px] text-purple-300/50 mb-1 tracking-widest">
                          {language === 'en' ? '✧ Stargazer' : '✧ 星空旅人'}
                        </span>
                      )}
                      {msg.text}
                    </motion.div>
                  ))}
                  {!loadingMessages && selectedStar.messages.length === 0 && (
                    <div className="pt-4 flex items-center justify-center text-white/30 text-sm font-light tracking-widest">
                      {language === 'en' ? 'Be the first to leave a message on this star...' : '成为第一个在这颗星星留言的人吧...'}
                    </div>
                  )}
                </div>

                <div className="flex gap-3 pt-2">
                  <input
                    type="text"
                    value={inputValue}
                    onChange={(e) => setInputValue(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                        handleSend();
                      }
                    }}
                    placeholder={language === 'en' ? 'Type your message...' : '输入你想说的话...'}
                    aria-label="Message input"
                    className="flex-1 bg-white/5 border border-white/10 rounded-full px-6 py-3 text-white placeholder:text-white/30 focus:outline-none focus:border-white/50 focus-visible:ring-2 focus-visible:ring-white/30 transition-colors text-base font-light tracking-wide"
                    disabled={sending}
                  />
                  <button
                    onClick={handleSend}
                    disabled={sending || !inputValue.trim()}
                    className="bg-transparent border border-white/20 hover:border-white/50 focus-visible:ring-2 focus-visible:ring-white/30 text-white/70 hover:text-white rounded-full px-6 py-3 font-light tracking-widest flex items-center justify-center transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
                  >
                    {sending ? <Loader2 size={18} className="animate-spin" /> : <Send size={18} />}
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </>
      )}
    </div>
  );
}
