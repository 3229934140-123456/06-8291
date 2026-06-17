import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Eye } from 'lucide-react'
import type { Video } from '@/stores/videoStore'

function formatDuration(seconds: number) {
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = Math.floor(seconds % 60)
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
  return `${m}:${String(s).padStart(2, '0')}`
}

function formatViewCount(count: number) {
  if (count >= 10000) return `${(count / 10000).toFixed(1)}万`
  return String(count)
}

export default function VideoCard({ video }: { video: Video }) {
  const navigate = useNavigate()

  return (
    <motion.div
      whileHover={{ y: -4, boxShadow: '0 8px 30px rgba(229, 9, 20, 0.15)' }}
      transition={{ duration: 0.2 }}
      className="cursor-pointer rounded-xl bg-vod-card overflow-hidden"
      onClick={() => navigate(`/video/${video.id}`)}
    >
      <div className="relative aspect-video overflow-hidden">
        <img
          src={video.cover_url}
          alt={video.title}
          className="w-full h-full object-cover transition-transform duration-300 hover:scale-105"
        />

        <div className="absolute bottom-2 right-2 px-1.5 py-0.5 bg-black/75 rounded text-xs text-white">
          {formatDuration(video.duration)}
        </div>

        {video.is_paid && (
          <div className="absolute top-2 left-2 px-2 py-0.5 bg-vod-accent rounded text-xs font-semibold text-white">
            ¥{video.price}
          </div>
        )}
      </div>

      <div className="p-3">
        <h3 className="text-sm font-medium text-white truncate">{video.title}</h3>
        <div className="flex items-center justify-between mt-1.5">
          {video.creator_name && (
            <span className="text-xs text-vod-muted truncate">{video.creator_name}</span>
          )}
          <span className="flex items-center gap-1 text-xs text-vod-muted ml-auto">
            <Eye size={12} />
            {formatViewCount(video.view_count)}
          </span>
        </div>
      </div>
    </motion.div>
  )
}
