'use client';

import { useEffect, useRef, useState } from 'react';
import { IconPause, IconPlay } from '@/components/ui/icons';
import { formatDuration } from '@/lib/utils';
import { cn } from '@/lib/utils';

export function VoicePlayer({ url, duration, waveform, mine }: { url: string; duration?: number; waveform?: number[]; mine?: boolean }) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [time, setTime] = useState(0);

  const bars = waveform && waveform.length ? waveform : Array.from({ length: 32 }, (_, i) => 0.3 + Math.abs(Math.sin(i)) * 0.7);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    const onTime = () => {
      setTime(audio.currentTime);
      setProgress(audio.duration ? audio.currentTime / audio.duration : 0);
    };
    const onEnd = () => {
      setPlaying(false);
      setProgress(0);
      setTime(0);
    };
    audio.addEventListener('timeupdate', onTime);
    audio.addEventListener('ended', onEnd);
    return () => {
      audio.removeEventListener('timeupdate', onTime);
      audio.removeEventListener('ended', onEnd);
    };
  }, []);

  const toggle = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (playing) {
      audio.pause();
      setPlaying(false);
    } else {
      audio.play();
      setPlaying(true);
    }
  };

  return (
    <div className="flex items-center gap-3 min-w-[200px]">
      <audio ref={audioRef} src={url} preload="metadata" />
      <button
        onClick={toggle}
        className={cn('w-9 h-9 rounded-full flex items-center justify-center shrink-0', mine ? 'bg-white/20 text-white' : 'bg-brand-500 text-white')}
      >
        {playing ? <IconPause width={15} height={15} /> : <IconPlay width={15} height={15} />}
      </button>
      <div className="flex items-center gap-[2px] h-7 flex-1">
        {bars.slice(0, 40).map((h, i) => {
          const filled = i / Math.min(bars.length, 40) <= progress;
          return (
            <span
              key={i}
              className="w-[3px] rounded-full transition-colors"
              style={{
                height: `${Math.max(0.15, h) * 100}%`,
                background: filled ? (mine ? 'white' : '#a5a8ff') : mine ? 'rgba(255,255,255,0.35)' : 'rgba(165,168,255,0.3)',
              }}
            />
          );
        })}
      </div>
      <span className={cn('text-[11px] shrink-0', mine ? 'text-white/80' : 'text-zinc-400')}>
        {formatDuration(time || duration || 0)}
      </span>
    </div>
  );
}
