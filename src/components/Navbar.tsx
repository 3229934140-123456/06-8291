import { useState, useRef, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { Upload, Search, User, LogOut, Menu } from 'lucide-react'
import { useAuthStore } from '@/stores/authStore'
import { useVideoStore } from '@/stores/videoStore'
import AuthModal from './AuthModal'

export default function Navbar() {
  const [showAuthModal, setShowAuthModal] = useState(false)
  const [showDropdown, setShowDropdown] = useState(false)
  const [showMobileMenu, setShowMobileMenu] = useState(false)
  const [searchInput, setSearchInput] = useState('')
  const dropdownRef = useRef<HTMLDivElement>(null)
  const navigate = useNavigate()
  const { user, isAuthenticated, logout } = useAuthStore()
  const { setSearchKeyword, fetchVideos } = useVideoStore()

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setShowDropdown(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault()
    setSearchKeyword(searchInput)
    fetchVideos({ keyword: searchInput })
  }

  const handleLogout = () => {
    logout()
    setShowDropdown(false)
    navigate('/')
  }

  return (
    <>
      <nav className="fixed top-0 left-0 right-0 z-40 h-16 bg-vod-bg/80 backdrop-blur-md border-b border-vod-border">
        <div className="container h-full flex items-center justify-between gap-4 px-4">
          <Link to="/" className="flex-shrink-0">
            <span className="font-display text-2xl font-bold gradient-text">VODStream</span>
          </Link>

          <form onSubmit={handleSearch} className="hidden md:flex flex-1 max-w-md">
            <div className="relative w-full">
              <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-vod-muted" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="搜索视频..."
                className="w-full pl-10 pr-4 py-2 rounded-full bg-white/5 border border-white/10 text-white text-sm focus:outline-none focus:border-vod-accent transition-colors placeholder:text-vod-muted"
              />
            </div>
          </form>

          <div className="flex items-center gap-3">
            {isAuthenticated && (
              <Link
                to="/upload"
                className="hidden sm:flex items-center gap-2 btn-primary text-sm py-1.5 px-4"
              >
                <Upload size={16} />
                上传
              </Link>
            )}

            {isAuthenticated ? (
              <div className="relative" ref={dropdownRef}>
                <button
                  onClick={() => setShowDropdown(!showDropdown)}
                  className="flex items-center gap-2 hover:opacity-80 transition-opacity"
                >
                  {user?.avatar ? (
                    <img src={user.avatar} alt="" className="w-8 h-8 rounded-full object-cover" />
                  ) : (
                    <div className="w-8 h-8 rounded-full bg-vod-accent flex items-center justify-center">
                      <User size={16} />
                    </div>
                  )}
                </button>

                <AnimatePresence>
                  {showDropdown && (
                    <motion.div
                      initial={{ opacity: 0, y: -8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                      transition={{ duration: 0.15 }}
                      className="absolute right-0 top-full mt-2 w-48 glass-card py-2 overflow-hidden"
                    >
                      <div className="px-4 py-2 border-b border-white/10">
                        <p className="text-sm font-medium truncate">{user?.name}</p>
                        <p className="text-xs text-vod-muted truncate">{user?.email}</p>
                      </div>
                      <Link
                        to="/profile"
                        onClick={() => setShowDropdown(false)}
                        className="flex items-center gap-2 px-4 py-2.5 text-sm hover:bg-white/5 transition-colors"
                      >
                        <User size={16} />
                        个人中心
                      </Link>
                      <button
                        onClick={handleLogout}
                        className="flex items-center gap-2 px-4 py-2.5 text-sm hover:bg-white/5 transition-colors w-full text-left text-vod-accent"
                      >
                        <LogOut size={16} />
                        退出登录
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            ) : (
              <button
                onClick={() => setShowAuthModal(true)}
                className="btn-primary text-sm py-1.5 px-4"
              >
                登录
              </button>
            )}

            <button
              onClick={() => setShowMobileMenu(!showMobileMenu)}
              className="md:hidden text-white hover:opacity-80 transition-opacity"
            >
              <Menu size={24} />
            </button>
          </div>
        </div>

        <AnimatePresence>
          {showMobileMenu && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="md:hidden border-b border-vod-border bg-vod-bg/95 backdrop-blur-md overflow-hidden"
            >
              <div className="p-4 space-y-3">
                <form onSubmit={handleSearch}>
                  <div className="relative">
                    <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-vod-muted" />
                    <input
                      type="text"
                      value={searchInput}
                      onChange={(e) => setSearchInput(e.target.value)}
                      placeholder="搜索视频..."
                      className="w-full pl-10 pr-4 py-2 rounded-full bg-white/5 border border-white/10 text-white text-sm focus:outline-none focus:border-vod-accent transition-colors placeholder:text-vod-muted"
                    />
                  </div>
                </form>
                {isAuthenticated && (
                  <Link
                    to="/upload"
                    onClick={() => setShowMobileMenu(false)}
                    className="flex items-center gap-2 btn-primary text-sm py-1.5 px-4 w-fit"
                  >
                    <Upload size={16} />
                    上传
                  </Link>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </nav>

      <AuthModal isOpen={showAuthModal} onClose={() => setShowAuthModal(false)} />
    </>
  )
}
