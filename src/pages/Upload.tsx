import { useState, useRef, useCallback } from 'react'
import { motion } from 'framer-motion'
import { Upload as UploadIcon, CloudUpload, X, CheckCircle, Loader2 } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useAuthStore } from '@/stores/authStore'
import { useWebSocket } from '@/hooks/useWebSocket'
import api from '@/lib/api'

const categoryOptions = [
  { value: 'film', label: '电影' },
  { value: 'music', label: '音乐' },
  { value: 'tech', label: '科技' },
  { value: 'game', label: '游戏' },
  { value: 'other', label: '其他' },
]

const resolutions = ['1080p', '720p', '480p'] as const

type UploadStatus = 'idle' | 'uploading' | 'success' | 'error'

const fadeUp = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.5, ease: 'easeOut' } },
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return bytes + ' B'
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB'
  return (bytes / (1024 * 1024)).toFixed(1) + ' MB'
}

export default function Upload() {
  const { user } = useAuthStore()
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [file, setFile] = useState<File | null>(null)
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [category, setCategory] = useState('other')
  const [isPaid, setIsPaid] = useState(false)
  const [price, setPrice] = useState('')

  const [uploadStatus, setUploadStatus] = useState<UploadStatus>('idle')
  const [uploadProgress, setUploadProgress] = useState(0)
  const [videoId, setVideoId] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState('')

  const { progressData, subscribe } = useWebSocket(videoId)

  const handleFileSelect = useCallback((selectedFile: File) => {
    setFile(selectedFile)
    if (!title) {
      setTitle(selectedFile.name.replace(/\.[^/.]+$/, ''))
    }
  }, [title])

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault()
      const droppedFile = e.dataTransfer.files[0]
      if (droppedFile) handleFileSelect(droppedFile)
    },
    [handleFileSelect],
  )

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault()
  }, [])

  const handleInputChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const selectedFile = e.target.files?.[0]
      if (selectedFile) handleFileSelect(selectedFile)
    },
    [handleFileSelect],
  )

  const removeFile = useCallback(() => {
    setFile(null)
    if (fileInputRef.current) fileInputRef.current.value = ''
  }, [])

  const handleSubmit = useCallback(async () => {
    if (!file || !title.trim()) return

    setUploadStatus('uploading')
    setErrorMsg('')

    const formData = new FormData()
    formData.append('video', file)
    formData.append('title', title.trim())
    formData.append('description', description)
    formData.append('category', category)
    formData.append('is_paid', isPaid ? '1' : '0')
    if (isPaid) {
      formData.append('price', price)
    }

    try {
      const res = await api.post('/videos/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        onUploadProgress: (e) => {
          if (e.total) {
            setUploadProgress(Math.round((e.loaded / e.total) * 100))
          }
        },
      }) as { data?: { videoId?: string }; videoId?: string }

      const newVideoId = res?.data?.videoId || res?.videoId
      if (newVideoId) {
        setVideoId(newVideoId)
        subscribe(newVideoId)
        setUploadStatus('success')
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : '上传失败，请重试'
      setUploadStatus('error')
      setErrorMsg(message)
    }
  }, [file, title, description, category, isPaid, price, subscribe])

  const getTranscodeProgress = (resolution: string): number => {
    const task = progressData.find((t) => t.resolution === resolution)
    return task?.progress || 0
  }

  const getTranscodeStatus = (resolution: string): string => {
    const task = progressData.find((t) => t.resolution === resolution)
    return task?.status || 'queued'
  }

  const allTranscodeComplete = resolutions.every(
    (r) => getTranscodeStatus(r) === 'completed',
  )

  if (!user) {
    return (
      <div className="flex flex-col items-center justify-center py-32 font-body text-white">
        <CloudUpload className="w-16 h-16 text-vod-muted mb-4" />
        <p className="text-xl text-vod-muted mb-2">请先登录后再上传视频</p>
        <Link to="/" className="text-vod-accent hover:underline">
          返回首页
        </Link>
      </div>
    )
  }

  return (
    <div className="font-body text-white">
      <div className="container px-4 md:px-8 py-8 max-w-3xl">
        <motion.h1
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="font-display text-3xl font-bold mb-8"
        >
          上传视频
        </motion.h1>

        <motion.div variants={fadeUp} initial="hidden" animate="visible" className="space-y-6">
          <div
            onDrop={handleDrop}
            onDragOver={handleDragOver}
            onClick={() => fileInputRef.current?.click()}
            className={`border-2 border-dashed rounded-xl p-12 flex flex-col items-center justify-center cursor-pointer transition-all duration-200 ${
              file
                ? 'border-vod-accent/50 bg-vod-accent/5'
                : 'border-vod-border hover:border-vod-muted bg-vod-card/50'
            }`}
          >
            <UploadIcon className={`w-12 h-12 mb-4 ${file ? 'text-vod-accent' : 'text-vod-muted'}`} />
            <p className="text-vod-muted text-center">
              {file ? file.name : '拖拽视频文件到此处或点击上传'}
            </p>
            <input
              ref={fileInputRef}
              type="file"
              accept="video/*"
              onChange={handleInputChange}
              className="hidden"
            />
          </div>

          {file && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              className="flex items-center gap-3 bg-vod-card rounded-lg px-4 py-3"
            >
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate">{file.name}</p>
                <p className="text-xs text-vod-muted">{formatFileSize(file.size)}</p>
              </div>
              <button
                onClick={(e) => {
                  e.stopPropagation()
                  removeFile()
                }}
                className="p-1 hover:bg-white/10 rounded transition-colors"
              >
                <X className="w-4 h-4 text-vod-muted" />
              </button>
            </motion.div>
          )}

          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-1.5">
                标题 <span className="text-vod-accent">*</span>
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="输入视频标题"
                className="w-full px-4 py-2.5 rounded-lg bg-vod-card border border-vod-border text-white placeholder-vod-muted focus:outline-none focus:border-vod-accent transition-colors"
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-1.5">描述</label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="输入视频描述"
                rows={3}
                className="w-full px-4 py-2.5 rounded-lg bg-vod-card border border-vod-border text-white placeholder-vod-muted focus:outline-none focus:border-vod-accent transition-colors resize-none"
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-1.5">分类</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-4 py-2.5 rounded-lg bg-vod-card border border-vod-border text-white focus:outline-none focus:border-vod-accent transition-colors appearance-none"
              >
                {categoryOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium mb-1.5">付费设置</label>
              <div className="flex items-center gap-4">
                <button
                  type="button"
                  onClick={() => setIsPaid(!isPaid)}
                  className={`relative w-12 h-6 rounded-full transition-colors duration-200 ${
                    isPaid ? 'bg-vod-accent' : 'bg-vod-border'
                  }`}
                >
                  <span
                    className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full transition-transform duration-200 ${
                      isPaid ? 'translate-x-6' : 'translate-x-0'
                    }`}
                  />
                </button>
                <span className="text-sm text-vod-muted">
                  {isPaid ? '付费视频' : '免费视频'}
                </span>
              </div>

              {isPaid && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  className="mt-3"
                >
                  <div className="relative">
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-vod-muted">¥</span>
                    <input
                      type="number"
                      value={price}
                      onChange={(e) => setPrice(e.target.value)}
                      placeholder="0.00"
                      min="0"
                      step="0.01"
                      className="w-full pl-8 pr-4 py-2.5 rounded-lg bg-vod-card border border-vod-border text-white placeholder-vod-muted focus:outline-none focus:border-vod-accent transition-colors"
                    />
                  </div>
                </motion.div>
              )}
            </div>
          </div>

          {uploadStatus === 'uploading' && (
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-vod-muted">上传进度</span>
                <span>{uploadProgress}%</span>
              </div>
              <div className="w-full h-2 bg-vod-card rounded-full overflow-hidden">
                <motion.div
                  className="h-full bg-gradient-to-r from-vod-accent to-vod-pink rounded-full"
                  initial={{ width: 0 }}
                  animate={{ width: `${uploadProgress}%` }}
                  transition={{ duration: 0.3 }}
                />
              </div>
            </div>
          )}

          {uploadStatus === 'error' && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="bg-red-900/30 border border-red-500/30 rounded-lg px-4 py-3 text-red-400 text-sm"
            >
              {errorMsg}
            </motion.div>
          )}

          {uploadStatus !== 'success' && (
            <button
              onClick={handleSubmit}
              disabled={!file || !title.trim() || uploadStatus === 'uploading'}
              className="btn-primary w-full disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {uploadStatus === 'uploading' ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  上传中...
                </>
              ) : (
                <>
                  <CloudUpload className="w-4 h-4" />
                  开始上传
                </>
              )}
            </button>
          )}

          {uploadStatus === 'success' && videoId && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-6"
            >
              <div className="bg-vod-card rounded-xl p-6 space-y-5">
                <h3 className="font-display text-lg font-semibold">转码进度</h3>

                {resolutions.map((res) => {
                  const progress = getTranscodeProgress(res)
                  const status = getTranscodeStatus(res)
                  const isComplete = status === 'completed'
                  const isProcessing = status === 'processing'

                  return (
                    <div key={res} className="space-y-2">
                      <div className="flex items-center justify-between text-sm">
                        <span className="font-medium">{res}</span>
                        <div className="flex items-center gap-2">
                          <span className="text-vod-muted">
                            {isComplete ? '100' : progress}%
                          </span>
                          {isComplete ? (
                            <CheckCircle className="w-4 h-4 text-green-400" />
                          ) : isProcessing ? (
                            <Loader2 className="w-4 h-4 text-vod-accent animate-spin" />
                          ) : (
                            <Loader2 className="w-4 h-4 text-vod-muted animate-spin" />
                          )}
                        </div>
                      </div>
                      <div className="w-full h-2 bg-vod-surface rounded-full overflow-hidden">
                        <motion.div
                          className={`h-full rounded-full ${
                            isComplete
                              ? 'bg-green-500'
                              : 'bg-gradient-to-r from-vod-accent to-vod-pink'
                          }`}
                          initial={{ width: 0 }}
                          animate={{ width: `${isComplete ? 100 : progress}%` }}
                          transition={{ duration: 0.5 }}
                        />
                      </div>
                    </div>
                  )
                })}
              </div>

              {allTranscodeComplete && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="bg-green-900/20 border border-green-500/30 rounded-xl p-6 text-center space-y-3"
                >
                  <CheckCircle className="w-12 h-12 text-green-400 mx-auto" />
                  <p className="text-lg font-semibold text-green-400">转码完成</p>
                  <Link
                    to={`/video/${videoId}`}
                    className="btn-primary inline-block mt-2"
                  >
                    查看视频
                  </Link>
                </motion.div>
              )}
            </motion.div>
          )}
        </motion.div>
      </div>
    </div>
  )
}
