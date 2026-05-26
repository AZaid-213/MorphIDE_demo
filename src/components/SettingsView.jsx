import { useEffect, useState } from 'react';
import { checkOllama, DEFAULT_MODEL } from '../utils/ollama';

const SETTINGS_NAV = [
  { id: 'general', label: 'General', icon: 'settings' },
  { id: 'appearance', label: 'Appearance', icon: 'palette' },
  { id: 'agents', label: 'Agents', icon: 'agents' },
  { id: 'tab', label: 'Tab', icon: 'tab' },
  { id: 'models', label: 'Models', icon: 'models' },
  { id: 'cloud-agents', label: 'Cloud Agents', icon: 'cloud', external: true },
  { id: 'worktrees', label: 'Worktrees', icon: 'branch' },
  { id: 'plugins', label: 'Plugins', icon: 'plugins' },
  { id: 'rules', label: 'Rules, Skills, Subagents', icon: 'list' },
  { id: 'tools', label: 'Tools & MCPs', icon: 'tools' },
  { id: 'hooks', label: 'Hooks', icon: 'hooks' },
  { id: 'indexing', label: 'Indexing', icon: 'index' },
  { id: 'network', label: 'Network', icon: 'network' },
  { id: 'beta', label: 'Beta', icon: 'beta' },
  { id: 'docs', label: 'Docs', icon: 'docs', external: true },
];

function NavIcon({ type }) {
  const props = { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.5 };
  switch (type) {
    case 'settings':
      return (
        <svg {...props}>
          <circle cx="12" cy="12" r="3" />
          <path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42" />
        </svg>
      );
    case 'palette':
      return (
        <svg {...props}>
          <path d="M12 2a10 10 0 100 20 4 4 0 004-4V14a4 4 0 00-4-4 4 4 0 00-4 4v4a4 4 0 004 4 10 10 0 100-20z" />
        </svg>
      );
    case 'agents':
      return (
        <svg {...props}>
          <rect x="4" y="8" width="16" height="12" rx="2" />
          <circle cx="9" cy="13" r="1" fill="currentColor" />
          <circle cx="15" cy="13" r="1" fill="currentColor" />
          <path d="M9 17h6M12 8V4" />
        </svg>
      );
    default:
      return (
        <svg {...props}>
          <circle cx="12" cy="12" r="8" />
        </svg>
      );
  }
}

function Toggle({ checked, onChange, label, description }) {
  return (
    <div className="settings-row">
      <div className="settings-row-text">
        <span className="settings-row-label">{label}</span>
        {description ? <span className="settings-row-desc">{description}</span> : null}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        className={`toggle ${checked ? 'on' : ''}`}
        onClick={() => onChange(!checked)}
      >
        <span className="toggle-thumb" />
      </button>
    </div>
  );
}

function SettingsCard({ title, children }) {
  return (
    <section className="settings-card">
      {title ? <h3 className="settings-card-title">{title}</h3> : null}
      {children}
    </section>
  );
}

function GeneralSettings({ settings, updateSetting, auth, onOpenAccount, onUpgrade, onLogout, showToast }) {
  return (
    <>
      <h1 className="settings-page-title">General</h1>

      <SettingsCard>
        <div className="settings-action-row">
          <div>
            <div className="settings-row-label">MorphIDE Account</div>
            <div className="settings-row-desc">Manage your account and billing</div>
          </div>
          <button type="button" className="settings-btn-outline" onClick={onOpenAccount}>
            Open
            <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" width="14" height="14">
              <path d="M6 3h7v7M13 3L6 10" />
            </svg>
          </button>
        </div>
        <div className="settings-divider" />
        <div className="settings-action-row">
          <div>
            <div className="settings-row-label">Upgrade to Pro</div>
            <span className="settings-row-desc">
              Entry-level plan with access to premium models, unlimited Tab completions, and more.
            </span>
          </div>
          <button type="button" className="settings-btn-primary" onClick={onUpgrade}>
            Upgrade
            <span aria-hidden="true">✦</span>
          </button>
        </div>
      </SettingsCard>

      <SettingsCard title="Notifications">
        <Toggle
          label="System Notifications"
          description="Show system notifications when Agent completes or needs attention."
          checked={settings.systemNotifications}
          onChange={(v) => updateSetting('systemNotifications', v)}
        />
        <Toggle
          label="Warning Notifications"
          description="Show warning-level in-app toasts."
          checked={settings.warningNotifications}
          onChange={(v) => updateSetting('warningNotifications', v)}
        />
        <Toggle
          label="System Tray Icon"
          description="Show MorphIDE in system tray (desktop app)."
          checked={settings.systemTrayIcon}
          onChange={(v) => updateSetting('systemTrayIcon', v)}
        />
        <Toggle
          label="Completion Sound"
          description="Play a sound when Agent finishes responding."
          checked={settings.completionSound}
          onChange={(v) => {
            updateSetting('completionSound', v);
            if (v) {
              try {
                const ctx = new AudioContext();
                const osc = ctx.createOscillator();
                osc.connect(ctx.destination);
                osc.frequency.value = 520;
                osc.start();
                osc.stop(ctx.currentTime + 0.12);
              } catch {
                showToast('Sound preview unavailable in this browser.', 'info');
              }
            }
          }}
        />
      </SettingsCard>

      <SettingsCard title="Privacy">
        <div className="settings-action-row">
          <div>
            <div className="settings-row-label">Data Sharing Enabled</div>
            <span className="settings-row-desc">
              Your codebase, prompts, edits and other usage data may be stored to improve MorphIDE.
            </span>
          </div>
          <select
            className="settings-select"
            value={settings.dataSharing}
            onChange={(e) => updateSetting('dataSharing', e.target.value)}
          >
            <option value="enabled">Share Data</option>
            <option value="disabled">Don&apos;t Share</option>
          </select>
        </div>
      </SettingsCard>

      <button type="button" className="settings-logout" onClick={onLogout}>
        Log Out
        {auth ? ` (${auth.name})` : ''}
      </button>
    </>
  );
}

