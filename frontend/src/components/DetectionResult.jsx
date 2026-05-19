export default function DetectionResult({ result }) {
  if (!result) return null

  return (
    <div className="stats-panel">
      <h3>Resultados</h3>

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
        <span className="stat-label">no-helmet</span>
        <span className="stat-value danger">
          {result.class_counts['no-helmet'] || 0}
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
    </div>
  )
}
