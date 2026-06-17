import { useState, useRef, useEffect, useCallback, forwardRef, useImperativeHandle } from 'react';
import Hls from 'hls.js';
import { Play, Pause, Volume2, VolumeX, Maximize, Settings, ChevronDown } from 'lucide-react';

const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 2];
const FONT_SIZES = [0.8, 1, 1.3] as const;
const FONT_SIZE_LABELS = ['小', '中', '大'] as const;

interface HlsUrls {
  [resolution: string]: string;
}

interface HlsPlayerProps {
  hlsUrls: HlsUrls;
  onTimeUpdate?: (currentTime: number, duration: number) => void;
  onPlay?: () => void;
  onPause?: () => void;
  initialPosition?: number;
}

export interface HlsPlayerRef {
  danmakuEnabled: boolean;
  danmakuFontSize: number;
  getCurrentTime: () => number;
}

function formatTime(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  if (h > 0) return `${h}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

const HlsPlayer = forwardRef<HlsPlayerRef, HlsPlayerProps>(
  ({ hlsUrls, onTimeUpdate, onPlay, onPause, initialPosition = 0 }, ref) => {
    const videoRef = useRef<HTMLVideoElement>(null);
    const hlsRef = useRef<Hls | null>(null);
    const containerRef = useRef<HTMLDivElement>(null);
    const controlsTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const progressRef = useRef<HTMLDivElement>(null);
    const isDraggingRef = useRef(false);

    const [playing, setPlaying] = useState(false);
    const [currentTime, setCurrentTime] = useState(0);
    const [duration, setDuration] = useState(0);
    const [buffered, setBuffered] = useState(0);
    const [volume, setVolume] = useState(1);
    const [muted, setMuted] = useState(false);
    const [speed, setSpeed] = useState(1);
    const [quality, setQuality] = useState<string>('');
    const [showControls, setShowControls] = useState(true);
    const [showSpeedMenu, setShowSpeedMenu] = useState(false);
    const [showQualityMenu, setShowQualityMenu] = useState(false);
    const [showFontMenu, setShowFontMenu] = useState(false);
    const [danmakuEnabled, setDanmakuEnabled] = useState(true);
    const [danmakuFontSize, setDanmakuFontSize] = useState<number>(1);
    const [isFullscreen, setIsFullscreen] = useState(false);

    useImperativeHandle(ref, () => ({
      get danmakuEnabled() { return danmakuEnabled; },
      get danmakuFontSize() { return danmakuFontSize; },
      getCurrentTime: () => videoRef.current?.currentTime ?? 0,
    }));

    const resolutions = Object.keys(hlsUrls);

    useEffect(() => {
      const defaultQuality = resolutions.includes('1080p') ? '1080p' : resolutions[0];
      if (defaultQuality) {
        setQuality(defaultQuality);
      }
    }, [hlsUrls]);

    const loadHls = useCallback((url: string) => {
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }

      const video = videoRef.current;
      if (!video) return;

      if (Hls.isSupported()) {
        const hls = new Hls({
          enableWorker: true,
          lowLatencyMode: false,
        });
        hlsRef.current = hls;
        hls.loadSource(url);
        hls.attachMedia(video);
        hls.on(Hls.Events.MANIFEST_PARSED, () => {
          if (initialPosition > 0) {
            video.currentTime = initialPosition;
          }
          video.play().catch(() => {});
        });
        hls.on(Hls.Events.ERROR, (_event, data) => {
          if (data.fatal) {
            switch (data.type) {
              case Hls.ErrorTypes.NETWORK_ERROR:
                hls.startLoad();
                break;
              case Hls.ErrorTypes.MEDIA_ERROR:
                hls.recoverMediaError();
                break;
              default:
                hls.destroy();
                break;
            }
          }
        });
      } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
        video.src = url;
        video.addEventListener('loadedmetadata', () => {
          if (initialPosition > 0) {
            video.currentTime = initialPosition;
          }
          video.play().catch(() => {});
        });
      }
    }, [initialPosition]);

    useEffect(() => {
      if (quality && hlsUrls[quality]) {
        loadHls(hlsUrls[quality]);
      }
      return () => {
        if (hlsRef.current) {
          hlsRef.current.destroy();
          hlsRef.current = null;
        }
      };
    }, [quality, hlsUrls, loadHls]);

    useEffect(() => {
      const video = videoRef.current;
      if (!video) return;

      const onTimeUpdateHandler = () => {
        if (!isDraggingRef.current) {
          setCurrentTime(video.currentTime);
          onTimeUpdate?.(video.currentTime, video.duration || 0);
        }
      };
      const onDurationChange = () => setDuration(video.duration || 0);
      const onProgress = () => {
        if (video.buffered.length > 0) {
          setBuffered(video.buffered.end(video.buffered.length - 1));
        }
      };
      const onPlayHandler = () => { setPlaying(true); onPlay?.(); };
      const onPauseHandler = () => { setPlaying(false); onPause?.(); };

      video.addEventListener('timeupdate', onTimeUpdateHandler);
      video.addEventListener('durationchange', onDurationChange);
      video.addEventListener('progress', onProgress);
      video.addEventListener('play', onPlayHandler);
      video.addEventListener('pause', onPauseHandler);

      return () => {
        video.removeEventListener('timeupdate', onTimeUpdateHandler);
        video.removeEventListener('durationchange', onDurationChange);
        video.removeEventListener('progress', onProgress);
        video.removeEventListener('play', onPlayHandler);
        video.removeEventListener('pause', onPauseHandler);
      };
    }, [onTimeUpdate, onPlay, onPause]);

    const resetControlsTimer = useCallback(() => {
      setShowControls(true);
      if (controlsTimerRef.current) clearTimeout(controlsTimerRef.current);
      controlsTimerRef.current = setTimeout(() => {
        if (!showSpeedMenu && !showQualityMenu && !showFontMenu) {
          setShowControls(false);
        }
      }, 3000);
    }, [showSpeedMenu, showQualityMenu, showFontMenu]);

    useEffect(() => {
      const container = containerRef.current;
      if (!container) return;

      const onMouseMove = () => resetControlsTimer();
      const onMouseLeave = () => {
        if (!showSpeedMenu && !showQualityMenu && !showFontMenu) {
          setShowControls(false);
        }
      };

      container.addEventListener('mousemove', onMouseMove);
      container.addEventListener('mouseleave', onMouseLeave);
      return () => {
        container.removeEventListener('mousemove', onMouseMove);
        container.removeEventListener('mouseleave', onMouseLeave);
      };
    }, [resetControlsTimer, showSpeedMenu, showQualityMenu, showFontMenu]);

    const togglePlay = () => {
      const video = videoRef.current;
      if (!video) return;
      if (video.paused) {
        video.play().catch(() => {});
      } else {
        video.pause();
      }
    };

    const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      const val = parseFloat(e.target.value);
      setVolume(val);
      if (videoRef.current) {
        videoRef.current.volume = val;
      }
      if (val > 0) setMuted(false);
    };

    const toggleMute = () => {
      const video = videoRef.current;
      if (!video) return;
      video.muted = !video.muted;
      setMuted(video.muted);
    };

    const handleSpeedChange = (s: number) => {
      setSpeed(s);
      if (videoRef.current) videoRef.current.playbackRate = s;
      setShowSpeedMenu(false);
    };

    const handleQualityChange = (q: string) => {
      const video = videoRef.current;
      const currentPos = video?.currentTime ?? 0;
      setQuality(q);
      setTimeout(() => {
        if (video && currentPos > 0) {
          video.currentTime = currentPos;
        }
      }, 100);
      setShowQualityMenu(false);
    };

    const toggleFullscreen = () => {
      const container = containerRef.current;
      if (!container) return;
      if (!document.fullscreenElement) {
        container.requestFullscreen().then(() => setIsFullscreen(true)).catch(() => {});
      } else {
        document.exitFullscreen().then(() => setIsFullscreen(false)).catch(() => {});
      }
    };

    useEffect(() => {
      const onFsChange = () => setIsFullscreen(!!document.fullscreenElement);
      document.addEventListener('fullscreenchange', onFsChange);
      return () => document.removeEventListener('fullscreenchange', onFsChange);
    }, []);

    const handleProgressClick = (e: React.MouseEvent<HTMLDivElement>) => {
      const bar = progressRef.current;
      const video = videoRef.current;
      if (!bar || !video || !duration) return;
      const rect = bar.getBoundingClientRect();
      const pos = (e.clientX - rect.left) / rect.width;
      video.currentTime = pos * duration;
      setCurrentTime(video.currentTime);
    };

    const handleProgressMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
      isDraggingRef.current = true;
      const bar = progressRef.current;
      const video = videoRef.current;
      if (!bar || !video || !duration) return;
      const rect = bar.getBoundingClientRect();
      const pos = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      video.currentTime = pos * duration;
      setCurrentTime(video.currentTime);

      const onMouseMove = (ev: MouseEvent) => {
        const p = Math.max(0, Math.min(1, (ev.clientX - rect.left) / rect.width));
        video.currentTime = p * duration;
        setCurrentTime(video.currentTime);
      };
      const onMouseUp = () => {
        isDraggingRef.current = false;
        document.removeEventListener('mousemove', onMouseMove);
        document.removeEventListener('mouseup', onMouseUp);
      };
      document.addEventListener('mousemove', onMouseMove);
      document.addEventListener('mouseup', onMouseUp);
    };

    const progress = duration > 0 ? (currentTime / duration) * 100 : 0;
    const bufferedProgress = duration > 0 ? (buffered / duration) * 100 : 0;

    return (
      <div
        ref={containerRef}
        className="relative w-full h-full bg-black group cursor-pointer select-none overflow-hidden"
        onClick={(e) => {
          if ((e.target as HTMLElement).closest('.controls-area')) return;
          togglePlay();
        }}
      >
        <video
          ref={videoRef}
          className="w-full h-full object-contain"
          playsInline
        />

        <div
          className={`absolute inset-0 flex items-center justify-center transition-opacity duration-300 pointer-events-none ${!playing ? 'opacity-100' : 'opacity-0'}`}
        >
          <div className="w-16 h-16 rounded-full bg-vod-accent/80 flex items-center justify-center">
            <Play className="w-8 h-8 text-white ml-1" fill="white" />
          </div>
        </div>

        <div
          className={`controls-area absolute bottom-0 left-0 right-0 transition-opacity duration-300 ${showControls ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="bg-gradient-to-t from-black/90 via-black/50 to-transparent pt-16 pb-2 px-4">
            <div
              ref={progressRef}
              className="relative h-1.5 bg-white/20 rounded-full cursor-pointer group/progress mb-3 hover:h-2.5 transition-all"
              onClick={handleProgressClick}
              onMouseDown={handleProgressMouseDown}
            >
              <div
                className="absolute top-0 left-0 h-full bg-white/30 rounded-full"
                style={{ width: `${bufferedProgress}%` }}
              />
              <div
                className="absolute top-0 left-0 h-full bg-vod-accent rounded-full"
                style={{ width: `${progress}%` }}
              />
              <div
                className="absolute top-1/2 -translate-y-1/2 w-4 h-4 bg-vod-accent rounded-full shadow-lg opacity-0 group-hover/progress:opacity-100 transition-opacity"
                style={{ left: `${progress}%`, transform: 'translate(-50%, -50%)' }}
              />
            </div>

            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-3">
                <button onClick={togglePlay} className="text-white hover:text-vod-accent transition-colors">
                  {playing ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5" fill="white" />}
                </button>

                <div className="flex items-center gap-2 group/vol">
                  <button onClick={toggleMute} className="text-white hover:text-vod-accent transition-colors">
                    {muted || volume === 0 ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
                  </button>
                  <input
                    type="range"
                    min="0"
                    max="1"
                    step="0.01"
                    value={muted ? 0 : volume}
                    onChange={handleVolumeChange}
                    className="w-0 group-hover/vol:w-20 transition-all duration-200 accent-vod-accent cursor-pointer"
                  />
                </div>

                <span className="text-white/80 text-sm font-mono">
                  {formatTime(currentTime)} / {formatTime(duration)}
                </span>
              </div>

              <div className="flex items-center gap-3">
                <div className="relative">
                  <button
                    onClick={() => { setShowFontMenu(!showFontMenu); setShowSpeedMenu(false); setShowQualityMenu(false); }}
                    className={`text-white hover:text-vod-accent transition-colors ${danmakuEnabled ? '' : 'opacity-40'}`}
                  >
                    <Settings className="w-5 h-5" />
                  </button>
                  {showFontMenu && (
                    <div className="absolute bottom-full right-0 mb-2 bg-vod-card/95 backdrop-blur-md rounded-lg border border-vod-border p-2 min-w-[120px]">
                      <div className="text-white/60 text-xs mb-2 px-2">弹幕字号</div>
                      {FONT_SIZES.map((fs, i) => (
                        <button
                          key={fs}
                          onClick={() => { setDanmakuFontSize(fs); }}
                          className={`block w-full text-left px-3 py-1.5 rounded text-sm transition-colors ${danmakuFontSize === fs ? 'text-vod-accent bg-vod-accent/10' : 'text-white/80 hover:bg-white/5'}`}
                        >
                          {FONT_SIZE_LABELS[i]}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <button
                  onClick={() => setDanmakuEnabled(!danmakuEnabled)}
                  className={`text-sm font-bold px-2 py-0.5 rounded transition-colors ${danmakuEnabled ? 'text-vod-accent border border-vod-accent/50' : 'text-white/40 border border-white/20'}`}
                >
                  弹
                </button>

                <div className="relative">
                  <button
                    onClick={() => { setShowSpeedMenu(!showSpeedMenu); setShowQualityMenu(false); setShowFontMenu(false); }}
                    className="text-white/80 hover:text-white text-sm transition-colors flex items-center gap-1"
                  >
                    {speed}x <ChevronDown className="w-3 h-3" />
                  </button>
                  {showSpeedMenu && (
                    <div className="absolute bottom-full right-0 mb-2 bg-vod-card/95 backdrop-blur-md rounded-lg border border-vod-border p-2 min-w-[100px]">
                      {SPEEDS.map(s => (
                        <button
                          key={s}
                          onClick={() => handleSpeedChange(s)}
                          className={`block w-full text-left px-3 py-1.5 rounded text-sm transition-colors ${speed === s ? 'text-vod-accent bg-vod-accent/10' : 'text-white/80 hover:bg-white/5'}`}
                        >
                          {s}x
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {resolutions.length > 1 && (
                  <div className="relative">
                    <button
                      onClick={() => { setShowQualityMenu(!showQualityMenu); setShowSpeedMenu(false); setShowFontMenu(false); }}
                      className="text-white/80 hover:text-white text-sm transition-colors flex items-center gap-1"
                    >
                      {quality} <ChevronDown className="w-3 h-3" />
                    </button>
                    {showQualityMenu && (
                      <div className="absolute bottom-full right-0 mb-2 bg-vod-card/95 backdrop-blur-md rounded-lg border border-vod-border p-2 min-w-[100px]">
                        {resolutions.map(r => (
                          <button
                            key={r}
                            onClick={() => handleQualityChange(r)}
                            className={`block w-full text-left px-3 py-1.5 rounded text-sm transition-colors ${quality === r ? 'text-vod-accent bg-vod-accent/10' : 'text-white/80 hover:bg-white/5'}`}
                          >
                            {r}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                <button onClick={toggleFullscreen} className="text-white hover:text-vod-accent transition-colors">
                  <Maximize className="w-5 h-5" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }
);

HlsPlayer.displayName = 'HlsPlayer';

export default HlsPlayer;
