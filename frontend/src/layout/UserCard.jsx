import React, { useEffect, useRef, useState } from 'react';
import { LayoutGrid, LogOut, Settings, User } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { canAccess, ROLES } from '../config/roles';
import { useAuth } from '../context/AuthContext';

export default function UserCard() {
  const { user, logout, rolesMap } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const [imageError, setImageError] = useState(false);
  const dropdownRef = useRef(null);
  const navigate = useNavigate();

  const portalUrl = import.meta.env.VITE_PORTAL_URL || 'https://app.dkpharma.io.vn';
  const currentRoleLabel = rolesMap?.[user?.role]?.label || ROLES[user?.role]?.label || user?.role || '';
  const canOpenSettings = canAccess(user?.role, '/cai-dat-he-thong', rolesMap);

  useEffect(() => {
    setImageError(false);
  }, [user?.avatar]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') setIsOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const getInitials = (name = '') => {
    const trimmed = name.trim();
    if (!trimmed) return 'NV';
    const parts = trimmed.split(/\s+/);
    if (parts.length >= 2) {
      return `${parts[0].charAt(0)}${parts[parts.length - 1].charAt(0)}`.toUpperCase();
    }
    return trimmed.substring(0, 2).toUpperCase();
  };

  const subtitleText = [
    user?.title ? user.title : '',
    user?.departmentName && user.departmentName !== 'Chưa phân bổ'
      ? user.departmentName
      : currentRoleLabel,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <div style={{ position: 'relative' }} ref={dropdownRef}>
      <div
        role="button"
        tabIndex={0}
        aria-expanded={isOpen}
        aria-haspopup="menu"
        onClick={() => setIsOpen((v) => !v)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            setIsOpen((v) => !v);
          }
        }}
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          cursor: 'pointer',
          padding: '4px 6px',
          borderRadius: '8px',
          transition: 'background-color 0.15s ease',
          backgroundColor: isOpen ? '#f1f5f9' : 'transparent',
          userSelect: 'none',
        }}
        onMouseEnter={(e) => {
          if (!isOpen) e.currentTarget.style.backgroundColor = '#f1f5f9';
        }}
        onMouseLeave={(e) => {
          if (!isOpen) e.currentTarget.style.backgroundColor = 'transparent';
        }}
      >
        <div
          className="user-chip-text"
          style={{
            display: 'flex',
            flexDirection: 'column',
            textAlign: 'right',
            lineHeight: 1.25,
          }}
        >
          <span style={{ fontWeight: 700, fontSize: '13.5px', color: '#0f172a' }}>
            {user?.employeeName || 'Đang tải...'}
          </span>
          <span style={{ fontSize: '11.5px', color: '#64748b' }}>
            {subtitleText}
          </span>
        </div>

        <div
          style={{
            position: 'relative',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: '36px',
            height: '36px',
            borderRadius: '50%',
            overflow: 'hidden',
            flexShrink: 0,
            backgroundColor: '#b91c1c',
            color: '#ffffff',
            fontWeight: 700,
            fontSize: '13px',
            border: '2px solid #e2e8f0',
          }}
          aria-hidden="true"
        >
          {user?.avatar && !imageError ? (
            <img
              src={user.avatar}
              alt={user?.employeeName || 'Avatar'}
              style={{ width: '100%', height: '100%', objectFit: 'cover' }}
              onError={() => setImageError(true)}
            />
          ) : (
            <span>{getInitials(user?.employeeName)}</span>
          )}
        </div>
      </div>

      {isOpen && (
        <div
          className="card"
          role="menu"
          style={{
            position: 'absolute',
            right: 0,
            top: '46px',
            minWidth: '215px',
            zIndex: 1000,
            boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.1), 0 8px 10px -6px rgba(0, 0, 0, 0.05)',
            padding: '6px 0',
            border: '1px solid #e2e8f0',
            borderRadius: '8px',
            backgroundColor: '#ffffff',
          }}
        >
          <div
            style={{
              padding: '8px 16px 10px',
              borderBottom: '1px solid #f1f5f9',
              marginBottom: '4px',
              fontSize: '12px',
              color: '#64748b',
              display: 'flex',
              flexDirection: 'column',
              gap: '2px',
            }}
          >
            <strong style={{ color: '#0f172a', fontSize: '13px' }}>{user?.employeeName}</strong>
            <span>Mã NV: {user?.employeeCode}</span>
            <span style={{ color: '#059669', fontWeight: 600 }}>Vai trò: {currentRoleLabel}</span>
          </div>

          {canOpenSettings && (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setIsOpen(false);
                navigate('/cai-dat-he-thong');
              }}
              className="user-card-menu-item"
            >
              <Settings size={16} color="#64748b" aria-hidden="true" />
              <span>Cài đặt</span>
            </button>
          )}

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setIsOpen(false);
              window.location.href = `${portalUrl.replace(/\/$/, '')}/profile`;
            }}
            className="user-card-menu-item"
          >
            <User size={16} color="#64748b" aria-hidden="true" />
            <span>Hồ sơ cá nhân</span>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setIsOpen(false);
              window.location.href = portalUrl;
            }}
            className="user-card-menu-item"
          >
            <LayoutGrid size={16} color="#64748b" aria-hidden="true" />
            <span>Tất cả ứng dụng</span>
          </button>

          <div style={{ height: '1px', backgroundColor: '#e2e8f0', margin: '4px 0' }} />

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setIsOpen(false);
              logout();
            }}
            className="user-card-menu-item danger"
          >
            <LogOut size={16} color="#dc2626" aria-hidden="true" />
            <span>Đăng xuất</span>
          </button>
        </div>
      )}
    </div>
  );
}
