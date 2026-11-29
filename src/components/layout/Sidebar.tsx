import React from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import {
  LayoutDashboard,
  Users,
  FileText,
  ShieldCheck,
  HeartPulse,
  Building,
  CheckSquare,
  Settings,
  ChevronLeft,
  ChevronRight,
  Briefcase,
  Calculator,
  CalendarDays,
  CreditCard,
  X,
} from 'lucide-react';

export interface SidebarProps {
  collapsed: boolean;
  onToggle: () => void;
  onClose?: () => void;
  currentPath: string;
  isMobile?: boolean;
  mobileOpen?: boolean;
}

interface NavItem {
  label: string;
  path: string;
  icon: React.ReactNode;
  badge?: number;
}

export const Sidebar: React.FC<SidebarProps> = ({
  collapsed,
  onToggle,
  onClose,
  currentPath,
  isMobile = false,
  mobileOpen = false,
}) => {
  const { user } = useAuth();
  const isAdmin = user?.username?.toLowerCase() === 'admin' || user?.role?.toLowerCase().includes('admin');
  const isExpanded = isMobile ? true : !collapsed;
  const navItems: NavItem[] = [
    { label: 'Dashboard', path: '/dashboard', icon: <LayoutDashboard size={18} /> },
    { label: 'Employees', path: '/employees', icon: <Users size={18} /> },
    { label: 'Expiry Calendar', path: '/calendar', icon: <CalendarDays size={18} /> },
    { label: 'Visa Tracking', path: '/visa', icon: <ShieldCheck size={18} /> },
    { label: 'Emirates ID', path: '/emirates-id', icon: <CreditCard size={18} /> },
    { label: 'Labour Cards', path: '/labour-cards', icon: <Briefcase size={18} /> },
    { label: 'Health Insurance', path: '/insurance', icon: <HeartPulse size={18} /> },
    { label: 'Trade Licenses', path: '/licenses', icon: <Building size={18} /> },
    { label: 'Tasks', path: '/tasks', icon: <CheckSquare size={18} /> },
    { label: 'Calculator', path: '/calculator', icon: <Calculator size={18} /> },
    { label: 'System Settings', path: '/settings', icon: <Settings size={18} /> },
  ];

  return (
    <aside
      style={{
        width: isMobile ? '260px' : (collapsed ? '64px' : '240px'),
        backgroundColor: '#172B4D',
        color: '#FFFFFF',
        display: 'flex',
        flexDirection: 'column',
        height: '100dvh',
        position: 'fixed',
        left: 0,
        top: 0,
        bottom: 0,
        zIndex: isMobile ? 100 : 50,
        transform: isMobile ? (mobileOpen ? 'translateX(0)' : 'translateX(-100%)') : 'none',
        transition: isMobile
          ? 'transform 240ms cubic-bezier(0.16, 1, 0.3, 1)'
          : 'width 200ms ease',
        boxShadow: isMobile && mobileOpen ? '6px 0 24px rgba(0, 0, 0, 0.35)' : 'none',
        borderRight: '1px solid rgba(255, 255, 255, 0.08)',
        userSelect: 'none',
        paddingTop: 'env(safe-area-inset-top, 0px)',
        paddingBottom: 'env(safe-area-inset-bottom, 0px)',
      }}
    >
      {/* Brand Header */}
      <div
        style={{
          height: '82px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: !isExpanded ? '0 3px' : '0 14px',
          borderBottom: '1px solid rgba(255, 255, 255, 0.1)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div
            style={{
              width: '58px',
              height: '58px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
              boxSizing: 'border-box',
            }}
          >
            <img
              src="/logo.png"
              alt="GeoMak Logo"
              style={{
                width: '100%',
                height: '100%',
                objectFit: 'contain',
              }}
            />
          </div>
          {isExpanded && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
              <span
                style={{
                  fontSize: '18px',
                  fontWeight: 800,
                  letterSpacing: '0.02em',
                  color: '#FFFFFF',
                  lineHeight: 1.15,
                }}
              >
                GeoMak
              </span>
              <span
                style={{
                  fontSize: '11px',
                  fontWeight: 700,
                  color: '#93B4F8',
                  letterSpacing: '0.06em',
                }}
              >
                OFFICE ADMINISTRATION
              </span>
            </div>
          )}
        </div>

        {/* Mobile Close Button */}
        {isMobile && (
          <button
            onClick={onClose}
            aria-label="Close navigation"
            style={{
              background: 'rgba(255, 255, 255, 0.08)',
              border: 'none',
              borderRadius: '6px',
              color: '#FFFFFF',
              width: '32px',
              height: '32px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
            }}
          >
            <X size={18} />
          </button>
        )}
      </div>

      {/* Nav Section Label */}
      {isExpanded && (
        <div
          style={{
            padding: '22px 20px 8px',
            fontSize: '11px',
            fontWeight: 600,
            color: '#8993A4',
            textTransform: 'uppercase',
            letterSpacing: '0.06em',
          }}
        >
          Administration
        </div>
      )}

      {/* Navigation List */}
      <nav style={{ flex: 1, padding: '8px 10px', overflowY: 'auto' }}>
        <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '3px' }}>
          {navItems.map((item) => {
            const isActive = currentPath === item.path || (item.path !== '/dashboard' && currentPath.startsWith(item.path));
            return (
              <li key={item.path}>
                <Link
                  to={item.path}
                  title={!isExpanded ? item.label : undefined}
                  onClick={() => {
                    if (isMobile && onClose) {
                      onClose();
                    }
                  }}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '12px',
                    height: '38px',
                    padding: !isExpanded ? '0 14px' : '0 12px',
                    borderRadius: '6px',
                    fontSize: '13px',
                    fontWeight: isActive ? 600 : 400,
                    color: isActive ? '#FFFFFF' : '#C1C7D0',
                    backgroundColor: isActive ? 'rgba(37, 99, 235, 0.22)' : 'transparent',
                    borderLeft: isActive ? '3px solid #2563EB' : '3px solid transparent',
                    textDecoration: 'none',
                    transition: 'all 120ms ease',
                    position: 'relative',
                  }}
                  onMouseEnter={(e) => {
                    if (!isActive) {
                      e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.06)';
                      e.currentTarget.style.color = '#FFFFFF';
                    }
                  }}
                  onMouseLeave={(e) => {
                    if (!isActive) {
                      e.currentTarget.style.backgroundColor = 'transparent';
                      e.currentTarget.style.color = '#C1C7D0';
                    }
                  }}
                >
                  <span
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: isActive ? '#93B4F8' : 'inherit',
                      flexShrink: 0,
                    }}
                  >
                    {item.icon}
                  </span>
                  {isExpanded && (
                    <span style={{ flex: 1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {item.label}
                    </span>
                  )}
                  {isExpanded && item.badge && (
                    <span
                      style={{
                        fontSize: '10px',
                        fontWeight: 600,
                        padding: '1px 6px',
                        borderRadius: '10px',
                        backgroundColor: isActive ? '#2563EB' : 'rgba(255, 255, 255, 0.12)',
                        color: '#FFFFFF',
                      }}
                    >
                      {item.badge}
                    </span>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      {/* Footer / Collapse Toggle */}
      <div
        style={{
          padding: '12px',
          borderTop: '1px solid rgba(255, 255, 255, 0.1)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: !isExpanded ? 'center' : 'space-between',
        }}
      >
        {isExpanded && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <div
              style={{
                width: '8px',
                height: '8px',
                borderRadius: '50%',
                backgroundColor: '#16845B',
              }}
            />
            <span style={{ fontSize: '12px', color: '#8993A4' }}>
              <span style={{ fontSize: '14px', color: '#FFFFFF', fontWeight: 700 }}>Fouziya</span> • v1.0.0
            </span>
          </div>
        )}
        {!isMobile && (
          <button
            onClick={onToggle}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            style={{
              background: 'rgba(255, 255, 255, 0.08)',
              border: 'none',
              borderRadius: '6px',
              color: '#C1C7D0',
              width: '28px',
              height: '28px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              transition: 'background 150ms ease',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.16)';
              e.currentTarget.style.color = '#FFFFFF';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.08)';
              e.currentTarget.style.color = '#C1C7D0';
            }}
          >
            {collapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
          </button>
        )}
      </div>
    </aside>
  );
};

export default Sidebar;