function AppearanceSettings({ settings, updateSetting }) {
  return (
    <>
      <h1 className="settings-page-title">Appearance</h1>

      <SettingsCard title="Theme">
        <p className="settings-row-desc settings-theme-hint">
          Choose how MorphIDE looks across the entire app, including the editor and settings.
        </p>
        <div className="theme-picker">
          <button
            type="button"
            className={`theme-option ${settings.theme === 'light' ? 'selected' : ''}`}
            onClick={() => updateSetting('theme', 'light')}
          >
            <div className="theme-preview theme-preview-light">
              <div className="theme-preview-bar" />
              <div className="theme-preview-body" />
            </div>
            <span className="theme-option-label">Light</span>
            <span className="theme-option-desc">Cursor-style light interface</span>
          </button>
          <button
            type="button"
            className={`theme-option ${settings.theme === 'dark' ? 'selected' : ''}`}
            onClick={() => updateSetting('theme', 'dark')}
          >
            <div className="theme-preview theme-preview-dark">
              <div className="theme-preview-bar" />
              <div className="theme-preview-body" />
            </div>
            <span className="theme-option-label">Dark</span>
            <span className="theme-option-desc">Default MorphIDE dark theme</span>
          </button>
        </div>
      </SettingsCard>

      <SettingsCard title="Editor">
        <Toggle
          label="Minimap"
          description="Show code minimap in the editor."
          checked={settings.editorMinimap ?? true}
          onChange={(v) => updateSetting('editorMinimap', v)}
        />
      </SettingsCard>
    </>
  );
}

