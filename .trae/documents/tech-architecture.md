## 1. 架构设计

```mermaid
graph TB
    subgraph "前端层"
        FE["React SPA<br/>Vite + TailwindCSS"]
        Player["HLS播放器<br/>hls.js"]
        Danmaku["弹幕引擎"]
        WS_Client["WebSocket客户端"]
    end

    subgraph "后端层"
        API["Express API Server"]
        WS_Server["WebSocket Server<br/>ws库"]
        TranscodeWorker["转码Worker<br/>FFmpeg"]
    end

    subgraph "数据层"
        DB["SQLite<br/>better-sqlite3"]
        Queue["任务队列<br/>BullMQ + Redis"]
        Storage["文件存储<br/>本地磁盘"]
    end

    FE --> API
    FE --> WS_Client
    WS_Client --> WS_Server
    API --> DB
    API --> Queue
    API --> Storage
    WS_Server --> DB
    TranscodeWorker --> Queue
    TranscodeWorker --> Storage
    TranscodeWorker --> WS_Server
    Player --> API
```

## 2. 技术说明

- **前端**：React@18 + TailwindCSS@3 + Vite + TypeScript
- **初始化工具**：Vite
- **后端**：Express@4 + TypeScript
- **数据库**：SQLite（better-sqlite3）
- **任务队列**：BullMQ + Redis（转码任务队列）
- **实时通信**：ws（WebSocket库）
- **视频转码**：FFmpeg（fluent-ffmpeg封装）
- **HLS播放**：hls.js
- **Mock数据**：无，使用真实SQLite数据

### 2.1 关键依赖

| 用途 | 库名 | 版本 |
|------|------|------|
| HTTP框架 | express | ^4.18 |
| WebSocket | ws | ^8.16 |
| 数据库 | better-sqlite3 | ^11.0 |
| 任务队列 | bullmq | ^5.0 |
| Redis客户端 | ioredis | ^5.3 |
| 视频转码 | fluent-ffmpeg | ^2.1 |
| HLS播放 | hls.js | ^1.5 |
| React路由 | react-router-dom | ^6.20 |
| 图标 | lucide-react | ^0.300 |
| 动画 | framer-motion | ^10.16 |
| HTTP客户端 | axios | ^1.6 |
| JWT | jsonwebtoken | ^9.0 |

## 3. 路由定义

| 路由 | 用途 |
|------|------|
| / | 首页，视频推荐与分类浏览 |
| /upload | 视频上传页，上传视频并查看转码进度 |
| /video/:id | 视频播放页，播放器+弹幕+付费鉴权 |
| /profile | 个人中心，观看历史与收藏 |

## 4. API定义

### 4.1 视频相关

```typescript
interface Video {
  id: string;
  title: string;
  description: string;
  coverUrl: string;
  duration: number;
  userId: string;
  category: string;
  isPaid: boolean;
  price: number;
  hlsUrls: { [resolution: string]: string };
  status: "uploading" | "transcoding" | "ready" | "failed";
  viewCount: number;
  createdAt: string;
}

// POST /api/videos/upload - 上传视频文件
// Request: multipart/form-data { file, title, description, category, isPaid, price }
// Response: { videoId: string }

// GET /api/videos - 获取视频列表
// Query: { category?, page?, pageSize?, keyword? }
// Response: { items: Video[], total: number }

// GET /api/videos/:id - 获取视频详情
// Response: Video

// GET /api/videos/:id/stream - 获取HLS流地址（需鉴权）
// Query: { token?, resolution? }
// Response: { streamUrl: string }
```

### 4.2 转码相关

```typescript
interface TranscodeTask {
  id: string;
  videoId: string;
  status: "queued" | "processing" | "completed" | "failed";
  progress: number;
  resolution: string;
  createdAt: string;
}

// GET /api/transcode/:videoId/status - 获取转码状态
// Response: { tasks: TranscodeTask[] }
```

### 4.3 播放进度相关

```typescript
interface PlayProgress {
  id: string;
  userId: string;
  videoId: string;
  position: number;
  duration: number;
  updatedAt: string;
}

// POST /api/progress - 保存播放进度
// Body: { videoId: string, position: number, duration: number }
// Response: { success: boolean }

// GET /api/progress/:videoId - 获取播放进度
// Response: PlayProgress | null

// GET /api/progress - 获取所有观看记录
// Response: (PlayProgress & Video)[]
```

### 4.4 弹幕相关

```typescript
interface Danmaku {
  id: string;
  videoId: string;
  userId: string;
  content: string;
  time: number;
  color: string;
  fontSize: number;
  createdAt: string;
}

// POST /api/danmaku - 发送弹幕
// Body: { videoId: string, content: string, time: number, color: string, fontSize: number }
// Response: Danmaku

// GET /api/danmaku/:videoId - 获取视频弹幕
// Query: { startTime?, endTime? }
// Response: Danmaku[]
```

### 4.5 付费鉴权相关

```typescript
interface PayOrder {
  id: string;
  userId: string;
  videoId: string;
  amount: number;
  status: "pending" | "paid" | "refunded";
  createdAt: string;
}

interface AuthToken {
  token: string;
  expiresAt: string;
}

// POST /api/pay/create - 创建支付订单
// Body: { videoId: string }
// Response: { orderId: string, amount: number }

// POST /api/pay/confirm - 确认支付（模拟）
// Body: { orderId: string }
// Response: AuthToken

// GET /api/auth/verify - 验证播放Token
// Query: { token: string, videoId: string }
// Response: { valid: boolean, expiresAt?: string }
```

### 4.6 用户相关

