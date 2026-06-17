import { WebSocketServer, WebSocket } from 'ws'
import type { Server } from 'http'

interface ClientInfo {
  ws: WebSocket
  videoId: string | null
}

const clients = new Map<string, ClientInfo>()

let wss: WebSocketServer | null = null

export function initWebSocket(server: Server): WebSocketServer {
  wss = new WebSocketServer({ server, path: '/ws' })

  wss.on('connection', (ws) => {
    const clientId = crypto.randomUUID()
    clients.set(clientId, { ws, videoId: null })

    console.log(`WebSocket client connected: ${clientId}, total: ${clients.size}`)

    ws.on('message', (data) => {
      try {
        const msg = JSON.parse(data.toString())

        if (msg.type === 'subscribe' && msg.videoId) {
          const client = clients.get(clientId)
          if (client) {
            client.videoId = msg.videoId
            console.log(`Client ${clientId} subscribed to video ${msg.videoId}`)
          }
        }

        if (msg.type === 'unsubscribe') {
          const client = clients.get(clientId)
          if (client) {
            client.videoId = null
          }
        }
      } catch {
        // ignore invalid messages
      }
    })

    ws.on('close', () => {
      clients.delete(clientId)
      console.log(`WebSocket client disconnected: ${clientId}, total: ${clients.size}`)
    })

    ws.on('error', () => {
      clients.delete(clientId)
    })

    ws.send(JSON.stringify({ type: 'connected', clientId }))
  })

  return wss
}

export function broadcastToVideo(videoId: string, data: any): void {
  const message = JSON.stringify({
    type: 'transcode_progress',
    videoId,
    ...data,
  })

  for (const [, client] of clients) {
    if (client.videoId === videoId && client.ws.readyState === WebSocket.OPEN) {
      client.ws.send(message)
    }
  }
}

export function getWebSocketServer(): WebSocketServer | null {
  return wss
}
