import { useState, useCallback } from 'react'
import { detectImage } from '../services/api'

export default function PhotoUpload() {
  const [dragging, setDragging] = useState(false)
  const [previewUrl, setPreviewUrl] = useState(null)
  const [resultImage, setResultImage] = useState(null)
  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  const handleFile = useCallback(async (file) => {
    if (!file || !file.type.startsWith('image/')) {
      setError('Selecciona un archivo de imagen valido')
      return
    }

    setError(null)
    setResult(null)
    setResultImage(null)
    setLoading(true)

    const reader = new FileReader()
    reader.onload = (e) => setPreviewUrl(e.target.result)
    reader.readAsDataURL(file)

    try {
      const data = await detectImage(file)
      setResultImage(`data:image/jpeg;base64,${data.image}`)
      setResult(data)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [])

  const handleDrop = useCallback((e) => {
    e.preventDefault()
    setDragging(false)
    const file = e.dataTransfer.files[0]
    if (file) handleFile(file)
  }, [handleFile])

  const handleDragOver = useCallback((e) => {
    e.preventDefault()
    setDragging(true)
  }, [])

  const handleDragLeave = useCallback(() => {
    setDragging(false)
  }, [])

  const handleInputChange = useCallback((e) => {
    const file = e.target.files[0]
    if (file) handleFile(file)
  }, [handleFile])

  const handleReset = () => {
    setPreviewUrl(null)
    setResultImage(null)
    setResult(null)
    setError(null)
    setLoading(false)
  }

  return (
    <div>
      <h2 className="page-title">Deteccion por foto</h2>

      <div className="photo-page">
        <div>
          <div
            className={`upload-zone ${dragging ? 'drag-over' : ''} ${resultImage ? 'has-image' : ''}`}
            onDrop={handleDrop}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onClick={() => !resultImage && document.getElementById('file-input').click()}
          >
            {loading ? (
              <div className="loading-spinner">Procesando imagen</div>
            ) : resultImage ? (
              <img src={resultImage} alt="Resultado" className="result-image" />
            ) : previewUrl ? (
              <img src={previewUrl} alt="Preview" className="preview-image" />
            ) : (
              <>
                <div className="upload-icon">IMG</div>
                <h3>Arrastra una imagen aqui</h3>
                <p>o haz clic para seleccionar (JPG, PNG, WEBP)</p>
                <input
                  id="file-input"
                  type="file"
                  accept="image/*"
                  onChange={handleInputChange}
                />
              </>
            )}
          </div>

          {error && (
            <div className="webcam-error" style={{ marginTop: '1rem' }}>
              {error}
            </div>
          )}

          {(resultImage || previewUrl) && (
            <div style={{ textAlign: 'center', marginTop: '1rem' }}>
              <button className="btn btn-primary" onClick={handleReset}>
                Nueva imagen
              </button>
            </div>
          )}
        </div>

        <div className="stats-panel">
          <h3>Resultados</h3>

          {loading && <div className="loading-spinner">Analizando</div>}

          {!loading && !result && (
            <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>
              Sube una imagen para ver las detecciones aqui.
            </p>
          )}

          {!loading && result && (
            <>
              <div className="stat-item">
                <span className="stat-label">Total detecciones</span>
                <span className="stat-value">{result.total}</span>
              </div>

              <div className="stat-divider" />

              <div className="stat-item">
                <span className="stat-label">helmet</span>
                <span className="stat-value success">
                  {result.class_counts['helmet'] || 0}
                </span>
              </div>

              <div className="stat-item">
                <span className="stat-label">no_helmet</span>
                <span className="stat-value danger">
                  {result.class_counts['no_helmet'] || 0}
                </span>
              </div>

              <div className="stat-divider" />

              <div className="stat-item">
                <span className="stat-label">Tiempo inferencia</span>
                <span className="stat-value">{result.inference_time}s</span>
              </div>

              {result.detections.length > 0 && (
                <>
                  <div className="stat-divider" />
                  <h4 style={{ fontSize: '0.85rem', marginBottom: '0.5rem', fontWeight: 600 }}>Detalle</h4>
                  <div className="detections-list">
                    {result.detections.map((det, i) => (
                      <div key={i} className="detection-item">
                        <span className={`detection-class ${det.class === 'helmet' ? 'stat-value success' : 'stat-value danger'}`}>
                          {det.class}
                        </span>
                        <span className="detection-conf">{(det.confidence * 100).toFixed(1)}%</span>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  )
}
