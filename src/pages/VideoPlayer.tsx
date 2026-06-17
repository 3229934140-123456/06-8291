import { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { Send } from 'lucide-react';
import HlsPlayer, { HlsPlayerRef } from '@/components/HlsPlayer';
import DanmakuEngine from '@/components/DanmakuEngine';
import PaywallModal from '@/components/PaywallModal';
import api from '@/lib/api';
import { useAuthStore } from '@/stores/authStore';
import { useVideoStore } from '@/stores/videoStore';

interface Video {
  id: string;
  title: string;
  description: string;
  price: number;
  is_paid: boolean;
  category: string;
  view_count: number;
  creator_name: string;
  creator_avatar: string;
  hls_urls: { [resolution: string]: string };
  duration: number;
  cover_url: string;
  tags?: string[];
}

interface Danmaku {
  id: string;
  time: number;
  content: string;
  color: string;
  font_size: number;
}

const DANMAKU_COLORS = [
  { label: '白', value: '#FFFFFF' },
  { label: '红', value: '#FF0000' },
  { label: '黄', value: '#FFD700' },
  { label: '绿', value: '#00FF00' },
  { label: '蓝', value: '#00BFFF' },
];

export default function VideoPlayer() {
  const { id: videoId } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const playerRef = useRef<HlsPlayerRef>(null);
  const playerContainerRef = useRef<HTMLDivElement>(null);
  const progressTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const { user, token: authToken } = useAuthStore();
  const { videos, fetchVideoById, loading: videoLoading } = useVideoStore();

  const [video, setVideo] = useState<Video | null>(null);
  const [danmakuList, setDanmakuList] = useState<Danmaku[]>([]);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [initialPosition, setInitialPosition] = useState(0);
  const [hlsUrls, setHlsUrls] = useState<{ [resolution: string]: string }>({});
  const [showPaywall, setShowPaywall] = useState(false);
  const [danmakuInput, setDanmakuInput] = useState('');
  const [danmakuColor, setDanmakuColor] = useState('#FFFFFF');
  const [playerWidth, setPlayerWidth] = useState(0);
  const [playerHeight, setPlayerHeight] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  const loadVideo = useCallback(async () => {
    if (!videoId) return;

    try {
      await fetchVideoById(videoId);
      const videoData = useVideoStore.getState().currentVideo as unknown as Video;

      if (!videoData) return;

      setVideo(videoData);

      const danmakuRes: any = await api.get(`/danmaku/${videoId}`);
      setDanmakuList(danmakuRes.data || danmakuRes || []);

      if (authToken && user) {
        try {
          const progressRes: any = await api.get(`/progress/${videoId}`);
          const pos = progressRes.data?.position ?? progressRes.position;
          if (pos > 0) {
            setInitialPosition(pos);
          }
        } catch {}
      }

      if (!videoData.is_paid) {
        buildHlsUrls(videoData.hls_urls);
      } else {
        const urlToken = searchParams.get('token');
        if (urlToken) {
          try {
            const verifyRes: any = await api.get(`/pay/verify?token=${urlToken}&video_id=${videoId}`);
            if (verifyRes.data?.valid ?? verifyRes.valid) {
              buildHlsUrls(videoData.hls_urls, urlToken);
            } else {
              setShowPaywall(true);
            }
          } catch {
            setShowPaywall(true);
          }
        } else {
          setShowPaywall(true);
        }
      }
    } catch (err) {
      console.error('Failed to load video:', err);
    }
  }, [videoId, authToken, user, searchParams, fetchVideoById]);

  const buildHlsUrls = (urls: { [resolution: string]: string }, payToken?: string) => {
    const built: { [resolution: string]: string } = {};
    for (const [res, url] of Object.entries(urls)) {
      if (payToken) {
        const separator = url.includes('?') ? '&' : '?';
        built[res] = `${url}${separator}token=${payToken}`;
      } else {
        built[res] = url;
      }
    }
    setHlsUrls(built);
  };

  useEffect(() => {
    loadVideo();
  }, [loadVideo]);

  const updatePlayerSize = useCallback(() => {
    if (playerContainerRef.current) {
      const rect = playerContainerRef.current.getBoundingClientRect();
      setPlayerWidth(rect.width);
      setPlayerHeight(rect.height);
    }
  }, []);

  useEffect(() => {
    updatePlayerSize();
    window.addEventListener('resize', updatePlayerSize);
    return () => window.removeEventListener('resize', updatePlayerSize);
  }, [updatePlayerSize]);

  const saveProgress = useCallback(async () => {
    if (!authToken || !videoId || !playerRef.current) return;
    const pos = playerRef.current.getCurrentTime();
    if (pos <= 0) return;
    try {
      await api.post('/progress', { video_id: videoId, position: pos, duration });
    } catch {}
  }, [authToken, videoId, duration]);

  useEffect(() => {
    progressTimerRef.current = setInterval(() => {
      saveProgress();
    }, 10000);
    return () => {
      if (progressTimerRef.current) clearInterval(progressTimerRef.current);
    };
  }, [saveProgress]);

  useEffect(() => {
    const onBeforeUnload = () => saveProgress();
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [saveProgress]);

  const handleTimeUpdate = (time: number, dur: number) => {
    setCurrentTime(time);
    setDuration(dur);
  };

  const handlePause = () => {
    setIsPaused(true);
    saveProgress();
  };

  const handlePlay = () => {
    setIsPaused(false);
  };

  const handlePaymentSuccess = (playToken: string) => {
    setShowPaywall(false);
    if (video?.hls_urls) {
      buildHlsUrls(video.hls_urls, playToken);
    }
  };

  const handleSendDanmaku = async () => {
    if (!danmakuInput.trim() || !authToken || !videoId) return;

    const currentPlayTime = playerRef.current?.getCurrentTime() ?? 0;

    const newDanmaku: Danmaku = {
      id: `temp-${Date.now()}`,
      time: currentPlayTime,
      content: danmakuInput.trim(),
      color: danmakuColor,
      font_size: 24,
    };

    setDanmakuList((prev) => [...prev, newDanmaku]);
    setDanmakuInput('');

    try {
      await api.post('/danmaku', {
        video_id: videoId,
        content: newDanmaku.content,
        time: newDanmaku.time,
        color: newDanmaku.color,
        font_size: newDanmaku.font_size,
      });
    } catch {}
  };

  const recommendedVideos = video
    ? (videos || []).filter((v: any) => v.category === video.category && v.id !== video.id).slice(0, 6)
    : [];

  if (videoLoading && !video) {
    return (
      <div className="min-h-screen bg-vod-bg flex items-center justify-center">
        <div className="w-10 h-10 border-2 border-vod-accent/30 border-t-vod-accent rounded-full animate-spin" />
      </div>
    );
  }

  if (!video) {
    return (
      <div className="min-h-screen bg-vod-bg flex items-center justify-center text-vod-muted">
        视频未找到
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-vod-bg">

      <div className="max-w-[1600px] mx-auto px-4 pt-4 pb-10">
        <div className="flex flex-col lg:flex-row gap-6">
          <div className="lg:w-2/3 w-full">
            <div
              ref={playerContainerRef}
              className="relative w-full bg-black rounded-xl overflow-hidden"
              style={{ aspectRatio: '16/9' }}
            >
              {Object.keys(hlsUrls).length > 0 && (
                <HlsPlayer
                  ref={playerRef}
                  hlsUrls={hlsUrls}
                  onTimeUpdate={handleTimeUpdate}
                  onPlay={handlePlay}
                  onPause={handlePause}
                  initialPosition={initialPosition}
                />
              )}

              {playerWidth > 0 && playerHeight > 0 && (
                <DanmakuEngine
                  danmakuList={danmakuList}
                  currentTime={currentTime}
                  enabled={playerRef.current?.danmakuEnabled ?? true}
                  fontSize={playerRef.current?.danmakuFontSize ?? 1}
                  containerWidth={playerWidth}
                  containerHeight={playerHeight}
                />
              )}

              {Object.keys(hlsUrls).length === 0 && !showPaywall && (
                <div className="absolute inset-0 flex items-center justify-center bg-vod-card">
                  <div className="w-10 h-10 border-2 border-vod-accent/30 border-t-vod-accent rounded-full animate-spin" />
                </div>
              )}
            </div>

            <div className="mt-3 flex items-center gap-3">
              <div className="flex items-center gap-1.5">
                {DANMAKU_COLORS.map((c) => (
                  <button
                    key={c.value}
                    onClick={() => setDanmakuColor(c.value)}
                    className={`w-6 h-6 rounded-full border-2 transition-all ${
                      danmakuColor === c.value ? 'border-white scale-110' : 'border-transparent'
                    }`}
                    style={{ backgroundColor: c.value }}
                    title={c.label}
                  />
                ))}
              </div>
              <input
                type="text"
                value={danmakuInput}
                onChange={(e) => setDanmakuInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSendDanmaku()}
                placeholder={authToken ? '发送弹幕...' : '登录后可发送弹幕'}
                disabled={!authToken}
                className="flex-1 bg-vod-surface/50 border border-vod-border rounded-lg px-4 py-2 text-white text-sm placeholder-vod-muted focus:outline-none focus:border-vod-accent/50 disabled:opacity-40"
              />
              <button
                onClick={handleSendDanmaku}
                disabled={!authToken || !danmakuInput.trim()}
                className="btn-primary flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <Send className="w-4 h-4" />
                发送
              </button>
            </div>

            <div className="mt-6 lg:hidden">
              <VideoInfo video={video} />
            </div>
          </div>

          <div className="lg:w-1/3 w-full hidden lg:block">
            <div className="sticky top-4">
              <VideoInfo video={video} />

              {recommendedVideos.length > 0 && (
                <div className="mt-6">
                  <h3 className="text-white font-semibold text-lg mb-3">推荐视频</h3>
                  <div className="space-y-3">
                    {recommendedVideos.map((v: any) => (
                      <a
                        key={v.id}
                        href={`/video/${v.id}`}
                        className="flex gap-3 p-2 rounded-lg hover:bg-vod-surface/50 transition-colors group"
                      >
                        <div className="w-32 aspect-video rounded-md bg-vod-card overflow-hidden flex-shrink-0">
                          {v.thumbnail && (
                            <img src={v.thumbnail} alt={v.title} className="w-full h-full object-cover" />
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <h4 className="text-white text-sm font-medium line-clamp-2 group-hover:text-vod-accent transition-colors">
                            {v.title}
                          </h4>
                          <p className="text-vod-muted text-xs mt-1">{v.creator_name || '未知'}</p>
                          <p className="text-vod-muted text-xs">{v.view_count ?? 0} 次观看</p>
                        </div>
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {showPaywall && video && (
        <PaywallModal
          video={{ title: video.title, price: video.price, id: video.id }}
          onClose={() => setShowPaywall(false)}
          onPaymentSuccess={handlePaymentSuccess}
        />
      )}
    </div>
  );
}

function VideoInfo({ video }: { video: Video }) {
  return (
    <div className="glass-card rounded-xl p-5">
      <h1 className="text-2xl font-bold text-white font-display leading-tight">
        {video.title}
      </h1>

      <div className="flex items-center gap-3 mt-4">
        <img
          src={video.creator_avatar || ''}
          alt={video.creator_name}
          className="w-10 h-10 rounded-full object-cover bg-vod-surface"
        />
        <div>
          <p className="text-white font-medium text-sm">{video.creator_name}</p>
          <p className="text-vod-muted text-xs">{video.view_count ?? 0} 次观看</p>
        </div>
      </div>

      <div className="flex items-center gap-2 mt-4 flex-wrap">
        <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-vod-surface text-vod-muted border border-vod-border">
          {video.category}
        </span>
        {!video.is_paid ? (
          <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-500/10 text-green-400 border border-green-500/20">
            免费
          </span>
        ) : (
          <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-vod-accent/10 text-vod-accent border border-vod-accent/20">
            ¥{video.price.toFixed(2)}
          </span>
        )}
        {video.tags?.map((tag) => (
          <span
            key={tag}
            className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-vod-surface text-vod-muted border border-vod-border"
          >
            {tag}
          </span>
        ))}
      </div>

      {video.description && (
        <p className="text-vod-muted text-sm mt-4 leading-relaxed">
          {video.description}
        </p>
      )}
    </div>
  );
}
