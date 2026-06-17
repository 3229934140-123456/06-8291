import { Router, type Request, type Response } from 'express'
import { v4 as uuidv4 } from 'uuid'
import db from '../db.js'
import { authMiddleware } from '../middleware/auth.js'

const router = Router()

router.post('/', authMiddleware, (req: Request, res: Response): void => {
  const { video_id, position, duration } = req.body

  if (!video_id || position === undefined || duration === undefined) {
    res.status(400).json({ success: false, error: '请提供视频ID、播放位置和时长' })
    return
  }

  const existing = db.prepare('SELECT id FROM play_progress WHERE user_id = ? AND video_id = ?').get(req.user!.id, video_id) as any

  if (existing) {
    db.prepare(`
      UPDATE play_progress SET position = ?, duration = ?, updated_at = datetime('now') WHERE user_id = ? AND video_id = ?
    `).run(Number(position), Number(duration), req.user!.id, video_id)
  } else {
    const id = uuidv4()
    db.prepare(`
      INSERT INTO play_progress (id, user_id, video_id, position, duration) VALUES (?, ?, ?, ?, ?)
    `).run(id, req.user!.id, video_id, Number(position), Number(duration))
  }

  res.json({ success: true, data: { position: Number(position), duration: Number(duration) } })
})

router.get('/:videoId', authMiddleware, (req: Request, res: Response): void => {
  const progress = db.prepare(`
    SELECT pp.*, v.title as video_title
    FROM play_progress pp
    LEFT JOIN videos v ON pp.video_id = v.id
    WHERE pp.user_id = ? AND pp.video_id = ?
  `).get(req.user!.id, req.params.videoId) as any

  if (!progress) {
    res.json({ success: true, data: null })
    return
  }

  res.json({ success: true, data: progress })
})

router.get('/', authMiddleware, (req: Request, res: Response): void => {
  const records = db.prepare(`
    SELECT pp.*, v.title as video_title, v.cover_url, v.duration as video_duration
    FROM play_progress pp
    LEFT JOIN videos v ON pp.video_id = v.id
    WHERE pp.user_id = ?
    ORDER BY pp.updated_at DESC
  `).all(req.user!.id)

  res.json({ success: true, data: records })
})

export default router