function ModelsSettings({ settings, updateSetting, showToast }) {
  const [status, setStatus] = useState(null);
  const [checking, setChecking] = useState(false);

  const testConnection = async () => {
    setChecking(true);
    try {
      const result = await checkOllama(settings.ollamaModel || DEFAULT_MODEL, settings.ollamaUrl);
      setStatus(result);
      if (!result.modelFound) {
        showToast(`Ollama is running but "${settings.ollamaModel}" was not found. Run: ollama pull ${settings.ollamaModel}`, 'error');
      } else {
        showToast(`Connected to Ollama — ${settings.ollamaModel} ready`, 'success');
      }
    } catch (err) {
      setStatus({ ok: false, error: err.message });
      showToast(err.message || 'Cannot reach Ollama. Is it running?', 'error');
    } finally {
      setChecking(false);
    }
  };

  useEffect(() => {
    testConnection();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <>
      <h1 className="settings-page-title">Models</h1>

      <SettingsCard title="Ollama (local)">
        <p className="settings-row-desc settings-theme-hint">
          MorphIDE uses your local Ollama server. Default model: <strong>qwen2.5-coder</strong>
        </p>
        <label className="field-label settings-field">
          Model name
          <input
            className="modal-input"
            value={settings.ollamaModel ?? DEFAULT_MODEL}
            onChange={(e) => updateSetting('ollamaModel', e.target.value)}
            placeholder="qwen2.5-coder"
          />
        </label>
        <label className="field-label settings-field">
          Ollama URL (optional)
          <input
            className="modal-input"
            value={settings.ollamaUrl ?? ''}
            onChange={(e) => updateSetting('ollamaUrl', e.target.value)}
            placeholder="http://localhost:11434 (leave empty for default)"
          />
        </label>
        <div className="settings-action-row" style={{ borderTop: 'none', paddingTop: 0 }}>
          <div>
            <div className="settings-row-label">Connection status</div>
            <span className="settings-row-desc">
              {checking
                ? 'Checking…'
                : status?.ok && status.modelFound
                  ? `Connected — ${settings.ollamaModel} available`
                  : status?.ok && !status.modelFound
                    ? 'Ollama running — model not found'
                    : status?.error ?? 'Not connected'}
            </span>
          </div>
          <button type="button" className="settings-btn-outline" onClick={testConnection} disabled={checking}>
            Test connection
          </button>
        </div>
        {status?.models?.length ? (
          <p className="settings-row-desc" style={{ padding: '0 20px 16px', margin: 0 }}>
            Installed models: {status.models.join(', ')}
          </p>
        ) : null}
      </SettingsCard>

      <SettingsCard title="Performance (Qwen / Ollama)">
        <Toggle
          label="Fast agent mode"
          description="Smaller context window and shorter replies — much faster for qwen2.5-coder on CPU."
          checked={settings.agentFastMode !== false}
          onChange={(v) => updateSetting('agentFastMode', v)}
        />
        <p className="settings-row-desc settings-theme-hint" style={{ padding: '0 20px 12px' }}>
          For even faster coding, try a smaller model: <code>qwen2.5-coder:1.5b</code> or <code>qwen2.5:3b</code> via{' '}
          <code>ollama pull</code>.
        </p>
      </SettingsCard>
    </>
  );
}

function PlaceholderSection({ title }) {
  return (
    <>
      <h1 className="settings-page-title">{title}</h1>
      <SettingsCard>
        <p className="settings-placeholder">
          {title} settings will be available in a future MorphIDE update.
        </p>
      </SettingsCard>
    </>
  );
}

export default function SettingsView({
  settings,
  updateSetting,
  auth,
  initialSection = 'general',
  onBack,
  onOpenAccount,
  onUpgrade,
  onLogout,
  showToast,
}) {
  const [section, setSection] = useState(initialSection);
  const [navQuery, setNavQuery] = useState('');

  useEffect(() => {
    setSection(initialSection);
  }, [initialSection]);

  const filteredNav = SETTINGS_NAV.filter((item) =>
    item.label.toLowerCase().includes(navQuery.toLowerCase())
  );

  const renderContent = () => {
    if (section === 'general') {
      return (
        <GeneralSettings
          settings={settings}
          updateSetting={updateSetting}
          auth={auth}
          onOpenAccount={onOpenAccount}
          onUpgrade={onUpgrade}
          onLogout={onLogout}
          showToast={showToast}
        />
      );
    }
    if (section === 'appearance') {
      return <AppearanceSettings settings={settings} updateSetting={updateSetting} />;
    }
    if (section === 'models') {
      return <ModelsSettings settings={settings} updateSetting={updateSetting} showToast={showToast} />;
    }
    const nav = SETTINGS_NAV.find((n) => n.id === section);
    return <PlaceholderSection title={nav?.label ?? 'Settings'} />;
  };

  return (
    <div className="settings-layout">
      <aside className="settings-sidebar">
        <div className="settings-sidebar-top">
          <button type="button" className="settings-back" onClick={onBack} title="Go back">
            <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" width="16" height="16">
              <path d="M10 3L5 8l5 5" />
            </svg>
          </button>
          <div className="settings-search-wrap">
            <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" width="14" height="14">
              <circle cx="7" cy="7" r="4.5" />
              <path d="M10.5 10.5L14 14" />
            </svg>
            <input
              type="search"
              placeholder="Search settings"
              value={navQuery}
              onChange={(e) => setNavQuery(e.target.value)}
            />
          </div>
        </div>

        <nav className="settings-nav">
          {filteredNav.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`settings-nav-item ${section === item.id ? 'active' : ''}`}
              onClick={() => {
                if (item.external) {
                  showToast(`${item.label} — opens in browser when connected.`, 'info');
                  return;
                }
                setSection(item.id);
              }}
            >
              <NavIcon type={item.icon} />
              <span>{item.label}</span>
              {item.external ? (
                <svg className="external-icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" width="12" height="12">
                  <path d="M6 3h7v7M13 3L6 10" />
                </svg>
              ) : null}
            </button>
          ))}
        </nav>

        <div className="settings-user">
          <div className="settings-user-avatar">{auth?.name?.[0]?.toUpperCase() ?? '?'}</div>
          <div className="settings-user-info">
            <span className="settings-user-name">{auth?.name ?? 'Guest'}</span>
            <span className="settings-user-plan">Free Plan</span>
          </div>
          <button
            type="button"
            className="icon-btn"
            title="Settings"
            onClick={() => setSection('general')}
            aria-label="Account settings"
          >
            <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" width="16" height="16">
              <circle cx="8" cy="8" r="2.5" />
              <path d="M8 1v1.5M8 13.5V15M1 8h1.5M13.5 8H15M3.05 3.05l1.06 1.06M11.89 11.89l1.06 1.06M3.05 12.95l1.06-1.06M11.89 4.11l1.06-1.06" />
            </svg>
          </button>
        </div>
      </aside>

      <div className="settings-content">{renderContent()}</div>
    </div>
  );
}
