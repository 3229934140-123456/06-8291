import { Router, type Request, type Response } from 'express'
import { v4 as uuidv4 } from 'uuid'
import db from '../db.js'
import { authMiddleware } from '../middleware/auth.js'

const router = Router()

router.post('/', authMiddleware, (req: Request, res: Response): void => {
  const { video_id, content, time, color, font_size } = req.body

  if (!video_id || !content || time === undefined) {
    res.status(400).json({ success: false, error: '请提供视频ID、弹幕内容和时间' })
    return
  }

  const video = db.prepare('SELECT id FROM videos WHERE id = ?').get(video_id)
  if (!video) {
    res.status(404).json({ success: false, error: '视频不存在' })
    return
  }

  const id = uuidv4()
  db.prepare(`
    INSERT INTO danmaku (id, video_id, user_id, content, time, color, font_size) VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(id, video_id, req.user!.id, content, Number(time), color || '#FFFFFF', font_size || 24)

  res.status(201).json({
    success: true,
    data: { id, video_id, user_id: req.user!.id, content, time: Number(time), color: color || '#FFFFFF', font_size: font_size || 24 },
  })
})

router.get('/:videoId', (req: Request, res: Response): void => {
  const { videoId } = req.params
  const { startTime, endTime } = req.query

  let sql = `SELECT d.id, d.video_id, d.user_id, d.content, d.time, d.color, d.font_size, d.created_at, u.name as user_name
    FROM danmaku d
    LEFT JOIN users u ON d.user_id = u.id
    WHERE d.video_id = ?`
  const params: any[] = [videoId]

  if (startTime) {
    sql += ' AND d.time >= ?'
    params.push(Number(startTime))
  }

  if (endTime) {
    sql += ' AND d.time <= ?'
    params.push(Number(endTime))
  }

  sql += ' ORDER BY d.time ASC'

  const danmakuList = db.prepare(sql).all(...params)

  res.json({ success: true, data: danmakuList })
})

export default router
