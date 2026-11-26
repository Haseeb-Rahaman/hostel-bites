'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Coffee,
  Copy,
  ExternalLink,
  Flame,
  Gamepad2,
  ImagePlus,
  Play,
  RotateCcw,
  Sparkles,
  Trash2,
  Trophy,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth, useRealtime } from '@/components/providers/app-providers';
import { Badge, Button, Input, Textarea } from '@/components/ui/primitives';
import { processImageFileToDataUrl } from '@/lib/image-upload';
import {
  COFFEE_MENU,
  COFFEE_MENU_LIST,
  getBaristaRank,
  getCaffeineStage,
} from '@/lib/coffee-menu';
import { CoffeeSupportSummary, CoffeeType } from '@/types/domain';
import { cn, formatINR } from '@/lib/utils';

interface FallingItem {
  id: number;
  x: number;
  y: number;
  speed: number;
  kind: 'bean' | 'milk' | 'star' | 'bug' | 'decaf';
  emoji: string;
  points: number;
  brewDelta: number;
}

interface FloatingText {
  id: number;
  x: number;
  y: number;
  text: string;
  color: string;
  ttl: number;
}

const GAME_DURATION = 15;
const CANVAS_W = 480;
const CANVAS_H = 300;
const MUG_W = 68;
const MUG_H = 44;

const DROP_POOL: Array<Omit<FallingItem, 'id' | 'x' | 'y' | 'speed'>> = [
  { kind: 'bean', emoji: '☕', points: 10, brewDelta: 14 },
  { kind: 'bean', emoji: '☕', points: 10, brewDelta: 14 },
  { kind: 'milk', emoji: '🥛', points: 15, brewDelta: 18 },
  { kind: 'star', emoji: '⚡', points: 25, brewDelta: 26 },
  { kind: 'bug', emoji: '🐛', points: -12, brewDelta: -10 },
  { kind: 'decaf', emoji: '💧', points: -8, brewDelta: -6 },
];

