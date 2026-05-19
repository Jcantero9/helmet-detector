const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:8000'

// WebSocket URL: https → wss, http → ws
export const WS_BASE = API_BASE.replace(/^https/, 'wss').replace(/^http/, 'ws')

/**
 * Send an image file to the backend for detection.
 * @param {File} file - The image file
 * @returns {Promise<{image: string, detections: Array, total: number, class_counts: Object, inference_time: number}>}
 */
export async function detectImage(file) {
  const formData = new FormData()
  formData.append('file', file)

  const response = await fetch(`${API_BASE}/api/detect`, {
    method: 'POST',
    body: formData,
  })

  if (!response.ok) {
    const error = await response.json().catch(() => ({ detail: 'Error desconocido' }))
    throw new Error(error.detail || 'Error en el servidor')
  }

  return response.json()
}

/**
 * Send a base64-encoded frame to the backend for detection.
 * @param {string} base64Image - Base64 data URI
 * @returns {Promise<{detections: Array, total: number, class_counts: Object, inference_time: number}>}
 */
export async function detectFrame(base64Image) {
  const response = await fetch(`${API_BASE}/api/detect/frame`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ image: base64Image }),
  })

  if (!response.ok) {
    const error = await response.json().catch(() => ({ detail: 'Error desconocido' }))
    throw new Error(error.detail || 'Error en el servidor')
  }

  return response.json()
}

/**
 * Check if the backend is reachable.
 * @returns {Promise<{status: string}>}
 */
export async function healthCheck() {
  const response = await fetch(`${API_BASE}/api/health`)
  if (!response.ok) throw new Error('Backend no disponible')
  return response.json()
}
