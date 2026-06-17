import initSqlJs, { type Database as SqlJsDatabase } from 'sql.js'
import { v4 as uuidv4 } from 'uuid'
import bcrypt from 'bcryptjs'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

const dbPath = path.join(__dirname, '..', 'data', 'vod.db')
const dataDir = path.dirname(dbPath)

if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true })
}

class WrappedStatement {
  private db: SqlJsDatabase
  private sql: string
  private wrapper: WrappedDatabase

  constructor(db: SqlJsDatabase, sql: string, wrapper: WrappedDatabase) {
    this.db = db
    this.sql = sql
    this.wrapper = wrapper
  }

  run(...params: any[]): void {
    this.db.run(this.sql, params)
    this.wrapper.markDirty()
  }

  get(...params: any[]): any {
    const stmt = this.db.prepare(this.sql)
    stmt.bind(params)
    let result: any = undefined
    if (stmt.step()) {
      result = stmt.getAsObject()
    }
    stmt.free()
    return result
  }

  all(...params: any[]): any[] {
    const results: any[] = []
    const stmt = this.db.prepare(this.sql)
    stmt.bind(params)
    while (stmt.step()) {
      results.push(stmt.getAsObject())
    }
    stmt.free()
    return results
  }
}

class WrappedDatabase {
  private db: SqlJsDatabase
  private dirty = false
  private saveTimer: ReturnType<typeof setTimeout> | null = null

  constructor(db: SqlJsDatabase) {
    this.db = db
  }

  exec(sql: string): void {
    this.db.exec(sql)
    this.markDirty()
  }

  pragma(pragmaStr: string): void {
    this.db.exec(`PRAGMA ${pragmaStr}`)
  }

  prepare(sql: string): WrappedStatement {
    return new WrappedStatement(this.db, sql, this)
  }

  markDirty(): void {
    this.dirty = true
    if (!this.saveTimer) {
      this.saveTimer = setTimeout(() => this.flush(), 100)
    }
  }

  flush(): void {
    if (this.dirty) {
      const data = this.db.export()
      fs.writeFileSync(dbPath, Buffer.from(data))
      this.dirty = false
    }
    if (this.saveTimer) {
      clearTimeout(this.saveTimer)
      this.saveTimer = null
    }
  }
}

const SQL = await initSqlJs()

let sqlJsDb: SqlJsDatabase
if (fs.existsSync(dbPath)) {
  const buffer = fs.readFileSync(dbPath)
  sqlJsDb = new SQL.Database(buffer)
} else {
  sqlJsDb = new SQL.Database()
}

const db = new WrappedDatabase(sqlJsDb)

