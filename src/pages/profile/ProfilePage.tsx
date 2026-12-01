import React, { useState, useEffect } from 'react';
import {
  User,
  Mail,
  Shield,
  KeyRound,
  Eye,
  EyeOff,
  Save,
  CheckCircle2,
  AlertCircle,
  Lock,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { Card } from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import StatusBadge from '../../components/ui/StatusBadge';
import { logActivity } from '../../utils/storage';
import { api, setStoredAuthToken } from '../../services/api';

export const ProfilePage: React.FC = () => {
  const { user, updateUser } = useAuth();

  // 1. Name, 2. Username, 3. Email (Editable)
  const [name, setName] = useState(user?.name || '');
  const [username, setUsername] = useState(user?.username || '');
  const [email, setEmail] = useState(user?.email || '');
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  // 4. Password (Editable — Requires Current Password verification)
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // Password visibility toggles
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // Status feedback
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (user) {
      setName(user.name || '');
      setUsername(user.username || '');
      setEmail(user.email || '');
    }
  }, [user]);

  const userInitials =
    (name || user?.name || 'User')
      .split(' ')
      .map((n) => n[0])
      .join('')
      .substring(0, 2)
      .toUpperCase() || 'US';

  const handleUpdateProfile = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setSuccessMessage(null);
    setErrorMessage(null);

    const cleanName = name.trim();
    const cleanUsername = username.trim().toLowerCase();
    const cleanEmail = email.trim();

    if (!cleanName) {
      setErrorMessage('Please enter your Full Name.');
      return;
    }

    if (!cleanUsername) {
      setErrorMessage('Please enter a Login Username.');
      return;
    }

    if (!cleanEmail) {
      setErrorMessage('Please enter your Corporate Email Address.');
      return;
    }

    setIsSavingProfile(true);
    try {
      updateUser({
        name: cleanName,
        username: cleanUsername,
        email: cleanEmail,
      });
      setName(cleanName);
      setUsername(cleanUsername);
      setEmail(cleanEmail);
      setSuccessMessage('Profile information updated successfully!');
      logActivity('Updated', `${cleanName} (Profile Updated)`, 'Security');
    } catch {
      setErrorMessage('Failed to update profile information.');
    } finally {
      setIsSavingProfile(false);
    }

    setTimeout(() => {
      setSuccessMessage(null);
    }, 5000);
  };

  const handleUpdatePassword = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setSuccessMessage(null);
    setErrorMessage(null);

    if (!currentPassword.trim()) {
      setErrorMessage('Please enter your current password to verify your identity.');
      return;
    }

    if (!newPassword.trim()) {
      setErrorMessage('Please enter a new password to update.');
      return;
    }

    if (newPassword.trim().length < 8) {
      setErrorMessage('New password must be at least 8 characters long.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setErrorMessage('New Password and Confirm Password do not match.');
      return;
    }

    const res = await api.changePassword(currentPassword.trim(), newPassword.trim());
    if (!res.ok) {
      setErrorMessage(res.error || 'Failed to update password. Please verify your current password.');
      return;
    }

    if (res.data?.accessToken) {
      setStoredAuthToken(res.data.accessToken, res.data.expiresAt);
    }

    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setSuccessMessage('Password updated successfully!');
    logActivity('Updated', `${name || user?.username} (Password Updated)`, 'Security');

    // Auto-dismiss success after 5 seconds
    setTimeout(() => {
      setSuccessMessage(null);
    }, 5000);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', maxWidth: '850px', margin: '0 auto' }}>
      {/* Page Header */}
      <div>
        <h1 style={{ fontSize: '24px', fontWeight: 700, color: '#172B4D', margin: '0 0 4px 0' }}>
          User Profile & Account Settings
        </h1>
        <p style={{ fontSize: '13px', color: '#64748B', margin: 0 }}>
          View account credentials and update your security login password
        </p>
      </div>

      {/* Notifications */}
      {successMessage && (
        <div
          style={{
            padding: '12px 16px',
            borderRadius: '8px',
            backgroundColor: '#F0FDF4',
            border: '1px solid #BBF7D0',
            color: '#15803D',
            fontSize: '14px',
            fontWeight: 600,
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            boxShadow: '0 1px 2px rgba(0,0,0,0.05)',
          }}
        >
          <CheckCircle2 size={18} style={{ color: '#16A34A', flexShrink: 0 }} />
          <span>{successMessage}</span>
        </div>
      )}

      {errorMessage && (
        <div
          style={{
            padding: '12px 16px',
            borderRadius: '8px',
            backgroundColor: '#FEF2F2',
            border: '1px solid #FECACA',
            color: '#DC2626',
            fontSize: '14px',
            fontWeight: 600,
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            boxShadow: '0 1px 2px rgba(0,0,0,0.05)',
          }}
        >
          <AlertCircle size={18} style={{ color: '#DC2626', flexShrink: 0 }} />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Profile Overview Banner Card */}
      <Card>
        <div style={{ display: 'flex', alignItems: 'center', gap: '18px', flexWrap: 'wrap' }}>
          <div
            style={{
              width: '64px',
              height: '64px',
              borderRadius: '50%',
              backgroundColor: '#2563EB',
              color: '#FFFFFF',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '22px',
              fontWeight: 700,
              boxShadow: '0 4px 10px rgba(37, 99, 235, 0.25)',
              flexShrink: 0,
            }}
          >
            {userInitials}
          </div>

          <div style={{ flex: 1, minWidth: '200px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              <h2 style={{ fontSize: '18px', fontWeight: 700, color: '#172B4D', margin: 0 }}>
                {name || user?.name || 'Administrator'}
              </h2>
              <StatusBadge status="Active" />
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '16px', marginTop: '6px', flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', color: '#64748B' }}>
                <Shield size={14} style={{ color: '#2563EB' }} />
                <span>{user?.role || 'System Administrator'}</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', color: '#64748B' }}>
                <Mail size={14} style={{ color: '#64748B' }} />
                <span>{email || user?.email || 'admin@geomak.ae'}</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', color: '#64748B' }}>
                <span style={{ fontFamily: 'monospace', backgroundColor: '#F1F5F9', padding: '1px 6px', borderRadius: '4px', fontWeight: 600, color: '#2563EB' }}>
                  @{username || user?.username || 'admin'}
                </span>
              </div>
            </div>
          </div>
        </div>
      </Card>

      {/* Account Credentials Card (Editable: Name, Username, Email) */}
      <Card
        title="Personal & Access Information"
        subtitle="Primary account credentials and communication email"
      >
        <form onSubmit={handleUpdateProfile} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div className="responsive-form-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
            {/* 1. Name */}
            <div>
              <Input
                label="Full Name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Full Name"
                required
              />
              <span style={{ fontSize: '11px', color: '#64748B', marginTop: '-8px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                Administrator profile display name
              </span>
            </div>

            {/* 2. Username */}
            <div>
              <Input
                label="Login Username"
                value={username}
                onChange={(e) => setUsername(e.target.value.toLowerCase())}
                placeholder="Login Username"
                required
              />
              <span style={{ fontSize: '11px', color: '#64748B', marginTop: '-8px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                Assigned system identifier used to log in
              </span>
            </div>
          </div>

          {/* 3. Mail */}
          <div>
            <Input
              label="Corporate Email Address"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Corporate Email Address"
              required
            />
            <span style={{ fontSize: '11px', color: '#64748B', marginTop: '-8px', display: 'flex', alignItems: 'center', gap: '4px' }}>
              Corporate email address used for system access and communications
            </span>
          </div>

          {/* Action Button */}
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '4px' }}>
            <Button
              type="submit"
              variant="primary"
              disabled={isSavingProfile}
              icon={<Save size={16} />}
            >
              {isSavingProfile ? 'Saving...' : 'Save Profile'}
            </Button>
          </div>
        </form>
      </Card>

      {/* 4. Password Card (Editable) */}
      <Card
        title="Change Password"
        subtitle="Verify your current password and enter a new password (minimum 8 characters) to update your login credentials."
      >
        <form onSubmit={handleUpdatePassword} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {/* Current Password Verification */}
          <div>
            <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: '#334155', marginBottom: '6px' }}>
              Current Password *
            </label>
            <div style={{ position: 'relative' }}>
              <input
                type={showCurrentPassword ? 'text' : 'password'}
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Enter current password"
                style={{
                  width: '100%',
                  padding: '8px 38px 8px 12px',
                  borderRadius: '6px',
                  border: '1px solid #CBD5E1',
                  fontSize: '13px',
                  backgroundColor: '#FFFFFF',
                  color: '#1E293B',
                  boxSizing: 'border-box',
                }}
              />
              <button
                type="button"
                onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                title={showCurrentPassword ? 'Hide password' : 'Show password'}
                style={{
                  position: 'absolute',
                  right: '10px',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  color: '#64748B',
                  padding: 0,
                  display: 'flex',
                  alignItems: 'center',
                }}
              >
                {showCurrentPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          {/* Set New Password */}
          <div className="responsive-form-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: '#334155', marginBottom: '6px' }}>
                Change To New Password *
              </label>
              <div style={{ position: 'relative' }}>
                <input
                  type={showNewPassword ? 'text' : 'password'}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Enter new password"
                  style={{
                    width: '100%',
                    padding: '8px 38px 8px 12px',
                    borderRadius: '6px',
                    border: '1px solid #CBD5E1',
                    fontSize: '13px',
                    backgroundColor: '#FFFFFF',
                    color: '#1E293B',
                    boxSizing: 'border-box',
                  }}
                />
                <button
                  type="button"
                  onClick={() => setShowNewPassword(!showNewPassword)}
                  title={showNewPassword ? 'Hide password' : 'Show password'}
                  style={{
                    position: 'absolute',
                    right: '10px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'none',
                    border: 'none',
                    cursor: 'pointer',
                    color: '#64748B',
                    padding: 0,
                    display: 'flex',
                    alignItems: 'center',
                  }}
                >
                  {showNewPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: '#334155', marginBottom: '6px' }}>
                Confirm New Password *
              </label>
              <div style={{ position: 'relative' }}>
                <input
                  type={showConfirmPassword ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-type new password"
                  style={{
                    width: '100%',
                    padding: '8px 38px 8px 12px',
                    borderRadius: '6px',
                    border: '1px solid #CBD5E1',
                    fontSize: '13px',
                    backgroundColor: '#FFFFFF',
                    color: '#1E293B',
                    boxSizing: 'border-box',
                  }}
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  title={showConfirmPassword ? 'Hide password' : 'Show password'}
                  style={{
                    position: 'absolute',
                    right: '10px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'none',
                    border: 'none',
                    cursor: 'pointer',
                    color: '#64748B',
                    padding: 0,
                    display: 'flex',
                    alignItems: 'center',
                  }}
                >
                  {showConfirmPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '6px' }}>
            <Button
              type="submit"
              variant="primary"
              icon={<Save size={16} />}
            >
              Update Password
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
};

export default ProfilePage;
