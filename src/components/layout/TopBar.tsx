import React, { useState, useRef, useEffect } from 'react';
import {
  Menu,
  ChevronDown,
  User,
  Settings,
  LogOut,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

export interface TopBarProps {
  onMenuClick?: () => void;
  sidebarCollapsed?: boolean;
  isMobile?: boolean;
}

export const TopBar: React.FC<TopBarProps> = ({ onMenuClick, sidebarCollapsed, isMobile = false }) => {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const isAdmin = user?.username?.toLowerCase() === 'admin' || user?.role?.toLowerCase().includes('admin');

  const [showUserMenu, setShowUserMenu] = useState(false);

  const userRef = useRef<HTMLDivElement>(null);

  const userDisplayName = user?.name || 'Admin User';
  const userDisplayEmail = user?.email || 'admin@geomak.ae';
  const userDisplayRole = user?.role || 'System Administrator';
  const userInitials =
    userDisplayName
      .split(' ')
      .map((n) => n[0])
      .join('')
      .substring(0, 2)
      .toUpperCase() || 'AU';

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (userRef.current && !userRef.current.contains(event.target as Node)) {
        setShowUserMenu(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <header
      style={{
        height: '52px',
        backgroundColor: '#FFFFFF',
        borderBottom: '1px solid #E2E8F0',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: isMobile ? '0 12px' : '0 20px',
        position: 'sticky',
        top: 0,
        zIndex: 40,
        boxShadow: '0 1px 2px rgba(0, 0, 0, 0.02)',
      }}
    >
      {/* Left section: mobile hamburger */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
        {isMobile && (
          <button
            onClick={onMenuClick}
            aria-label="Toggle navigation menu"
            title="Open menu"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: '36px',
              height: '36px',
              borderRadius: '6px',
              backgroundColor: '#F1F5F9',
              border: '1px solid #E2E8F0',
              color: '#172B4D',
              cursor: 'pointer',
              flexShrink: 0,
              padding: 0,
            }}
          >
            <Menu size={20} />
          </button>
        )}
      </div>

      {/* Right section: System notifications + User Profile */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
        {/* Organization Badge */}
        <div
          style={{
            display: 'none',
            alignItems: 'center',
            gap: '6px',
            padding: '4px 10px',
            backgroundColor: 'transparent',
            borderRadius: '6px',
            fontSize: '12px',
            fontWeight: 500,
            color: '#172B4D',
          }}
          className="org-badge"
        >
          <img
            src="/logo.png"
            alt="GeoMak"
            style={{ width: '15px', height: '15px', objectFit: 'contain' }}
          />
          GeoMak
        </div>

        {/* User Profile Menu */}
        <div style={{ position: 'relative' }} ref={userRef}>
          <button
            onClick={() => {
              setShowUserMenu(!showUserMenu);
            }}
            style={{
              background: 'transparent',
              border: 'none',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              padding: '4px 6px',
              borderRadius: '6px',
              transition: 'background-color 120ms ease',
            }}
            onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = '#F1F5F9')}
            onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'transparent')}
          >
            <div
              style={{
                width: '32px',
                height: '32px',
                borderRadius: '50%',
                backgroundColor: '#2563EB',
                color: '#FFFFFF',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '12px',
                fontWeight: 600,
              }}
            >
              {userInitials}
            </div>
            <div
              style={{
                textAlign: 'left',
                display: 'flex',
                flexDirection: 'column',
              }}
              className="topbar-user-meta user-meta"
            >
              <span style={{ fontSize: '13px', fontWeight: 600, color: '#172B4D', lineHeight: 1.2 }}>
                {userDisplayName}
              </span>
              {isAdmin && (
                <span style={{ fontSize: '11px', color: '#64748B', lineHeight: 1.1 }}>
                  Admin
                </span>
              )}
            </div>
            <ChevronDown size={14} style={{ color: '#64748B' }} />
          </button>

          {/* User Dropdown */}
          {showUserMenu && (
            <div
              style={{
                position: 'absolute',
                right: 0,
                top: '44px',
                width: '220px',
                backgroundColor: '#FFFFFF',
                borderRadius: '8px',
                border: '1px solid #E2E8F0',
                boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -2px rgba(0, 0, 0, 0.05)',
                padding: '6px',
                zIndex: 100,
              }}
            >
              <Link
                to="/profile"
                onClick={() => setShowUserMenu(false)}
                style={{
                  display: 'block',
                  padding: '8px 10px',
                  borderBottom: '1px solid #F1F5F9',
                  marginBottom: '4px',
                  textDecoration: 'none',
                  borderRadius: '4px',
                  transition: 'background-color 100ms ease',
                }}
                onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = '#F8FAFC')}
                onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'transparent')}
              >
                <div style={{ fontSize: '13px', fontWeight: 600, color: '#172B4D' }}>{userDisplayName}</div>
                <div style={{ fontSize: '11px', color: '#64748B' }}>{userDisplayEmail}</div>
              </Link>

              {/* Administrator Profile */}
              <Link
                to="/profile"
                onClick={() => setShowUserMenu(false)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  padding: '8px 10px',
                  fontSize: '13px',
                  color: '#172B4D',
                  borderRadius: '4px',
                  textDecoration: 'none',
                  transition: 'background-color 100ms ease',
                }}
                onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = '#F8FAFC')}
                onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'transparent')}
              >
                <User size={15} style={{ color: '#2563EB' }} />
                Administrator Profile
              </Link>

              {/* System Settings */}
              <Link
                to="/settings"
                onClick={() => setShowUserMenu(false)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  padding: '8px 10px',
                  fontSize: '13px',
                  color: '#172B4D',
                  borderRadius: '4px',
                  textDecoration: 'none',
                  transition: 'background-color 100ms ease',
                }}
                onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = '#F8FAFC')}
                onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'transparent')}
              >
                <Settings size={15} style={{ color: '#64748B' }} />
                System Settings
              </Link>

              <div style={{ height: '1px', backgroundColor: '#F1F5F9', margin: '4px 0' }} />

              <button
                onClick={() => {
                  setShowUserMenu(false);
                  try {
                    sessionStorage.setItem('show_signout_toast', 'Sign Out');
                  } catch {}
                  logout();
                  navigate('/login', { replace: true });
                }}
                style={{
                  width: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  padding: '8px 10px',
                  fontSize: '13px',
                  color: '#DC4444',
                  backgroundColor: 'transparent',
                  border: 'none',
                  borderRadius: '4px',
                  cursor: 'pointer',
                  textAlign: 'left',
                  transition: 'background-color 100ms ease',
                }}
                onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = '#FEF2F2')}
                onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'transparent')}
              >
                <LogOut size={15} style={{ color: '#DC4444' }} />
                Sign Out
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};

export default TopBar;
