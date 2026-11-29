import React, { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import Sidebar from './Sidebar';
import TopBar from './TopBar';
import { api } from '../../services/api';

export interface AppLayoutProps {
  children: React.ReactNode;
}

export const AppLayout: React.FC<AppLayoutProps> = ({ children }) => {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const location = useLocation();

  useEffect(() => {
    const checkViewport = () => {
      const mobile = window.innerWidth < 1024;
      setIsMobile(mobile);
      if (mobile) {
        setSidebarCollapsed(true);
      }
    };
    checkViewport();
    window.addEventListener('resize', checkViewport);
    return () => window.removeEventListener('resize', checkViewport);
  }, []);

  // Close mobile sidebar on route change & pull latest cross-device data from server
  useEffect(() => {
    if (isMobile) {
      setMobileSidebarOpen(false);
    }
    api.refreshAllFromServer();
  }, [location.pathname, isMobile]);

  // Live Cross-Device Sync (Mobile <-> Laptop): poll every 30s when tab is active & on focus
  useEffect(() => {
    const syncOnFocus = () => {
      if (document.visibilityState === 'visible') {
        api.refreshAllFromServer();
      }
    };
    const interval = setInterval(syncOnFocus, 30000);
    window.addEventListener('focus', syncOnFocus);
    document.addEventListener('visibilitychange', syncOnFocus);
    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', syncOnFocus);
      document.removeEventListener('visibilitychange', syncOnFocus);
    };
  }, []);

  const toggleSidebar = () => {
    if (isMobile) {
      setMobileSidebarOpen(!mobileSidebarOpen);
    } else {
      setSidebarCollapsed(!sidebarCollapsed);
    }
  };

  const sidebarWidth = sidebarCollapsed ? 64 : 240;

  return (
    <div style={{ display: 'flex', minHeight: '100vh', backgroundColor: '#F4F6F8' }}>
      {/* Mobile Backdrop */}
      {isMobile && mobileSidebarOpen && (
        <div
          onClick={() => setMobileSidebarOpen(false)}
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(9, 30, 66, 0.54)',
            zIndex: 90,
            transition: 'opacity 200ms ease',
            backdropFilter: 'blur(2px)',
            WebkitBackdropFilter: 'blur(2px)',
          }}
          aria-label="Close navigation backdrop"
        />
      )}

      {/* Sidebar navigation */}
      <Sidebar
        collapsed={isMobile ? false : sidebarCollapsed}
        onToggle={toggleSidebar}
        onClose={() => setMobileSidebarOpen(false)}
        currentPath={location.pathname}
        isMobile={isMobile}
        mobileOpen={mobileSidebarOpen}
      />

      {/* Main Content Area */}
      <div
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          marginLeft: isMobile ? 0 : `${sidebarWidth}px`,
          transition: 'margin-left 200ms ease',
          minWidth: 0,
          width: '100%',
        }}
      >
        <TopBar
          onMenuClick={toggleSidebar}
          sidebarCollapsed={sidebarCollapsed}
          isMobile={isMobile}
        />

        <main
          style={{
            flex: 1,
            padding: isMobile ? '16px 12px' : '24px 28px',
            maxWidth: '1600px',
            width: '100%',
            boxSizing: 'border-box',
          }}
        >
          {children}
        </main>

        {/* Footer */}
        <footer
          style={{
            padding: '16px 20px',
            paddingBottom: 'calc(16px + env(safe-area-inset-bottom, 0px))',
            borderTop: '1px solid #E2E8F0',
            backgroundColor: '#FFFFFF',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: '13px',
            color: '#64748B',
          }}
        >
          <div>GeoMak © {new Date().getFullYear()}</div>
        </footer>
      </div>
    </div>
  );
};

export default AppLayout;
