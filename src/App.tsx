/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Send, X, Sparkles } from 'lucide-react';

const W = 4000;
const NUM_STARS = 1000;

const TOPICS = [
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
  { zh: "假如你可以变成任何一种自然现象，你想变成什么？", en: "If you could become any natural phenomenon, what would you be?" },
  { zh: "如果有一扇任意门，你现在最想去哪里？", en: "If you had a magic door to anywhere, where would you go right now?" },
  { zh: "假如你可以和历史上的任何一个人共进晚餐，你会选谁？", en: "If you could have dinner with any historical figure, who would it be?" },
  { zh: "如果你能听懂一种物品的语言，你希望是什么？", en: "If you could understand the language of one object, what would it be?" },
  { zh: "如果每天可以多出第25个小时，你会用来做什么？", en: "If there were a 25th hour every day, how would you spend it?" },
  { zh: "假如你可以把一段记忆存进漂流瓶，你会存哪一段？", en: "If you could put one memory in a message in a bottle, which would it be?" }
];

interface Message {
  id: string;
  text: string;
  sender: 'me' | 'other';
}

interface StarData {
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

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const starsRef = useRef<StarData[]>([]);
  const cameraXRef = useRef(0);
  const isDraggingRef = useRef(false);
  const lastXRef = useRef(0);
  const velocityRef = useRef(0);
  const touchStartRef = useRef({ x: 0, y: 0 });
  const chatVisibleRef = useRef(false);

  const [chatVisible, setChatVisible] = useState(false);
  const [selectedStar, setSelectedStar] = useState<StarData | null>(null);
  const [inputValue, setInputValue] = useState('');
  const [language, setLanguage] = useState<'en' | 'zh'>('en');

  // Sync ref
  useEffect(() => {
    chatVisibleRef.current = chatVisible;
  }, [chatVisible]);

