import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { User, Clock, Play, LogOut, History, BookOpen } from "lucide-react";
import { useAuthStore } from "@/stores/authStore";
import api from "@/lib/api";

interface ProgressItem {
  id: string;
  user_id: string;
  video_id: string;
  position: number;
  duration: number;
  updated_at: string;
  video_title: string;
  cover_url: string;
  video_duration: number;
}

function formatTimeAgo(dateStr: string): string {
  const now = Date.now();
  const diff = now - new Date(dateStr).getTime();
  const minutes = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);

  if (days > 0) return `${days}天前`;
  if (hours > 0) return `${hours}小时前`;
  if (minutes > 0) return `${minutes}分钟前`;
  return "刚刚";
}

function formatDuration(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  if (h > 0) return `${h}:${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

const fadeUp = {
  hidden: { opacity: 0, y: 20 },
  visible: (i: number) => ({
    opacity: 1,
    y: 0,
    transition: { delay: i * 0.1, duration: 0.5, ease: "easeOut" },
  }),
};

const roleLabel: Record<string, { text: string; className: string }> = {
  admin: { text: "管理员", className: "bg-vod-accent/20 text-vod-accent" },
  creator: { text: "创作者", className: "bg-blue-500/20 text-blue-400" },
  user: { text: "用户", className: "bg-vod-muted/20 text-vod-muted" },
};

export default function Profile() {
  const navigate = useNavigate();
  const { user, isAuthenticated, logout } = useAuthStore();
  const [progressList, setProgressList] = useState<ProgressItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isAuthenticated) return;
    api
      .get<ProgressItem[]>("/progress")
      .then((res) => setProgressList(res.data))
      .catch(() => setProgressList([]))
      .finally(() => setLoading(false));
  }, [isAuthenticated]);

  useEffect(() => {
    if (!isAuthenticated) {
      const timer = setTimeout(() => navigate("/"), 2000);
      return () => clearTimeout(timer);
    }
  }, [isAuthenticated, navigate]);

  if (!isAuthenticated) {
    return (
      <div className="flex min-h-[80vh] items-center justify-center">
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="glass-card p-8 text-center"
        >
          <User className="mx-auto mb-4 h-16 w-16 text-vod-muted" />
          <h2 className="mb-2 text-xl font-semibold text-white">请先登录</h2>
          <p className="text-vod-muted">即将跳转到首页...</p>
        </motion.div>
      </div>
    );
  }

  const continueWatching = progressList.filter((p) => p.position / p.duration < 0.95);
  const watchHistory = progressList;

  const handleLogout = () => {
    logout();
    navigate("/");
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <motion.h1
        custom={0}
        variants={fadeUp}
        initial="hidden"
        animate="visible"
        className="mb-8 font-display text-3xl font-bold gradient-text"
      >
        个人中心
      </motion.h1>

      <motion.div
        custom={1}
        variants={fadeUp}
        initial="hidden"
        animate="visible"
        className="glass-card mb-8 p-6"
      >
        <div className="flex items-center gap-6">
          <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full bg-vod-surface ring-2 ring-vod-accent/30">
            {user?.avatar ? (
              <img
                src={user.avatar}
                alt={user.name}
                className="h-full w-full rounded-full object-cover"
              />
            ) : (
              <User className="h-10 w-10 text-vod-muted" />
            )}
          </div>
          <div className="flex-1">
            <h2 className="text-2xl font-bold text-white">{user?.name || "用户"}</h2>
            <p className="mt-1 text-vod-muted">{user?.email || ""}</p>
            <div className="mt-2">
              <span
                className={`inline-block rounded-full px-3 py-1 text-xs font-medium ${
                  roleLabel[user?.role || "user"].className
                }`}
              >
                {roleLabel[user?.role || "user"].text}
              </span>
            </div>
          </div>
          <button onClick={handleLogout} className="btn-secondary flex items-center gap-2">
            <LogOut className="h-4 w-4" />
            退出登录
          </button>
        </div>
      </motion.div>

      <motion.div
        custom={2}
        variants={fadeUp}
        initial="hidden"
        animate="visible"
        className="mb-8"
      >
        <div className="mb-4 flex items-center gap-2">
          <BookOpen className="h-5 w-5 text-vod-accent" />
          <h2 className="text-xl font-semibold text-white">继续观看</h2>
        </div>
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-vod-accent border-t-transparent" />
          </div>
        ) : continueWatching.length === 0 ? (
          <div className="glass-card flex flex-col items-center justify-center py-12 text-vod-muted">
            <Play className="mb-2 h-10 w-10" />
            <p>暂无观看记录</p>
          </div>
        ) : (
          <div className="flex gap-4 overflow-x-auto pb-4 scrollbar-thin">
            {continueWatching.map((item) => {
              const progress = Math.min((item.position / item.duration) * 100, 100);
              return (
                <motion.div
                  key={item.id}
                  whileHover={{ scale: 1.03 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => navigate(`/video/${item.video_id}`)}
                  className="glass-card cursor-pointer shrink-0 overflow-hidden"
                  style={{ width: 280 }}
                >
                  <div className="relative aspect-video overflow-hidden">
                    <img
                      src={item.cover_url}
                      alt={item.video_title}
                      className="h-full w-full object-cover"
                    />
                    <div className="absolute inset-0 flex items-center justify-center bg-black/30 opacity-0 transition-opacity hover:opacity-100">
                      <Play className="h-12 w-12 text-white" />
                    </div>
                    <span className="absolute bottom-1 right-1 rounded bg-black/70 px-1.5 py-0.5 text-xs text-white">
                      {formatDuration(item.video_duration)}
                    </span>
                  </div>
                  <div className="p-3">
                    <h3 className="mb-2 line-clamp-1 text-sm font-medium text-white">
                      {item.video_title}
                    </h3>
                    <div className="mb-1.5 h-1.5 overflow-hidden rounded-full bg-vod-border">
                      <div
                        className="h-full rounded-full bg-vod-accent transition-all"
                        style={{ width: `${progress}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-vod-muted">
                        {Math.round(progress)}% 已观看
                      </span>
                      <button className="flex items-center gap-1 text-xs font-medium text-vod-accent hover:text-vod-pink transition-colors">
                        <Play className="h-3 w-3" />
                        继续观看
                      </button>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}
      </motion.div>

      <motion.div
        custom={3}
        variants={fadeUp}
        initial="hidden"
        animate="visible"
      >
        <div className="mb-4 flex items-center gap-2">
          <History className="h-5 w-5 text-vod-accent" />
          <h2 className="text-xl font-semibold text-white">播放历史</h2>
        </div>
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-vod-accent border-t-transparent" />
          </div>
        ) : watchHistory.length === 0 ? (
          <div className="glass-card flex flex-col items-center justify-center py-12 text-vod-muted">
            <Clock className="mb-2 h-10 w-10" />
            <p>暂无播放历史</p>
          </div>
        ) : (
          <div className="glass-card divide-y divide-vod-border">
            {watchHistory.map((item) => {
              const progress = Math.min((item.position / item.duration) * 100, 100);
              return (
                <motion.div
                  key={item.id}
                  whileHover={{ backgroundColor: "rgba(255,255,255,0.03)" }}
                  onClick={() => navigate(`/video/${item.video_id}`)}
                  className="flex cursor-pointer items-center gap-4 p-4 transition-colors"
                >
                  <div className="relative h-16 w-28 shrink-0 overflow-hidden rounded-lg">
                    <img
                      src={item.cover_url}
                      alt={item.video_title}
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="truncate text-sm font-medium text-white">
                      {item.video_title}
                    </h3>
                    <div className="mt-1 flex items-center gap-3 text-xs text-vod-muted">
                      <span className="flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {formatTimeAgo(item.updated_at)}
                      </span>
                      <span>{formatDuration(item.position)} / {formatDuration(item.video_duration)}</span>
                    </div>
                    <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-vod-border">
                      <div
                        className="h-full rounded-full bg-vod-accent transition-all"
                        style={{ width: `${progress}%` }}
                      />
                    </div>
                  </div>
                  <span className="shrink-0 text-xs text-vod-muted">
                    {Math.round(progress)}%
                  </span>
                </motion.div>
              );
            })}
          </div>
        )}
      </motion.div>
    </div>
  );
}
