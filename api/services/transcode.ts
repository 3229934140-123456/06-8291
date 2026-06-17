import db from '../db.js'

interface TranscodeJob {
  taskId: string
  videoId: string
  resolution: string
}

export type ProgressCallback = (videoId: string, data: {
  taskId: string
  resolution: string
  progress: number
  status: string
}) => void

class InMemoryQueue {
  private queue: TranscodeJob[] = []

  enqueue(job: TranscodeJob): void {
    this.queue.push(job)
  }

  dequeue(): TranscodeJob | undefined {
    return this.queue.shift()
  }

  get size(): number {
    return this.queue.length
  }

  isEmpty(): boolean {
    return this.queue.length === 0
  }
}

class TranscodeWorker {
  private queue: InMemoryQueue
  private running: boolean
  private progressCallback: ProgressCallback | null
  private currentTimers: Map<string, NodeJS.Timeout>

  constructor() {
    this.queue = new InMemoryQueue()
    this.running = false
    this.progressCallback = null
    this.currentTimers = new Map()
  }

  onProgress(callback: ProgressCallback): void {
    this.progressCallback = callback
  }

  addJob(taskId: string, videoId: string, resolution: string): void {
    this.queue.enqueue({ taskId, videoId, resolution })
  }

  loadPendingTasks(): void {
    const tasks = db.prepare(`
      SELECT id, video_id, resolution FROM transcode_tasks WHERE status = 'queued'
    `).all() as any[]

    for (const task of tasks) {
      this.addJob(task.id, task.video_id, task.resolution)
    }

    const processingTasks = db.prepare(`
      SELECT id, video_id, resolution, progress FROM transcode_tasks WHERE status = 'processing'
    `).all() as any[]

    for (const task of processingTasks) {
      this.processTask(task.id, task.video_id, task.resolution, task.progress)
    }

    if (this.queue.size > 0 || processingTasks.length > 0) {
      console.log(`Loaded ${this.queue.size} queued tasks, ${processingTasks.length} processing tasks`)
    }
  }

  start(): void {
    this.running = true
    console.log('TranscodeWorker started')
    this.loadPendingTasks()
    this.loop()
  }

  stop(): void {
    this.running = false
    for (const [id, timer] of this.currentTimers) {
      clearTimeout(timer)
    }
    this.currentTimers.clear()
    console.log('TranscodeWorker stopped')
  }

  private loop(): void {
    if (!this.running) return

    const job = this.queue.dequeue()
    if (job) {
      this.processTask(job.taskId, job.videoId, job.resolution, 0)
    }

    setTimeout(() => this.loop(), 500)
  }

  private processTask(taskId: string, videoId: string, resolution: string, startProgress: number): void {
    db.prepare("UPDATE transcode_tasks SET status = 'processing', progress = ? WHERE id = ?").run(startProgress, taskId)

    let progress = startProgress

    const timer = setInterval(() => {
      progress += Math.floor(Math.random() * 8) + 3

      if (progress >= 100) {
        progress = 100
        clearInterval(timer)
        this.currentTimers.delete(taskId)

        db.prepare("UPDATE transcode_tasks SET status = 'completed', progress = 100 WHERE id = ?").run(taskId)

        this.notifyProgress(videoId, { taskId, resolution, progress: 100, status: 'completed' })

        const allCompleted = db.prepare(`
          SELECT COUNT(*) as total,
            SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) as done
          FROM transcode_tasks WHERE video_id = ?
        `).get(videoId) as { total: number; done: number }

        if (allCompleted.total > 0 && allCompleted.total === allCompleted.done) {
          db.prepare("UPDATE videos SET status = 'ready' WHERE id = ?").run(videoId)
          console.log(`Video ${videoId} transcoding completed - all resolutions ready`)
        }
      } else {
        db.prepare("UPDATE transcode_tasks SET progress = ? WHERE id = ?").run(progress, taskId)
        this.notifyProgress(videoId, { taskId, resolution, progress, status: 'processing' })
      }
    }, 200)

    this.currentTimers.set(taskId, timer)
  }

  private notifyProgress(videoId: string, data: { taskId: string; resolution: string; progress: number; status: string }): void {
    if (this.progressCallback) {
      this.progressCallback(videoId, data)
    }
  }
}

export const transcodeWorker = new TranscodeWorker()
