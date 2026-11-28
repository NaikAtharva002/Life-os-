import React, { useState, useEffect } from 'react';
import {
  Moon,
  Sun,
  Shield,
  Download,
  Upload,
  Trash2,
  CheckCircle2,
  Key,
  Database,
  Code2,
  Sparkles,
  RotateCcw,
  Layers,
  Plus,
  Sliders,
  Plug,
  Lock,
} from 'lucide-react';
import useStore from '../store/useStore';
import { LifeOSRepository } from '../db/repository';
import { todayLocal } from '../lib/dates';
import { DomainPageLayout } from '../components/layout';
import {
  requestNotificationPermission,
  showNotification,
} from '../utils/notifications';

type SystemTab = 'preferences' | 'integrations' | 'data' | 'security' | 'config';

export default function SettingsPage() {
  const settings = useStore((s) => s.settings);
  const setTheme = useStore((s) => s.setTheme);
  const updateSettings = useStore((s) => s.updateSettings);
  const setActiveView = useStore((s) => s.setActiveView);
  const viewTab = useStore((s) => s.viewTabs['settings']) as SystemTab | undefined;
  const setViewTab = useStore((s) => s.setViewTab);
  const updateReminderSettings = useStore((s) => s.updateReminderSettings);
  const setIsOnboardingOpen = useStore((s) => s.setIsOnboardingOpen);
  const resetDismissedTips = useStore((s) => s.resetDismissedTips);
  const resetNotificationState = useStore((s) => s.resetNotificationState);
  const resetToFreshSlate = useStore((s) => s.resetToFreshSlate);

  const workspaces = useStore((s) => s.workspaces);
  const activeWorkspaceId = useStore((s) => s.activeWorkspaceId);
  const createWorkspace = useStore((s) => s.createWorkspace);
  const switchWorkspace = useStore((s) => s.switchWorkspace);
  const deleteWorkspace = useStore((s) => s.deleteWorkspace);
  const loadDemoData = useStore((s) => s.loadDemoData);
  const purgeSeedData = useStore((s) => s.purgeSeedData);

  const [activeTab, setActiveTab] = useState<SystemTab>(viewTab || 'preferences');
  const [userName, setUserName] = useState(settings.userName || '');
  const [currencySymbol, setCurrencySymbol] = useState(settings.currencySymbol || '₹');
  const [geminiApiKey, setGeminiApiKey] = useState(settings.geminiApiKey || '');
  const [newWorkspaceName, setNewWorkspaceName] = useState('');

  const [reminderEnabled, setReminderEnabled] = useState(settings.reminder.enabled);
  const [reminderTime, setReminderTime] = useState(settings.reminder.time || '21:30');
  const [notificationPermission, setNotificationPermission] = useState<string>(
    'Notification' in window ? Notification.permission : 'unsupported'
  );
  const [testNotificationSent, setTestNotificationSent] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const deviceTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone;

  useEffect(() => {
    if (viewTab) setActiveTab(viewTab);
  }, [viewTab]);

  useEffect(() => {
    setReminderEnabled(settings.reminder.enabled);
    setReminderTime(settings.reminder.time || '21:30');
    setUserName(settings.userName || '');
    setCurrencySymbol(settings.currencySymbol || '₹');
    setGeminiApiKey(settings.geminiApiKey || '');
  }, [settings]);

  const handleTabChange = (tab: SystemTab) => {
    setActiveTab(tab);
    setViewTab('settings', tab);
  };

  const flashStatus = (msg: string) => {
    setStatusMessage(msg);
    setTimeout(() => setStatusMessage(null), 3500);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateSettings({
      userName: userName.trim(),
      currencySymbol: currencySymbol.trim() || '₹',
      geminiApiKey: geminiApiKey.trim() || undefined,
    });
    flashStatus('Preferences saved successfully.');
  };

  const handleToggleReminder = () => {
    const next = !reminderEnabled;
    setReminderEnabled(next);
    updateReminderSettings({ enabled: next, time: reminderTime, timezone: deviceTimezone });
  };

  const handleTimeChange = (newTime: string) => {
    setReminderTime(newTime);
    updateReminderSettings({ time: newTime, timezone: deviceTimezone });
  };

  const handleRequestPermission = async () => {
    const perm = await requestNotificationPermission();
    setNotificationPermission(perm ? 'granted' : 'denied');
  };

  const handleTestNotification = () => {
    showNotification(
      'LIFE OS: Evening Review Test',
      'Sample reminder notification. Great job prioritizing your habits today!',
      () => {}
    );
    setTestNotificationSent(true);
    setTimeout(() => setTestNotificationSent(false), 4000);
  };

  const handleExportData = async () => {
    const jsonStr = await LifeOSRepository.exportEntireDatabaseJSON();
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `LifeOS-IndexedDB-Backup-${todayLocal()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportData = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (evt) => {
      const content = evt.target?.result as string;
      if (content) {
        const success = await LifeOSRepository.importEntireDatabaseJSON(content);
        if (success) {
          alert('Backup restored successfully! The application will now reload to hydrate all modules.');
          window.location.reload();
        } else {
          alert('Failed to parse or restore backup file. Please ensure it is a valid Life OS JSON export.');
        }
      }
    };
    reader.readAsText(file);
  };

  const handleClearData = async () => {
    if (window.confirm('Reset entire database to factory defaults? All personal goals, tasks, and journals will be cleared and reseeded.')) {
      await LifeOSRepository.resetDatabaseToFactory();
    }
  };

  const handleCreateWorkspace = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newWorkspaceName.trim()) return;
    await createWorkspace(newWorkspaceName.trim());
    setNewWorkspaceName('');
    flashStatus('New workspace created and activated.');
  };

  const handleSwitchWorkspace = async (wsId: string) => {
    await switchWorkspace(wsId);
    flashStatus('Switched workspace successfully.');
  };

  const handleDeleteWorkspace = async (wsId: string, name: string) => {
    if (window.confirm(`Delete workspace "${name}" and all of its associated records?`)) {
      await deleteWorkspace(wsId);
      flashStatus(`Workspace "${name}" removed.`);
    }
  };

  const handlePurgeSeedData = async () => {
    if (window.confirm('Remove demo seed records from your workspace? Any genuine records you created will remain safe.')) {
      await purgeSeedData();
      flashStatus('Demo seed records purged. Your genuine data remains safe.');
    }
  };

  const handleLoadDemoData = async () => {
    if (window.confirm('Load showcase demonstration data into the active workspace?')) {
      await loadDemoData();
      flashStatus('Showcase demonstration data loaded successfully.');
    }
  };

  return (
    <DomainPageLayout<SystemTab>
      domain="system"
      title="System Management"
      subtitle="Configure user preferences, external integrations, local-first data sovereignty, security permissions, and OS defaults."
      badge={`${workspaces.length} workspace${workspaces.length === 1 ? '' : 's'}`}
      tabs={[
        { id: 'preferences', label: 'User Preferences', icon: Sliders },
        { id: 'integrations', label: 'Integrations', icon: Plug },
        { id: 'data', label: 'Data Management', icon: Database },
        { id: 'security', label: 'Security & Permissions', icon: Shield },
        { id: 'config', label: 'System Config', icon: Code2 },
      ]}
      activeTab={activeTab}
      onTabChange={handleTabChange}
    >
      {statusMessage && (
        <div
          style={{
            padding: '10px 14px',
            background: 'var(--status-success-bg)',
            border: '1px solid rgba(16, 185, 129, 0.3)',
            borderRadius: 'var(--radius-sm)',
            color: 'var(--status-success)',
            fontSize: '13px',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
          }}
        >
          <CheckCircle2 size={15} /> {statusMessage}
        </div>
      )}

      {activeTab === 'preferences' && (
        <>
          <div className="card" style={{ padding: '18px 20px' }}>
            <div style={{ marginBottom: '12px' }}>
              <span className="section-eyebrow">IDENTITY & LOCALIZATION</span>
            </div>
            <form onSubmit={handleSaveProfile} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '14px' }}>
                <div>
                  <label className="label">Operator Name</label>
                  <input
                    type="text"
                    className="input"
                    value={userName}
                    onChange={(e) => setUserName(e.target.value)}
                    placeholder="Enter your preferred name..."
                  />
                </div>
                <div>
                  <label className="label">Currency Symbol</label>
                  <input
                    type="text"
                    className="input"
                    value={currencySymbol}
                    onChange={(e) => setCurrencySymbol(e.target.value)}
                    placeholder="₹ / $ / € / £"
                    required
                  />
                </div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <button type="submit" className="btn btn-primary btn-sm">
                  Save Profile Preferences
                </button>
              </div>
            </form>
          </div>

          <div className="card" style={{ padding: '18px 20px' }}>
            <div style={{ marginBottom: '12px' }}>
              <span className="section-eyebrow">INTERFACE THEME</span>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '10px' }}>
              <button
                type="button"
                onClick={() => setTheme('dark')}
                className="btn"
                style={{
                  padding: '10px 14px',
                  border: settings.theme === 'dark' ? '1px solid var(--accent-primary)' : '1px solid var(--border-default)',
                  background: settings.theme === 'dark' ? 'var(--bg-elevated)' : 'var(--bg-subtle)',
                  color: 'var(--text-primary)',
                }}
              >
                <Moon size={14} color="var(--accent-primary)" /> Obsidian Studio (Dark)
              </button>
              <button
                type="button"
                onClick={() => setTheme('light')}
                className="btn"
                style={{
                  padding: '10px 14px',
                  border: settings.theme === 'light' ? '1px solid var(--accent-primary)' : '1px solid var(--border-default)',
                  background: settings.theme === 'light' ? 'var(--bg-elevated)' : 'var(--bg-subtle)',
                  color: 'var(--text-primary)',
                }}
              >
                <Sun size={14} color="var(--status-warning)" /> Paper &amp; Ink Studio (Light)
              </button>
            </div>
          </div>

          <div className="card" style={{ padding: '18px 20px' }}>
            <div style={{ marginBottom: '8px' }}>
              <span className="section-eyebrow">COMMAND CENTER WIDGETS</span>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '10px' }}>
              {[
                { key: 'focusTimer', label: 'Focus Sprint Timer' },
                { key: 'todayTasks', label: 'Priority Tasks Queue' },
                { key: 'goals', label: 'Active Goals' },
                { key: 'habits', label: 'Daily Habits' },
                { key: 'academics', label: 'Upcoming Timetable & Learning' },
                { key: 'finance', label: 'Monthly Spend' },
                { key: 'fitness', label: 'Fitness Summary' },
              ].map((item) => {
                const isChecked = (settings.dashboardWidgets as Record<string, boolean> | undefined)?.[item.key] !== false;
                return (
                  <label
                    key={item.key}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '10px',
                      padding: '8px 12px',
                      borderRadius: 'var(--radius-xs)',
                      background: 'var(--bg-subtle)',
                      border: '1px solid var(--border-default)',
                      fontSize: '12px',
                      cursor: 'pointer',
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={(e) =>
                        updateSettings({
                          dashboardWidgets: {
                            ...settings.dashboardWidgets,
                            [item.key]: e.target.checked,
                          },
                        })
                      }
                      style={{ accentColor: 'var(--accent-primary)' }}
                    />
                    <span>{item.label}</span>
                  </label>
                );
              })}
            </div>
          </div>
        </>
      )}

      {activeTab === 'integrations' && (
        <>
          <div className="card" style={{ padding: '18px 20px' }}>
            <div style={{ marginBottom: '12px' }}>
              <span className="section-eyebrow">GEMINI AI COPILOT INTEGRATION</span>
            </div>
            <form onSubmit={handleSaveProfile} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div>
                <label className="label" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <Key size={13} /> Optional Gemini API Key
                </label>
                <input
                  type={settings.security?.maskApiKey !== false ? 'password' : 'text'}
                  className="input"
                  value={geminiApiKey}
                  onChange={(e) => setGeminiApiKey(e.target.value)}
                  placeholder="Paste Google AI Studio Gemini API Key (Optional)..."
                />
                <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '4px' }}>
                  Life OS runs 100% locally with RAG &amp; deterministic intelligence without an API key.
                </div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <button type="submit" className="btn btn-primary btn-sm">
                  Save Integration Key
                </button>
              </div>
            </form>
          </div>

          <div className="card" style={{ padding: '18px 20px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
              <span className="section-eyebrow">DAILY REVIEW &amp; BROWSER NOTIFICATIONS</span>
              <input
                type="checkbox"
                checked={reminderEnabled}
                onChange={handleToggleReminder}
                style={{ width: '16px', height: '16px', accentColor: 'var(--accent-primary)' }}
              />
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
              <div>
                <label className="label">Daily Reminder Time</label>
                <input
                  type="time"
                  className="input"
                  value={reminderTime}
                  onChange={(e) => handleTimeChange(e.target.value)}
                  style={{ width: '130px', height: '32px' }}
                />
              </div>
              <div style={{ display: 'flex', gap: '8px', marginTop: '18px' }}>
                {notificationPermission !== 'granted' && (
                  <button type="button" onClick={handleRequestPermission} className="btn btn-secondary btn-sm">
                    Enable Browser Notifications
                  </button>
                )}
                <button type="button" onClick={handleTestNotification} className="btn btn-secondary btn-sm">
                  Send Test Notification
                </button>
              </div>
            </div>
            {testNotificationSent && (
              <div style={{ fontSize: '12px', color: 'var(--status-success)', marginTop: '8px' }}>
                Notification dispatched!
              </div>
            )}
          </div>

          <div className="card" style={{ padding: '18px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
            <div>
              <div className="section-eyebrow" style={{ marginBottom: '4px' }}>OBSIDIAN &amp; CALENDAR SYNC</div>
              <div style={{ fontSize: '12.5px', color: 'var(--text-secondary)' }}>
                Export Markdown vault (.zip) from Notes &amp; Knowledge or .ICS schedules from Calendar &amp; Schedule.
              </div>
            </div>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button type="button" onClick={() => setActiveView('obsidian')} className="btn btn-secondary btn-sm">
                Open Notes Vault
              </button>
              <button type="button" onClick={() => setActiveView('calendar')} className="btn btn-secondary btn-sm">
                Open Calendar
              </button>
            </div>
          </div>
        </>
      )}

      {activeTab === 'data' && (
        <>
          <div className="card" style={{ padding: '18px 20px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
              <span className="section-eyebrow">WORKSPACES &amp; DATA ISOLATION</span>
              <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                {workspaces.length} Workspace{workspaces.length !== 1 ? 's' : ''}
              </span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '14px' }}>
              {workspaces.map((ws) => {
                const isActive = ws.id === activeWorkspaceId;
                return (
                  <div
                    key={ws.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '10px 14px',
                      borderRadius: 'var(--radius-sm)',
                      background: isActive ? 'var(--bg-elevated)' : 'var(--bg-subtle)',
                      border: isActive ? '1px solid var(--accent-primary)' : '1px solid var(--border-default)',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <Layers size={15} color={isActive ? 'var(--accent-primary)' : 'var(--text-muted)'} />
                      <span style={{ fontWeight: 600, fontSize: '13px' }}>{ws.name}</span>
                      {isActive && <span className="badge badge-brick">ACTIVE</span>}
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      {!isActive && (
                        <button type="button" onClick={() => handleSwitchWorkspace(ws.id)} className="btn btn-secondary btn-sm">
                          Switch
                        </button>
                      )}
                      {workspaces.length > 1 && !ws.isDefault && (
                        <button type="button" onClick={() => handleDeleteWorkspace(ws.id, ws.name)} className="btn btn-ghost btn-icon">
                          <Trash2 size={14} color="var(--status-danger)" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
            <form onSubmit={handleCreateWorkspace} style={{ display: 'flex', gap: '10px' }}>
              <input
                type="text"
                className="input"
                value={newWorkspaceName}
                onChange={(e) => setNewWorkspaceName(e.target.value)}
                placeholder="New workspace name (e.g. University, Ventures)..."
              />
              <button type="submit" className="btn btn-secondary btn-sm" style={{ whiteSpace: 'nowrap' }}>
                <Plus size={14} /> Create Workspace
              </button>
            </form>
          </div>

          <div className="card" style={{ padding: '18px 20px' }}>
            <div style={{ marginBottom: '10px' }}>
              <span className="section-eyebrow">BACKUP, DEMO DATA &amp; ONBOARDING</span>
            </div>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <button type="button" onClick={handleExportData} className="btn btn-secondary btn-sm">
                <Download size={13} /> Export JSON Backup
              </button>
              <label className="btn btn-secondary btn-sm" style={{ cursor: 'pointer' }}>
                <Upload size={13} /> Restore JSON Backup
                <input type="file" accept=".json" onChange={handleImportData} style={{ display: 'none' }} />
              </label>
              <button type="button" onClick={handleLoadDemoData} className="btn btn-secondary btn-sm">
                <Database size={13} /> Load Showcase Demo Data
              </button>
              <button type="button" onClick={handlePurgeSeedData} className="btn btn-secondary btn-sm">
                <Trash2 size={13} color="var(--status-warning)" /> Purge Demo Seed Data
              </button>
              <button type="button" onClick={() => setIsOnboardingOpen(true)} className="btn btn-secondary btn-sm">
                <Sparkles size={13} /> Relaunch Setup
              </button>
              <button type="button" onClick={resetDismissedTips} className="btn btn-secondary btn-sm">
                <RotateCcw size={13} /> Restore Tips
              </button>
            </div>
          </div>
        </>
      )}

      {activeTab === 'security' && (
        <>
          <div className="card" style={{ padding: '18px 20px' }}>
            <div style={{ marginBottom: '12px' }}>
              <span className="section-eyebrow">PERMISSIONS &amp; LOCAL-FIRST SECURITY</span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 12px', borderRadius: 'var(--radius-sm)', background: 'var(--bg-subtle)' }}>
                <div>
                  <div style={{ fontSize: '13px', fontWeight: 600 }}>Browser Notification Permission</div>
                  <div style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>Status: {notificationPermission}</div>
                </div>
                {notificationPermission !== 'granted' && (
                  <button type="button" onClick={handleRequestPermission} className="btn btn-secondary btn-sm">
                    Grant Permission
                  </button>
                )}
              </div>

              <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 12px', borderRadius: 'var(--radius-sm)', background: 'var(--bg-subtle)', cursor: 'pointer' }}>
                <div>
                  <div style={{ fontSize: '13px', fontWeight: 600 }}>Mask API Keys in Inputs</div>
                  <div style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>Hide stored Gemini API credentials behind password masking.</div>
                </div>
                <input
                  type="checkbox"
                  checked={settings.security?.maskApiKey !== false}
                  onChange={(e) =>
                    updateSettings({
                      security: { ...settings.security, maskApiKey: e.target.checked },
                    })
                  }
                  style={{ accentColor: 'var(--accent-primary)' }}
                />
              </label>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 12px', borderRadius: 'var(--radius-sm)', background: 'var(--bg-subtle)' }}>
                <div>
                  <div style={{ fontSize: '13px', fontWeight: 600 }}>Notification Read/Dismiss History</div>
                  <div style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>Restore dismissed Command Center system alerts.</div>
                </div>
                <button type="button" onClick={resetNotificationState} className="btn btn-secondary btn-sm">
                  Reset Alerts
                </button>
              </div>
            </div>
          </div>

          <div className="card" style={{ padding: '18px 20px', borderColor: 'rgba(244, 63, 94, 0.25)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px' }}>
              <Lock size={14} color="var(--status-danger)" />
              <span className="section-eyebrow" style={{ color: 'var(--status-danger)' }}>DESTRUCTIVE STORAGE ACTIONS</span>
            </div>
            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={() => {
                  if (window.confirm('Reset all records to a clean slate (0 tasks, 0 goals, 0 habits)?')) {
                    resetToFreshSlate();
                  }
                }}
                className="btn btn-danger btn-sm"
              >
                <Trash2 size={13} /> Clean Slate (0 Records)
              </button>
              <button type="button" onClick={handleClearData} className="btn btn-danger btn-sm">
                <Trash2 size={13} /> Reset Database to Factory
              </button>
            </div>
          </div>
        </>
      )}

      {activeTab === 'config' && (
        <>
          <div className="card" style={{ padding: '18px 20px' }}>
            <div style={{ marginBottom: '12px' }}>
              <span className="section-eyebrow">OS ENGINE CONFIGURATION</span>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '14px' }}>
              <div>
                <label className="label">Day Start Hour (0–12)</label>
                <input
                  type="number"
                  min={0}
                  max={12}
                  className="input"
                  value={settings.dayStartHour ?? 4}
                  onChange={(e) => updateSettings({ dayStartHour: Number(e.target.value) || 0 })}
                />
              </div>
              <div>
                <label className="label">Week Starts On</label>
                <select
                  className="input"
                  value={settings.weekStartDay || 'monday'}
                  onChange={(e) => updateSettings({ weekStartDay: e.target.value as 'monday' | 'sunday' })}
                >
                  <option value="monday">Monday</option>
                  <option value="sunday">Sunday</option>
                </select>
              </div>
              <div>
                <label className="label">Default Focus Sprint (mins)</label>
                <input
                  type="number"
                  min={5}
                  max={120}
                  className="input"
                  value={settings.defaultFocusDuration ?? 25}
                  onChange={(e) => updateSettings({ defaultFocusDuration: Number(e.target.value) || 25 })}
                />
              </div>
            </div>
          </div>

          <div className="card" style={{ padding: '18px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
            <div>
              <div className="section-eyebrow" style={{ marginBottom: '4px' }}>DESIGN SYSTEM &amp; TOKENS</div>
              <div style={{ fontSize: '12.5px', color: 'var(--text-secondary)' }}>
                Inspect Obsidian Studio &amp; Paper Ivory tokens, typography scale, and UI primitives.
              </div>
            </div>
            <button type="button" onClick={() => setActiveView('design-system')} className="btn btn-secondary btn-sm">
              <Code2 size={13} /> Open Design Tokens
            </button>
          </div>
        </>
      )}
    </DomainPageLayout>
  );
}
