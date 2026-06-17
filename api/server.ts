import { createServer } from 'http'
import app from './app.js'
import { initWebSocket, broadcastToVideo } from './websocket.js'
import { transcodeWorker } from './services/transcode.js'
import './db.js'

const PORT = process.env.PORT || 3001

const server = createServer(app)

initWebSocket(server)

transcodeWorker.onProgress((videoId, data) => {
  broadcastToVideo(videoId, data)
})

transcodeWorker.start()

server.listen(PORT, () => {
  console.log(`Server ready on port ${PORT}`)
  console.log(`WebSocket server ready at ws://localhost:${PORT}/ws`)
})

const gracefulShutdown = () => {
  console.log('Shutting down gracefully...')
  transcodeWorker.stop()
  server.close(() => {
    console.log('Server closed')
    process.exit(0)
  })

  setTimeout(() => {
    console.error('Forced shutdown after timeout')
    process.exit(1)
  }, 10000)
}

process.on('SIGTERM', gracefulShutdown)
process.on('SIGINT', gracefulShutdown)

export default server
