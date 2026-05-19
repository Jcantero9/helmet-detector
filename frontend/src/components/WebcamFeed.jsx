import { useState, useRef, useCallback, useEffect } from 'react'
import { WS_BASE } from '../services/api'

const isCloud = !WS_BASE.includes('localhost')

export default function WebcamFeed() {
  const videoRef   = useRef(null)
  const imgRef     = useRef(null)
  const streamRef  = useRef(null)
  const wsRef      = useRef(null)
  const runningRef = useRef(false)
  const animRef    = useRef(null)
  const pendingRef = useRef(0)
  const prevUrlRef = useRef(null)

  const [isRunning, setIsRunning]       = useState(false)
  const [error, setError]               = useState(null)
  const [liveStats, setLiveStats]       = useState({ total: 0, helmet: 0, nohelmet: 0, fps: 0 })
  const [unsafeDetected, setUnsafeDetected] = useState(false)
  const frameCountRef = useRef(0)
  const fpsTimerRef   = useRef(0)

  // Decodifica el payload binario: [4B json_len][json][jpeg]
  const handleMessage = useCallback((e) => {
    pendingRef.current = Math.max(0, pendingRef.current - 1)

    try {
      if (!(e.data instanceof ArrayBuffer)) return

      const buf     = e.data
      const view    = new DataView(buf)
      const jsonLen = view.getUint32(0, false)

      if (jsonLen > buf.byteLength - 4) return  // payload corrupto

      const jsonBytes = new Uint8Array(buf, 4, jsonLen)
      const jpegBytes = new Uint8Array(buf, 4 + jsonLen)

      // Actualizar stats y alarma
      try {
        const stats  = JSON.parse(new TextDecoder().decode(jsonBytes))
        const counts = stats.class_counts || {}
        setUnsafeDetected((counts['no_helmet'] || 0) > 0)
        frameCountRef.current++
        const now = Date.now()
        if (now - fpsTimerRef.current >= 1000) {
          setLiveStats({
            total:    stats.total || 0,
            helmet:   counts['helmet']    || 0,
            nohelmet: counts['no_helmet'] || 0,
            fps:      frameCountRef.current,
          })
          frameCountRef.current = 0
          fpsTimerRef.current   = now
        }
      } catch { /* ignorar JSON malformado */ }

      // Mostrar JPEG anotado
      if (jpegBytes.byteLength > 0) {
        const blob   = new Blob([jpegBytes], { type: 'image/jpeg' })
        const newUrl = URL.createObjectURL(blob)
        if (imgRef.current) imgRef.current.src = newUrl
        if (prevUrlRef.current) URL.revokeObjectURL(prevUrlRef.current)
        prevUrlRef.current = newUrl
      }
    } catch { /* ignorar errores de parseo */ }

    if (runningRef.current) {
      animRef.current = requestAnimationFrame(sendFrame)
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const sendFrame = useCallback(() => {
    if (!runningRef.current) return
    const video = videoRef.current
    const ws    = wsRef.current
    if (!video || !ws || ws.readyState !== WebSocket.OPEN || pendingRef.current >= 2) {
      animRef.current = requestAnimationFrame(sendFrame)
      return
    }

    if (!video.videoWidth || !video.videoHeight) {
      animRef.current = requestAnimationFrame(sendFrame)
      return
    }

    const tmp = document.createElement('canvas')
    tmp.width  = video.videoWidth
    tmp.height = video.videoHeight
    tmp.getContext('2d').drawImage(video, 0, 0)

    pendingRef.current++
    tmp.toBlob((blob) => {
      if (blob && wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(blob)
      } else {
        pendingRef.current--
      }
    }, 'image/jpeg', 0.55)
  }, [])

  const connectWebSocket = useCallback(() => {
    const ws = new WebSocket(`${WS_BASE}/ws/detect`)
    ws.binaryType = 'arraybuffer'
    wsRef.current = ws

    ws.onopen    = () => { animRef.current = requestAnimationFrame(sendFrame) }
    ws.onmessage = handleMessage
    ws.onerror   = () => { pendingRef.current = 0 }
    ws.onclose   = () => { pendingRef.current = 0 }
  }, [sendFrame, handleMessage])

  const startCamera = useCallback(async () => {
    setError(null)
    setUnsafeDetected(false)
    try {
      const videoWidth  = isCloud ? 224 : 320
      const videoHeight = isCloud ? 168 : 240
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: videoWidth }, height: { ideal: videoHeight }, facingMode: 'user' },
        audio: false,
      })
      if (videoRef.current) {
        videoRef.current.srcObject = stream
        streamRef.current = stream
        runningRef.current = true
        setIsRunning(true)
        fpsTimerRef.current = Date.now()
        videoRef.current.onloadedmetadata = () => {
          videoRef.current.play()
          connectWebSocket()
        }
      }
    } catch (err) {
      setError(`No se pudo acceder a la camara: ${err.message}`)
    }
  }, [connectWebSocket])

  const stopCamera = useCallback(() => {
    runningRef.current = false
    pendingRef.current = 0
    if (animRef.current)   cancelAnimationFrame(animRef.current)
    if (wsRef.current)     wsRef.current.close()
    if (streamRef.current) streamRef.current.getTracks().forEach((t) => t.stop())
    if (videoRef.current)  videoRef.current.srcObject = null
    if (imgRef.current)    imgRef.current.src = ''
    if (prevUrlRef.current) { URL.revokeObjectURL(prevUrlRef.current); prevUrlRef.current = null }
    setIsRunning(false)
    setUnsafeDetected(false)
    setLiveStats({ total: 0, helmet: 0, nohelmet: 0, fps: 0 })
  }, [])

  useEffect(() => {
    return () => {
      runningRef.current = false
      if (animRef.current)   cancelAnimationFrame(animRef.current)
      if (wsRef.current)     wsRef.current.close()
      if (streamRef.current) streamRef.current.getTracks().forEach((t) => t.stop())
      if (prevUrlRef.current) URL.revokeObjectURL(prevUrlRef.current)
    }
  }, [])

  return (
    <div>
      <h2 className="page-title">Deteccion en vivo</h2>

      {error && <div className="webcam-error">{error}</div>}

      <div className="webcam-container">
        <div className="webcam-wrapper">
          {/* Video oculto: solo fuente para capturar frames */}
          <video ref={videoRef} autoPlay playsInline muted style={{ display: 'none' }} />

          {/* Imagen anotada que devuelve el servidor */}
          <img
            ref={imgRef}
            alt="deteccion en vivo"
            style={{ display: isRunning ? 'block' : 'none', width: '100%' }}
          />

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
            <button className="btn btn-primary" onClick={startCamera}>Iniciar camara</button>
          ) : (
            <button className="btn btn-danger" onClick={stopCamera}>Detener</button>
          )}
        </div>

        {isRunning && (
          <div className="webcam-stats">
            <div className="webcam-stat">
              <div className="stat-number" style={{ color: 'var(--accent)' }}>{liveStats.fps}</div>
              <div className="stat-label">FPS</div>
            </div>
            <div className="webcam-stat">
              <div className="stat-number">{liveStats.total}</div>
              <div className="stat-label">Detecciones</div>
            </div>
            <div className="webcam-stat">
              <div className="stat-number" style={{ color: 'var(--success)' }}>{liveStats.helmet}</div>
              <div className="stat-label">Helmet</div>
            </div>
            <div className="webcam-stat">
              <div className="stat-number" style={{ color: 'var(--danger)' }}>{liveStats.nohelmet}</div>
              <div className="stat-label">No Helmet</div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
