import { useState, useRef, useCallback, useEffect } from 'react'
import { detectFrame } from '../services/api'

const COLORS = {
  helmet: '#2d8a4e',
  no_helmet: '#c0392b',
}

export default function WebcamFeed() {
  const videoRef = useRef(null)
  const canvasRef = useRef(null)
  const streamRef = useRef(null)
  const animFrameRef = useRef(null)
  const runningRef = useRef(false)

  const [isRunning, setIsRunning] = useState(false)
  const [error, setError] = useState(null)
  const [liveStats, setLiveStats] = useState({ total: 0, helmet: 0, nohelmet: 0, fps: 0 })
  const [unsafeDetected, setUnsafeDetected] = useState(false)
  const frameCountRef = useRef(0)
  const fpsTimerRef = useRef(0)

  const drawDetections = useCallback((detections, videoEl, canvasEl) => {
    const ctx = canvasEl.getContext('2d')
    ctx.clearRect(0, 0, canvasEl.width, canvasEl.height)

    const displayWidth = videoEl.videoWidth
    const displayHeight = videoEl.videoHeight
    canvasEl.width = displayWidth
    canvasEl.height = displayHeight

    detections.forEach((det) => {
      const [x1, y1, x2, y2] = det.bbox
      const color = COLORS[det.class] || '#2c5282'

      ctx.strokeStyle = color
      ctx.lineWidth = 3
      ctx.strokeRect(x1, y1, x2 - x1, y2 - y1)

      const label = `${det.class} ${(det.confidence * 100).toFixed(0)}%`
      ctx.font = 'bold 14px Inter, system-ui, sans-serif'
      const textMetrics = ctx.measureText(label)
      const textWidth = textMetrics.width + 10
      const textHeight = 22

      ctx.fillStyle = color
      ctx.fillRect(x1, y1 - textHeight - 4, textWidth, textHeight)

      ctx.fillStyle = '#fff'
      ctx.fillText(label, x1 + 5, y1 - 8)
    })
  }, [])

  const processFrame = useCallback(async () => {
    if (!videoRef.current || !canvasRef.current || !runningRef.current) return

    const video = videoRef.current
    const canvas = canvasRef.current

    const tempCanvas = document.createElement('canvas')
    tempCanvas.width = video.videoWidth
    tempCanvas.height = video.videoHeight
    const tempCtx = tempCanvas.getContext('2d')
    tempCtx.drawImage(video, 0, 0)

    const base64 = tempCanvas.toDataURL('image/jpeg', 0.7)

    try {
      const data = await detectFrame(base64)

      drawDetections(data.detections, video, canvas)

      const hasNoHelmet = (data.class_counts['no_helmet'] || 0) > 0
      setUnsafeDetected(hasNoHelmet)

      frameCountRef.current++
      const now = Date.now()
      if (now - fpsTimerRef.current >= 1000) {
        setLiveStats({
          total: data.total,
          helmet: data.class_counts['helmet'] || 0,
          nohelmet: data.class_counts['no_helmet'] || 0,
          fps: frameCountRef.current,
        })
        frameCountRef.current = 0
        fpsTimerRef.current = now
      }
    } catch {
      // silently ignore frame errors
    }

    setTimeout(() => {
      if (runningRef.current) {
        animFrameRef.current = requestAnimationFrame(processFrame)
      }
    }, 125)
  }, [drawDetections])

  const startCamera = useCallback(async () => {
    setError(null)
    setUnsafeDetected(false)
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' },
        audio: false,
      })

      if (videoRef.current) {
        videoRef.current.srcObject = stream
        streamRef.current = stream
        runningRef.current = true
        setIsRunning(true)

        videoRef.current.onloadedmetadata = () => {
          videoRef.current.play()
          animFrameRef.current = requestAnimationFrame(processFrame)
        }
      }
    } catch (err) {
      setError(`No se pudo acceder a la camara: ${err.message}`)
    }
  }, [processFrame])

  const stopCamera = useCallback(() => {
    runningRef.current = false
    if (animFrameRef.current) {
      cancelAnimationFrame(animFrameRef.current)
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop())
      streamRef.current = null
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null
    }
    if (canvasRef.current) {
      const ctx = canvasRef.current.getContext('2d')
      ctx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height)
    }
    setIsRunning(false)
    setUnsafeDetected(false)
    setLiveStats({ total: 0, helmet: 0, nohelmet: 0, fps: 0 })
  }, [])

  useEffect(() => {
    return () => {
      runningRef.current = false
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current)
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop())
      }
    }
  }, [])

  return (
    <div>
      <h2 className="page-title">Deteccion en vivo</h2>

      {error && <div className="webcam-error">{error}</div>}

      <div className="webcam-container">
        <div className="webcam-wrapper">
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            style={{ display: 'block' }}
          />
          <canvas ref={canvasRef} />

          {unsafeDetected && (
            <div className="alarm-overlay">
              <div className="alarm-text">CONDICION INSEGURA</div>
            </div>
          )}

          {!isRunning && !error && (
            <div className="webcam-placeholder">
              <div className="placeholder-icon">CAM</div>
              <p>Haz clic en "Iniciar camara" para comenzar</p>
            </div>
          )}
        </div>

        <div className="webcam-controls">
          {!isRunning ? (
            <button className="btn btn-primary" onClick={startCamera}>
              Iniciar camara
            </button>
          ) : (
            <button className="btn btn-danger" onClick={stopCamera}>
              Detener
            </button>
          )}
        </div>

        {isRunning && (
          <div className="webcam-stats">
            <div className="webcam-stat">
              <div className="stat-number" style={{ color: 'var(--accent)' }}>
                {liveStats.fps}
              </div>
              <div className="stat-label">FPS</div>
            </div>
            <div className="webcam-stat">
              <div className="stat-number">{liveStats.total}</div>
              <div className="stat-label">Detecciones</div>
            </div>
            <div className="webcam-stat">
              <div className="stat-number" style={{ color: 'var(--success)' }}>
                {liveStats.helmet}
              </div>
              <div className="stat-label">Helmet</div>
            </div>
            <div className="webcam-stat">
              <div className="stat-number" style={{ color: 'var(--danger)' }}>
                {liveStats.nohelmet}
              </div>
              <div className="stat-label">No Helmet</div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