db.pragma('journal_mode = WAL')
db.pragma('foreign_keys = ON')

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    name TEXT NOT NULL,
    avatar TEXT DEFAULT '',
    role TEXT DEFAULT 'user' CHECK(role IN ('user', 'creator', 'admin')),
    created_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS videos (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    description TEXT DEFAULT '',
    cover_url TEXT DEFAULT '',
    duration INTEGER DEFAULT 0,
    user_id TEXT NOT NULL REFERENCES users(id),
    category TEXT DEFAULT 'other',
    is_paid INTEGER DEFAULT 0,
    price REAL DEFAULT 0,
    hls_urls TEXT DEFAULT '{}',
    status TEXT DEFAULT 'uploading' CHECK(status IN ('uploading', 'transcoding', 'ready', 'failed')),
    view_count INTEGER DEFAULT 0,
    created_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS transcode_tasks (
    id TEXT PRIMARY KEY,
    video_id TEXT NOT NULL REFERENCES videos(id),
    resolution TEXT NOT NULL,
    status TEXT DEFAULT 'queued' CHECK(status IN ('queued', 'processing', 'completed', 'failed')),
    progress INTEGER DEFAULT 0,
    created_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS play_progress (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id),
    video_id TEXT NOT NULL REFERENCES videos(id),
    position REAL DEFAULT 0,
    duration REAL DEFAULT 0,
    updated_at TEXT DEFAULT (datetime('now')),
    UNIQUE(user_id, video_id)
  );

  CREATE TABLE IF NOT EXISTS danmaku (
    id TEXT PRIMARY KEY,
    video_id TEXT NOT NULL REFERENCES videos(id),
    user_id TEXT NOT NULL REFERENCES users(id),
    content TEXT NOT NULL,
    time REAL NOT NULL,
    color TEXT DEFAULT '#FFFFFF',
    font_size INTEGER DEFAULT 24,
    created_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS pay_orders (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id),
    video_id TEXT NOT NULL REFERENCES videos(id),
    amount REAL NOT NULL,
    status TEXT DEFAULT 'pending' CHECK(status IN ('pending', 'paid', 'refunded')),
    created_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS auth_tokens (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id),
    video_id TEXT NOT NULL REFERENCES videos(id),
    token TEXT UNIQUE NOT NULL,
    expires_at TEXT NOT NULL,
    created_at TEXT DEFAULT (datetime('now'))
  );
`)

const userCount = db.prepare('SELECT COUNT(*) as count FROM users').get() as { count: number }

if (userCount.count === 0) {
  const demoHash = bcrypt.hashSync('demo123', 10)
  const creatorHash = bcrypt.hashSync('creator123', 10)
  const adminHash = bcrypt.hashSync('admin123', 10)

  const users = [
    { id: uuidv4(), email: 'demo@vod.com', hash: demoHash, name: 'Demo User', avatar: '', role: 'user' },
    { id: uuidv4(), email: 'creator@vod.com', hash: creatorHash, name: 'Creator', avatar: '', role: 'creator' },
    { id: uuidv4(), email: 'admin@vod.com', hash: adminHash, name: 'Admin', avatar: '', role: 'admin' },
  ]

  for (const u of users) {
    db.prepare('INSERT INTO users (id, email, password_hash, name, avatar, role) VALUES (?, ?, ?, ?, ?, ?)').run(u.id, u.email, u.hash, u.name, u.avatar, u.role)
  }

  const imgBase = 'https://trae-api-cn.mchost.guru/api/ide/v1/text_to_image'

  const videoIds: string[] = []
  const videos = [
    {
      id: uuidv4(), title: '星际穿越：时间的回响', description: '一部关于时间与爱的科幻史诗，穿越虫洞探索未知宇宙。',
      cover_url: `${imgBase}?prompt=${encodeURIComponent('cinematic sci-fi movie poster, interstellar space travel, wormhole, stunning cosmos, dark blue and orange tones')}&image_size=landscape_16_9`,
      duration: 7200, user_id: users[1].id, category: 'film', is_paid: 0, price: 0,
      hls_urls: JSON.stringify({ '1080p': `/uploads/${uuidv4()}/1080p/master.m3u8`, '720p': `/uploads/${uuidv4()}/720p/master.m3u8`, '480p': `/uploads/${uuidv4()}/480p/master.m3u8` }),
      status: 'ready', view_count: 1520,
    },
    {
      id: uuidv4(), title: '午夜爵士：蓝色音符', description: '沉浸式爵士音乐现场，感受蓝调的魅力与即兴演奏的激情。',
      cover_url: `${imgBase}?prompt=${encodeURIComponent('jazz music concert poster, saxophone, blue neon lights, smoky stage, vintage style')}&image_size=landscape_16_9`,
      duration: 3600, user_id: users[1].id, category: 'music', is_paid: 0, price: 0,
      hls_urls: JSON.stringify({ '1080p': `/uploads/${uuidv4()}/1080p/master.m3u8`, '720p': `/uploads/${uuidv4()}/720p/master.m3u8`, '480p': `/uploads/${uuidv4()}/480p/master.m3u8` }),
      status: 'ready', view_count: 890,
    },
    {
      id: uuidv4(), title: 'AI前沿：大语言模型揭秘', description: '深入解读大语言模型的工作原理、训练方法和未来发展趋势。',
      cover_url: `${imgBase}?prompt=${encodeURIComponent('tech documentary poster, AI neural network visualization, futuristic digital brain, glowing circuits, dark background')}&image_size=landscape_16_9`,
      duration: 5400, user_id: users[1].id, category: 'tech', is_paid: 0, price: 0,
      hls_urls: JSON.stringify({ '1080p': `/uploads/${uuidv4()}/1080p/master.m3u8`, '720p': `/uploads/${uuidv4()}/720p/master.m3u8`, '480p': `/uploads/${uuidv4()}/480p/master.m3u8` }),
      status: 'ready', view_count: 2340,
    },
    {
      id: uuidv4(), title: '赛博朋克2077：全通关攻略', description: '完整游戏通关流程，包含所有隐藏任务和结局分支。',
      cover_url: `${imgBase}?prompt=${encodeURIComponent('cyberpunk game poster, neon city, futuristic gaming, holographic display, purple and pink lights')}&image_size=landscape_16_9`,
      duration: 14400, user_id: users[1].id, category: 'game', is_paid: 0, price: 0,
      hls_urls: JSON.stringify({ '1080p': `/uploads/${uuidv4()}/1080p/master.m3u8`, '720p': `/uploads/${uuidv4()}/720p/master.m3u8`, '480p': `/uploads/${uuidv4()}/480p/master.m3u8` }),
      status: 'ready', view_count: 4100,
    },
    {
      id: uuidv4(), title: '独立电影：雾中列车', description: '一部充满悬疑色彩的独立电影，讲述一列迷雾中的列车上发生的离奇故事。',
      cover_url: `${imgBase}?prompt=${encodeURIComponent('mystery thriller movie poster, train in fog, dark atmosphere, noir style, dramatic lighting')}&image_size=landscape_16_9`,
      duration: 6300, user_id: users[1].id, category: 'film', is_paid: 1, price: 9.9,
      hls_urls: JSON.stringify({ '1080p': `/uploads/${uuidv4()}/1080p/master.m3u8`, '720p': `/uploads/${uuidv4()}/720p/master.m3u8`, '480p': `/uploads/${uuidv4()}/480p/master.m3u8` }),
      status: 'ready', view_count: 670,
    },
    {
      id: uuidv4(), title: '深度学习实战：从零到部署', description: '全面的深度学习课程，涵盖CNN、RNN、Transformer到模型部署的全流程。',
      cover_url: `${imgBase}?prompt=${encodeURIComponent('deep learning course poster, neural network architecture, code on screen, professional tech education, blue and green')}&image_size=landscape_16_9`,
      duration: 18000, user_id: users[1].id, category: 'tech', is_paid: 1, price: 19.9,
      hls_urls: JSON.stringify({ '1080p': `/uploads/${uuidv4()}/1080p/master.m3u8`, '720p': `/uploads/${uuidv4()}/720p/master.m3u8`, '480p': `/uploads/${uuidv4()}/480p/master.m3u8` }),
      status: 'ready', view_count: 1200,
    },
  ]

  for (const v of videos) {
    db.prepare(`
      INSERT INTO videos (id, title, description, cover_url, duration, user_id, category, is_paid, price, hls_urls, status, view_count) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(v.id, v.title, v.description, v.cover_url, v.duration, v.user_id, v.category, v.is_paid, v.price, v.hls_urls, v.status, v.view_count)
    videoIds.push(v.id)
  }

  const danmakuData = [
    { videoIdx: 0, userIdx: 0, content: '太震撼了！', time: 12.5, color: '#FFFFFF', fontSize: 24 },
    { videoIdx: 0, userIdx: 0, content: '这段配乐绝了', time: 45.2, color: '#FFD700', fontSize: 24 },
    { videoIdx: 0, userIdx: 0, content: '诺兰风格！', time: 78.3, color: '#00FF00', fontSize: 28 },
    { videoIdx: 0, userIdx: 2, content: '视觉效果一流', time: 120.0, color: '#FFFFFF', fontSize: 24 },
    { videoIdx: 1, userIdx: 0, content: '萨克斯好听到哭', time: 30.0, color: '#FF6347', fontSize: 24 },
    { videoIdx: 1, userIdx: 0, content: '深夜听爵士太有感觉了', time: 65.8, color: '#FFFFFF', fontSize: 24 },
    { videoIdx: 1, userIdx: 2, content: '现场气氛好棒', time: 100.5, color: '#ADD8E6', fontSize: 26 },
    { videoIdx: 2, userIdx: 0, content: '讲得非常清楚', time: 20.0, color: '#FFFFFF', fontSize: 24 },
    { videoIdx: 2, userIdx: 0, content: '终于理解Transformer了', time: 150.3, color: '#FFA500', fontSize: 24 },
    { videoIdx: 2, userIdx: 2, content: '收藏了慢慢看', time: 200.0, color: '#FFFFFF', fontSize: 24 },
    { videoIdx: 3, userIdx: 0, content: '这游戏画面太牛了', time: 15.0, color: '#FF00FF', fontSize: 28 },
    { videoIdx: 3, userIdx: 0, content: '隐藏任务在哪？', time: 55.5, color: '#FFFFFF', fontSize: 24 },
    { videoIdx: 3, userIdx: 2, content: '通关好辛苦', time: 300.0, color: '#00FFFF', fontSize: 24 },
    { videoIdx: 4, userIdx: 0, content: '悬疑感拉满', time: 25.0, color: '#FFFFFF', fontSize: 24 },
    { videoIdx: 4, userIdx: 0, content: '结局万万没想到', time: 180.0, color: '#FFD700', fontSize: 26 },
    { videoIdx: 5, userIdx: 0, content: '值得付费', time: 10.0, color: '#00FF00', fontSize: 24 },
    { videoIdx: 5, userIdx: 0, content: '从理论到实践讲得很全面', time: 200.0, color: '#FFFFFF', fontSize: 24 },
    { videoIdx: 5, userIdx: 2, content: '学到了很多', time: 500.0, color: '#ADD8E6', fontSize: 24 },
  ]

  for (const d of danmakuData) {
    db.prepare(`
      INSERT INTO danmaku (id, video_id, user_id, content, time, color, font_size) VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(uuidv4(), videoIds[d.videoIdx], users[d.userIdx].id, d.content, d.time, d.color, d.fontSize)
  }

  db.prepare(`
    INSERT INTO play_progress (id, user_id, video_id, position, duration) VALUES (?, ?, ?, ?, ?)
  `).run(uuidv4(), users[0].id, videoIds[0], 3600, 7200)
  db.prepare(`
    INSERT INTO play_progress (id, user_id, video_id, position, duration) VALUES (?, ?, ?, ?, ?)
  `).run(uuidv4(), users[0].id, videoIds[2], 2700, 5400)
  db.prepare(`
    INSERT INTO play_progress (id, user_id, video_id, position, duration) VALUES (?, ?, ?, ?, ?)
  `).run(uuidv4(), users[0].id, videoIds[3], 7200, 14400)

  db.flush()
  console.log('Seed data inserted successfully')
}

export default db
export type { WrappedDatabase }
