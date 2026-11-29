import React from 'react';
import { NavLink } from 'react-router-dom';
import { MENU_GROUPS, ROLES, canAccess } from '../config/roles';
import { useAuth } from '../context/AuthContext';

export default function Sidebar({ open, onNavigate }) {
  const { user, rolesMap } = useAuth();
  const role = user?.role;

  return (
    <aside className={`sidebar ${open ? 'open' : ''}`}>
      <nav className="sidebar-nav">
        {MENU_GROUPS.map((group, gi) => {
          const visibleItems = group.items.filter((item) =>
            canAccess(role, item.path, rolesMap),
          );
          if (visibleItems.length === 0) return null;

          return (
            <div className="sidebar-group" key={gi}>
              {group.title && <div className="sidebar-group-title">{group.title}</div>}
              {visibleItems.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.path}
                    to={item.path}
                    end={item.path === '/'}
                    className={({ isActive }) =>
                      `sidebar-link ${isActive ? 'active' : ''}`
                    }
                    onClick={() => onNavigate && onNavigate()}
                  >
                    <Icon size={17} aria-hidden="true" />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
            </div>
          );
        })}
      </nav>

      <div className="sidebar-footer">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span>DK Chấm công v1.0</span>
          <span
            className="badge"
            style={{
              fontSize: '0.7rem',
              padding: '2px 6px',
              background: role === 'admin' ? '#fef3c7' : '#ecfdf5',
              color: role === 'admin' ? '#b45309' : '#047857',
              fontWeight: 600,
            }}
          >
            {rolesMap?.[role]?.label || ROLES[role]?.label || role}
          </span>
        </div>
      </div>
    </aside>
  );
}
