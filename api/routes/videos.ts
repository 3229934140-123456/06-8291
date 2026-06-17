import { Router, type Request, type Response } from 'express'
import multer from 'multer'
import { v4 as uuidv4 } from 'uuid'
import path from 'path'
import { fileURLToPath } from 'url'
import fs from 'fs'
import db from '../db.js'
import { authMiddleware } from '../middleware/auth.js'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const uploadDir = path.join(__dirname, '..', '..', 'uploads')

if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true })
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, uploadDir)
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname)
    cb(null, `${uuidv4()}${ext}`)
  },
})

const upload = multer({
  storage,
  limits: { fileSize: 500 * 1024 * 1024 },
})

const router = Router()

router.post('/upload', authMiddleware, upload.single('video'), (req: Request, res: Response): void => {
  const file = req.file
  if (!file) {
    res.status(400).json({ success: false, error: '请上传视频文件' })
    return
  }

  const { title, description, category, is_paid, price } = req.body
  const videoId = uuidv4()

  const videoDir = path.join(uploadDir, videoId)
  fs.mkdirSync(videoDir, { recursive: true })

  const destPath = path.join(videoDir, file.originalname)
  fs.renameSync(file.path, destPath)

  const hlsUrls = JSON.stringify({
    '1080p': `/uploads/${videoId}/1080p/master.m3u8`,
    '720p': `/uploads/${videoId}/720p/master.m3u8`,
    '480p': `/uploads/${videoId}/480p/master.m3u8`,
  })

  db.prepare(`
    INSERT INTO videos (id, title, description, cover_url, duration, user_id, category, is_paid, price, hls_urls, status)
    VALUES (?, ?, ?, '', 0, ?, ?, ?, ?, ?, 'transcoding')
  `).run(
    videoId,
    title || file.originalname,
    description || '',
    req.user!.id,
    category || 'other',
    is_paid ? 1 : 0,
    Number(price) || 0,
    hlsUrls,
  )

  const resolutions = ['1080p', '720p', '480p']
  for (const resolution of resolutions) {
    const taskId = uuidv4()
    db.prepare(`
      INSERT INTO transcode_tasks (id, video_id, resolution, status, progress) VALUES (?, ?, ?, 'queued', 0)
    `).run(taskId, videoId, resolution)
  }

  res.status(201).json({
    success: true,
    data: {
      videoId,
      message: '视频上传成功，正在转码处理中',
    },
  })
})

router.get('/', (req: Request, res: Response): void => {
  const { category, keyword, page = '1', pageSize = '10' } = req.query

  const pageNum = Math.max(1, Number(page))
  const pageSizeNum = Math.max(1, Math.min(50, Number(pageSize)))
  const offset = (pageNum - 1) * pageSizeNum

  let whereClause = "WHERE status = 'ready'"
  const params: any[] = []

  if (category && category !== 'all') {
    whereClause += ' AND category = ?'
    params.push(category)
  }

  if (keyword) {
    whereClause += ' AND (title LIKE ? OR description LIKE ?)'
    params.push(`%${keyword}%`, `%${keyword}%`)
  }

  const countRow = db.prepare(`SELECT COUNT(*) as total FROM videos ${whereClause}`).get(...params) as { total: number }

  const videos = db.prepare(`
    SELECT id, title, description, cover_url, duration, user_id, category, is_paid, price, hls_urls, status, view_count, created_at
    FROM videos ${whereClause}
    ORDER BY created_at DESC
    LIMIT ? OFFSET ?
  `).all(...params, pageSizeNum, offset) as any[]

  const videoList = videos.map((v) => ({
    ...v,
    hls_urls: JSON.parse(v.hls_urls || '{}'),
    is_paid: Boolean(v.is_paid),
  }))

  res.json({
    success: true,
    data: {
      list: videoList,
      total: countRow.total,
      page: pageNum,
      pageSize: pageSizeNum,
    },
  })
})

router.get('/:id', (req: Request, res: Response): void => {
  const video = db.prepare(`
    SELECT v.*, u.name as creator_name, u.avatar as creator_avatar
    FROM videos v
    LEFT JOIN users u ON v.user_id = u.id
    WHERE v.id = ?
  `).get(req.params.id) as any

  if (!video) {
    res.status(404).json({ success: false, error: '视频不存在' })
    return
  }

  db.prepare('UPDATE videos SET view_count = view_count + 1 WHERE id = ?').run(video.id)

  res.json({
    success: true,
    data: {
      ...video,
      hls_urls: JSON.parse(video.hls_urls || '{}'),
      is_paid: Boolean(video.is_paid),
      view_count: video.view_count + 1,
    },
  })
})

router.get('/:id/stream', (req: Request, res: Response): void => {
  const video = db.prepare('SELECT * FROM videos WHERE id = ?').get(req.params.id) as any

  if (!video) {
    res.status(404).json({ success: false, error: '视频不存在' })
    return
  }

  if (!video.is_paid) {
    res.json({
      success: true,
      data: { hls_urls: JSON.parse(video.hls_urls || '{}') },
    })
    return
  }

  const token = req.query.token as string
  if (!token) {
    res.status(403).json({ success: false, error: '付费视频需要播放令牌' })
    return
  }

  const authToken = db.prepare(`
    SELECT * FROM auth_tokens WHERE token = ? AND video_id = ? AND expires_at > datetime('now')
  `).get(token, video.id) as any

  if (!authToken) {
    res.status(403).json({ success: false, error: '播放令牌无效或已过期' })
    return
  }

  res.json({
    success: true,
    data: { hls_urls: JSON.parse(video.hls_urls || '{}') },
  })
})

export default router
