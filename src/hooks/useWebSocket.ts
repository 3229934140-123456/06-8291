import { useEffect, useRef, useCallback, useState } from 'react'

interface TranscodeProgress {
  taskId: string
  resolution: string
  progress: number
  status: string
}

export function useWebSocket(videoId?: string) {
  const wsRef = useRef<WebSocket | null>(null)
  const [progressData, setProgressData] = useState<TranscodeProgress[]>([])
  const [connected, setConnected] = useState(false)

  useEffect(() => {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
    const wsUrl = `${protocol}//${window.location.host}/ws`
    const ws = new WebSocket(wsUrl)
    wsRef.current = ws

    ws.onopen = () => {
      setConnected(true)
      if (videoId) {
        ws.send(JSON.stringify({ type: 'subscribe', videoId }))
      }
    }

    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data)
        if (data.type === 'transcode_progress') {
          setProgressData((prev) => {
            const filtered = prev.filter((p) => p.taskId !== data.taskId)
            return [...filtered, { taskId: data.taskId, resolution: data.resolution, progress: data.progress, status: data.status }]
          })
        }
      } catch {}
    }

    ws.onclose = () => setConnected(false)
    ws.onerror = () => setConnected(false)

    return () => {
      if (videoId) {
        ws.send(JSON.stringify({ type: 'unsubscribe' }))
      }
      ws.close()
    }
  }, [videoId])

  const subscribe = useCallback((vid: string) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'subscribe', videoId: vid }))
    }
  }, [])

  return { progressData, connected, subscribe, setProgressData }
}
