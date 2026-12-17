'use client';

import { useEffect, useRef, useState } from 'react';
import { FaPause, FaPlay } from 'react-icons/fa6';
import { FiCheck, FiRotateCcw, FiVolume2, FiVolumeX } from 'react-icons/fi';
import { SiClaude, SiOpenai } from 'react-icons/si';
import type { Locale } from '../i18n';
import { createRobot } from './robot';
import { playCue } from './sound';
import { arrivals, frameAt, storyDuration } from './story';

type Playback = 'ready' | 'playing' | 'paused' | 'ended';

const agents = [
  {
    name: 'Grok',
    ko: [
      '출처를 모두 확인했어요.',
      '404 · 페이지를 찾을 수 없음',
      '다 없는 페이지잖아!',
    ],
    en: [
      'I verified every source.',
      '404 · Page not found',
      'Every link is broken!',
    ],
  },
  {
    name: 'Codex',
    ko: ['버튼 색을 바꿨어요.', '파일 47개 변경', '버튼 하나에 파일 47개?!'],
    en: [
      'I changed the button color.',
      '47 files changed',
      '47 files for one button?!',
    ],
  },
  {
    name: 'Claude',
    ko: ['짧게 요약했어요.', '요약본.pdf · 12페이지', '한 줄로 해 달랬잖아!'],
    en: [
      'I kept the summary short.',
      'Summary.pdf · 12 pages',
      'I asked for one sentence!',
    ],
  },
  {
    name: 'ChatGPT',
    ko: ['광고 느낌을 뺐어요.', '“지금 바로 만나보세요!”', '이게 딱 광고잖아!'],
    en: [
      'I made it less salesy.',
      '“Unlock your potential today!”',
      'It still reads like an ad!',
    ],
  },
  {
    name: 'Gemini',
    ko: ['사진 배경을 지웠어요.', '남은 피사체 0개', '제품은 왜 지워?!'],
    en: [
      'I removed the background.',
      '0 objects remaining',
      'Where’s the product?!',
    ],
  },
] as const;

function AgentMark({ name }: { name: (typeof agents)[number]['name'] }) {
  switch (name) {
    case 'ChatGPT':
      return <SiOpenai size={21} />;
    case 'Claude':
      return <SiClaude size={22} color='#f48e63' />;
    case 'Gemini':
      return (
        <svg viewBox='0 0 24 24' width='23' height='23'>
          <defs>
            <linearGradient id='gemini' x2='100%' y2='70%'>
              <stop stopColor='#ff627b' />
              <stop offset='.4' stopColor='#9b90ff' />
              <stop offset='.65' stopColor='#5c9bff' />
              <stop offset='1' stopColor='#6be4fa' />
            </linearGradient>
          </defs>
          <path
            d='M12 0C13.3 7.5 16.5 10.7 24 12 16.5 13.3 13.3 16.5 12 24 10.7 16.5 7.5 13.3 0 12 7.5 10.7 10.7 7.5 12 0Z'
            fill='url(#gemini)'
          />
        </svg>
      );
    case 'Codex':
      return (
        <svg viewBox='0 0 26 25' width='24' height='23'>
          <path
            fill='#79bcff'
            d='M7.1 22.6c-3.4 0-6.3-3.1-6.2-6.8 0-2.3.8-3.8 2.1-5C3.2 6 6.8 2 11.5 2a9.4 9.4 0 0 1 8.2 4.5c3.5.9 5.4 3.8 5.4 7.7 0 5.1-3.5 8.4-7.7 8.4Z'
          />
          <path
            fill='none'
            stroke='#142339'
            strokeLinecap='round'
            strokeLinejoin='round'
            strokeWidth='2'
            d='m7 10 3.6 3.3L7 16.6M13.5 16.6h5.2'
          />
        </svg>
      );
    case 'Grok':
      return (
        <svg width='23' height='23' viewBox='0 0 24 24' fill='currentColor'>
          <path d='M22.7 1.4 13 14.1 8.2 15.7l1.7-4.6zM1 23l5-8.2 3.2 3.7z' />
          <path
            d='M6.9 17.4a7.6 7.6 0 0 1 9-12.1M18.9 8.7A7.6 7.6 0 0 1 8 18.8'
            stroke='currentColor'
            strokeWidth='2.2'
            fill='none'
          />
        </svg>
      );
  }
}

