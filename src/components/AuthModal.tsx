import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { X } from 'lucide-react'
import { useAuthStore } from '@/stores/authStore'

interface AuthModalProps {
  isOpen: boolean
  onClose: () => void
}

export default function AuthModal({ isOpen, onClose }: AuthModalProps) {
  const [tab, setTab] = useState<'login' | 'register'>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [name, setName] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const { login, register } = useAuthStore()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      if (tab === 'login') {
        await login(email, password)
      } else {
        await register(email, password, name)
      }
      onClose()
      resetForm()
    } catch (err: any) {
      setError(err.message || '操作失败')
    } finally {
      setLoading(false)
    }
  }

  const resetForm = () => {
    setEmail('')
    setPassword('')
    setName('')
    setError('')
  }

  const switchTab = (t: 'login' | 'register') => {
    setTab(t)
    setError('')
  }

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          className="fixed inset-0 z-50 flex items-center justify-center"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />

          <motion.div
            className="relative z-10 w-full max-w-md mx-4 glass-card p-8"
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.9, opacity: 0 }}
            transition={{ type: 'spring', damping: 25, stiffness: 300 }}
          >
            <button
              onClick={onClose}
              className="absolute top-4 right-4 text-vod-muted hover:text-white transition-colors"
            >
              <X size={20} />
            </button>

            <div className="flex mb-6 border-b border-vod-border">
              <button
                className={`flex-1 pb-3 text-center font-medium transition-colors ${
                  tab === 'login' ? 'text-white border-b-2 border-vod-accent' : 'text-vod-muted'
                }`}
                onClick={() => switchTab('login')}
              >
                登录
              </button>
              <button
                className={`flex-1 pb-3 text-center font-medium transition-colors ${
                  tab === 'register' ? 'text-white border-b-2 border-vod-accent' : 'text-vod-muted'
                }`}
                onClick={() => switchTab('register')}
              >
                注册
              </button>
            </div>

            {error && (
              <div className="mb-4 p-3 bg-vod-accent/10 border border-vod-accent/30 rounded-lg text-vod-accent text-sm">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {tab === 'register' && (
                <div>
                  <label className="block text-sm text-vod-muted mb-1">用户名</label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-lg border focus:outline-none focus:border-vod-accent transition-colors"
                    placeholder="请输入用户名"
                    required
                  />
                </div>
              )}

              <div>
                <label className="block text-sm text-vod-muted mb-1">邮箱</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-lg border focus:outline-none focus:border-vod-accent transition-colors"
                  placeholder="请输入邮箱"
                  required
                />
              </div>

              <div>
                <label className="block text-sm text-vod-muted mb-1">密码</label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-lg border focus:outline-none focus:border-vod-accent transition-colors"
                  placeholder="请输入密码"
                  required
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full btn-primary disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading ? '处理中...' : tab === 'login' ? '登录' : '注册'}
              </button>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
