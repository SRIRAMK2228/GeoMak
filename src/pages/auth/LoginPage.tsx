import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { Lock, User, Eye, EyeOff, ShieldCheck, ArrowRight, AlertCircle, CheckCircle2 } from 'lucide-react';

export const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const { login } = useAuth();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [signOutToast, setSignOutToast] = useState<string | null>(() => {
    try {
      const msg = sessionStorage.getItem('show_signout_toast');
      if (msg) {
        sessionStorage.removeItem('show_signout_toast');
        return msg;
      }
    } catch {}
    return null;
  });

  useEffect(() => {
    if (signOutToast) {
      const timer = setTimeout(() => setSignOutToast(null), 4000);
      return () => clearTimeout(timer);
    }
  }, [signOutToast]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!username.trim() || !password.trim()) {
      setErrorMessage('Please enter both username and password.');
      return;
    }

    // Disallow capital letters in username at login time
    if (/[A-Z]/.test(username.trim())) {
      setErrorMessage('Username must contain small letters only (e.g. "admin"). Capital letters are not allowed.');
      return;
    }

    setIsLoading(true);
    try {
      const result = await login(username, password);
      setIsLoading(false);
      if (result.success) {
        sessionStorage.setItem('show_login_popup', 'true');
        sessionStorage.setItem('show_login_toast', 'Login Success');
        sessionStorage.removeItem('dashboard_popup_shown');
        navigate('/dashboard', { replace: true });
      } else {
        setErrorMessage(result.error || 'Authentication failed. Please verify credentials.');
      }
    } catch (err: any) {
      setIsLoading(false);
      setErrorMessage('An unexpected authentication error occurred. Please try again.');
    }
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#0F172A',
        backgroundImage:
          'radial-gradient(at 0% 0%, rgba(37, 99, 235, 0.15) 0px, transparent 50%), radial-gradient(at 100% 100%, rgba(30, 58, 138, 0.25) 0px, transparent 50%)',
        padding: '24px 16px',
        userSelect: 'none',
      }}
    >
      {signOutToast && (
        <div
          style={{
            position: 'fixed',
            top: '24px',
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 1200,
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            padding: '10px 18px',
            backgroundColor: '#ECFDF5',
            border: '1px solid #10B981',
            borderRadius: '8px',
            color: '#16845B',
            fontSize: '13px',
            fontWeight: 600,
            boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.2), 0 4px 6px -2px rgba(0, 0, 0, 0.1)',
          }}
        >
          <CheckCircle2 size={16} />
          <span>{signOutToast}</span>
        </div>
      )}
      <div
        style={{
          width: '100%',
          maxWidth: '420px',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: '20px',
        }}
      >
        {/* Brand Header */}
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center' }}>
          <div
            style={{
              width: '88px',
              height: '88px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              marginBottom: '12px',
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
          <h1
            style={{
              fontSize: '22px',
              fontWeight: 800,
              color: '#FFFFFF',
              letterSpacing: '-0.01em',
              margin: '0 0 4px 0',
            }}
          >
            GeoMak
          </h1>
          <span
            style={{
              fontSize: '11px',
              fontWeight: 700,
              color: '#93B4F8',
              letterSpacing: '0.08em',
              textTransform: 'uppercase',
            }}
          >
            Office Administration Portal
          </span>
        </div>

        {/* Login Card */}
        <div
          style={{
            width: '100%',
            backgroundColor: '#FFFFFF',
            borderRadius: '12px',
            padding: '28px 24px',
            boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.3), 0 8px 10px -6px rgba(0, 0, 0, 0.3)',
            border: '1px solid rgba(255, 255, 255, 0.1)',
          }}
        >
          <div style={{ marginBottom: '20px', textAlign: 'center' }}>
            <h2 style={{ fontSize: '18px', fontWeight: 700, color: '#172B4D', margin: '0 0 4px 0' }}>
              Administrator Sign In
            </h2>
            <p style={{ fontSize: '12px', color: '#64748B', margin: 0 }}>
              Master Administrator credentials required
            </p>
          </div>

          {/* Error Alert Banner */}
          {errorMessage && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                padding: '10px 12px',
                borderRadius: '6px',
                backgroundColor: '#FEF2F2',
                border: '1px solid #FECACA',
                color: '#DC2626',
                fontSize: '13px',
                marginBottom: '16px',
              }}
            >
              <AlertCircle size={16} style={{ flexShrink: 0 }} />
              <span>{errorMessage}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {/* Username Input */}
            <div>
              <label
                style={{
                  display: 'block',
                  fontSize: '12px',
                  fontWeight: 600,
                  color: '#475569',
                  marginBottom: '6px',
                }}
              >
                Username
              </label>
              <div style={{ position: 'relative' }}>
                <User
                  size={16}
                  style={{
                    position: 'absolute',
                    left: '12px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    color: '#94A3B8',
                  }}
                />
                <input
                  type="text"
                  autoFocus
                  required
                  value={username}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (/[A-Z]/.test(val)) {
                      setErrorMessage('Capital letters are not allowed in username! Please use lowercase letters only.');
                    } else if (errorMessage?.includes('Capital letters') || errorMessage?.includes('small letters')) {
                      setErrorMessage(null);
                    }
                    setUsername(val);
                  }}
                  placeholder="admin"
                  style={{
                    width: '100%',
                    height: '40px',
                    padding: '0 12px 0 36px',
                    fontSize: '13px',
                    color: '#1E293B',
                    backgroundColor: '#F8FAFC',
                    border: `1px solid ${/[A-Z]/.test(username) ? '#DC2626' : '#CBD5E1'}`,
                    borderRadius: '6px',
                    outline: 'none',
                    transition: 'border-color 150ms ease, background-color 150ms ease',
                    boxSizing: 'border-box',
                  }}
                  onFocus={(e) => {
                    e.currentTarget.style.borderColor = /[A-Z]/.test(username) ? '#DC2626' : '#2563EB';
                    e.currentTarget.style.backgroundColor = '#FFFFFF';
                  }}
                  onBlur={(e) => {
                    e.currentTarget.style.borderColor = /[A-Z]/.test(username) ? '#DC2626' : '#CBD5E1';
                    e.currentTarget.style.backgroundColor = '#F8FAFC';
                  }}
                />
              </div>
              {/[A-Z]/.test(username) && (
                <span style={{ fontSize: '11px', color: '#DC2626', fontWeight: 600, marginTop: '4px', display: 'block' }}>
                  ⚠️ Capital letters are not allowed! Use small letters only.
                </span>
              )}
            </div>

            {/* Password Input */}
            <div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '6px' }}>
                <label style={{ fontSize: '12px', fontWeight: 600, color: '#475569' }}>
                  Password
                </label>
              </div>
              <div style={{ position: 'relative' }}>
                <Lock
                  size={16}
                  style={{
                    position: 'absolute',
                    left: '12px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    color: '#94A3B8',
                  }}
                />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••"
                  style={{
                    width: '100%',
                    height: '40px',
                    padding: '0 38px 0 36px',
                    fontSize: '13px',
                    color: '#1E293B',
                    backgroundColor: '#F8FAFC',
                    border: '1px solid #CBD5E1',
                    borderRadius: '6px',
                    outline: 'none',
                    transition: 'border-color 150ms ease, background-color 150ms ease',
                    boxSizing: 'border-box',
                  }}
                  onFocus={(e) => {
                    e.currentTarget.style.borderColor = '#2563EB';
                    e.currentTarget.style.backgroundColor = '#FFFFFF';
                  }}
                  onBlur={(e) => {
                    e.currentTarget.style.borderColor = '#CBD5E1';
                    e.currentTarget.style.backgroundColor = '#F8FAFC';
                  }}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  style={{
                    position: 'absolute',
                    right: '10px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'transparent',
                    border: 'none',
                    color: '#64748B',
                    cursor: 'pointer',
                    padding: '2px',
                    display: 'flex',
                    alignItems: 'center',
                  }}
                  title={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={isLoading}
              style={{
                height: '42px',
                backgroundColor: '#2563EB',
                color: '#FFFFFF',
                border: 'none',
                borderRadius: '6px',
                fontSize: '14px',
                fontWeight: 600,
                cursor: isLoading ? 'not-allowed' : 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                marginTop: '4px',
                transition: 'background-color 150ms ease, transform 100ms ease',
                boxShadow: '0 4px 6px -1px rgba(37, 99, 235, 0.25)',
              }}
              onMouseEnter={(e) => {
                if (!isLoading) e.currentTarget.style.backgroundColor = '#1D4ED8';
              }}
              onMouseLeave={(e) => {
                if (!isLoading) e.currentTarget.style.backgroundColor = '#2563EB';
              }}
            >
              <span>{isLoading ? 'Verifying Credentials...' : 'Sign In'}</span>
              {!isLoading && <ArrowRight size={16} />}
            </button>
          </form>
        </div>

        {/* Footer */}
        <div style={{ textAlign: 'center', fontSize: '11px', color: '#64748B' }}>
          GeoMak © {new Date().getFullYear()} • Office Administration
        </div>
      </div>
    </div>
  );
};

export default LoginPage;
