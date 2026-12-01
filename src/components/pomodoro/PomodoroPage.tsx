import React, { useState, useEffect, useRef } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  Coffee,
  Brain,
  Volume2,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { useSchoolHub } from '../../context/SchoolHubContext';

type PomodoroMode = 'study' | 'shortBreak' | 'longBreak';

export const PomodoroPage: React.FC = () => {
  const { showToast, recordPomodoroSession } = useSchoolHub();

  const [mode, setMode] = useState<PomodoroMode>('study');
  const [timeLeft, setTimeLeft] = useState(25 * 60); // 25 minutes
  const [isRunning, setIsRunning] = useState(false);
  const [sessionsCompleted, setSessionsCompleted] = useState(0);
  const [ambientSound, setAmbientSound] = useState<'off' | 'rain' | 'library' | 'cafe'>('off');

  // Custom durations (in minutes)
  const durations: Record<PomodoroMode, number> = {
    study: 25,
    shortBreak: 5,
    longBreak: 15,
  };

  const timerRef = useRef<NodeJS.Timeout | null>(null);

  // Sync mode changes to timeLeft
  const changeMode = (newMode: PomodoroMode) => {
    setIsRunning(false);
    setMode(newMode);
    setTimeLeft(durations[newMode] * 60);
  };

  useEffect(() => {
    if (isRunning) {
      timerRef.current = setInterval(() => {
        setTimeLeft((prev) => {
          if (prev <= 1) {
            handleTimerComplete();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    } else {
      if (timerRef.current) clearInterval(timerRef.current);
    }

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isRunning, mode]);

  const handleTimerComplete = () => {
    setIsRunning(false);

    // Audio chime using Web Audio API synthesis
    try {
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.type = 'sine';
      osc.frequency.setValueAtTime(587.33, audioCtx.currentTime); // D5
      osc.frequency.setValueAtTime(880, audioCtx.currentTime + 0.15); // A5
      gain.gain.setValueAtTime(0.3, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.8);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.8);
    } catch {
      // ignore
    }

    if (mode === 'study') {
      const nextCount = sessionsCompleted + 1;
      setSessionsCompleted(nextCount);
      recordPomodoroSession();

      try {
        confetti({
          particleCount: 70,
          spread: 80,
          origin: { y: 0.6 },
          colors: ['#970747', '#B5175C', '#F7E5ED', '#FFFFFF', '#39845A'],
        });
      } catch {
        // ignore
      }

      showToast('🎉 Hebat! Sesi belajar 25 menit selesai. Waktunya istirahat!', 'success');
      // Auto suggest short break or long break
      if (nextCount % 4 === 0) {
        changeMode('longBreak');
      } else {
        changeMode('shortBreak');
      }
    } else {
      showToast('Waktu istirahat selesai! Mari kembali fokus belajar.', 'info');
      changeMode('study');
    }
  };

  const handleReset = () => {
    setIsRunning(false);
    setTimeLeft(durations[mode] * 60);
  };

  const minutes = Math.floor(timeLeft / 60);
  const seconds = timeLeft % 60;
  const formattedTime = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;

  const totalDuration = durations[mode] * 60;
  const progressPercent = Math.round(((totalDuration - timeLeft) / totalDuration) * 100);

  return (
    <div className="space-y-6 sm:space-y-8 animate-in fade-in duration-200 max-w-3xl mx-auto">
      {/* Header bar */}
      <div className="text-center space-y-1">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#F7E5ED] dark:bg-[#321C28] text-[#970747] dark:text-[#E2568D] border border-[#E9D8E0] dark:border-[#442E3B] text-xs font-bold uppercase tracking-wider">
          <Brain className="w-3.5 h-3.5" />
          <span>Fokus & Produktivitas</span>
        </div>
        <h2 className="text-2xl sm:text-3xl font-black text-[#29212A] dark:text-[#FCF6F9] tracking-tight">
          Pomodoro Focus Timer
        </h2>
        <p className="text-xs text-[#756A73] dark:text-[#C5B4BF]">
          Metode terbukti untuk meningkatkan konsentrasi belajar siswa SMKN 46 Jakarta
        </p>
      </div>

      {/* Mode Selector Tabs */}
      <div className="p-1.5 rounded-2xl bg-white dark:bg-[#251A20] border border-[#E9D8E0] dark:border-[#442E3B] shadow-2xs flex items-center justify-center gap-2 max-w-md mx-auto text-xs font-bold">
        <button
          onClick={() => changeMode('study')}
          className={`flex-1 py-2 px-3 rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1.5 border ${
            mode === 'study'
              ? 'bg-[#970747] text-white border-[#970747] shadow-xs'
              : 'border-transparent text-[#756A73] hover:text-[#29212A] dark:text-[#C5B4BF] dark:hover:text-[#FCF6F9]'
          }`}
        >
          <Brain className="w-4 h-4" />
          <span>Fokus (25m)</span>
        </button>

        <button
          onClick={() => changeMode('shortBreak')}
          className={`flex-1 py-2 px-3 rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1.5 border ${
            mode === 'shortBreak'
              ? 'bg-[#39845A] text-white border-[#39845A] shadow-xs'
              : 'border-transparent text-[#756A73] hover:text-[#29212A] dark:text-[#C5B4BF] dark:hover:text-[#FCF6F9]'
          }`}
        >
          <Coffee className="w-4 h-4" />
          <span>Istirahat (5m)</span>
        </button>

        <button
          onClick={() => changeMode('longBreak')}
          className={`flex-1 py-2 px-3 rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1.5 border ${
            mode === 'longBreak'
              ? 'bg-[#F7E5ED] text-[#970747] dark:bg-[#321C28] dark:text-[#E2568D] border-[#E9D8E0] shadow-xs'
              : 'border-transparent text-[#756A73] hover:text-[#29212A] dark:text-[#C5B4BF] dark:hover:text-[#FCF6F9]'
          }`}
        >
          <Coffee className="w-4 h-4" />
          <span>Panjang (15m)</span>
        </button>
      </div>

      {/* Timer Circular Display Card */}
      <div className="p-8 sm:p-12 rounded-3xl bg-white dark:bg-[#251A20] border border-[#E9D8E0] dark:border-[#442E3B] shadow-2xs flex flex-col items-center justify-center relative overflow-hidden">
        {/* Big Digital Display */}
        <div className="relative z-10 flex flex-col items-center space-y-4">
          <div className="text-6xl sm:text-8xl font-black font-mono tracking-tighter text-[#29212A] dark:text-[#FCF6F9] select-none">
            {formattedTime}
          </div>

          <p className="text-xs font-semibold text-[#756A73] dark:text-[#C5B4BF] uppercase tracking-widest">
            {mode === 'study' ? '🎯 Sesi Belajar Fokus' : '☕ Sesi Istirahat Santai'}
          </p>

          {/* Progress bar line with deep rose gradient */}
          <div className="w-48 sm:w-64 h-3 bg-[#F7E5ED]/50 dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] rounded-full overflow-hidden p-0.5">
            <div
              className="h-full rounded-full transition-all duration-300 bg-gradient-to-r from-[#970747] to-[#B5175C]"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>

        {/* Action Controls */}
        <div className="relative z-10 flex items-center gap-3 mt-8">
          <button
            onClick={() => setIsRunning(!isRunning)}
            className={`px-8 py-3.5 rounded-2xl font-extrabold text-sm shadow-xs flex items-center gap-2 transition-all active:scale-95 cursor-pointer bg-[#970747] hover:bg-[#7D063B] text-white`}
          >
            {isRunning ? (
              <>
                <Pause className="w-5 h-5" />
                <span>Jeda (Pause)</span>
              </>
            ) : (
              <>
                <Play className="w-5 h-5 fill-current" />
                <span>Mulai Belajar</span>
              </>
            )}
          </button>

          <button
            onClick={handleReset}
            className="p-3.5 rounded-2xl bg-white dark:bg-[#181115] text-[#756A73] dark:text-[#C5B4BF] hover:text-[#29212A] dark:hover:text-[#FCF6F9] border border-[#E9D8E0] dark:border-[#442E3B] hover:bg-[#F7E5ED]/50 transition-colors cursor-pointer"
            title="Reset Timer"
          >
            <RotateCcw className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Session tracker and ambient white noise */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {/* Sesi Tracker Card */}
        <div className="p-5 rounded-3xl bg-white dark:bg-[#251A20] border border-[#E9D8E0] dark:border-[#442E3B] shadow-2xs flex items-center justify-between">
          <div className="space-y-1">
            <p className="text-xs font-bold text-[#756A73] dark:text-[#C5B4BF]">
              Sesi Selesai Hari Ini
            </p>
            <div className="flex items-center gap-2">
              <span className="text-2xl font-black text-[#970747] dark:text-[#E2568D]">
                {sessionsCompleted}
              </span>
              <span className="text-xs text-[#756A73] dark:text-[#C5B4BF]">/ target 4 sesi</span>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            {[1, 2, 3, 4].map((i) => (
              <span
                key={i}
                className={`w-3.5 h-3.5 rounded-full transition-all border ${
                  i <= sessionsCompleted
                    ? 'bg-[#970747] border-[#7D063B] shadow-xs'
                    : 'bg-[#F7E5ED] dark:bg-[#181115] border-[#E9D8E0] dark:border-[#442E3B]'
                }`}
              />
            ))}
          </div>
        </div>

        {/* Ambient audio selection */}
        <div className="p-5 rounded-3xl bg-white dark:bg-[#251A20] border border-[#E9D8E0] dark:border-[#442E3B] shadow-2xs space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#756A73] dark:text-[#C5B4BF] flex items-center gap-1.5">
              <Volume2 className="w-3.5 h-3.5 text-[#970747] dark:text-[#E2568D]" />
              <span>Suasana Suara Fokus (Ambient)</span>
            </span>
            <span className="text-[10px] text-[#970747] dark:text-[#E2568D] uppercase font-mono font-bold">
              {ambientSound}
            </span>
          </div>

          <div className="grid grid-cols-4 gap-1 text-[11px] font-bold">
            {(['off', 'rain', 'library', 'cafe'] as const).map((sound) => {
              const labels = { off: 'Mute', rain: '🌧️ Hujan', library: '📚 Perpus', cafe: '☕ Kafe' };
              const isSelected = ambientSound === sound;
              return (
                <button
                  key={sound}
                  onClick={() => {
                    setAmbientSound(sound);
                    showToast(
                      sound === 'off'
                        ? 'Suara ambient dimatikan.'
                        : `Mode suara "${labels[sound]}" diaktifkan.`,
                      'info'
                    );
                  }}
                  className={`py-1.5 rounded-xl border text-center transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#F7E5ED] dark:bg-[#321C28] border-[#970747] text-[#970747] dark:text-[#FCF6F9]'
                      : 'bg-white dark:bg-[#181115] border-[#E9D8E0] dark:border-[#442E3B] text-[#756A73] dark:text-[#C5B4BF] hover:bg-[#F7E5ED]/50'
                  }`}
                >
                  {labels[sound]}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