export function Scene({ locale }: { locale: Locale }) {
  const ko = locale === 'ko';
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const controls = useRef<{ play: () => void; sound: () => void } | null>(null);
  const [playback, setPlayback] = useState<Playback>('ready');
  const [soundOn, setSoundOn] = useState(true);
  const [frame, setFrame] = useState(() => frameAt(0));

  useEffect(() => {
    const area = stage.current;
    const display = canvas.current;
    if (!area || !display) return;
    const draw = createRobot(display);
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const narrow = matchMedia('(max-width: 760px)');
    let audio: AudioContext | undefined;
    let enabled = true;
    let status: Playback = 'ready';
    let visible = true;
    let raf = 0;
    let last = 0;
    let time = 0;
    let current = frameAt(time);
    let targetX = 0;
    let targetY = 0;
    let gazeX = 0,
      gazeY = 0;
    const render = (dt: number) => {
      if (status === 'playing') time = Math.min(time + dt, storyDuration);
      const next = frameAt(time);
      if (next.beat !== current.beat) {
        current = next;
        setFrame(next);
        if (audio?.state === 'running' && status === 'playing')
          playCue(audio, next.beat, next.index);
      }
      const reading =
        next.beat === 'notify' ||
        next.beat === 'check' ||
        next.beat === 'reject';
      let x = 0;
      let y = 0;
      if (reading) {
        x = next.side * (narrow.matches ? 0.48 : 1);
        y = narrow.matches ? -1 : [-0.82, 0.1, 0.86][next.index];
      } else if (next.beat === 'overload') {
        x = Math.cos(next.age * 17) * -1.45;
        y = Math.sin(next.age * 10);
      } else if (status === 'ready') {
        x = targetX;
        y = targetY;
      }
      const ease = dt ? 1 - Math.exp(-dt * (status === 'ready' ? 16 : 10)) : 1;
      gazeX += (x - gazeX) * ease;
      gazeY += (y - gazeY) * ease;
      draw?.(time, gazeX, gazeY, next);
    };
    function tick(now: number) {
      const delta = last ? now - last : 34;
      if (delta >= 1000 / 30 - 1) {
        last = now;
        render(Math.min(delta, 100) / 1000);
        // Before Play, redraw only until the eyes settle. The story stays at 0.
        if (
          status === 'ready' &&
          Math.hypot(targetX - gazeX, targetY - gazeY) < 0.004
        ) {
          raf = 0;
          last = 0;
          return;
        }
        if (time >= storyDuration) {
          // Leave the last scorched frame on the canvas until an explicit replay.
          changePlayback('ended');
          return;
        }
      }
      raf = requestAnimationFrame(tick);
    }
    const isActive = () => visible && status === 'playing' && !document.hidden;
    const resumeSound = () => {
      if (!enabled || !isActive() || audio?.state === 'running') return;
      try {
        audio ??= new AudioContext();
        void audio.resume().catch(() => {});
      } catch {
        enabled = false;
        setSoundOn(false);
      }
    };
    const sync = () => {
      cancelAnimationFrame(raf);
      raf = 0;
      last = 0;
      const active = isActive();
      area.dataset.active = String(active);
      if (active) {
        resumeSound();
        raf = requestAnimationFrame(tick);
      } else void audio?.suspend();
    };
    function changePlayback(next: Playback) {
      status = next;
      setPlayback(next);
      sync();
    }
    const motion = () => {
      if (reduced.matches && status === 'playing') changePlayback('paused');
    };
    const track = (e: PointerEvent) => {
      if (status !== 'ready' || e.pointerType !== 'mouse' || reduced.matches)
        return;
      if (e.type === 'pointerleave') {
        targetX = targetY = 0;
      } else {
        const rect = display.getBoundingClientRect();
        const dx = e.clientX - rect.left - rect.width / 2;
        const dy = e.clientY - rect.top - rect.height / 2;
        targetX = dx / Math.hypot(dx, rect.width * 0.16);
        targetY = dy / Math.hypot(dy, rect.height * 0.16);
      }
      if (!raf) raf = requestAnimationFrame(tick);
    };
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    });
    controls.current = {
      play: () => {
        if (status === 'ended') {
          time = 0;
          render(0);
        }
        changePlayback(status === 'playing' ? 'paused' : 'playing');
      },
      sound: () => {
        enabled = !enabled;
        if (enabled) {
          resumeSound();
        } else {
          void audio?.close();
          audio = undefined;
        }
        setSoundOn(enabled);
      },
    };
    observer.observe(area);
    document.addEventListener('visibilitychange', sync);
    reduced.addEventListener('change', motion);
    area.addEventListener('pointermove', track);
    area.addEventListener('pointerleave', track);
    render(0);
    sync();
    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
      document.removeEventListener('visibilitychange', sync);
      reduced.removeEventListener('change', motion);
      area.removeEventListener('pointermove', track);
      area.removeEventListener('pointerleave', track);
      void audio?.close();
      controls.current = null;
    };
  }, []);

  const agent = agents[frame.index];
  const [done, result, response] = agent[locale];
  const { beat } = frame;
  const hasCard = ['notify', 'check', 'reject', 'dismiss'].includes(beat);
  const angry = beat === 'rage' || beat === 'why';
  const playText = {
    ready: ko ? '재생' : 'Play',
    ended: ko ? '다시 재생' : 'Replay',
    playing: ko ? '일시 정지' : 'Pause',
    paused: ko ? '재생' : 'Play',
  }[playback];
  const playLabel = ko ? `애니메이션 ${playText}` : `${playText} animation`;
  const soundLabel = soundOn
    ? ko
      ? '소리 끄기'
      : 'Mute'
    : ko
      ? '소리 켜기'
      : 'Turn sound on';
  return (
    <div
      ref={stage}
      className='scene'
      data-beat={beat}
      data-side={hasCard && frame.side === 1 ? 'right' : 'left'}
      data-level={frame.index}
    >
      <div className='field' aria-hidden />
      <div className='theatre'>
        {['overload', 'rage', 'why', 'burst'].includes(beat) && (
          <div className='inbox' aria-hidden>
            {arrivals.map((delay, i) => {
              const sender = agents[(frame.index + 1 + i) % agents.length];
              return (
                <div className='rush' key={sender.name}>
                  <div
                    className='notification'
                    style={{ animationDelay: `${delay}s` }}
                  >
                    <div className='sender'>
                      <AgentMark name={sender.name} />
                      {sender.name}
                      <span>
                        <FiCheck size={14} strokeWidth={2.8} />
                        {ko ? '완료' : 'Done'}
                      </span>
                    </div>
                    <p>{sender[locale][0]}</p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
        <div className='rig-unit'>
          <div className='orbit' aria-hidden />
          <canvas aria-hidden ref={canvas} width='360' height='280' />
        </div>
        {hasCard && (
          <div className='message' aria-hidden>
            <div className='notification'>
              <div className='sender'>
                <AgentMark name={agent.name} />
                {agent.name}
                <span>
                  <FiCheck size={14} strokeWidth={2.8} />
                  {ko ? '완료' : 'Done'}
                </span>
              </div>
              <p>{done}</p>
              <div className='evidence'>
                {beat === 'notify' ? (
                  <span className='checking'>•••</span>
                ) : (
                  <span>{result}</span>
                )}
              </div>
            </div>
          </div>
        )}
        {(beat === 'reject' || beat === 'dismiss' || angry) && (
          <div className='response' aria-hidden>
            <div className='speech' key={angry ? beat : 'reply'}>
              {beat === 'rage'
                ? '#@!$✦%&*!'
                : beat === 'why'
                  ? ko
                    ? '왜 내 AI는 맨날 이딴 걸 만들어?!'
                    : 'Why does my AI keep making slop?!'
                  : response}
            </div>
          </div>
        )}
        <div className='scene-controls'>
          <button
            type='button'
            className='playback brass'
            title={playLabel}
            aria-label={playLabel}
            onClick={() => controls.current?.play()}
          >
            {playback === 'ended' ? (
              <FiRotateCcw size={15} aria-hidden />
            ) : playback === 'playing' ? (
              <FaPause size={11} aria-hidden />
            ) : (
              <FaPlay size={11} aria-hidden />
            )}
            {playText}
          </button>
          <button
            type='button'
            className='sound'
            title={soundLabel}
            aria-label={soundLabel}
            aria-pressed={soundOn}
            onClick={() => controls.current?.sound()}
          >
            {soundOn ? (
              <FiVolume2 size={16} aria-hidden />
            ) : (
              <FiVolumeX size={16} aria-hidden />
            )}
          </button>
        </div>
        <span className='sr-only'>
          {ko
            ? '로봇이 깨진 링크와 12페이지짜리 요약을 차례로 날려 버려요. 다섯 AI가 한꺼번에 완료 알림을 보내자 로봇이 폭발하고, 까맣게 그을린 채 연기를 내뿜어요.'
            : 'The robot swats away broken links and a twelve-page summary. Five more messages arrive at once. The robot explodes, leaving a scorched, smoking shell.'}
        </span>
      </div>
    </div>
  );
}
