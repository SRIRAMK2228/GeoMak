import React, { createContext, useContext, useState, useEffect } from 'react';
import { AuthUser } from '../types';
import { loadFromStorage, saveToStorage } from '../utils/storage';
import {
  api,
  getStoredAuthToken,
  setStoredAuthToken,
  clearStoredAuthSession,
} from '../services/api';

interface AuthContextType {
  user: AuthUser | null;
  isAuthenticated: boolean;
  login: (username: string, password: string) => Promise<{ success: boolean; error?: string }>;
  logout: () => void;
  updateUser: (updatedUser: Partial<AuthUser>) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const MASTER_ADMIN_USERNAME = 'admin';

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(() => {
    // Purge any legacy client-side password hash left in localStorage
    try {
      localStorage.removeItem('prodesk_admin_password');
    } catch {}

    const token = getStoredAuthToken();
    const storedUser = loadFromStorage<AuthUser | null>('prodesk_auth_user', null);
    if (!token || !storedUser) {
      return null;
    }
    return storedUser;
  });

  // Verify token validity against backend server on boot and listen for 401 session expiry
  useEffect(() => {
    const handleExpired = () => {
      setUser(null);
      clearStoredAuthSession(false);
    };
    window.addEventListener('prodesk_auth_expired', handleExpired);

    const token = getStoredAuthToken();
    if (token) {
      api.getCurrentUser().then((res) => {
        if (res.ok && res.data?.user) {
          const savedProfile = loadFromStorage<{ username?: string; name?: string; email?: string } | null>(
            'prodesk_admin_profile',
            null
          );
          const mergedUser = {
            ...res.data.user,
            ...(savedProfile?.name ? { name: savedProfile.name } : {}),
            ...(savedProfile?.username ? { username: savedProfile.username } : {}),
            ...(savedProfile?.email ? { email: savedProfile.email } : {}),
          };
          setUser(mergedUser);
          saveToStorage('prodesk_auth_user', mergedUser);
        } else if (res.status === 401 || res.status === 403) {
          setUser(null);
          clearStoredAuthSession(false);
        }
      });
    }

    return () => {
      window.removeEventListener('prodesk_auth_expired', handleExpired);
    };
  }, []);

  const login = async (
    usernameInput: string,
    passwordInput: string
  ): Promise<{ success: boolean; error?: string }> => {
    const username = usernameInput.trim();
    const password = passwordInput.trim();

    if (!username || !password) {
      return { success: false, error: 'Please enter both username and password.' };
    }

    // Disallow capital letters in username at login time
    if (/[A-Z]/.test(username)) {
      return {
        success: false,
        error: 'Username must contain lowercase letters only! Capital letters are not allowed.',
      };
    }

    const savedProfile = loadFromStorage<{ username?: string; name?: string; email?: string } | null>(
      'prodesk_admin_profile',
      null
    );
    const customUsername = savedProfile?.username?.toLowerCase();
    const customEmail = savedProfile?.email?.toLowerCase();
    const currentUserUsername = user?.username?.toLowerCase();
    const currentUserEmail = user?.email?.toLowerCase();

    const isMasterAdmin =
      username === MASTER_ADMIN_USERNAME ||
      (customUsername && username === customUsername) ||
      (customEmail && username === customEmail) ||
      (currentUserUsername && username === currentUserUsername) ||
      (currentUserEmail && username === currentUserEmail) ||
      username === 'admin@geomak.ae' ||
      username === 'admin@prodesk.ae';

    if (!isMasterAdmin) {
      return {
        success: false,
        error: 'Invalid administrator username. Only Administrator (admin) access is authorized.',
      };
    }

    // Authenticate authoritatively via backend API (PBKDF2-HMAC-SHA256 + JWT + Brute-force rate limit)
    const loginRes = await api.login(username, password);
    if (loginRes.ok && loginRes.data?.accessToken) {
      setStoredAuthToken(loginRes.data.accessToken, loginRes.data.expiresAt);
      const adminUser: AuthUser = loginRes.data.user || {
        id: 'admin-master',
        username: savedProfile?.username || 'admin',
        name: savedProfile?.name || 'Admin User',
        email: savedProfile?.email || 'admin@geomak.ae',
        role: 'System Administrator',
        status: 'Active',
      };
      setUser(adminUser);
      saveToStorage('prodesk_auth_user', adminUser);
      return { success: true };
    }

    if (!loginRes.offline) {
      return {
        success: false,
        error: loginRes.error || 'Invalid administrator credentials. Please verify your password.',
      };
    }

    return {
      success: false,
      error: 'Authentication server is currently unreachable. Please ensure the backend server is running.',
    };
  };

  const logout = () => {
    api.logout().catch(() => {});
    setUser(null);
    clearStoredAuthSession(true);
  };

  const updateUser = (updatedData: Partial<AuthUser>) => {
    if (!user) return;
    const updated = { ...user, ...updatedData };
    setUser(updated);
    saveToStorage('prodesk_auth_user', updated);
    const profileData = {
      name: updated.name,
      username: updated.username,
      email: updated.email,
    };
    saveToStorage('prodesk_admin_profile', profileData);
    api.updateSettings({ admin_profile: profileData }).catch(() => {});
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: !!user && !!getStoredAuthToken(),
        login,
        logout,
        updateUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
