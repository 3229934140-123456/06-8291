import { useState, useEffect, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Search, ChevronLeft, ChevronRight, Film, Music, Cpu, Gamepad2 } from 'lucide-react'
import VideoCard from '@/components/VideoCard'
import { useVideoStore } from '@/stores/videoStore'

const categories = [
  { key: 'all', label: '全部', icon: null },
  { key: 'film', label: '电影', icon: Film },
  { key: 'music', label: '音乐', icon: Music },
  { key: 'tech', label: '科技', icon: Cpu },
  { key: 'game', label: '游戏', icon: Gamepad2 },
]

const stagger = {
  hidden: {},
  visible: {
    transition: { staggerChildren: 0.08 },
  },
}

const fadeUp = {
  hidden: { opacity: 0, y: 24 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.5, ease: 'easeOut' } },
}

export default function Home() {
  const { videos, loading, setSearchKeyword, fetchVideos } = useVideoStore()
  const [activeCategory, setActiveCategory] = useState('all')
  const [searchInput, setSearchInput] = useState('')
  const [bannerIndex, setBannerIndex] = useState(0)

  const bannerVideos = videos.slice(0, 3)

  useEffect(() => {
    fetchVideos()
  }, [fetchVideos])

  const handleCategoryChange = useCallback(
    (key: string) => {
      setActiveCategory(key)
      if (key === 'all') {
        fetchVideos()
      } else {
        fetchVideos({ category: key })
      }
    },
    [fetchVideos],
  )

  const handleSearch = useCallback(() => {
    setSearchKeyword(searchInput)
    fetchVideos({ keyword: searchInput })
  }, [searchInput, setSearchKeyword, fetchVideos])

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === 'Enter') handleSearch()
    },
    [handleSearch],
  )

  useEffect(() => {
    if (bannerVideos.length <= 1) return
    const timer = setInterval(() => {
      setBannerIndex((prev) => (prev + 1) % bannerVideos.length)
    }, 5000)
    return () => clearInterval(timer)
  }, [bannerVideos.length])

  const prevBanner = () => {
    if (bannerVideos.length <= 1) return
    setBannerIndex((prev) => (prev - 1 + bannerVideos.length) % bannerVideos.length)
  }

  const nextBanner = () => {
    if (bannerVideos.length <= 1) return
    setBannerIndex((prev) => (prev + 1) % bannerVideos.length)
  }

  return (
    <div className="font-body text-white">
      <div className="relative w-full h-[420px] md:h-[520px] overflow-hidden -mt-16">
        <AnimatePresence mode="wait">
          {bannerVideos[bannerIndex] && (
            <motion.div
              key={bannerIndex}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.6 }}
              className="absolute inset-0"
            >
              <img
                src={bannerVideos[bannerIndex].cover_url}
                alt={bannerVideos[bannerIndex].title}
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-vod-bg via-vod-bg/60 to-transparent" />
              <div className="absolute bottom-12 left-0 right-0 px-8 md:px-16">
                <motion.h2
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.2 }}
                  className="font-display text-3xl md:text-5xl font-bold mb-3 max-w-2xl"
                >
                  {bannerVideos[bannerIndex].title}
                </motion.h2>
                <motion.p
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.35 }}
                  className="text-white/70 text-sm md:text-base max-w-xl line-clamp-2"
                >
                  {bannerVideos[bannerIndex].description}
                </motion.p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {bannerVideos.length > 1 && (
          <>
            <button
              onClick={prevBanner}
              className="absolute left-4 top-1/2 -translate-y-1/2 z-10 w-10 h-10 flex items-center justify-center rounded-full bg-black/40 hover:bg-black/60 transition-colors"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <button
              onClick={nextBanner}
              className="absolute right-4 top-1/2 -translate-y-1/2 z-10 w-10 h-10 flex items-center justify-center rounded-full bg-black/40 hover:bg-black/60 transition-colors"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
            <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-10 flex gap-2">
              {bannerVideos.map((_, i) => (
                <button
                  key={i}
                  onClick={() => setBannerIndex(i)}
                  className={`w-2.5 h-2.5 rounded-full transition-all duration-300 ${
                    i === bannerIndex ? 'bg-vod-accent w-6' : 'bg-white/40 hover:bg-white/60'
                  }`}
                />
              ))}
            </div>
          </>
        )}
      </div>

      <div className="container px-4 md:px-8 py-8">
        <motion.div
          initial="hidden"
          animate="visible"
          variants={stagger}
          className="flex flex-col md:flex-row items-start md:items-center gap-4 mb-8"
        >
          <motion.div variants={fadeUp} className="relative w-full md:w-80">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-vod-muted" />
            <input
              type="text"
              placeholder="搜索视频..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              onKeyDown={handleKeyDown}
              className="w-full pl-10 pr-4 py-2.5 rounded-lg bg-vod-card border border-vod-border text-white placeholder-vod-muted focus:outline-none focus:border-vod-accent transition-colors"
            />
          </motion.div>

          <motion.div variants={fadeUp} className="flex gap-2 overflow-x-auto pb-1">
            {categories.map(({ key, label, icon: Icon }) => (
              <button
                key={key}
                onClick={() => handleCategoryChange(key)}
                className={`flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap transition-all duration-200 ${
                  activeCategory === key
                    ? 'bg-vod-accent text-white shadow-lg shadow-vod-accent/25'
                    : 'bg-vod-card text-vod-muted hover:text-white hover:bg-vod-surface'
                }`}
              >
                {Icon && <Icon className="w-4 h-4" />}
                {label}
              </button>
            ))}
          </motion.div>
        </motion.div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="rounded-xl overflow-hidden">
                <div className="skeleton w-full h-44 rounded-t-xl" />
                <div className="bg-vod-card p-4 rounded-b-xl space-y-3">
                  <div className="skeleton h-5 w-3/4 rounded" />
                  <div className="skeleton h-3 w-1/2 rounded" />
                </div>
              </div>
            ))}
          </div>
        ) : videos.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-24 text-vod-muted">
            <Film className="w-16 h-16 mb-4 opacity-40" />
            <p className="text-lg">暂无视频</p>
          </div>
        ) : (
          <motion.div
            initial="hidden"
            animate="visible"
            variants={stagger}
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6"
          >
            {videos.map((video) => (
              <motion.div key={video.id} variants={fadeUp}>
                <VideoCard video={video} />
              </motion.div>
            ))}
          </motion.div>
        )}
      </div>
    </div>
  )
}
