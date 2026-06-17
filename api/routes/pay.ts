import { Router, type Request, type Response } from 'express'
import { v4 as uuidv4 } from 'uuid'
import db from '../db.js'
import { authMiddleware } from '../middleware/auth.js'

const router = Router()

router.post('/create', authMiddleware, (req: Request, res: Response): void => {
  const { video_id } = req.body

  if (!video_id) {
    res.status(400).json({ success: false, error: '请提供视频ID' })
    return
  }

  const video = db.prepare('SELECT * FROM videos WHERE id = ?').get(video_id) as any
  if (!video) {
    res.status(404).json({ success: false, error: '视频不存在' })
    return
  }

  if (!video.is_paid) {
    res.status(400).json({ success: false, error: '该视频为免费视频' })
    return
  }

  const existingOrder = db.prepare(`
    SELECT * FROM pay_orders WHERE user_id = ? AND video_id = ? AND status = 'paid'
  `).get(req.user!.id, video_id) as any

  if (existingOrder) {
    res.status(400).json({ success: false, error: '您已购买该视频' })
    return
  }

  const id = uuidv4()
  db.prepare(`
    INSERT INTO pay_orders (id, user_id, video_id, amount, status) VALUES (?, ?, ?, ?, 'pending')
  `).run(id, req.user!.id, video_id, video.price)

  res.status(201).json({
    success: true,
    data: { orderId: id, amount: video.price, videoTitle: video.title },
  })
})

router.post('/confirm', authMiddleware, (req: Request, res: Response): void => {
  const { order_id } = req.body

  if (!order_id) {
    res.status(400).json({ success: false, error: '请提供订单ID' })
    return
  }

  const order = db.prepare('SELECT * FROM pay_orders WHERE id = ? AND user_id = ?').get(order_id, req.user!.id) as any
  if (!order) {
    res.status(404).json({ success: false, error: '订单不存在' })
    return
  }

  if (order.status === 'paid') {
    res.status(400).json({ success: false, error: '订单已支付' })
    return
  }

  db.prepare("UPDATE pay_orders SET status = 'paid' WHERE id = ?").run(order_id)

  const token = uuidv4()
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString()
  const authTokenId = uuidv4()

  db.prepare(`
    INSERT INTO auth_tokens (id, user_id, video_id, token, expires_at) VALUES (?, ?, ?, ?, ?)
  `).run(authTokenId, req.user!.id, order.video_id, token, expiresAt)

  res.json({
    success: true,
    data: { orderId: order_id, status: 'paid', playToken: token, expiresAt },
  })
})

router.get('/verify', (req: Request, res: Response): void => {
  const { token, video_id } = req.query

  if (!token || !video_id) {
    res.status(400).json({ success: false, error: '请提供令牌和视频ID' })
    return
  }

  const authToken = db.prepare(`
    SELECT * FROM auth_tokens WHERE token = ? AND video_id = ? AND expires_at > datetime('now')
  `).get(token, video_id) as any

  if (!authToken) {
    res.status(403).json({ success: false, error: '播放令牌无效或已过期' })
    return
  }

  res.json({ success: true, data: { valid: true, userId: authToken.user_id, videoId: authToken.video_id } })
})

export default router
