import React, { createContext, useContext, useState } from 'react';
import { AuthUser } from '../types';
import { loadFromStorage, saveToStorage } from '../utils/storage';
import { verifyPassword, DEFAULT_ADMIN_HASH } from '../utils/security';
import { api } from '../services/api';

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
    return loadFromStorage<AuthUser | null>('prodesk_auth_user', null);
  });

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

    // 1. Check PostgreSQL settings first if backend is reachable so password changes persist across devices
    let currentAdminPassword = loadFromStorage<string>('prodesk_admin_password', DEFAULT_ADMIN_HASH);
    let storedAdminUser = loadFromStorage<Partial<AuthUser>>('prodesk_admin_profile', {});
    try {
      const remoteSettings = await api.getSettings();
      if (remoteSettings?.settings?.admin_password_hash) {
        currentAdminPassword = remoteSettings.settings.admin_password_hash;
        saveToStorage('prodesk_admin_password', currentAdminPassword);
      }
      if (remoteSettings?.settings?.admin_profile) {
        storedAdminUser = remoteSettings.settings.admin_profile;
        saveToStorage('prodesk_admin_profile', storedAdminUser);
      }
    } catch {
      // Fall back to local cache when offline
    }

    const adminCheck = await verifyPassword(password, currentAdminPassword);

    const isMasterAdmin =
      username === MASTER_ADMIN_USERNAME ||
      username === 'admin@geomak.ae' ||
      username === 'admin@prodesk.ae';

    if (!isMasterAdmin) {
      return {
        success: false,
        error: 'Invalid administrator username. Only Administrator (admin) access is authorized.',
      };
    }

    if (adminCheck.valid) {
      // Auto-migrate legacy plain text to Salted Hash if needed
      if (adminCheck.needsMigration && adminCheck.updatedHash) {
        saveToStorage('prodesk_admin_password', adminCheck.updatedHash);
        api.updateSettings({ admin_password_hash: adminCheck.updatedHash }).catch(() => {});
      }

      const adminUser: AuthUser = {
        id: 'admin-master',
        username: 'admin',
        name: storedAdminUser.name || 'Admin User',
        email: storedAdminUser.email || 'admin@geomak.ae',
        role: 'System Administrator',
        status: 'Active',
      };
      setUser(adminUser);
      saveToStorage('prodesk_auth_user', adminUser);
      return { success: true };
    }

    return {
      success: false,
      error: 'Invalid administrator password. Please verify your password.',
    };
  };

  const logout = () => {
    setUser(null);
    localStorage.removeItem('prodesk_auth_user');
  };

  const updateUser = (updatedData: Partial<AuthUser>) => {
    if (!user) return;
    const updated = { ...user, ...updatedData };
    setUser(updated);
    saveToStorage('prodesk_auth_user', updated);
    if (user.username === 'admin') {
      const profileData = {
        name: updated.name,
        email: updated.email,
      };
      saveToStorage('prodesk_admin_profile', profileData);
      api.updateSettings({ admin_profile: profileData }).catch(() => {});
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: !!user,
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
