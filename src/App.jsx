import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { clonePublicRepo } from './utils/github';
import { downloadFile, readFilesFromInput } from './utils/files';
import {
  addRecentProject,
  loadAuth,
  loadProjectSnapshot,
  loadRecentProjects,
  saveAuth,
  saveProjectSnapshot,
} from './utils/storage';
import { loadSettings, saveSettings } from './utils/settingsStorage';
import { chatWithOllama, checkOllama, DEFAULT_MODEL } from './utils/ollama';
import { AGENT_FILE_INSTRUCTIONS, applyAgentEdits, parseAgentEdits } from './utils/agentEdits';
import { buildProjectFileContext } from './utils/projectContext';
import SettingsView from './components/SettingsView';
import EditorWorkspace from './components/EditorWorkspace';
import TemplateStudio from './components/TemplateStudio';

const MENU_ITEMS = {
  File: [
    { label: 'Open Project…', action: 'openProject' },
    { label: 'Clone Repository…', action: 'cloneRepo' },
    { label: 'New File', action: 'newFile' },
    { label: 'Save', action: 'save', shortcut: 'Ctrl+S' },
    { label: 'Back to Welcome', action: 'welcome' },
  ],
  Edit: [
    { label: 'Undo', action: 'noop' },
    { label: 'Redo', action: 'noop' },
    { label: 'Find in Files', action: 'focusSearch' },
  ],
  View: [
    { label: 'Frontend Template Studio', action: 'templateStudio' },
    { label: 'Explorer', action: 'noop' },
    { label: 'Agent Panel', action: 'noop' },
    { label: 'Appearance', action: 'settingsAppearance' },
  ],
  Settings: [
    { label: 'Open Settings', action: 'settings' },
    { label: 'Appearance', action: 'settingsAppearance' },
    { label: 'Keyboard Shortcuts', action: 'help' },
  ],
  Help: [
    { label: 'Documentation', action: 'help' },
    { label: 'About MorphIDE', action: 'about' },
  ],
};

const DEFAULT_FILES = {
  'index.js': `// Welcome to your project
function greet(name) {
  return \`Hello, \${name}!\`;
}

console.log(greet('Developer'));
`,
  'README.md': `# My Project

Edit files in the Monaco editor. Use the agent panel on the right for prompts.

## Getting started

1. Open or create files from the explorer
2. Save with **Ctrl+S**
3. Switch tabs at the top of the editor
`,
};

const FALLBACK_RECENT = [
  { name: 'sample-project', path: 'Local workspace' },
];

