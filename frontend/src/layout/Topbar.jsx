import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, LogOut, Menu, Search } from 'lucide-react';
import BrandLogo from '../components/BrandLogo';
import { MENU_GROUPS, ROLES, canAccess } from '../config/roles';
import { useAuth } from '../context/AuthContext';

function initials(name = '') {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 0) return '?';
  const last = parts[parts.length - 1] || '';
  const first = parts.length > 1 ? parts[0] : '';
  return `${first.charAt(0)}${last.charAt(0)}`.toUpperCase();
}

export default function Topbar({ onToggleSidebar }) {
  const { user, logout, rolesMap } = useAuth();
  const navigate = useNavigate();
  const currentRoleLabel = rolesMap?.[user?.role]?.label || ROLES[user?.role]?.label || user?.role;

  const [menuOpen, setMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);

  const userMenuRef = useRef(null);
  const searchWrapRef = useRef(null);
  const searchInputRef = useRef(null);
  const notifRef = useRef(null);

  const searchableItems = useMemo(() => {
    const items = [];
    for (const group of MENU_GROUPS) {
      for (const item of group.items) {
        if (canAccess(user?.role, item.path, rolesMap)) {
          items.push({ ...item, groupTitle: group.title });
        }
      }
    }
    return items;
  }, [user?.role, rolesMap]);

  const filteredPages = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return searchableItems.slice(0, 6);
    return searchableItems.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        (item.groupTitle || '').toLowerCase().includes(q),
    );
  }, [searchableItems, searchQuery]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target)) setMenuOpen(false);
      if (searchWrapRef.current && !searchWrapRef.current.contains(e.target)) setSearchFocused(false);
      if (notifRef.current && !notifRef.current.contains(e.target)) setNotifOpen(false);
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setMenuOpen(false);
        setSearchFocused(false);
        setNotifOpen(false);
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
        setSearchFocused(true);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const handleNavigatePage = (path) => {
    navigate(path);
    setSearchQuery('');
    setSearchFocused(false);
  };

  return (
    <header className="topbar">
      <div className="topbar-left">
        <button type="button" className="icon-btn" onClick={onToggleSidebar} aria-label="Mở menu điều hướng">
          <Menu size={20} />
        </button>
        <BrandLogo />
        <span className="topbar-title">CHẤM CÔNG NỘI BỘ</span>
      </div>

      <div className="topbar-right">
        <div className="topbar-search-wrap" ref={searchWrapRef}>
          <div className="topbar-search">
            <Search size={15} aria-hidden="true" />
            <input
              ref={searchInputRef}
              type="text"
              placeholder="Tìm trang (Ctrl+K)..."
              aria-label="Tìm kiếm nhanh chức năng"
              value={searchQuery}
              onFocus={() => setSearchFocused(true)}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setSearchFocused(true);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && filteredPages.length > 0) {
                  handleNavigatePage(filteredPages[0].path);
                }
              }}
            />
          </div>

          {searchFocused && (
            <div className="topbar-search-dropdown" role="listbox" aria-label="Kết quả tìm kiếm trang">
              {filteredPages.length === 0 ? (
                <div className="panel-empty" style={{ padding: '12px' }}>
                  Không tìm thấy chức năng phù hợp
                </div>
              ) : (
                filteredPages.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.path}
                      type="button"
                      className="topbar-search-item"
                      onClick={() => handleNavigatePage(item.path)}
                    >
                      <Icon size={15} aria-hidden="true" />
                      <span>{item.label}</span>
                      {item.groupTitle && <span className="topbar-search-group">{item.groupTitle}</span>}
                    </button>
                  );
                })
              )}
            </div>
          )}
        </div>

        <div className="topbar-notif-wrap" ref={notifRef}>
          <button
            type="button"
            className="icon-btn"
            aria-label="Thông báo hệ thống"
            aria-expanded={notifOpen}
            aria-haspopup="true"
            onClick={() => setNotifOpen((v) => !v)}
          >
            <Bell size={18} />
          </button>

          {notifOpen && (
            <div className="topbar-notif-popover" role="region" aria-label="Thông báo hệ thống">
              <div className="topbar-notif-header">
                <span>Thông báo hệ thống</span>
                <span className="badge badge-info">{currentRoleLabel}</span>
              </div>
              <div className="notice-list">
                <div className="notice info">
                  <strong>Phím tắt điều hướng</strong>
                  Nhấn <code>Ctrl + K</code> để tìm và chuyển nhanh tới bất kỳ chức năng nào.
                </div>
              </div>
            </div>
          )}
        </div>

        <div
          className="user-chip"
          ref={userMenuRef}
          role="button"
          tabIndex={0}
          aria-expanded={menuOpen}
          aria-haspopup="menu"
          onClick={() => setMenuOpen((v) => !v)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setMenuOpen((v) => !v);
            }
          }}
        >
          <div className="user-chip-text">
            <div className="user-chip-name">{user?.employeeName}</div>
            <div className="user-chip-role">{currentRoleLabel}</div>
          </div>
          <div className="avatar" aria-hidden="true">{initials(user?.employeeName)}</div>

          {menuOpen && (
            <div className="user-menu" role="menu" onClick={(e) => e.stopPropagation()}>
              <div className="user-menu-info">
                <strong>{user?.employeeName}</strong>
                <span>Mã NV: {user?.employeeCode}</span>
                <span>{user?.departmentName}</span>
                <span style={{ color: 'var(--success-dark)', fontWeight: 600 }}>
                  Vai trò: {currentRoleLabel}
                </span>
              </div>

              <button type="button" role="menuitem" className="user-menu-item" onClick={logout}>
                <LogOut size={15} aria-hidden="true" /> Đăng xuất
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
