import React from 'react';
import { NavLink } from 'react-router-dom';
import './Sidebar.css';

const NAV = [
  { to: '/',          icon: '📊', label: 'Dashboard'     },
  { to: '/fluxo',     icon: '🔀', label: 'Fluxo'         },
  { to: '/historico', icon: '💬', label: 'Histórico'     },
  { to: '/settings',  icon: '⚙️', label: 'Configurações' },
];

export default function Sidebar({ status }) {
  const dot =
    status === 'connected'    ? 'dot--green'    :
    status === 'qr'           ? 'dot--yellow'   :
    status === 'reconnecting' ? 'dot--yellow'   :
    'dot--red';

  const label =
    status === 'connected'    ? 'Conectado'     :
    status === 'qr'           ? 'Aguardando QR' :
    status === 'reconnecting' ? 'Reconectando…' :
    'Desconectado';

  return (
    <aside className="sidebar">
      <div className="sidebar__brand">
        <span className="sidebar__logo">🤖</span>
        <div>
          <p className="sidebar__title">Chatbot RH</p>
          <span className={`sidebar__dot ${dot}`}>{label}</span>
        </div>
      </div>

      <nav className="sidebar__nav">
        {NAV.map(({ to, icon, label }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className={({ isActive }) =>
              `sidebar__link${isActive ? ' sidebar__link--active' : ''}`
            }
          >
            <span className="sidebar__icon">{icon}</span>
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>

      <div className="sidebar__footer">
        <p>v1.0.0 — WhatsApp RH</p>
      </div>
    </aside>
  );
}