  // Init stars
  useEffect(() => {
    const height = window.innerHeight;
    const stars: StarData[] = Array.from({ length: NUM_STARS }).map((_, i) => ({
      id: i,
      x: Math.random() * W,
      y: Math.random() * (height * 0.75), // Keep them in the sky
      size: Math.random() * 2 + 1,
      phase: Math.random() * Math.PI * 2,
      speed: Math.random() * 0.01 + 0.005, // Slower twinkling
      topic: TOPICS[Math.floor(Math.random() * TOPICS.length)],
      messages: [],
      isGlowing: false,
      connections: [],
      animState: 'idle',
      animProgress: 0,
      animStartX: 0,
      animStartY: 0,
      animCurveDir: Math.random() > 0.5 ? 1 : -1,
    }));

    // Pre-calculate connections for the "net" look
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
      canvas.width = window.innerWidth * dpr;
      canvas.height = window.innerHeight * dpr;
      ctx.scale(dpr, dpr);
    };
    window.addEventListener('resize', handleResize);
    handleResize();

    const render = () => {
      const screenW = window.innerWidth;
      const screenH = window.innerHeight;

      // Clear
      ctx.clearRect(0, 0, screenW, screenH);

      // Handle camera physics
      if (!isDraggingRef.current) {
        cameraXRef.current -= velocityRef.current;
        velocityRef.current *= 0.92; // Friction
        cameraXRef.current += 0.1; // Constant slow movement to the left
      }
      cameraXRef.current = ((cameraXRef.current % W) + W) % W;

      // Draw ground (Earth Wireframe)
      const earthRadius = screenW * 0.8;
      const earthCx = screenW / 2;
      const earthCy = screenH + earthRadius - 150;

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
      ctx.lineWidth = 1;

      // Latitudes
      for (let i = 0; i < 5; i++) {
        ctx.beginPath();
        ctx.arc(earthCx, earthCy, earthRadius - i * 40, Math.PI + 0.2, Math.PI * 2 - 0.2);
        ctx.stroke();
      }

      // Longitudes
      for (let i = -6; i <= 6; i++) {
        ctx.beginPath();
        const angle = -Math.PI / 2 + (i * 0.12);
        const startX = earthCx + Math.cos(angle) * earthRadius;
        const startY = earthCy + Math.sin(angle) * earthRadius;

        ctx.moveTo(startX, startY);
        ctx.quadraticCurveTo(earthCx + i * 80, earthCy - earthRadius / 2, earthCx, earthCy);
        ctx.stroke();
      }

      // Draw connections (Lines)
      ctx.setLineDash([2, 4]);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.lineWidth = 1;
      starsRef.current.forEach((star) => {
        if (star.animState !== 'idle') return;

        let dx = star.x - cameraXRef.current;
        dx = ((dx % W) + W) % W;
        if (dx > W / 2) dx -= W;
        const screenX = screenW / 2 + dx;
        const screenY = star.y;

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
              ctx.moveTo(screenX, screenY);
              ctx.lineTo(nScreenX, nScreenY);
              ctx.stroke();
            }
          });
        }
      });
      ctx.setLineDash([]);

      // Draw stars (Dots)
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
          // Animating
          if (star.animState === 'falling') {
            star.animProgress += 0.02; // Slower fall
            if (star.animProgress >= 1) {
              star.animProgress = 1;
              if (!chatVisibleRef.current) {
                setChatVisible(true);
                setSelectedStar({ ...star });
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

            // Draw falling trail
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
            const t = 1 - Math.pow(1 - star.animProgress, 3); // easeOut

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

  const handleSend = () => {
    if (!inputValue.trim() || !selectedStar) return;

    const newMessage: Message = {
      id: Date.now().toString() + Math.random().toString(),
      text: inputValue.trim(),
      sender: 'me'
    };

    const star = starsRef.current.find((s) => s.id === selectedStar.id);
    if (star) {
      star.messages = [...star.messages, newMessage];
      star.isGlowing = true;
    }

    setSelectedStar({
      ...selectedStar,
      messages: [...selectedStar.messages, newMessage],
    });
    setInputValue('');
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
        className="fixed top-6 right-6 z-50 px-3 py-1.5 rounded-full border border-white/20 text-white/70 hover:text-white hover:border-white/50 transition-colors text-[10px] font-extralight tracking-widest backdrop-blur-md"
      >
        {language === 'en' ? '中文' : 'EN'}
      </button>

      <AnimatePresence>
        {chatVisible && selectedStar && (
          <motion.div
            initial={{ opacity: 0, y: '100%' }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: '100%' }}
            transition={{ type: 'spring', damping: 25, stiffness: 200 }}
            className="fixed bottom-0 left-0 w-full h-[85vh] bg-[#0a0a0f]/90 backdrop-blur-xl border-t border-white/10 rounded-t-[2rem] p-6 flex flex-col shadow-[0_-10px_40px_rgba(0,0,0,0.5)] z-10"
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

              {selectedStar.messages.map((msg) => (
                <motion.div
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  key={msg.id}
                  className={`border rounded-2xl p-4 text-sm leading-relaxed font-light tracking-wide w-fit max-w-[85%] ${
                    msg.sender === 'me'
                      ? 'bg-white/10 border-white/20 text-white self-end ml-auto'
                      : 'bg-white/5 border-white/10 text-white/80 self-start'
                  }`}
                >
                  {msg.text}
                </motion.div>
              ))}
              {selectedStar.messages.length === 0 && (
                <div className="pt-4 flex items-center justify-center text-white/30 text-sm font-light tracking-widest">
                  {language === 'en' ? 'Write your answer...' : '写下你的回答吧...'}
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
                className="flex-1 bg-white/5 border border-white/10 rounded-full px-6 py-3 text-white placeholder:text-white/30 focus:outline-none focus:border-white/50 transition-colors text-sm font-light tracking-wide"
              />
              <button
                onClick={handleSend}
                className="bg-transparent border border-white/20 hover:border-white/50 text-white/70 hover:text-white rounded-full px-6 py-3 font-light tracking-widest flex items-center justify-center transition-colors"
              >
                <Send size={18} />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
