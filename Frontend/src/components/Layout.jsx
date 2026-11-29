
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import VirtualAssistant from './VirtualAssistant';

const NAV = {
  student: [
    { to: '/', label: '🗺️ Mi aventura', end: true },
    { to: '/progreso', label: '🏆 Mis logros' },
    { to: '/descubrimiento', label: '🔎 Zona de descubrimiento' },
    { to: '/biblioteca', label: '📚 Biblioteca de aprendizaje' }
  ],

  teacher: [
    { to: '/docente', label: '🏠 Inicio', end: true },
    { to: '/docente/estudiantes', label: '👩‍🎓 Mis estudiantes' },
    { to: '/docente/informes', label: '📊 Informes' }
  ],

  admin: [
    { to: '/admin', label: '⚙️ Administración', end: true }
  ]
};

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const links = user ? NAV[user.role] || [] : [];

  function onLogout() {
    logout();
    navigate('/login');
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <NavLink to="/" className="brand" aria-label="LUDEX, inicio">
          <img src="/ludex-logo.svg" alt="" />
          <span>LUDEX</span>
        </NavLink>

        <nav className="main-nav" aria-label="Navegación principal">
          {links.map(l => (
            <NavLink
              key={l.to}
              to={l.to}
              end={l.end}
              className={({ isActive }) => 'nav-link' + (isActive ? ' active' : '')}
            >
              {l.label}
            </NavLink>
          ))}
        </nav>

        <span className="topbar-spacer" />

        {user && <span className="who">{user.full_name}</span>}

        {user && (
          <button className="logout" onClick={onLogout}>
            Salir ↗
          </button>
        )}
      </header>

      <Outlet />
      <VirtualAssistant />
    </div>
  );
}

