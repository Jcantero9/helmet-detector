import { BrowserRouter, Routes, Route, Link } from 'react-router-dom'
import PhotoUpload from './components/PhotoUpload'
import WebcamFeed from './components/WebcamFeed'

function App() {
  return (
    <BrowserRouter>
      <div className="app">
        <header className="header">
          <div className="header-content">
            <Link to="/" className="logo">
              <h1>Helmet Detection System</h1>
            </Link>
            <nav className="nav">
              <Link to="/">Inicio</Link>
              <Link to="/photo">Foto</Link>
              <Link to="/webcam">Camara</Link>
            </nav>
          </div>
        </header>

        <main className="main">
          <Routes>
            <Route path="/" element={<HomeView />} />
            <Route path="/photo" element={<PhotoUpload />} />
            <Route path="/webcam" element={<WebcamFeed />} />
          </Routes>
        </main>

        <footer className="footer">
          <p>Helmet Detection System &mdash; YOLOv8 Small &mdash; 2026</p>
        </footer>
      </div>
    </BrowserRouter>
  )
}

function HomeView() {
  return (
    <div className="home">
      <div className="hero">
        <h2>Deteccion de cascos en tiempo real</h2>
        <p>
          Sistema de vision computacional basado en YOLOv8 para detectar
          el uso de cascos de seguridad en zonas de construccion.
        </p>
      </div>

      <div className="cards">
        <Link to="/photo" className="card">
          <h3>Subir foto</h3>
          <p>Carga una imagen JPG o PNG para obtener detecciones con bounding boxes, clases y niveles de confianza.</p>
          <span className="card-action">Subir imagen</span>
        </Link>

        <Link to="/webcam" className="card">
          <h3>Camara en vivo</h3>
          <p>Usa tu webcam para deteccion en tiempo real con overlay de bounding boxes frame a frame.</p>
          <span className="card-action">Iniciar camara</span>
        </Link>
      </div>

      <div className="info-section">
        <div className="info-card">
          <h4>Clases detectadas</h4>
          <div className="class-list">
            <span className="badge badge-green">helmet</span>
            <span className="badge badge-red">no-helmet</span>
          </div>
        </div>
        <div className="info-card">
          <h4>Modelo</h4>
          <p>YOLOv8 Small &mdash; entrenado con Hard Hat Workers Dataset (Kaggle) &mdash; F1: 0.90</p>
          <p className="detail">100 epochs | mAP50: 86.9% | mAP50-95: 40.2%</p>
        </div>
      </div>
    </div>
  )
}

export default App