function Modal({ title, children, onClose }) {
  return (
    <div className="modal-backdrop" onClick={onClose} role="presentation">
      <div className="modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
        <div className="modal-header">
          <h2>{title}</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            ×
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function Toast({ message, type }) {
  if (!message) return null;
  return <div className={`toast toast-${type}`}>{message}</div>;
}

function WelcomeView({
  recentProjects,
  onOpenProject,
  onCloneRepo,
  onConnectSSH,
  onOpenRecent,
  onNewAgentWindow,
  onOpenTemplateStudio,
}) {
  return (
    <div className="welcome">
      <div className="welcome-brand">
        <svg className="morphide-logo" viewBox="0 0 140 28" aria-hidden="true">
          <text x="0" y="22" fill="currentColor" fontSize="22" fontWeight="600" fontFamily="Inter, system-ui, sans-serif">
            MorphIDE
          </text>
        </svg>
      </div>

      <div className="quick-actions">
        <button type="button" className="action-card" onClick={onOpenProject}>
          <span className="action-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
              <path d="M3 7v12a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" />
            </svg>
          </span>
          <span className="action-label">Open project</span>
        </button>
        <button type="button" className="action-card" onClick={onCloneRepo}>
          <span className="action-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
              <circle cx="6" cy="6" r="2" />
              <circle cx="6" cy="18" r="2" />
              <circle cx="18" cy="12" r="2" />
              <path d="M6 8v8M8 6h5a4 4 0 014 4v2" />
            </svg>
          </span>
          <span className="action-label">Clone repo</span>
        </button>
        <button type="button" className="action-card" onClick={onConnectSSH}>
          <span className="action-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
              <rect x="2" y="4" width="20" height="16" rx="2" />
              <path d="M6 8h.01M10 8h8M6 12h12M6 16h8" />
            </svg>
          </span>
          <span className="action-label">Connect via SSH</span>
        </button>
        <button type="button" className="action-card action-card-featured" onClick={onOpenTemplateStudio}>
          <span className="action-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
              <rect x="3" y="3" width="8" height="8" rx="1" />
              <rect x="13" y="3" width="8" height="8" rx="1" />
              <rect x="3" y="13" width="8" height="8" rx="1" />
              <rect x="13" y="13" width="8" height="8" rx="1" />
            </svg>
          </span>
          <span className="action-label">Frontend templates (AI)</span>
        </button>
      </div>

      <div className="recent-section">
        <h2 className="recent-title">Recent projects</h2>
        {recentProjects.length === 0 ? (
          <p className="recent-empty">No recent projects yet. Open a folder to get started.</p>
        ) : (
          <ul className="recent-list">
            {recentProjects.map((project) => (
              <li key={`${project.name}-${project.path}`}>
                <button type="button" className="recent-item" onClick={() => onOpenRecent(project)}>
                  <span className="recent-name">{project.name}</span>
                  <span className="recent-path">{project.path}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <p className="welcome-footer">
        <button type="button" className="link-button" onClick={onNewAgentWindow}>
          Try a new window for running parallel agents &gt;
        </button>
      </p>
    </div>
  );
}

function AgentPanel({
  tabs,
  activeTabId,
  onSelectTab,
  onNewTab,
  onCloseTab,
  chatInput,
  setChatInput,
  onSend,
  auth,
  onLogin,
  onLogout,
  isLoading,
  ollamaStatus,
  modelName,
}) {
  const activeTab = tabs.find((t) => t.id === activeTabId) ?? tabs[0];
  const chatEndRef = useRef(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeTab?.messages, isLoading]);

  return (
    <aside className="agent-panel">
      <div className="agent-tabs">
        <div className="agent-tab-list">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              className={`agent-tab ${tab.id === activeTabId ? 'active' : ''}`}
              onClick={() => onSelectTab(tab.id)}
            >
              {tab.title}
              {tabs.length > 1 ? (
                <span
                  className="tab-close"
                  onClick={(e) => {
                    e.stopPropagation();
                    onCloseTab(tab.id);
                  }}
                >
                  ×
                </span>
              ) : null}
            </button>
          ))}
        </div>
        <div className="agent-tab-actions">
          <button type="button" className="icon-btn" title="New agent" aria-label="New agent" onClick={onNewTab}>
            +
          </button>
        </div>
      </div>

      <div className="agent-body">
        <div className="agent-model-bar">
          <span className={`ollama-status ${ollamaStatus}`} title={ollamaStatus} />
          <span className="agent-model-name">{modelName}</span>
        </div>
        {activeTab?.messages.length === 0 ? (
          <div className="agent-empty">
            <p>Ask the agent to plan, build, or edit your code.</p>
            <p className="agent-hint">
              AI reads &amp; edits files automatically. Try: &quot;create app.js with hello world&quot; or /help
            </p>
          </div>
        ) : (
          <div className="chat-log">
            {activeTab.messages.map((msg, i) => (
              <div key={msg.id ?? i} className={`chat-bubble ${msg.role} ${msg.streaming ? 'streaming' : ''}`}>
                <span className="chat-role">{msg.role === 'user' ? 'You' : modelName}</span>
                <p>{msg.text || (msg.streaming ? '…' : '')}</p>
              </div>
            ))}
            {isLoading ? (
              <div className="chat-bubble assistant streaming">
                <span className="chat-role">{modelName}</span>
                <p className="typing-indicator">Thinking…</p>
              </div>
            ) : null}
            <div ref={chatEndRef} />
          </div>
        )}
      </div>

      <div className="agent-input-wrap">
        <textarea
          className="agent-input"
          value={chatInput}
          onChange={(e) => setChatInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              onSend();
            }
          }}
          placeholder="Plan, Build, / for commands — ask anything"
          rows={4}
          disabled={isLoading}
        />
        <div className="agent-input-footer">
          <button
            type="button"
            className="chat-send-btn"
            onClick={onSend}
            disabled={isLoading || !chatInput.trim()}
          >
            {isLoading ? '…' : 'Send'}
          </button>
          {auth ? (
            <>
              <span className="auth-label">Signed in as {auth.name}</span>
              <button type="button" className="login-btn" onClick={onLogout}>
                Log out
              </button>
            </>
          ) : (
            <button type="button" className="login-btn" onClick={onLogin}>
              Log in
            </button>
          )}
        </div>
      </div>
    </aside>
  );
}

function App() {
  const fileInputRef = useRef(null);
  const searchInputRef = useRef(null);

  const [view, setView] = useState('welcome');
  const [projectName, setProjectName] = useState('');
  const [projectPath, setProjectPath] = useState('');
  const [files, setFiles] = useState(DEFAULT_FILES);
  const [openTabs, setOpenTabs] = useState(['index.js']);
  const [activeFile, setActiveFile] = useState('index.js');
  const [dirtyFiles, setDirtyFiles] = useState({});
  const [recentProjects, setRecentProjects] = useState(() => loadRecentProjects());
  const [chatInput, setChatInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [openMenu, setOpenMenu] = useState(null);
  const [toast, setToast] = useState(null);
  const [loading, setLoading] = useState(false);
  const [modal, setModal] = useState(null);
  const [cloneUrl, setCloneUrl] = useState('');
  const [sshForm, setSshForm] = useState({ host: '', user: 'root', port: '22' });
  const [loginForm, setLoginForm] = useState({ email: '', name: '' });
  const [auth, setAuth] = useState(() => loadAuth());
  const [agentTabs, setAgentTabs] = useState([
    { id: '1', title: 'New Agent', messages: [] },
  ]);
  const [activeAgentTab, setActiveAgentTab] = useState('1');
  const [settings, setSettings] = useState(() => loadSettings());
  const [settingsSection, setSettingsSection] = useState('general');
  const [agentLoading, setAgentLoading] = useState(false);
  const [ollamaStatus, setOllamaStatus] = useState('checking');
  const chatAbortRef = useRef(null);

  const showToast = useCallback((message, type = 'info') => {
    if (settings.warningNotifications === false && type === 'error') {
      /* still show errors */
    }
    setToast({ message, type });
    setTimeout(() => setToast(null), 3500);
  }, [settings.warningNotifications]);

  const updateSetting = useCallback((key, value) => {
    setSettings((prev) => {
      const next = { ...prev, [key]: value };
      saveSettings(next);
      return next;
    });
  }, []);

  const editorTheme = settings.theme === 'light' ? 'vs' : 'vs-dark';

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', settings.theme);
    document.documentElement.style.colorScheme = settings.theme;
  }, [settings.theme]);

  useEffect(() => {
    const model = settings.ollamaModel || DEFAULT_MODEL;
    checkOllama(model, settings.ollamaUrl)
      .then((r) => setOllamaStatus(r.modelFound ? 'connected' : 'no-model'))
      .catch(() => setOllamaStatus('offline'));
  }, [settings.ollamaModel, settings.ollamaUrl]);

  const filesRef = useRef(files);
  filesRef.current = files;

  const [lastAutoSave, setLastAutoSave] = useState(null);

  const buildSystemPrompt = useCallback(
    (userMessage = '') => {
    const fileList = Object.keys(files);
    const contextMode = settings.agentFastMode !== false ? 'compact' : 'full';
    const projectFiles = buildProjectFileContext(files, activeFile, {
      mode: contextMode,
      userMessage,
      maxFiles: settings.agentFastMode !== false ? 8 : 12,
    });

    return `You are MorphIDE AI, a coding assistant in MorphIDE (Ollama / ${settings.ollamaModel || DEFAULT_MODEL}).
You can read, create, edit, rename, and delete project files. Changes apply automatically when you use morphide blocks.
${AGENT_FILE_INSTRUCTIONS}

Project: ${projectName || 'untitled'}
Path: ${projectPath || 'local'}
Currently open: ${activeFile || 'none'}
All files: ${fileList.join(', ') || 'none'}

--- PROJECT FILES (read before editing) ---
${projectFiles || '(no files)'}
--- END PROJECT FILES ---`;
  },
    [files, activeFile, projectName, projectPath, settings.ollamaModel, settings.agentFastMode]
  );

  useEffect(() => {
    if (!projectName || view !== 'editor') return undefined;
    const timer = setTimeout(() => {
      saveProjectSnapshot(projectName, files);
      setLastAutoSave(Date.now());
      setDirtyFiles({});
    }, 700);
    return () => clearTimeout(timer);
  }, [files, projectName, view]);

  const openEditorWithProject = useCallback(
    (name, path, fileMap) => {
      const keys = Object.keys(fileMap);
      if (keys.length === 0) {
        showToast('No files found in this project.', 'error');
        return;
      }
      const first = keys[0];
      setProjectName(name);
      setProjectPath(path);
      setFiles(fileMap);
      setOpenTabs([first]);
      setActiveFile(first);
      setDirtyFiles({});
      setView('editor');
      saveProjectSnapshot(name, fileMap);
      const updated = addRecentProject({ name, path });
      setRecentProjects(updated);
      showToast(`Opened project: ${name}`, 'success');
    },
    [showToast]
  );

  const openProjectPicker = () => fileInputRef.current?.click();

  const handleFolderSelect = async (event) => {
    const fileList = event.target.files;
    event.target.value = '';
    if (!fileList?.length) return;

    setLoading(true);
    try {
      const fileMap = await readFilesFromInput(fileList);
      const folderName =
        fileList[0].webkitRelativePath?.split('/')[0] ||
        fileList[0].webkitRelativePath?.split('\\')[0] ||
        'Imported project';
      openEditorWithProject(folderName, 'Local folder', fileMap);
    } catch {
      showToast('Could not read selected files.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const openRecent = (project) => {
    const saved = loadProjectSnapshot(project.name);
    if (saved) {
      openEditorWithProject(project.name, project.path, saved);
      return;
    }
    openEditorWithProject(project.name, project.path, { ...DEFAULT_FILES });
  };

  const handleClone = async () => {
    if (!cloneUrl.trim()) {
      showToast('Enter a GitHub repository URL.', 'error');
      return;
    }
    setLoading(true);
    try {
      const result = await clonePublicRepo(cloneUrl);
      setModal(null);
      setCloneUrl('');
      openEditorWithProject(result.name, result.path, result.files);
    } catch (err) {
      showToast(err.message || 'Clone failed.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleSshConnect = () => {
    if (!sshForm.host.trim()) {
      showToast('Enter a host address.', 'error');
      return;
    }
    const label = `${sshForm.user}@${sshForm.host}:${sshForm.port}`;
    setModal(null);
    openEditorWithProject(
      `SSH: ${sshForm.host}`,
      label,
      {
        'remote.md': `# Remote workspace (prototype)

Connected to: **${label}**

> Full SSH file sync requires MorphIDE Desktop. This workspace lets you edit local files while planning remote changes.

## Next steps
- Edit files here
- Use the agent to generate scripts
- Deploy with your own SSH client
`,
        'deploy.sh': `#!/bin/bash
# Example deploy script for ${sshForm.host}
echo "Connecting to ${sshForm.user}@${sshForm.host}..."
# ssh -p ${sshForm.port} ${sshForm.user}@${sshForm.host}
`,
      }
    );
    showToast(`SSH workspace ready for ${sshForm.host}`, 'success');
  };

  const selectFile = (path) => {
    setActiveFile(path);
    setOpenTabs((tabs) => (tabs.includes(path) ? tabs : [...tabs, path]));
  };

  const closeTab = (path) => {
    setOpenTabs((tabs) => {
      const next = tabs.filter((t) => t !== path);
      if (activeFile === path) setActiveFile(next[0] || '');
      if (next.length === 0) setView('welcome');
      return next;
    });
    setDirtyFiles((d) => {
      const next = { ...d };
      delete next[path];
      return next;
    });
  };

  const updateFile = (value) => {
    if (value === undefined || !activeFile) return;
    setFiles((prev) => ({ ...prev, [activeFile]: value }));
    setDirtyFiles((prev) => ({ ...prev, [activeFile]: true }));
  };

  const saveFile = useCallback(() => {
    if (!activeFile || files[activeFile] === undefined) {
      showToast('No file selected to save.', 'error');
      return;
    }
    downloadFile(activeFile, files[activeFile]);
    setDirtyFiles((prev) => ({ ...prev, [activeFile]: false }));
    if (projectName) saveProjectSnapshot(projectName, files);
    showToast(`Saved ${activeFile}`, 'success');
  }, [activeFile, files, projectName, showToast]);

  const saveAllFiles = useCallback(() => {
    const keys = Object.keys(files);
    if (keys.length === 0) return;
    keys.forEach((key) => downloadFile(key, files[key]));
    setDirtyFiles({});
    if (projectName) saveProjectSnapshot(projectName, files);
    showToast(`Downloaded ${keys.length} file(s)`, 'success');
  }, [files, projectName, showToast]);

  const writeFile = useCallback(
    (path, content, { open = true, markDirty = true } = {}) => {
      if (!path?.trim()) return;
      setFiles((prev) => {
        const next = { ...prev, [path]: content };
        if (projectName) saveProjectSnapshot(projectName, next);
        return next;
      });
      if (open) {
        setActiveFile(path);
        setOpenTabs((tabs) => (tabs.includes(path) ? tabs : [...tabs, path]));
        setView('editor');
      }
      if (markDirty) setDirtyFiles((prev) => ({ ...prev, [path]: true }));
      else setDirtyFiles((prev) => ({ ...prev, [path]: false }));
      setLastAutoSave(Date.now());
    },
    [projectName]
  );

  const renameFile = useCallback(
    (from, to) => {
      const newName = to.trim();
      if (!from || !newName || from === newName) return;
      if (filesRef.current[newName] !== undefined) {
        showToast(`File already exists: ${newName}`, 'error');
        return;
      }
      setFiles((prev) => {
        const next = { ...prev };
        next[newName] = next[from];
        delete next[from];
        if (projectName) saveProjectSnapshot(projectName, next);
        return next;
      });
      setOpenTabs((tabs) => tabs.map((t) => (t === from ? newName : t)));
      setDirtyFiles((d) => {
        const n = { ...d };
        if (n[from]) {
          n[newName] = n[from];
          delete n[from];
        }
        return n;
      });
      if (activeFile === from) setActiveFile(newName);
      setLastAutoSave(Date.now());
      showToast(`Renamed ${from} → ${newName}`, 'success');
    },
    [activeFile, projectName, showToast]
  );

  const deleteFile = useCallback(
    (path) => {
      if (!filesRef.current[path]) return;
      if (!window.confirm(`Delete ${path}?`)) return;
      setFiles((prev) => {
        const next = { ...prev };
        delete next[path];
        if (projectName) saveProjectSnapshot(projectName, next);
        return next;
      });
      setOpenTabs((tabs) => {
        const next = tabs.filter((t) => t !== path);
        if (activeFile === path) setActiveFile(next[0] || '');
        return next;
      });
      setDirtyFiles((d) => {
        const n = { ...d };
        delete n[path];
        return n;
      });
      setLastAutoSave(Date.now());
      showToast(`Deleted ${path}`, 'info');
    },
    [activeFile, projectName, showToast]
  );

  const applyAiEditsToProject = useCallback(
    (responseText, snapshotName) => {
      const parsed = parseAgentEdits(responseText);
      const result = applyAgentEdits(parsed, filesRef.current);
      if (!result.changed) return null;

      setFiles(result.files);
      const saveAs = snapshotName || projectName;
      if (saveAs) saveProjectSnapshot(saveAs, result.files);

      setOpenTabs((tabs) => {
        let next = [...tabs];
        for (const { from, to } of result.renames) {
          next = next.map((t) => (t === from ? to : t));
        }
        for (const del of parsed.deletes) {
          next = next.filter((t) => t !== del);
        }
        for (const w of parsed.writes) {
          if (!next.includes(w.path)) next.push(w.path);
        }
        return next;
      });

      setDirtyFiles((d) => {
        const next = { ...d };
        for (const { from, to } of result.renames) {
          if (next[from]) {
            next[to] = next[from];
            delete next[from];
          }
        }
        for (const w of parsed.writes) delete next[w.path];
        for (const del of parsed.deletes) delete next[del];
        return next;
      });

      const fileToOpen =
        result.openFile || parsed.writes[0]?.path || parsed.opens[0];
      if (fileToOpen && result.files[fileToOpen] !== undefined) {
        setActiveFile(fileToOpen);
        setOpenTabs((tabs) => (tabs.includes(fileToOpen) ? tabs : [...tabs, fileToOpen]));
        setView('editor');
      }

      setLastAutoSave(Date.now());
      return result;
    },
    [projectName]
  );

  const createNewFile = (name, content = '// New file\n') => {
    const base = name || 'untitled';
    let fileName = base.includes('.') ? base : `${base}.js`;
    let i = 1;
    while (filesRef.current[fileName]) {
      fileName = base.includes('.')
        ? base.replace(/(\.[^.]+)$/, `-${i}$1`)
        : `${base}-${i}.js`;
      i += 1;
    }
    writeFile(fileName, content, { open: true, markDirty: true });
    showToast(`Created ${fileName}`, 'success');
  };

  const runMenuAction = (action) => {
    setOpenMenu(null);
    switch (action) {
      case 'openProject':
        openProjectPicker();
        break;
      case 'cloneRepo':
        setModal('clone');
        break;
      case 'newFile':
        createNewFile();
        break;
      case 'save':
        saveFile();
        break;
      case 'welcome':
        setView('welcome');
        break;
      case 'focusSearch':
        searchInputRef.current?.focus();
        break;
      case 'about':
        showToast('MorphIDE — browser IDE prototype with Monaco Editor.', 'info');
        break;
      case 'help':
        showToast('Use /help in the agent panel for commands.', 'info');
        break;
      case 'settings':
        setSettingsSection('general');
        setView('settings');
        break;
      case 'settingsAppearance':
        setSettingsSection('appearance');
        setView('settings');
        break;
      case 'templateStudio':
        setView('templates');
        break;
      default:
        break;
    }
  };

  const updateAgentMessages = (updater) => {
    setAgentTabs((tabs) =>
      tabs.map((tab) =>
        tab.id === activeAgentTab ? { ...tab, messages: updater(tab.messages) } : tab
      )
    );
  };

  const processAgentCommand = (text) => {
    const lower = text.toLowerCase().trim();
    const parts = text.trim().split(/\s+/);

    if (lower === '/help') {
      return `Commands:
/help — this help
/new file [name] — create empty file
/open [filename] — open file in editor
/rename old new — rename file
/save — export current file
/files — list project files

AI (${settings.ollamaModel || DEFAULT_MODEL}): ask to create/edit code; uses morphide blocks and auto-saves.`;
    }
    if (lower.startsWith('/new file') || lower.startsWith('/create')) {
      const name = parts.slice(2).join(' ') || 'untitled.js';
      createNewFile(name);
      return `Created file.`;
    }
    if (lower.startsWith('/open ')) {
      const path = parts.slice(1).join(' ');
      if (filesRef.current[path] !== undefined) {
        selectFile(path);
        setView('editor');
        return `Opened ${path}`;
      }
      return `File not found: ${path}. Available: ${Object.keys(filesRef.current).join(', ')}`;
    }
    if (lower === '/open') {
      openProjectPicker();
      return 'Opening folder picker…';
    }
    if (lower.startsWith('/rename ')) {
      const from = parts[1];
      const to = parts.slice(2).join(' ');
      if (from && to) {
        renameFile(from, to);
        return `Renamed ${from} → ${to}`;
      }
      return 'Usage: /rename oldname.js newname.js';
    }
    if (lower === '/save') {
      saveFile();
      return `Saved ${activeFile || 'current file'}.`;
    }
    if (lower === '/files') {
      return `Project files:\n${Object.keys(filesRef.current).join('\n') || 'none'}`;
    }
    if (lower.includes('theme') || lower.includes('style')) {
      return 'Use Settings → Appearance for light/dark theme.';
    }
    return null;
  };

  const updateLastAssistantMessage = (text, streaming = true) => {
    setAgentTabs((tabs) =>
      tabs.map((tab) => {
        if (tab.id !== activeAgentTab) return tab;
        const msgs = [...tab.messages];
        const last = msgs[msgs.length - 1];
        if (last?.role === 'assistant') {
          msgs[msgs.length - 1] = { ...last, text, streaming };
        }
        return { ...tab, messages: msgs };
      })
    );
  };

  const sendChat = async () => {
    if (!chatInput.trim() || agentLoading) return;
    const text = chatInput.trim();
    setChatInput('');

    const userMsg = { id: `u-${Date.now()}`, role: 'user', text };
    updateAgentMessages((msgs) => [...msgs, userMsg]);

    const slashReply = processAgentCommand(text);
    if (slashReply !== null) {
      updateAgentMessages((msgs) => [
        ...msgs,
        { id: `a-${Date.now()}`, role: 'assistant', text: slashReply },
      ]);
      if (settings.completionSound) {
        try {
          const ctx = new AudioContext();
          const osc = ctx.createOscillator();
          osc.connect(ctx.destination);
          osc.frequency.value = 520;
          osc.start();
          osc.stop(ctx.currentTime + 0.1);
        } catch {
          /* ignore */
        }
      }
      if (settings.systemNotifications) {
        showToast('Agent replied', 'info');
      }
      return;
    }

    if (ollamaStatus === 'offline') {
      updateAgentMessages((msgs) => [
        ...msgs,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: 'Ollama is not running. Start it with `ollama serve`, then run `ollama pull qwen2.5-coder`.',
        },
      ]);
      showToast('Ollama offline — start Ollama first', 'error');
      return;
    }

    const assistantId = `a-${Date.now()}`;
    updateAgentMessages((msgs) => [
      ...msgs,
      { id: assistantId, role: 'assistant', text: '', streaming: true },
    ]);

    setAgentLoading(true);
    chatAbortRef.current?.abort();
    chatAbortRef.current = new AbortController();

    const tab = agentTabs.find((t) => t.id === activeAgentTab);
    const history = [
      ...(tab?.messages ?? []).filter(
        (m) => (m.role === 'user' || m.role === 'assistant') && m.text?.trim()
      ),
      userMsg,
    ].slice(-12);

    try {
      const responseText = await chatWithOllama({
        model: settings.ollamaModel || DEFAULT_MODEL,
        baseUrl: settings.ollamaUrl,
        history,
        systemPrompt: buildSystemPrompt(text),
        settings,
        signal: chatAbortRef.current.signal,
        onChunk: (full) => updateLastAssistantMessage(full, true),
      });

      setAgentTabs((tabs) =>
        tabs.map((t) => {
          if (t.id !== activeAgentTab) return t;
          const msgs = [...t.messages];
          const last = msgs[msgs.length - 1];
          if (last?.role === 'assistant') {
            msgs[msgs.length - 1] = { ...last, streaming: false };
          }
          return { ...t, messages: msgs };
        })
      );

      let snapshotName = projectName;
      if (!snapshotName && parseAgentEdits(responseText || '').writes.length) {
        snapshotName = 'AI Project';
        setProjectName(snapshotName);
        setProjectPath('local');
        setRecentProjects(addRecentProject({ name: snapshotName, path: 'local' }));
      }

      const editResult = applyAiEditsToProject(responseText || '', snapshotName);
      if (editResult?.applied?.length) {
        const summary = editResult.applied.join(' · ');
        showToast(`Files updated: ${summary}`, 'success');
        updateAgentMessages((msgs) => {
          const copy = [...msgs];
          const last = copy[copy.length - 1];
          if (last?.role === 'assistant') {
            copy[copy.length - 1] = {
              ...last,
              text: `${last.text}\n\n✓ **Applied:** ${summary}`,
            };
          }
          return copy;
        });
      }

      if (settings.systemNotifications) showToast('Agent finished', 'info');
      if (settings.completionSound) {
        try {
          const ctx = new AudioContext();
          const osc = ctx.createOscillator();
          osc.connect(ctx.destination);
          osc.frequency.value = 640;
          osc.start();
          osc.stop(ctx.currentTime + 0.12);
        } catch {
          /* ignore */
        }
      }
    } catch (err) {
      if (err.name === 'AbortError') return;
      const message =
        err.message?.includes('fetch')
          ? 'Cannot reach Ollama. Run `ollama serve` and ensure qwen2.5-coder is pulled.'
          : err.message || 'Ollama request failed.';
      updateLastAssistantMessage(message, false);
      showToast(message, 'error');
    } finally {
      setAgentLoading(false);
      chatAbortRef.current = null;
    }
  };

  const addAgentTab = () => {
    const id = String(Date.now());
    setAgentTabs((tabs) => [...tabs, { id, title: `Agent ${tabs.length + 1}`, messages: [] }]);
    setActiveAgentTab(id);
    showToast('New agent tab opened', 'success');
  };

  const closeAgentTab = (id) => {
    setAgentTabs((tabs) => {
      if (tabs.length <= 1) return tabs;
      const next = tabs.filter((t) => t.id !== id);
      if (activeAgentTab === id) setActiveAgentTab(next[0].id);
      return next;
    });
  };

  const handleLogin = () => {
    if (!loginForm.name.trim() && !loginForm.email.trim()) {
      showToast('Enter your name or email.', 'error');
      return;
    }
    const user = {
      name: loginForm.name.trim() || loginForm.email.split('@')[0],
      email: loginForm.email.trim(),
    };
    saveAuth(user);
    setAuth(user);
    setModal(null);
    showToast(`Welcome, ${user.name}!`, 'success');
  };

  const handleLogout = () => {
    saveAuth(null);
    setAuth(null);
    showToast('Logged out', 'info');
  };

  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 's') {
        e.preventDefault();
        if (view === 'editor') saveFile();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [view, saveFile]);

  useEffect(() => {
    const onClick = () => setOpenMenu(null);
    if (openMenu) window.addEventListener('click', onClick);
    return () => window.removeEventListener('click', onClick);
  }, [openMenu]);

  const displayRecent =
    recentProjects.length > 0 ? recentProjects : FALLBACK_RECENT;

  const openSettings = (section = 'general') => {
    setSettingsSection(section);
    setView('settings');
  };

  const useTemplateInProject = useCallback(
    (html, templateName) => {
      const safeName = (templateName || 'template').replace(/[^\w\s-]/g, '').trim() || 'template';
      const fileName = `${safeName.toLowerCase().replace(/\s+/g, '-')}.html`;
      openEditorWithProject('Template Project', 'Template Studio', { [fileName]: html });
      setActiveFile(fileName);
      setOpenTabs([fileName]);
      setView('editor');
      showToast(`Opened ${fileName} in editor`, 'success');
    },
    [openEditorWithProject, showToast]
  );

  const showAgentPanel = view === 'editor' || view === 'welcome';

  return (
    <div className="morphide-app" data-theme={settings.theme}>
      <input
        ref={fileInputRef}
        type="file"
        className="hidden-input"
        webkitdirectory=""
        directory=""
        multiple
        onChange={handleFolderSelect}
      />

      <Toast message={toast?.message} type={toast?.type} />
      {loading ? <div className="loading-overlay">Loading…</div> : null}

      {modal === 'clone' ? (
        <Modal title="Clone repository" onClose={() => setModal(null)}>
          <p className="modal-desc">Enter a public GitHub repo URL or <code>owner/repo</code></p>
          <input
            className="modal-input"
            value={cloneUrl}
            onChange={(e) => setCloneUrl(e.target.value)}
            placeholder="https://github.com/facebook/react"
            onKeyDown={(e) => e.key === 'Enter' && handleClone()}
          />
          <div className="modal-actions">
            <button type="button" className="btn secondary" onClick={() => setModal(null)}>
              Cancel
            </button>
            <button type="button" className="btn primary" onClick={handleClone} disabled={loading}>
              Clone
            </button>
          </div>
        </Modal>
      ) : null}

      {modal === 'ssh' ? (
        <Modal title="Connect via SSH" onClose={() => setModal(null)}>
          <p className="modal-desc">Create a remote workspace (local editing prototype).</p>
          <label className="field-label">
            Host
            <input
              className="modal-input"
              value={sshForm.host}
              onChange={(e) => setSshForm((f) => ({ ...f, host: e.target.value }))}
              placeholder="192.168.1.10 or myserver.com"
            />
          </label>
          <label className="field-label">
            User
            <input
              className="modal-input"
              value={sshForm.user}
              onChange={(e) => setSshForm((f) => ({ ...f, user: e.target.value }))}
              placeholder="root"
            />
          </label>
          <label className="field-label">
            Port
            <input
              className="modal-input"
              value={sshForm.port}
              onChange={(e) => setSshForm((f) => ({ ...f, port: e.target.value }))}
              placeholder="22"
            />
          </label>
          <div className="modal-actions">
            <button type="button" className="btn secondary" onClick={() => setModal(null)}>
              Cancel
            </button>
            <button type="button" className="btn primary" onClick={handleSshConnect}>
              Connect
            </button>
          </div>
        </Modal>
      ) : null}

      {modal === 'login' ? (
        <Modal title="Log in to MorphIDE" onClose={() => setModal(null)}>
          <label className="field-label">
            Name
            <input
              className="modal-input"
              value={loginForm.name}
              onChange={(e) => setLoginForm((f) => ({ ...f, name: e.target.value }))}
              placeholder="Your name"
            />
          </label>
          <label className="field-label">
            Email
            <input
              className="modal-input"
              type="email"
              value={loginForm.email}
              onChange={(e) => setLoginForm((f) => ({ ...f, email: e.target.value }))}
              placeholder="you@example.com"
            />
          </label>
          <div className="modal-actions">
            <button type="button" className="btn secondary" onClick={() => setModal(null)}>
              Cancel
            </button>
            <button type="button" className="btn primary" onClick={handleLogin}>
              Log in
            </button>
          </div>
        </Modal>
      ) : null}

      <header className="titlebar">
        <div className="titlebar-left">
          <button
            type="button"
            className="app-logo"
            title="Back to welcome"
            onClick={() => (view === 'settings' ? setView('welcome') : setView('welcome'))}
            aria-label="MorphIDE home"
          >
            <svg viewBox="0 0 20 20" fill="currentColor">
              <path d="M10 2L3 7v11h5v-6h4v6h5V7L10 2z" />
            </svg>
          </button>
          <nav className="menu-bar" aria-label="Application menu">
            {Object.keys(MENU_ITEMS).map((item) => (
              <div key={item} className="menu-wrap">
                <button
                  type="button"
                  className={`menu-item ${openMenu === item ? 'open' : ''}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    setOpenMenu(openMenu === item ? null : item);
                  }}
                >
                  {item}
                </button>
                {openMenu === item ? (
                  <div className="menu-dropdown">
                    {MENU_ITEMS[item].map((entry) => (
                      <button
                        key={entry.label}
                        type="button"
                        className="menu-dropdown-item"
                        onClick={() => runMenuAction(entry.action)}
                      >
                        <span>{entry.label}</span>
                        {entry.shortcut ? <span className="shortcut">{entry.shortcut}</span> : null}
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>
            ))}
            {['Selection', 'Go', 'Run', 'Terminal'].map((item) => (
              <button key={item} type="button" className="menu-item" onClick={() => showToast(`${item} menu — coming soon`, 'info')}>
                {item}
              </button>
            ))}
          </nav>
        </div>

        <div className="titlebar-center">
          <div className="search-box">
            <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
              <circle cx="7" cy="7" r="4.5" />
              <path d="M10.5 10.5L14 14" />
            </svg>
            <input
              ref={searchInputRef}
              type="search"
              placeholder={view === 'editor' ? 'Search in files…' : 'Search'}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="Search"
            />
          </div>
        </div>

        <div className="titlebar-right">
          <button
            type="button"
            className="upgrade-link"
            onClick={() => showToast('MorphIDE Pro — upgrade coming soon.', 'info')}
          >
            Upgrade to Pro
          </button>
          <button
            type="button"
            className="icon-btn"
            title="Settings"
            aria-label="Settings"
            onClick={() => openSettings('general')}
          >
            <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" width="16" height="16">
              <circle cx="8" cy="8" r="2.5" />
              <path d="M8 1v1.5M8 13.5V15M1 8h1.5M13.5 8H15M3.05 3.05l1.06 1.06M11.89 11.89l1.06 1.06M3.05 12.95l1.06-1.06M11.89 4.11l1.06-1.06" />
            </svg>
          </button>
          <button
            type="button"
            className="icon-btn"
            title="Notifications"
            aria-label="Notifications"
            onClick={() => showToast('No new notifications.', 'info')}
          >
            <svg viewBox="0 0 16 16" fill="currentColor">
              <path d="M8 1a4 4 0 00-4 4v2.5L3 10v1h10v-1l-1-2.5V5a4 4 0 00-4-4zm0 14a2 2 0 002-2H6a2 2 0 002 2z" />
            </svg>
          </button>
        </div>
      </header>

      <div
        className={`workspace-row ${view === 'settings' ? 'settings-mode' : ''} ${view === 'templates' ? 'templates-mode' : ''}`}
      >
        <main className="main-area">
          {view === 'welcome' ? (
            <WelcomeView
              recentProjects={displayRecent}
              onOpenProject={openProjectPicker}
              onCloneRepo={() => setModal('clone')}
              onConnectSSH={() => setModal('ssh')}
              onOpenRecent={openRecent}
              onNewAgentWindow={addAgentTab}
              onOpenTemplateStudio={() => setView('templates')}
            />
          ) : view === 'templates' ? (
            <TemplateStudio
              settings={settings}
              ollamaStatus={ollamaStatus}
              modelName={settings.ollamaModel || DEFAULT_MODEL}
              onBack={() => setView('welcome')}
              onUseTemplate={useTemplateInProject}
              showToast={showToast}
            />
          ) : view === 'settings' ? (
            <SettingsView
              settings={settings}
              updateSetting={updateSetting}
              auth={auth}
              initialSection={settingsSection}
              onBack={() => setView('welcome')}
              onOpenAccount={() => {
                if (!auth) setModal('login');
                else showToast(`Account: ${auth.email || auth.name}`, 'info');
              }}
              onUpgrade={() => showToast('MorphIDE Pro — upgrade coming soon.', 'info')}
              onLogout={handleLogout}
              showToast={showToast}
            />
          ) : (
            <EditorWorkspace
              projectName={projectName}
              projectPath={projectPath}
              files={files}
              openTabs={openTabs}
              activeFile={activeFile}
              dirtyFiles={dirtyFiles}
              searchQuery={searchQuery}
              editorTheme={editorTheme}
              editorMinimap={settings.editorMinimap !== false}
              lastAutoSave={lastAutoSave}
              onSelectFile={selectFile}
              onCloseTab={closeTab}
              onUpdateFile={updateFile}
              onSave={saveFile}
              onSaveAll={saveAllFiles}
              onBack={() => setView('welcome')}
              onNewFile={() => createNewFile()}
              onRenameFile={renameFile}
              onDeleteFile={deleteFile}
            />
          )}
        </main>

        {showAgentPanel ? (
        <AgentPanel
          tabs={agentTabs}
          activeTabId={activeAgentTab}
          onSelectTab={setActiveAgentTab}
          onNewTab={addAgentTab}
          onCloseTab={closeAgentTab}
          chatInput={chatInput}
          setChatInput={setChatInput}
          onSend={sendChat}
          auth={auth}
          onLogin={() => setModal('login')}
          onLogout={handleLogout}
          isLoading={agentLoading}
          ollamaStatus={ollamaStatus}
          modelName={settings.ollamaModel || DEFAULT_MODEL}
        />
        ) : null}
      </div>
    </div>
  );
}

export default App;