```typescript
interface User {
  id: string;
  email: string;
  name: string;
  avatar: string;
  role: "user" | "creator" | "admin";
  createdAt: string;
}

// POST /api/auth/register - 注册
// POST /api/auth/login - 登录
// GET /api/auth/me - 获取当前用户信息
```

## 5. 服务端架构图

```mermaid
graph LR
    subgraph "API层"
        VideoCtrl["视频控制器"]
        DanmakuCtrl["弹幕控制器"]
        PayCtrl["付费控制器"]
        ProgressCtrl["进度控制器"]
        AuthCtrl["认证控制器"]
    end

    subgraph "服务层"
        VideoSvc["视频服务"]
        TranscodeSvc["转码服务"]
        DanmakuSvc["弹幕服务"]
        PaySvc["付费服务"]
        ProgressSvc["进度服务"]
        AuthSvc["认证服务"]
    end

    subgraph "数据层"
        VideoRepo["视频仓库"]
        DanmakuRepo["弹幕仓库"]
        PayRepo["付费仓库"]
        ProgressRepo["进度仓库"]
        UserRepo["用户仓库"]
    end

    VideoCtrl --> VideoSvc
    DanmakuCtrl --> DanmakuSvc
    PayCtrl --> PaySvc
    ProgressCtrl --> ProgressSvc
    AuthCtrl --> AuthSvc

    VideoSvc --> VideoRepo
    VideoSvc --> TranscodeSvc
    DanmakuSvc --> DanmakuRepo
    PaySvc --> PayRepo
    ProgressSvc --> ProgressRepo
    AuthSvc --> UserRepo
```

## 6. 数据模型

### 6.1 数据模型定义

```mermaid
erDiagram
    "users" {
        string id PK
        string email
        string password_hash
        string name
        string avatar
        string role
        string created_at
    }

    "videos" {
        string id PK
        string title
        string description
        string cover_url
        int duration
        string user_id FK
        string category
        boolean is_paid
        real price
        string hls_urls
        string status
        int view_count
        string created_at
    }

    "transcode_tasks" {
        string id PK
        string video_id FK
        string resolution
        string status
        int progress
        string created_at
    }

    "play_progress" {
        string id PK
        string user_id FK
        string video_id FK
        real position
        real duration
        string updated_at
    }

    "danmaku" {
        string id PK
        string video_id FK
        string user_id FK
        string content
        real time
        string color
        int font_size
        string created_at
    }

    "pay_orders" {
        string id PK
        string user_id FK
        string video_id FK
        real amount
        string status
        string created_at
    }

    "auth_tokens" {
        string id PK
        string user_id FK
        string video_id FK
        string token
        string expires_at
        string created_at
    }

    "users" ||--o{ "videos" : "上传"
    "users" ||--o{ "play_progress" : "记录"
    "users" ||--o{ "danmaku" : "发送"
    "users" ||--o{ "pay_orders" : "支付"
    "videos" ||--o{ "transcode_tasks" : "转码"
    "videos" ||--o{ "play_progress" : "进度"
    "videos" ||--o{ "danmaku" : "弹幕"
    "videos" ||--o{ "pay_orders" : "订单"
    "videos" ||--o{ "auth_tokens" : "鉴权"
```

### 6.2 数据定义语言

```sql
CREATE TABLE users (
  id TEXT PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  name TEXT NOT NULL,
  avatar TEXT DEFAULT '',
  role TEXT DEFAULT 'user' CHECK(role IN ('user', 'creator', 'admin')),
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE videos (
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

CREATE TABLE transcode_tasks (
  id TEXT PRIMARY KEY,
  video_id TEXT NOT NULL REFERENCES videos(id),
  resolution TEXT NOT NULL,
  status TEXT DEFAULT 'queued' CHECK(status IN ('queued', 'processing', 'completed', 'failed')),
  progress INTEGER DEFAULT 0,
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE play_progress (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  video_id TEXT NOT NULL REFERENCES videos(id),
  position REAL DEFAULT 0,
  duration REAL DEFAULT 0,
  updated_at TEXT DEFAULT (datetime('now')),
  UNIQUE(user_id, video_id)
);

CREATE TABLE danmaku (
  id TEXT PRIMARY KEY,
  video_id TEXT NOT NULL REFERENCES videos(id),
  user_id TEXT NOT NULL REFERENCES users(id),
  content TEXT NOT NULL,
  time REAL NOT NULL,
  color TEXT DEFAULT '#FFFFFF',
  font_size INTEGER DEFAULT 24,
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE pay_orders (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  video_id TEXT NOT NULL REFERENCES videos(id),
  amount REAL NOT NULL,
  status TEXT DEFAULT 'pending' CHECK(status IN ('pending', 'paid', 'refunded')),
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE auth_tokens (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  video_id TEXT NOT NULL REFERENCES videos(id),
  token TEXT UNIQUE NOT NULL,
  expires_at TEXT NOT NULL,
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE INDEX idx_videos_user ON videos(user_id);
CREATE INDEX idx_videos_status ON videos(status);
CREATE INDEX idx_videos_category ON videos(category);
CREATE INDEX idx_transcode_video ON transcode_tasks(video_id);
CREATE INDEX idx_progress_user_video ON play_progress(user_id, video_id);
CREATE INDEX idx_danmaku_video_time ON danmaku(video_id, time);
CREATE INDEX idx_pay_orders_user ON pay_orders(user_id);
CREATE INDEX idx_pay_orders_video ON pay_orders(video_id);
CREATE INDEX idx_auth_tokens_token ON auth_tokens(token);
CREATE INDEX idx_auth_tokens_expires ON auth_tokens(expires_at);
```