export function CoffeeGame({ initialSummary }: { initialSummary: CoffeeSupportSummary }) {
  const { user } = useAuth();
  const [summary, setSummary] = useState<CoffeeSupportSummary>(initialSummary);

  // Arcade game state
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [gamePhase, setGamePhase] = useState<'idle' | 'playing' | 'finished'>('idle');
  const [score, setScore] = useState(0);
  const [brewPct, setBrewPct] = useState(0);
  const [combo, setCombo] = useState(0);
  const [timeLeft, setTimeLeft] = useState(GAME_DURATION);
  const [lastScore, setLastScore] = useState(0);

  // Mutable refs for 60fps loop
  const mugXRef = useRef((CANVAS_W - MUG_W) / 2);
  const moveDirRef = useRef<-1 | 0 | 1>(0);
  const itemsRef = useRef<FallingItem[]>([]);
  const floatsRef = useRef<FloatingText[]>([]);
  const scoreRef = useRef(0);
  const brewRef = useRef(0);
  const comboRef = useRef(0);
  const nextIdRef = useRef(1);

  // Support form state
  const [coffeeType, setCoffeeType] = useState<CoffeeType>('espresso');
  const [cups, setCups] = useState(1);
  const [supporterNameInput, setSupporterNameInput] = useState('');
  const [nameTouched, setNameTouched] = useState(false);
  const [hostelTag, setHostelTag] = useState('');
  const [upiReference, setUpiReference] = useState('');
  const [paymentProofUrl, setPaymentProofUrl] = useState('');
  const [uploadingProof, setUploadingProof] = useState(false);
  const [submittedPending, setSubmittedPending] = useState(false);
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [copiedUpi, setCopiedUpi] = useState(false);

  const effectiveSupporterName = nameTouched
    ? supporterNameInput
    : supporterNameInput || user?.full_name || '';

  const refreshSummary = useCallback(async () => {
    const res = await fetch('/api/coffee', { cache: 'no-store' });
    if (res.ok) {
      setSummary(await res.json());
    }
  }, []);

  useRealtime(
    useCallback(
      (evt) => {
        if (evt.channel === 'coffee') {
          void refreshSummary();
        }
      },
      [refreshSummary]
    )
  );

  const startGame = () => {
    mugXRef.current = (CANVAS_W - MUG_W) / 2;
    itemsRef.current = [];
    floatsRef.current = [];
    scoreRef.current = 0;
    brewRef.current = 0;
    comboRef.current = 0;
    setScore(0);
    setBrewPct(0);
    setCombo(0);
    setTimeLeft(GAME_DURATION);
    setGamePhase('playing');
  };

  // Timer countdown when playing
  useEffect(() => {
    if (gamePhase !== 'playing') return;
    const interval = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(interval);
          setLastScore(scoreRef.current);
          setGamePhase('finished');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [gamePhase]);

  // Keyboard controls
  useEffect(() => {
    if (gamePhase !== 'playing') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        moveDirRef.current = -1;
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        moveDirRef.current = 1;
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (
        e.key === 'ArrowLeft' ||
        e.key === 'ArrowRight' ||
        e.key === 'a' ||
        e.key === 'A' ||
        e.key === 'd' ||
        e.key === 'D'
      ) {
        moveDirRef.current = 0;
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      moveDirRef.current = 0;
    };
  }, [gamePhase]);

  // Main 60fps canvas animation loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTs = performance.now();
    let spawnCooldown = 0.2;

    const drawMug = (x: number, brew: number) => {
      const y = CANVAS_H - MUG_H - 12;

      // Cup handle
      ctx.strokeStyle = '#000000';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(x + MUG_W + 4, y + MUG_H * 0.48, 10, -Math.PI / 2, Math.PI / 2);
      ctx.stroke();

      // Cup body
      ctx.fillStyle = '#FDF6EC';
      ctx.fillRect(x, y, MUG_W, MUG_H);

      // Liquid fill based on brew%
      const liquidHeight = Math.round(((MUG_H - 8) * Math.min(100, brew)) / 100);
      if (liquidHeight > 0) {
        ctx.fillStyle = '#6F4E37';
        ctx.fillRect(x + 3, y + MUG_H - 3 - liquidHeight, MUG_W - 6, liquidHeight);
      }

      // Cup outline & retro shadow
      ctx.strokeStyle = '#000000';
      ctx.lineWidth = 3;
      ctx.strokeRect(x, y, MUG_W, MUG_H);

      // Dev label
      ctx.fillStyle = liquidHeight > MUG_H * 0.45 ? '#F1B84A' : '#000000';
      ctx.font = 'bold 11px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('DEV CUP', x + MUG_W / 2, y + MUG_H / 2 + 4);
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;

      // Background grid
      ctx.fillStyle = '#F5DECD';
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
      ctx.strokeStyle = 'rgba(0,0,0,0.06)';
      ctx.lineWidth = 1;
      for (let gx = 0; gx < CANVAS_W; gx += 24) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, CANVAS_H);
        ctx.stroke();
      }
      for (let gy = 0; gy < CANVAS_H; gy += 24) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(CANVAS_W, gy);
        ctx.stroke();
      }

      if (gamePhase === 'playing') {
        // Move mug smoothly
        if (moveDirRef.current !== 0) {
          mugXRef.current = Math.max(
            8,
            Math.min(CANVAS_W - MUG_W - 18, mugXRef.current + moveDirRef.current * 360 * dt)
          );
        }

        // Spawn falling treats / hazards
        spawnCooldown -= dt;
        if (spawnCooldown <= 0) {
          const tpl = DROP_POOL[Math.floor(Math.random() * DROP_POOL.length)];
          itemsRef.current.push({
            id: nextIdRef.current++,
            x: 20 + Math.random() * (CANVAS_W - 48),
            y: -20,
            speed: 135 + Math.random() * 110,
            ...tpl,
          });
          spawnCooldown = 0.42;
        }

        const mugTop = CANVAS_H - MUG_H - 12;
        const nextItems: FallingItem[] = [];
        for (const item of itemsRef.current) {
          item.y += item.speed * dt;
          const hitX = item.x >= mugXRef.current - 10 && item.x <= mugXRef.current + MUG_W + 10;
          const hitY = item.y >= mugTop - 8 && item.y <= mugTop + MUG_H;

          if (hitX && hitY) {
            if (item.points > 0) {
              comboRef.current += 1;
              const mult = comboRef.current >= 5 ? 2 : 1;
              const gained = item.points * mult;
              scoreRef.current = Math.max(0, scoreRef.current + gained);
              brewRef.current = Math.min(100, brewRef.current + item.brewDelta);
              floatsRef.current.push({
                id: nextIdRef.current++,
                x: item.x,
                y: mugTop - 10,
                text: mult > 1 ? `+${gained} x2!` : `+${gained}`,
                color: '#15803D',
                ttl: 0.75,
              });
            } else {
              comboRef.current = 0;
              scoreRef.current = Math.max(0, scoreRef.current + item.points);
              brewRef.current = Math.max(0, brewRef.current + item.brewDelta);
              floatsRef.current.push({
                id: nextIdRef.current++,
                x: item.x,
                y: mugTop - 10,
                text: `${item.points}`,
                color: '#B91C1C',
                ttl: 0.75,
              });
            }
            setScore(scoreRef.current);
            setBrewPct(brewRef.current);
            setCombo(comboRef.current);
            continue;
          }

          if (item.y < CANVAS_H + 24) {
            nextItems.push(item);
          }
        }
        itemsRef.current = nextItems;
      }

      // Draw falling items
      ctx.font = '24px sans-serif';
      ctx.textAlign = 'center';
      for (const item of itemsRef.current) {
        ctx.fillText(item.emoji, item.x, item.y);
      }

      // Draw mug
      drawMug(mugXRef.current, brewRef.current);

      // Draw floating popups
      const nextFloats: FloatingText[] = [];
      for (const fl of floatsRef.current) {
        fl.y -= 36 * dt;
        fl.ttl -= dt;
        if (fl.ttl > 0) {
          ctx.fillStyle = fl.color;
          ctx.font = 'bold 14px monospace';
          ctx.textAlign = 'center';
          ctx.fillText(fl.text, fl.x, fl.y);
          nextFloats.push(fl);
        }
      }
      floatsRef.current = nextFloats;

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [gamePhase]);

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (gamePhase !== 'playing' || !canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * CANVAS_W;
    mugXRef.current = Math.max(8, Math.min(CANVAS_W - MUG_W - 18, relX - MUG_W / 2));
  };

  const selectedMenu = COFFEE_MENU[coffeeType];
  const tipTotalInr = selectedMenu.priceInr * cups;
  const caffeineStage = getCaffeineStage(summary.total_cups);
  const baristaRank = getBaristaRank(lastScore);

  const upiDeepLink = summary.developer_upi_id
    ? `upi://pay?pa=${encodeURIComponent(summary.developer_upi_id)}&pn=${encodeURIComponent(summary.developer_name)}&am=${tipTotalInr}&cu=INR&tn=${encodeURIComponent(`HostelBites Coffee x${cups}`)}`
    : '';

  const copyUpi = async () => {
    if (!summary.developer_upi_id) return;
    try {
      await navigator.clipboard.writeText(summary.developer_upi_id);
      setCopiedUpi(true);
      toast.success('Developer UPI ID copied');
      setTimeout(() => setCopiedUpi(false), 2000);
    } catch {
      toast.error('Copy failed');
    }
  };

  const handleProofUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingProof(true);
    try {
      const dataUrl = await processImageFileToDataUrl(file, {
        maxDataUrlLength: 1_450_000,
        primaryDim: 1200,
        primaryQuality: 0.8,
        fallbackDim: 900,
        fallbackQuality: 0.55,
      });
      setPaymentProofUrl(dataUrl);
      toast.success('Payment screenshot attached');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not process screenshot');
    } finally {
      setUploadingProof(false);
      e.target.value = '';
    }
  };

  const handleSendCoffee = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!paymentProofUrl) {
      toast.error('Please upload your UPI payment screenshot first');
      return;
    }
    if (!effectiveSupporterName.trim() || effectiveSupporterName.trim().length < 2) {
      toast.error('Please enter your name or nickname');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/coffee', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          supporter_name: effectiveSupporterName.trim(),
          hostel_tag: hostelTag.trim(),
          coffee_type: coffeeType,
          cups,
          upi_reference: upiReference.trim(),
          payment_proof_url: paymentProofUrl,
          game_score: lastScore,
          note: note.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Failed to submit coffee');
        return;
      }
      setSummary(data.summary);
      setPaymentProofUrl('');
      setNote('');
      setUpiReference('');
      setSubmittedPending(true);
      toast.success(
        `Thanks ${effectiveSupporterName.trim()}! Submitted for verification — it will appear live once verified.`
      );
    } catch {
      toast.error('Network error while recording coffee');
    } finally {
      setSubmitting(false);
    }
  };

  const visibleShelfCups = Math.min(summary.total_cups, 32);

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:py-8 space-y-6">
      {/* Header Banner */}
      <div className="brutal-card brutal-shadow-lime p-5 sm:p-6 bg-[#FDF6EC] flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-1.5 border-2 border-[#000000] bg-[#62CEB9] px-2.5 py-0.5 text-[11px] font-black uppercase">
            <Coffee className="h-3.5 w-3.5" />
            Dev Fuel Station
          </div>
          <h1 className="text-2xl sm:text-4xl font-black uppercase tracking-tight text-[#000000]">
            Buy the Developer a Coffee
          </h1>
          <p className="text-xs sm:text-sm font-medium text-[#3B332B] max-w-2xl">
            Play the 15-second Barista Catcher mini-game for a high-score badge, buy{' '}
            {summary.developer_name} a coffee via UPI, and put your name on the live campus
            leaderboard!
          </p>
        </div>
        <Link
          href="/ride"
          className="inline-flex items-center gap-2 border-[3px] border-[#000000] bg-[#F1B84A] px-3.5 py-2 text-xs font-black uppercase text-[#000000] shadow-[4px_4px_0px_#000000] hover:bg-[#62CEB9] transition-colors shrink-0 self-start md:self-center"
        >
          <span>3D Coffee Cup Ride</span>
          <ExternalLink className="h-3.5 w-3.5" />
        </Link>
      </div>

      {/* Live Counter KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="brutal-card p-4 bg-[#F1B84A] space-y-1">
          <div className="text-[11px] font-black uppercase text-[#000000]">Coffees Bought</div>
          <div className="text-3xl font-black font-mono text-[#000000] flex items-center gap-2">
            <span>{summary.total_cups}</span>
            <span className="text-2xl">☕</span>
          </div>
          <div className="text-[11px] font-bold text-[#000000]">
            Total cups bought for developer
          </div>
        </div>

        <div className="brutal-card p-4 bg-[#FDF6EC] space-y-1">
          <div className="text-[11px] font-black uppercase text-[#3B332B]">Total Supporters</div>
          <div className="text-3xl font-black font-mono text-[#000000]">
            {summary.total_supporters}
          </div>
          <div className="text-[11px] font-medium text-[#3B332B]">Unique students fueled dev</div>
        </div>

        <div className="brutal-card p-4 bg-[#FDF6EC] space-y-1.5">
          <div className="text-[11px] font-black uppercase text-[#3B332B]">Dev Caffeine Stage</div>
          <div className="text-base sm:text-lg font-black text-[#000000] leading-tight">
            {caffeineStage.title}
          </div>
          <div className="w-full h-2.5 border-2 border-[#000000] bg-[#F5DECD]">
            <div
              className="h-full bg-[#62CEB9] transition-all duration-300"
              style={{ width: `${caffeineStage.progressPct}%` }}
            />
          </div>
          <div className="text-[10px] font-mono font-bold text-[#3B332B]">
            Goal: {summary.total_cups} / {caffeineStage.nextMilestone} cups
          </div>
        </div>

        <div className="brutal-card p-4 bg-[#62CEB9] space-y-1">
          <div className="text-[11px] font-black uppercase text-[#000000]">Real Coffee Fuel</div>
          <div className="text-3xl font-black font-mono text-[#000000]">
            {formatINR(summary.total_amount_inr)}
          </div>
          <div className="text-[11px] font-bold text-[#000000]">Direct developer appreciation</div>
        </div>
      </div>

      {/* Visual Cup Rack */}
      <div className="brutal-card p-4 bg-[#FDF6EC] space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-black uppercase text-[#000000] flex items-center gap-1.5">
            <Flame className="h-4 w-4 text-[#E6753E]" />
            Developer&apos;s Desk Cup Shelf
          </span>
          <span className="text-xs font-mono font-bold text-[#3B332B]">
            {summary.total_cups === 0
              ? 'No cups yet — be the first!'
              : `${summary.total_cups} cup${summary.total_cups === 1 ? '' : 's'} stacked`}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 min-h-[32px]">
          {summary.total_cups === 0 ? (
            <span className="text-xs text-[#5C5346] italic">
              Play the mini-game or buy a coffee below to place the first mug on the shelf ☕
            </span>
          ) : (
            <>
              {Array.from({ length: visibleShelfCups }).map((_, idx) => (
                <span
                  key={idx}
                  className="inline-flex h-7 w-7 items-center justify-center border-2 border-[#000000] bg-[#F5DECD] text-sm shadow-[2px_2px_0px_#000000]"
                  title={`Coffee #${idx + 1}`}
                >
                  ☕
                </span>
              ))}
              {summary.total_cups > visibleShelfCups && (
                <Badge variant="lime">+{summary.total_cups - visibleShelfCups} more</Badge>
              )}
            </>
          )}
        </div>
      </div>

      {/* Interactive Game + Support Form */}
      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* Left: Barista Catcher Mini-Game */}
        <div className="lg:col-span-6 brutal-card p-4 sm:p-5 bg-[#FDF6EC] space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-black text-lg uppercase flex items-center gap-2">
                <Gamepad2 className="h-5 w-5" />
                Barista Catcher (15s)
              </h2>
              <p className="text-xs text-[#3B332B]">
                Catch ☕ 🥛 ⚡ to fill the Dev Cup. Dodge 🐛 bugs & 💧 decaf!
              </p>
            </div>
            <div className="flex items-center gap-2 font-mono text-xs font-black">
              <span className="border-2 border-[#000000] bg-[#F1B84A] px-2 py-1">
                SCORE: {score}
              </span>
              <span className="border-2 border-[#000000] bg-[#62CEB9] px-2 py-1">
                {timeLeft}s
              </span>
            </div>
          </div>

          <div className="relative border-[3px] border-[#000000] bg-[#F5DECD] shadow-[4px_4px_0px_#000000] overflow-hidden">
            <canvas
              ref={canvasRef}
              width={CANVAS_W}
              height={CANVAS_H}
              onPointerMove={handleCanvasPointerMove}
              onPointerDown={handleCanvasPointerMove}
              className="w-full h-auto block cursor-ew-resize touch-none"
            />

            {gamePhase === 'idle' && (
              <div className="absolute inset-0 bg-[#222222]/80 flex flex-col items-center justify-center p-5 text-center space-y-3">
                <div className="text-3xl">☕⚡🥛</div>
                <div className="text-white font-black text-xl uppercase">
                  Ready to Brew for the Dev?
                </div>
                <p className="text-xs text-[#F5DECD] max-w-xs">
                  Drag mouse / finger or use arrow keys to catch ingredients and earn a high-score
                  badge for the Coffee Wall!
                </p>
                <Button type="button" size="lg" onClick={startGame}>
                  <Play className="h-4 w-4" /> Start 15s Brew Game
                </Button>
              </div>
            )}

            {gamePhase === 'finished' && (
              <div className="absolute inset-0 bg-[#222222]/85 flex flex-col items-center justify-center p-5 text-center space-y-3">
                <Badge variant="lime">{baristaRank.title}</Badge>
                <div className="text-white font-black text-2xl font-mono">
                  FINAL SCORE: {lastScore}
                </div>
                <p className="text-xs text-[#F5DECD] max-w-xs">
                  Your score is attached to your Coffee Wall badge! Buy a coffee on the right to
                  claim your leaderboard spot.
                </p>
                <Button type="button" variant="secondary" onClick={startGame}>
                  <RotateCcw className="h-4 w-4" /> Play Again
                </Button>
              </div>
            )}
          </div>

          {/* Mobile & HUD controls */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onPointerDown={() => (moveDirRef.current = -1)}
                onPointerUp={() => (moveDirRef.current = 0)}
                onPointerLeave={() => (moveDirRef.current = 0)}
                disabled={gamePhase !== 'playing'}
                className="border-2 border-[#000000] bg-[#F5DECD] px-3 py-1.5 text-xs font-black uppercase disabled:opacity-40 cursor-pointer"
                aria-label="Move mug left"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onPointerDown={() => (moveDirRef.current = 1)}
                onPointerUp={() => (moveDirRef.current = 0)}
                onPointerLeave={() => (moveDirRef.current = 0)}
                disabled={gamePhase !== 'playing'}
                className="border-2 border-[#000000] bg-[#F5DECD] px-3 py-1.5 text-xs font-black uppercase disabled:opacity-40 cursor-pointer"
                aria-label="Move mug right"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
            <div className="flex items-center gap-2 text-xs font-mono font-bold">
              <span>Brew: {brewPct}%</span>
              {combo >= 2 && <Badge variant="lime">{combo}x Streak!</Badge>}
            </div>
          </div>
        </div>

        {/* Right: Send / Buy Coffee Form */}
        <form onSubmit={handleSendCoffee} className="lg:col-span-6 brutal-card p-5 bg-[#FDF6EC] space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-black text-lg uppercase flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-[#E6753E]" />
              Buy Developer a Coffee
            </h2>
            {lastScore > 0 && (
              <Badge variant="success">Game Score: {lastScore} pts</Badge>
            )}
          </div>

          {/* Drink Selection */}
          <div className="space-y-1.5">
            <label className="block text-xs font-bold uppercase text-[#3B332B]">
              Pick Developer&apos;s Drink
            </label>
            <div className="grid grid-cols-2 gap-2">
              {COFFEE_MENU_LIST.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setCoffeeType(item.id)}
                  className={cn(
                    'p-2.5 border-2 border-[#000000] text-left transition-all cursor-pointer',
                    coffeeType === item.id
                      ? 'bg-[#222222] text-[#F1B84A] shadow-[3px_3px_0px_#000000]'
                      : 'bg-[#F5DECD] text-[#000000] hover:bg-[#F1B84A]'
                  )}
                >
                  <div className="flex items-center justify-between text-xs font-black">
                    <span>
                      {item.emoji} {item.label}
                    </span>
                    <span className="font-mono">₹{item.priceInr}</span>
                  </div>
                  <div
                    className={cn(
                      'text-[10px] mt-0.5',
                      coffeeType === item.id ? 'text-[#F5DECD]' : 'text-[#3B332B]'
                    )}
                  >
                    {item.tagline}
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Cup Count */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase text-[#3B332B]">Number of Cups</span>
            <div className="flex items-center gap-1.5">
              {[1, 2, 3, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setCups(n)}
                  className={cn(
                    'px-3 py-1 border-2 border-[#000000] text-xs font-mono font-black cursor-pointer',
                    cups === n
                      ? 'bg-[#F1B84A] text-[#000000] shadow-[2px_2px_0px_#000000]'
                      : 'bg-[#F5DECD] text-[#000000] hover:bg-[#FFF9EB]'
                  )}
                >
                  {n}x ☕
                </button>
              ))}
            </div>
          </div>

          {/* UPI Tip Box */}
          <div className="border-2 border-[#000000] bg-[#FFF9EB] p-3 space-y-3">
            <div className="flex items-center justify-between text-xs font-black">
              <span>Total Coffee Tip:</span>
              <span className="font-mono text-base">{formatINR(tipTotalInr)}</span>
            </div>

            <div className="flex flex-col sm:flex-row items-center gap-3 border-2 border-[#000000] bg-[#FDF6EC] p-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/developer-upi-qr.jpg"
                alt="Developer UPI QR Code"
                className="h-36 w-36 object-contain border-2 border-[#000000] bg-[#FFFFFF] p-1 shrink-0"
              />
              <div className="space-y-2 text-xs min-w-0 flex-1 text-center sm:text-left">
                <div className="font-black uppercase text-[#000000]">
                  Scan &amp; Pay {formatINR(tipTotalInr)} via Any UPI App
                </div>
                <p className="text-[11px] text-[#3B332B]">
                  Works with GPay, PhonePe, Paytm, BHIM, or any UPI scanner. After paying, enter
                  your name below to join the Coffee Wall!
                </p>
                {summary.developer_upi_id && (
                  <div className="space-y-1.5 pt-1">
                    <div className="flex items-center justify-between gap-2 border-2 border-[#000000] bg-[#FFF9EB] px-2.5 py-1 text-xs">
                      <span className="font-mono font-bold truncate">
                        {summary.developer_upi_id}
                      </span>
                      <button
                        type="button"
                        onClick={copyUpi}
                        className="inline-flex items-center gap-1 font-black uppercase text-[11px] shrink-0 cursor-pointer hover:underline"
                      >
                        {copiedUpi ? (
                          <Check className="h-3.5 w-3.5" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                        {copiedUpi ? 'Copied' : 'Copy'}
                      </button>
                    </div>
                    <a
                      href={upiDeepLink}
                      className="inline-flex items-center gap-1.5 border-2 border-[#000000] bg-[#62CEB9] px-3 py-1.5 text-xs font-black uppercase text-[#000000] shadow-[2px_2px_0px_#000000] hover:bg-[#F1B84A]"
                    >
                      Pay {formatINR(tipTotalInr)} in UPI App{' '}
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </div>
                )}
              </div>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-bold text-[#000000]">
                Payment Screenshot * <span className="font-normal text-[#3B332B]">(Required for verification)</span>
              </label>
              {!paymentProofUrl ? (
                <label className="flex items-center justify-center gap-2 border-[2px] border-dashed border-[#000000] bg-[#FDF6EC] px-4 py-3 text-xs font-bold uppercase text-[#000000] cursor-pointer hover:bg-[#F1B84A] transition-colors">
                  <ImagePlus className="h-4 w-4" />
                  <span>{uploadingProof ? 'Processing...' : 'Upload UPI Payment Screenshot *'}</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    onChange={handleProofUpload}
                    disabled={uploadingProof}
                    className="sr-only"
                  />
                </label>
              ) : (
                <div className="border-2 border-[#000000] bg-[#FDF6EC] p-2.5 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={paymentProofUrl}
                      alt="Uploaded UPI payment screenshot"
                      className="h-14 w-14 object-cover border border-[#000000] shrink-0"
                    />
                    <div className="text-xs min-w-0">
                      <div className="font-bold text-[#000000]">Screenshot Attached</div>
                      <div className="text-[#3B332B] truncate">Ready to submit for verification</div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPaymentProofUrl('')}
                    className="inline-flex items-center gap-1 border-2 border-[#000000] bg-[#E6753E] px-2.5 py-1 text-xs font-bold uppercase text-[#000000] cursor-pointer shrink-0"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Remove
                  </button>
                </div>
              )}
            </div>

            <div>
              <label className="block text-[11px] text-[#3B332B] mb-1">
                UPI Reference / UTR (optional)
              </label>
              <Input
                value={upiReference}
                onChange={(e) => setUpiReference(e.target.value)}
                placeholder="e.g. 429188273612 (optional)"
              />
            </div>
          </div>

          {submittedPending && (
            <div className="border-2 border-[#000000] bg-[#62CEB9] p-3 flex items-start gap-2.5 text-xs text-[#000000]">
              <Clock className="h-4 w-4 shrink-0 mt-0.5" />
              <div>
                <div className="font-black uppercase">Payment Submitted for Verification!</div>
                <p className="mt-0.5">
                  Thank you! Once the developer verifies your screenshot, your coffee will go live on
                  the counter &amp; Coffee Wall.
                </p>
              </div>
            </div>
          )}

          {/* Supporter details */}
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-[#3B332B] mb-1">Your Name / Nickname *</label>
              <Input
                required
                value={effectiveSupporterName}
                onChange={(e) => {
                  setNameTouched(true);
                  setSupporterNameInput(e.target.value);
                }}
                placeholder="e.g. Arjun • Block B"
              />
            </div>
            <div>
              <label className="block text-xs text-[#3B332B] mb-1">Hostel / Dept (optional)</label>
              <Input
                value={hostelTag}
                onChange={(e) => setHostelTag(e.target.value)}
                placeholder="e.g. Boys Hostel"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs text-[#3B332B] mb-1">Message for the Developer</label>
            <Textarea
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Say hi, drop a feature request, or celebrate midnight Maggi!"
            />
          </div>

          <Button type="submit" size="lg" className="w-full" disabled={submitting}>
            <Coffee className="h-4 w-4" />
            {submitting
              ? 'Recording...'
              : `Buy ${cups} Coffee${cups > 1 ? 's' : ''} (${formatINR(tipTotalInr)})`}
          </Button>
        </form>
      </div>

      {/* Bottom: Leaderboard & Live Wall */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 brutal-card p-5 bg-[#FDF6EC] space-y-3">
          <h2 className="font-black text-base uppercase flex items-center gap-2">
            <Trophy className="h-4 w-4 text-[#E6753E]" />
            Top Coffee Buyers
          </h2>
          {summary.top_supporters.length === 0 ? (
            <p className="text-xs text-[#3B332B]">
              No supporters yet. Grab #1 spot on the leaderboard!
            </p>
          ) : (
            <div className="space-y-2">
              {summary.top_supporters.map((s, idx) => (
                <div
                  key={`${s.supporter_name}-${idx}`}
                  className="flex items-center justify-between border-2 border-[#000000] bg-[#F5DECD] px-3 py-2 text-xs"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="inline-flex h-6 w-6 items-center justify-center border-2 border-[#000000] bg-[#F1B84A] font-mono font-black shrink-0">
                      #{idx + 1}
                    </span>
                    <div className="min-w-0">
                      <div className="font-black truncate text-[#000000]">{s.supporter_name}</div>
                      {s.best_game_score > 0 && (
                        <div className="text-[10px] text-[#3B332B] font-mono">
                          Best Game: {s.best_game_score} pts
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-mono font-black text-sm">{s.total_cups} ☕</div>
                    {s.total_amount_inr > 0 && (
                      <div className="text-[10px] font-bold text-[#15803D]">
                        {formatINR(s.total_amount_inr)}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-7 brutal-card p-5 bg-[#FDF6EC] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-black text-base uppercase">
              Verified Coffee Wall ({summary.entries.length})
            </h2>
            {summary.pending_count > 0 && (
              <Badge variant="warning">
                {summary.pending_count} awaiting verification
              </Badge>
            )}
          </div>
          {summary.entries.length === 0 ? (
            <p className="text-xs text-[#3B332B]">
              Every coffee bought shows up here immediately for the whole hostel to see.
            </p>
          ) : (
            <div className="space-y-2.5 max-h-96 overflow-y-auto pr-1">
              {summary.entries.map((entry) => {
                const drink = COFFEE_MENU[entry.coffee_type] || COFFEE_MENU.espresso;
                return (
                  <div
                    key={entry.id}
                    className="border-2 border-[#000000] bg-[#F5DECD] p-3 flex flex-wrap items-start justify-between gap-2"
                  >
                    <div className="space-y-1 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-black text-[#000000]">{entry.supporter_name}</span>
                        {entry.hostel_tag && (
                          <span className="border border-[#000000] bg-[#FDF6EC] px-1.5 py-0.5 text-[10px] font-bold">
                            {entry.hostel_tag}
                          </span>
                        )}
                        <Badge variant="lime">{formatINR(entry.amount_inr)}</Badge>
                        {entry.game_score > 0 && (
                          <span className="text-[10px] font-mono font-bold text-[#3B332B]">
                            {entry.game_score} pts
                          </span>
                        )}
                      </div>
                      <div className="text-xs font-semibold text-[#3B332B]">
                        Bought {entry.cups}× {drink.emoji} {drink.label}
                      </div>
                      {entry.note && (
                        <p className="text-xs italic text-[#000000] bg-[#FDF6EC] border border-[#000000] px-2 py-1">
                          &ldquo;{entry.note}&rdquo;
                        </p>
                      )}
                    </div>
                    <div className="text-[10px] font-mono text-[#3B332B] shrink-0">
                      {new Date(entry.created_at).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

