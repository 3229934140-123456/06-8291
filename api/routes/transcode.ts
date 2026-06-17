import { Router, type Request, type Response } from 'express'
import db from '../db.js'

const router = Router()

router.get('/:videoId/status', (req: Request, res: Response): void => {
  const { videoId } = req.params

  const video = db.prepare('SELECT id, status FROM videos WHERE id = ?').get(videoId) as any
  if (!video) {
    res.status(404).json({ success: false, error: '视频不存在' })
    return
  }

  const tasks = db.prepare(`
    SELECT id, resolution, status, progress, created_at FROM transcode_tasks WHERE video_id = ?
  `).all(videoId) as any[]

  res.json({
    success: true,
    data: {
      videoId,
      videoStatus: video.status,
      tasks,
    },
  })
})

export default router
