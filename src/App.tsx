import { useEffect, useRef, useState } from 'react';
import { Pause, Play, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import {
  CoinIcon,
  HoverboardIcon,
  JetpackIcon,
  MagnetIcon,
  MultiplierIcon,
  SneakersIcon,
  TitleEmblem,
} from './components/GameIcons';
import { RailRunnerEngine, type HudSnapshot } from './game/engine';

const INITIAL_HUD: HudSnapshot = {
  phase: 'title',
  score: 0,
  bestScore: 0,
  coins: 0,
  distance: 0,
  multiplier: 1,
  hoverboards: 2,
  muted: false,
  deathReason: null,
  speedKmh: 38,
  powerups: {
    magnet: 0,
    sneakers: 0,
    jetpack: 0,
    multiplier: 0,
    hoverboard: 0,
  },
  powerupMax: {
    magnet: 11,
    sneakers: 12,
    jetpack: 9,
    multiplier: 12,
    hoverboard: 25,
  },
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<RailRunnerEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;
    const engine = new RailRunnerEngine(el, (snap) => {
      setHud(snap);
    });
    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const activePowerups: Array<{
    key: keyof HudSnapshot['powerups'];
    label: string;
    color: string;
    remaining: number;
    max: number;
    icon: React.ReactNode;
  }> = (
    [
      {
        key: 'hoverboard',
        label: 'Скейт',
        color: '#0ea5e9',
        remaining: hud.powerups.hoverboard,
        max: hud.powerupMax.hoverboard,
        icon: <HoverboardIcon className="w-5 h-5" />,
      },
      {
        key: 'jetpack',
        label: 'Джетпак',
        color: '#f97316',
        remaining: hud.powerups.jetpack,
        max: hud.powerupMax.jetpack,
        icon: <JetpackIcon className="w-5 h-5" />,
      },
      {
        key: 'magnet',
        label: 'Магнит',
        color: '#e11d48',
        remaining: hud.powerups.magnet,
        max: hud.powerupMax.magnet,
        icon: <MagnetIcon className="w-5 h-5" />,
      },
      {
        key: 'sneakers',
        label: 'Прыжок',
        color: '#06b6d4',
        remaining: hud.powerups.sneakers,
        max: hud.powerupMax.sneakers,
        icon: <SneakersIcon className="w-5 h-5" />,
      },
      {
        key: 'multiplier',
        label: 'Множитель x2',
        color: '#f59e0b',
        remaining: hud.powerups.multiplier,
        max: hud.powerupMax.multiplier,
        icon: <MultiplierIcon className="w-5 h-5" />,
      },
    ] as const
  ).filter((p) => p.remaining > 0.05);

  const isNewBest = hud.score > 0 && hud.score >= hud.bestScore;

  return (
    <div className="relative w-full h-full overflow-hidden">
      {/* Isolated WebGL canvas host */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full" />

      {/* TITLE SCREEN */}
      {hud.phase === 'title' && (
        <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-6 sm:p-10 lg:p-14">
          <div className="flex flex-col items-start gap-6 max-w-xl mt-2 sm:mt-4">
            <TitleEmblem />

            <div className="pointer-events-auto flex flex-col items-start gap-3 pl-2">
              <button
                type="button"
                data-start="true"
                onClick={(e) => {
                  e.currentTarget.blur();
                  engineRef.current?.startGame();
                }}
                className="font-display cursor-pointer flex items-center gap-3 px-9 py-4 rounded-xl bg-[#f25c3b] hover:bg-[#ff6d4c] active:translate-y-0.5 text-[#fffaf2] text-lg sm:text-xl font-extrabold tracking-wide shadow-[0_6px_0_#9b2c19,0_14px_28px_rgba(15,23,42,0.35)] border-2 border-[#fffaf2] transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1b2638]"
              >
                <Play className="w-6 h-6 fill-current" aria-hidden="true" />
                Играть
              </button>

              {hud.bestScore > 0 && (
                <div className="text-sm font-bold text-[#fffaf2] hud-text-shadow tabular-nums pl-1">
                  Рекорд: {hud.bestScore}
                </div>
              )}
            </div>
          </div>

          {/* Single flat borderless control hint along bottom safe margin */}
          <div className="text-center sm:text-left text-xs sm:text-sm font-extrabold text-[#fffaf2] hud-stroke-sm tracking-wide">
            A/D или ←/→ Полосы · W/↑/Пробел Прыжок · S/↓ Подкат · H Скейт · P Пауза
          </div>
        </div>
      )}

      {/* PLAYING HUD */}
      {hud.phase === 'playing' && (
        <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-4 sm:p-6">
          {/* Top perimeter row */}
          <div className="flex items-start justify-between gap-4">
            {/* Top-left Score & Coins cluster */}
            <div className="flex flex-col gap-1.5">
              <div className="flex items-baseline gap-3">
                <span
                  data-testid="hud-score"
                  className="font-display text-3xl sm:text-5xl font-black text-[#fffaf2] hud-stroke tabular-nums leading-none"
                >
                  {hud.score}
                </span>
                <span className="font-display text-base sm:text-lg font-extrabold text-[#fbbf24] hud-stroke-sm tabular-nums">
                  x{hud.multiplier}
                </span>
              </div>
              <div className="flex items-center gap-4 text-sm sm:text-base font-extrabold text-[#fffaf2] hud-text-shadow tabular-nums">
                <span className="flex items-center gap-1.5" data-testid="hud-coins">
                  <CoinIcon className="w-5 h-5" />
                  {hud.coins}
                </span>
                <span aria-hidden="true">·</span>
                <span data-testid="hud-distance">{hud.distance} м</span>
              </div>
            </div>

            {/* Top-right compact utility buttons */}
            <div className="pointer-events-auto flex items-center gap-2">
              <button
                type="button"
                tabIndex={-1}
                aria-label={hud.muted ? 'Включить звук' : 'Выключить звук'}
                onClick={(e) => {
                  e.currentTarget.blur();
                  engineRef.current?.toggleMute();
                }}
                className="cursor-pointer w-11 h-11 flex items-center justify-center rounded-xl bg-[#1b2638]/90 hover:bg-[#27364f] text-[#fffaf2] border-2 border-[#f7f2e8]/80 shadow-[0_3px_0_rgba(12,18,28,0.8)] transition-colors"
              >
                {hud.muted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
              </button>
              <button
                type="button"
                tabIndex={-1}
                aria-label="Начать заново"
                onClick={(e) => {
                  e.currentTarget.blur();
                  engineRef.current?.startGame();
                }}
                className="cursor-pointer w-11 h-11 flex items-center justify-center rounded-xl bg-[#1b2638]/90 hover:bg-[#27364f] text-[#fffaf2] border-2 border-[#f7f2e8]/80 shadow-[0_3px_0_rgba(12,18,28,0.8)] transition-colors"
              >
                <RotateCcw className="w-5 h-5" />
              </button>
              <button
                type="button"
                tabIndex={-1}
                aria-label="Пауза"
                onClick={(e) => {
                  e.currentTarget.blur();
                  engineRef.current?.togglePause();
                }}
                className="cursor-pointer w-11 h-11 flex items-center justify-center rounded-xl bg-[#1b2638]/90 hover:bg-[#27364f] text-[#fffaf2] border-2 border-[#f7f2e8]/80 shadow-[0_3px_0_rgba(12,18,28,0.8)] transition-colors"
              >
                <Pause className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Bottom perimeter row: active power-ups + hoverboard trigger */}
          <div className="flex items-end justify-between gap-4">
            <div className="flex flex-col gap-2">
              {activePowerups.map((pu) => {
                const pct = Math.max(0, Math.min(100, (pu.remaining / pu.max) * 100));
                return (
                  <div
                    key={pu.key}
                    className="flex items-center gap-2.5 bg-[#1b2638]/90 border-2 border-[#f7f2e8]/80 rounded-xl px-3 py-1.5 shadow-[0_3px_0_rgba(12,18,28,0.75)] min-w-[168px]"
                  >
                    {pu.icon}
                    <div className="flex-1 flex flex-col gap-1">
                      <div className="flex items-center justify-between text-xs font-extrabold text-[#fffaf2]">
                        <span>{pu.label}</span>
                        <span className="tabular-nums">{pu.remaining.toFixed(1)}с</span>
                      </div>
                      <div className="w-full h-1.5 bg-white/20 rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full"
                          style={{ width: `${pct}%`, backgroundColor: pu.color }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="pointer-events-auto flex items-center gap-2">
              <button
                type="button"
                tabIndex={-1}
                disabled={hud.hoverboards <= 0 || hud.powerups.hoverboard > 0}
                onClick={(e) => {
                  e.currentTarget.blur();
                  engineRef.current?.triggerHoverboard();
                }}
                aria-label="Активировать скейт"
                className="cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-[#0ea5e9] hover:bg-[#38bdf8] text-[#111827] font-extrabold text-sm border-2 border-[#fffaf2] shadow-[0_4px_0_#075985] transition-colors whitespace-nowrap"
              >
                <HoverboardIcon className="w-5 h-5" />
                <span className="tabular-nums">{hud.hoverboards}</span>
                <span className="text-xs opacity-80">[H]</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PAUSE MODAL */}
      {hud.phase === 'paused' && (
        <div className="fixed inset-0 z-20 flex items-center justify-center bg-[#0f172a]/55 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="pause-title"
            className="w-full max-w-sm rounded-2xl bg-[#1b2638] border-3 border-[#f7f2e8] shadow-[0_12px_0_rgba(12,18,28,0.8),0_24px_48px_rgba(0,0,0,0.45)] p-7 text-[#fffaf2] flex flex-col gap-6"
          >
            <h2 id="pause-title" className="font-display text-2xl font-extrabold text-center tracking-wide">
              Пауза
            </h2>

            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="rounded-xl bg-[#27364f] p-3">
                <div className="text-xs font-bold text-[#cbd5e1]">Счёт</div>
                <div className="font-display text-lg font-extrabold tabular-nums mt-0.5">{hud.score}</div>
              </div>
              <div className="rounded-xl bg-[#27364f] p-3">
                <div className="text-xs font-bold text-[#cbd5e1]">Монеты</div>
                <div className="font-display text-lg font-extrabold tabular-nums text-[#fbbf24] mt-0.5">{hud.coins}</div>
              </div>
              <div className="rounded-xl bg-[#27364f] p-3">
                <div className="text-xs font-bold text-[#cbd5e1]">Путь</div>
                <div className="font-display text-lg font-extrabold tabular-nums mt-0.5">{hud.distance} м</div>
              </div>
            </div>

            <div className="flex flex-col gap-3">
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  engineRef.current?.togglePause();
                }}
                className="font-display cursor-pointer w-full py-3.5 rounded-xl bg-[#f25c3b] hover:bg-[#ff6d4c] text-[#fffaf2] font-extrabold text-base border-2 border-[#fffaf2] shadow-[0_4px_0_#9b2c19] transition-colors"
              >
                Продолжить
              </button>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    engineRef.current?.startGame();
                  }}
                  className="cursor-pointer py-3 rounded-xl bg-[#2c3e59] hover:bg-[#374d6e] text-[#fffaf2] font-bold text-sm transition-colors"
                >
                  Заново
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    engineRef.current?.goToTitle();
                  }}
                  className="cursor-pointer py-3 rounded-xl bg-[#2c3e59] hover:bg-[#374d6e] text-[#fffaf2] font-bold text-sm transition-colors"
                >
                  В меню
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* GAME OVER MODAL */}
      {hud.phase === 'gameover' && (
        <div className="fixed inset-0 z-20 flex items-center justify-center bg-[#0f172a]/60 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="gameover-title"
            className="w-full max-w-md rounded-2xl bg-[#1b2638] border-3 border-[#f7f2e8] shadow-[0_12px_0_rgba(12,18,28,0.85),0_28px_56px_rgba(0,0,0,0.5)] p-7 text-[#fffaf2] flex flex-col gap-6"
          >
            <div className="text-center flex flex-col gap-1">
              <h2 id="gameover-title" className="font-display text-2xl sm:text-3xl font-black text-[#fbbf24]">
                {hud.deathReason === 'caught' ? 'Инспектор догнал!' : 'Столкновение!'}
              </h2>
              {isNewBest && (
                <div className="text-sm font-extrabold text-[#38bdf8]">Новый рекорд</div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3 text-center">
              <div className="rounded-xl bg-[#27364f] p-3.5">
                <div className="text-xs font-bold text-[#cbd5e1]">Счёт</div>
                <div className="font-display text-2xl font-black tabular-nums mt-0.5">{hud.score}</div>
              </div>
              <div className="rounded-xl bg-[#27364f] p-3.5">
                <div className="text-xs font-bold text-[#cbd5e1]">Рекорд</div>
                <div className="font-display text-2xl font-black tabular-nums text-[#fbbf24] mt-0.5">
                  {hud.bestScore}
                </div>
              </div>
              <div className="rounded-xl bg-[#27364f] p-3.5">
                <div className="text-xs font-bold text-[#cbd5e1]">Монеты</div>
                <div className="font-display text-xl font-extrabold tabular-nums mt-0.5 flex items-center justify-center gap-1.5">
                  <CoinIcon className="w-5 h-5" />
                  {hud.coins}
                </div>
              </div>
              <div className="rounded-xl bg-[#27364f] p-3.5">
                <div className="text-xs font-bold text-[#cbd5e1]">Дистанция</div>
                <div className="font-display text-xl font-extrabold tabular-nums mt-0.5">{hud.distance} м</div>
              </div>
            </div>

            <div className="flex flex-col gap-3">
              <button
                type="button"
                data-start="true"
                onClick={(e) => {
                  e.currentTarget.blur();
                  engineRef.current?.startGame();
                }}
                className="font-display cursor-pointer w-full py-3.5 rounded-xl bg-[#f25c3b] hover:bg-[#ff6d4c] text-[#fffaf2] font-extrabold text-base border-2 border-[#fffaf2] shadow-[0_4px_0_#9b2c19] transition-colors"
              >
                Играть снова
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  engineRef.current?.goToTitle();
                }}
                className="cursor-pointer w-full py-3 rounded-xl bg-[#2c3e59] hover:bg-[#374d6e] text-[#fffaf2] font-bold text-sm transition-colors"
              >
                В меню
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
