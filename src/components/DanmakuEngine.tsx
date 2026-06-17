import { useMemo } from 'react';

interface DanmakuItem {
  time: number;
  content: string;
  color: string;
  font_size: number;
}

interface DanmakuEngineProps {
  danmakuList: DanmakuItem[];
  currentTime: number;
  enabled: boolean;
  fontSize: number;
  containerWidth: number;
  containerHeight: number;
}

const TRACK_HEIGHT = 36;
const DANMAKU_DURATION = 8;

export default function DanmakuEngine({
  danmakuList,
  currentTime,
  enabled,
  fontSize,
  containerWidth,
  containerHeight,
}: DanmakuEngineProps) {
  const trackCount = Math.max(1, Math.floor(containerHeight / TRACK_HEIGHT));

  const activeDanmaku = useMemo(() => {
    if (!enabled) return [];

    const current = [];
    const trackLastEnd: number[] = new Array(trackCount).fill(-Infinity);

    for (const item of danmakuList) {
      const diff = currentTime - item.time;
      if (diff < 0 || diff > DANMAKU_DURATION) continue;

      const textWidth = item.content.length * item.font_size * fontSize * 0.6 + 20;
      const scrollDistance = containerWidth + textWidth;
      const speed = scrollDistance / DANMAKU_DURATION;

      let assignedTrack = -1;
      for (let t = 0; t < trackCount; t++) {
        const prevEnd = trackLastEnd[t];
        const prevScrollDist = containerWidth + 200;
        const prevSpeed = prevScrollDist / DANMAKU_DURATION;
        const prevElapsed = currentTime - prevEnd;
        const prevRightEdge = containerWidth - prevSpeed * prevElapsed;

        if (prevRightEdge < 0 || prevElapsed >= DANMAKU_DURATION) {
          assignedTrack = t;
          break;
        }

        if (prevRightEdge > textWidth * 0.8) {
          assignedTrack = t;
          break;
        }
      }

      if (assignedTrack === -1) {
        assignedTrack = current.length % trackCount;
      }

      trackLastEnd[assignedTrack] = item.time;

      current.push({
        key: `${item.time}-${item.content}-${assignedTrack}`,
        content: item.content,
        color: item.color,
        fontSize: item.font_size * fontSize,
        top: assignedTrack * TRACK_HEIGHT,
        elapsed: diff,
        duration: DANMAKU_DURATION,
      });
    }

    return current;
  }, [danmakuList, currentTime, enabled, fontSize, containerWidth, containerHeight, trackCount]);

  if (!enabled) return null;

  return (
    <div
      className="absolute inset-0 overflow-hidden pointer-events-none"
      style={{ width: containerWidth, height: containerHeight }}
    >
      {activeDanmaku.map((d) => (
        <div
          key={d.key}
          className="danmaku-item absolute whitespace-nowrap"
          style={{
            top: d.top,
            color: d.color,
            fontSize: `${d.fontSize}px`,
            textShadow: '1px 1px 2px rgba(0,0,0,0.8), -1px -1px 2px rgba(0,0,0,0.8)',
            animationDuration: `${d.duration}s`,
            animationDelay: `-${d.elapsed}s`,
            lineHeight: '1.4',
          }}
        >
          {d.content}
        </div>
      ))}
    </div>
  );
}
