import React, { useState, useEffect, useRef } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import {
  Save,
  CheckCircle2,
  Database,
  Server,
  Terminal,
  Download,
  Upload,
  RefreshCw,
  AlertCircle,
  ShieldCheck,
} from 'lucide-react';
import { Card } from '../../components/ui/Card';
import Tabs from '../../components/ui/Tabs';
import Button from '../../components/ui/Button';
import { api } from '../../services/api';
import { loadFromStorage, saveToStorage, logActivity } from '../../utils/storage';

export const SettingsPage: React.FC = () => {
  const { user } = useAuth();
  const isAdmin = user?.username?.toLowerCase() === 'admin' || user?.role?.toLowerCase().includes('admin');

  const [activeTab, setActiveTab] = useState('database');
  const [toastMsg, setToastMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [isWorking, setIsWorking] = useState(false);
  const restoreInputRef = useRef<HTMLInputElement | null>(null);

  // Notification toggles
  const [notifSettings, setNotifSettings] = useState(() =>
    loadFromStorage('prodesk_notif_settings', {
      emailAlerts: true,
      expiry30Days: true,
      expiry60Days: true,
      expiry90Days: false,
      weeklyDigest: true,
      taskAssignment: true,
      mohreUpdates: true,
    })
  );

  const [backendStatus, setBackendStatus] = useState<{
    checked: boolean;
    online: boolean;
    dialect?: string;
    dbName?: string;
    environment?: string;
    counts?: Record<string, number>;
    error?: string | null;
  }>({ checked: false, online: false });

  const showToast = (type: 'success' | 'error', text: string) => {
    setToastMsg({ type, text });
    setTimeout(() => setToastMsg(null), 5000);
  };

  const refreshHealth = async () => {
    const res = await api.checkHealth();
    if (res && res.status === 'online') {
      setBackendStatus({
        checked: true,
        online: true,
        dialect: res.database,
        dbName: res.database_name || 'geomak_db',
        environment: res.environment || 'development',
        counts: res.counts,
        error: null,
      });
    } else {
      setBackendStatus({
        checked: true,
        online: false,
        dialect: res?.database || 'PostgreSQL',
        dbName: res?.database_name || 'geomak_db',
        error: res?.error || 'Backend API or PostgreSQL server unreachable.',
      });
    }
  };

  useEffect(() => {
    if (!isAdmin) return;
    refreshHealth();
    api.getSettings().then((res) => {
      if (res?.settings?.notif_settings) {
        setNotifSettings(res.settings.notif_settings);
        saveToStorage('prodesk_notif_settings', res.settings.notif_settings);
      }
    });
  }, [isAdmin]);

  if (!isAdmin) {
    return <Navigate to="/dashboard" replace />;
  }

  const handleExportBackup = async () => {
    setIsWorking(true);
    try {
      const res = await api.exportBackup();
      if (!res.ok || !res.data) {
        showToast('error', res.error || 'Cannot export backup while PostgreSQL is offline.');
        return;
      }
      const blob = new Blob([JSON.stringify(res.data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const today = new Date().toISOString().split('T')[0];
      a.href = url;
      a.download = `geomak_db_backup_${today}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast('success', 'Full PostgreSQL backup downloaded safely!');
      logActivity('Exported', `Database Backup (${today})`, 'System');
    } finally {
      setIsWorking(false);
    }
  };

  const handleRestoreFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsWorking(true);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const res = await api.importBackup(parsed);
      if (!res.ok || !res.data) {
        showToast('error', res.error || 'Failed to restore backup into database.');
        return;
      }
      // Pull fresh synced data back into browser cache
      const [emps, visas, ins, lics, tasks, docs] = await Promise.all([
        api.getEmployees(),
        api.getVisas(),
        api.getInsurance(),
        api.getLicenses(),
        api.getTasks(),
        api.getDocuments(),
      ]);
      if (emps) saveToStorage('prodesk_employees', emps);
      if (visas) saveToStorage('prodesk_visas', visas);
      if (ins) saveToStorage('prodesk_insurance', ins);
      if (lics) saveToStorage('prodesk_licenses', lics);
      if (tasks) saveToStorage('prodesk_tasks', tasks);
      if (docs) saveToStorage('prodesk_documents', docs);
      window.dispatchEvent(new CustomEvent('prodesk_data_updated'));

      await refreshHealth();
      showToast('success', 'Backup merged & restored into PostgreSQL with zero data loss!');
      logActivity('Restored', file.name, 'System');
    } catch (err: any) {
      showToast('error', `Invalid backup JSON file: ${err?.message || 'Parse error'}`);
    } finally {
      setIsWorking(false);
      if (restoreInputRef.current) restoreInputRef.current.value = '';
    }
  };

  const handleSyncBrowserToDb = async () => {
    setIsWorking(true);
    try {
      const res = await api.syncBrowserDataToDatabase();
      if (!res.ok || !res.data) {
        showToast('error', res.error || 'Sync failed: ensure PostgreSQL backend is running.');
        return;
      }
      await refreshHealth();
      showToast('success', 'Browser cache safely synced to PostgreSQL database!');
      logActivity('Synced', 'Browser Cache to PostgreSQL', 'System');
    } finally {
      setIsWorking(false);
    }
  };

  const handleSaveNotifications = async () => {
    saveToStorage('prodesk_notif_settings', notifSettings);
    const res = await api.updateSettings({ notif_settings: notifSettings });
    if (res.ok) {
      showToast('success', 'Notification policies saved to PostgreSQL database!');
    } else if (res.offline) {
      showToast('success', 'Saved locally (database offline — will sync when online).');
    } else {
      showToast('error', res.error || 'Failed to save notification rules.');
    }
  };

  const tabItems = [
    { key: 'database', label: 'Python & PostgreSQL Engine' },
    { key: 'notifications', label: 'Expiry & Notification Rules' },
  ];

  const tablesList = [
    { name: 'employees', count: backendStatus.counts?.employees, desc: 'HR Profiles & Identifications' },
    { name: 'visa_records', count: backendStatus.counts?.visas, desc: 'MoHRE / GDRFA Visa Tracking' },
    { name: 'insurance_policies', count: backendStatus.counts?.insurance, desc: 'Health Insurance Policies' },
    { name: 'trade_licenses', count: backendStatus.counts?.licenses, desc: 'DED Commercial Licenses' },
    { name: 'tasks', count: backendStatus.counts?.tasks, desc: 'Office Tasks & Renewals' },
    { name: 'documents', count: backendStatus.counts?.documents, desc: 'Calendar Corporate Documents' },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Header */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '12px',
        }}
      >
        <div>
          <h1 style={{ fontSize: '24px', fontWeight: 700, color: '#172B4D', margin: '0 0 4px 0' }}>
            System Settings & Administration
          </h1>
          <p style={{ fontSize: '13px', color: '#64748B', margin: 0 }}>
            Manage backend PostgreSQL connection, data backups & notification rules
          </p>
        </div>
        {toastMsg && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: '8px 14px',
              backgroundColor: toastMsg.type === 'success' ? '#ECFDF5' : '#FEF2F2',
              border: `1px solid ${toastMsg.type === 'success' ? '#10B981' : '#EF4444'}`,
              borderRadius: '6px',
              color: toastMsg.type === 'success' ? '#16845B' : '#DC2626',
              fontSize: '13px',
              fontWeight: 500,
            }}
          >
            {toastMsg.type === 'success' ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
            {toastMsg.text}
          </div>
        )}
      </div>

      {/* Settings Navigation Tabs */}
      <div style={{ backgroundColor: '#FFFFFF', borderRadius: '8px 8px 0 0', border: '1px solid #E2E8F0', borderBottom: 'none', padding: '4px 16px 0' }}>
        <Tabs tabs={tabItems} activeTab={activeTab} onChange={setActiveTab} />
      </div>

      {/* Tab Panels */}
      <div>
        {/* Database & Python API Tab */}
        {activeTab === 'database' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            <Card
              title="Python & PostgreSQL Architecture Overview"
              subtitle="Live backend engine connection, table row counts & zero-data-loss backups"
              headerAction={
                <Button variant="secondary" size="sm" onClick={refreshHealth} disabled={isWorking}>
                  <Server size={14} style={{ marginRight: '6px' }} /> Refresh Server Status
                </Button>
              }
            >
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '16px', marginBottom: '24px' }}>
                <div style={{ border: '1px solid #E2E8F0', borderRadius: '8px', padding: '16px', backgroundColor: '#FFFFFF' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 600, color: '#172B4D' }}>
                      <Server size={18} style={{ color: '#2563EB' }} /> FastAPI Backend
                    </div>
                    {backendStatus.online ? (
                      <span style={{ fontSize: '12px', color: '#16845B', backgroundColor: '#ECFDF5', border: '1px solid #10B981', padding: '2px 8px', borderRadius: '12px', fontWeight: 600 }}>
                        ● Connected ({backendStatus.environment || 'online'})
                      </span>
                    ) : (
                      <span style={{ fontSize: '12px', color: '#D97706', backgroundColor: '#FFFBEB', border: '1px solid #F59E0B', padding: '2px 8px', borderRadius: '12px', fontWeight: 600 }}>
                        ● Offline / Disconnected
                      </span>
                    )}
                  </div>
                  <div style={{ fontSize: '13px', color: '#64748B', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                    <div><strong>Framework:</strong> FastAPI + Uvicorn (Python 3.12)</div>
                    <div><strong>API Prefix:</strong> <code style={{ backgroundColor: '#F1F5F9', padding: '2px 4px', borderRadius: '4px' }}>/api</code></div>
                    {backendStatus.error && (
                      <div style={{ color: '#DC2626', fontSize: '12px', marginTop: '4px' }}>
                        <strong>Detail:</strong> {backendStatus.error}
                      </div>
                    )}
                  </div>
                </div>

                <div style={{ border: '1px solid #E2E8F0', borderRadius: '8px', padding: '16px', backgroundColor: '#FFFFFF' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 600, color: '#172B4D' }}>
                      <Database size={18} style={{ color: '#2563EB' }} /> Database Engine
                    </div>
                    <span style={{ fontSize: '12px', color: '#172B4D', backgroundColor: '#F1F5F9', border: '1px solid #E2E8F0', padding: '2px 8px', borderRadius: '12px', fontWeight: 600, textTransform: 'uppercase' }}>
                      {backendStatus.dialect || 'PostgreSQL'}
                    </span>
                  </div>
                  <div style={{ fontSize: '13px', color: '#64748B', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                    <div><strong>Target DB:</strong> <code style={{ backgroundColor: '#F1F5F9', padding: '2px 4px', borderRadius: '4px' }}>{backendStatus.dbName || 'geomak_db'}</code></div>
                    <div><strong>Driver:</strong> SQLAlchemy 2.0 + psycopg2 (SSL + Pool Pre-Ping)</div>
                    <div><strong>Schema File:</strong> <code style={{ backgroundColor: '#F1F5F9', padding: '2px 4px', borderRadius: '4px' }}>backend/schema.sql</code></div>
                  </div>
                </div>
              </div>

              {/* Database Tables Registered */}
              <div style={{ borderTop: '1px solid #E2E8F0', paddingTop: '16px' }}>
                <h4 style={{ fontSize: '14px', fontWeight: 600, color: '#172B4D', margin: '0 0 12px 0' }}>
                  Active Database Tables (Live PostgreSQL Record Counts)
                </h4>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '10px' }}>
                  {tablesList.map((tbl) => (
                    <div key={tbl.name} style={{ border: '1px solid #E2E8F0', borderRadius: '6px', padding: '10px 12px', backgroundColor: '#F8FAFC' }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        <span style={{ fontFamily: 'monospace', fontWeight: 600, color: '#172B4D', fontSize: '13px' }}>
                          {tbl.name}
                        </span>
                        {typeof tbl.count === 'number' && (
                          <span style={{ fontSize: '11px', fontWeight: 700, color: '#2563EB', backgroundColor: '#EFF6FF', padding: '1px 7px', borderRadius: '10px' }}>
                            {tbl.count} rows
                          </span>
                        )}
                      </div>
                      <div style={{ fontSize: '11px', color: '#64748B', marginTop: '3px' }}>
                        {tbl.desc}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Zero Data Loss Backup & Migration Section */}
              <div style={{ marginTop: '20px', backgroundColor: '#ECFDF5', border: '1px solid #A7F3D0', borderRadius: '8px', padding: '16px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#065F46', fontWeight: 600, fontSize: '14px', marginBottom: '6px' }}>
                  <ShieldCheck size={17} /> Zero-Data-Loss Backup, Restore & Cloud Sync
                </div>
                <p style={{ fontSize: '13px', color: '#047857', margin: '0 0 14px 0', lineHeight: 1.5 }}>
                  Download a complete JSON snapshot of your PostgreSQL database anytime, restore backups safely (merge mode — never deletes existing records), or push browser-cached offline records directly to PostgreSQL.
                </p>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={handleExportBackup}
                    disabled={isWorking || !backendStatus.online}
                    icon={<Download size={14} />}
                  >
                    Export Full Backup (.json)
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => restoreInputRef.current?.click()}
                    disabled={isWorking || !backendStatus.online}
                    icon={<Upload size={14} />}
                  >
                    Restore / Merge Backup (.json)
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={handleSyncBrowserToDb}
                    disabled={isWorking || !backendStatus.online}
                    icon={<RefreshCw size={14} />}
                  >
                    Sync Browser Cache to PostgreSQL
                  </Button>
                  <input
                    ref={restoreInputRef}
                    type="file"
                    accept="application/json,.json"
                    onChange={handleRestoreFile}
                    style={{ display: 'none' }}
                  />
                </div>
              </div>

              {/* Hosting & Startup Instructions Card */}
              <div style={{ marginTop: '16px', backgroundColor: '#F0F9FF', border: '1px solid #BAE6FD', borderRadius: '8px', padding: '16px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#0369A1', fontWeight: 600, fontSize: '14px', marginBottom: '8px' }}>
                  <Terminal size={16} /> Online Hosting & PostgreSQL Connection Guide
                </div>
                <div style={{ fontSize: '13px', color: '#0C4A6E', lineHeight: '1.6' }}>
                  1. <strong>Online Database URL:</strong> Set <code style={{ backgroundColor: '#E0F2FE', padding: '2px 6px', borderRadius: '4px' }}>DATABASE_URL</code> in <code style={{ backgroundColor: '#E0F2FE', padding: '2px 6px', borderRadius: '4px' }}>backend/.env</code> (or Render/Railway env vars) to your PostgreSQL connection string (Neon, Supabase, Render PostgreSQL, or local PostgreSQL).<br />
                  2. <strong>Single-Server Production Start:</strong> Run <code style={{ backgroundColor: '#E0F2FE', padding: '2px 6px', borderRadius: '4px' }}>npm run build</code> then <code style={{ backgroundColor: '#E0F2FE', padding: '2px 6px', borderRadius: '4px' }}>python backend/run.py</code> (or deploy using <code style={{ backgroundColor: '#E0F2FE', padding: '2px 6px', borderRadius: '4px' }}>Dockerfile</code> / <code style={{ backgroundColor: '#E0F2FE', padding: '2px 6px', borderRadius: '4px' }}>render.yaml</code>).<br />
                  3. <strong>Automatic Migrations:</strong> Missing tables and columns are created safely on startup without touching any existing data.
                </div>
              </div>
            </Card>
          </div>
        )}

        {/* Notifications Tab */}
        {activeTab === 'notifications' && (
          <Card
            title="Automated Regulatory Expiry Schedules"
            subtitle="Configure proactive alerting thresholds across passports, visas, Emirates IDs and Trade Licenses"
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <label style={{ display: 'flex', alignItems: 'flex-start', gap: '12px', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={notifSettings.emailAlerts}
                  onChange={(e) => setNotifSettings({ ...notifSettings, emailAlerts: e.target.checked })}
                  style={{ marginTop: '3px' }}
                />
                <div>
                  <div style={{ fontWeight: 600, fontSize: '14px', color: '#172B4D' }}>Master Dispatch: Corporate Email Alerts</div>
                  <div style={{ fontSize: '12px', color: '#64748B' }}>Send immediate system notices to HR managers when any compliance action is flagged.</div>
                </div>
              </label>

              <label style={{ display: 'flex', alignItems: 'flex-start', gap: '12px', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={notifSettings.expiry30Days}
                  onChange={(e) => setNotifSettings({ ...notifSettings, expiry30Days: e.target.checked })}
                  style={{ marginTop: '3px' }}
                />
                <div>
                  <div style={{ fontWeight: 600, fontSize: '14px', color: '#172B4D' }}>Critical Escalation: 30-Day Expiry Notice</div>
                  <div style={{ fontSize: '12px', color: '#64748B' }}>Trigger high-priority alerts for documents entering final statutory 30-day window.</div>
                </div>
              </label>

              <label style={{ display: 'flex', alignItems: 'flex-start', gap: '12px', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={notifSettings.expiry60Days}
                  onChange={(e) => setNotifSettings({ ...notifSettings, expiry60Days: e.target.checked })}
                  style={{ marginTop: '3px' }}
                />
                <div>
                  <div style={{ fontWeight: 600, fontSize: '14px', color: '#172B4D' }}>Advance Warning: 60-Day Expiry Notice</div>
                  <div style={{ fontSize: '12px', color: '#64748B' }}>Notify PRO liaison for medical test scheduling and security clearance submissions.</div>
                </div>
              </label>

              <label style={{ display: 'flex', alignItems: 'flex-start', gap: '12px', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={notifSettings.weeklyDigest}
                  onChange={(e) => setNotifSettings({ ...notifSettings, weeklyDigest: e.target.checked })}
                  style={{ marginTop: '3px' }}
                />
                <div>
                  <div style={{ fontWeight: 600, fontSize: '14px', color: '#172B4D' }}>Executive Summary: Weekly Compliance Digest</div>
                  <div style={{ fontSize: '12px', color: '#64748B' }}>Email consolidated administrative briefing to General Management every Monday at 08:00 GST.</div>
                </div>
              </label>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '20px', borderTop: '1px solid #E2E8F0', paddingTop: '16px' }}>
              <Button variant="primary" onClick={handleSaveNotifications}>
                <Save size={16} style={{ marginRight: '6px' }} /> Update Notification Policies
              </Button>
            </div>
          </Card>
        )}
      </div>
    </div>
  );
};

export default SettingsPage;
