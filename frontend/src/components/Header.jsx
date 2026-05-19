import { Link, useLocation } from 'react-router-dom'

export default function Header() {
  const location = useLocation()

  return (
    <header className="header">
      <div className="header-content">
        <Link to="/" className="logo">
          <h1>Helmet Detection System</h1>
        </Link>
        <nav className="nav">
          <Link
            to="/"
            className={location.pathname === '/' ? 'active' : ''}
          >
            Inicio
          </Link>
          <Link
            to="/photo"
            className={location.pathname === '/photo' ? 'active' : ''}
          >
            Foto
          </Link>
          <Link
            to="/webcam"
            className={location.pathname === '/webcam' ? 'active' : ''}
          >
            Camara
          </Link>
        </nav>
      </div>
    </header>
  )
}
