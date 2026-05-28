import { useMemo, useState } from 'react';
import Editor from '@monaco-editor/react';
import { getLanguage } from '../utils/files';
import SandpackPreview from './SandpackPreview';

export default function EditorWorkspace({
  projectName,
  projectPath,
  files,
  openTabs,
  activeFile,
  dirtyFiles,
  searchQuery,
  editorTheme,
  editorMinimap,
  lastAutoSave,
  onSelectFile,
  onCloseTab,
  onUpdateFile,
  onSave,
  onSaveAll,
  onBack,
  onNewFile,
  onRenameFile,
  onDeleteFile,
}) {
  const [renaming, setRenaming] = useState(null);
  const [renameValue, setRenameValue] = useState('');

  const fileList = useMemo(() => Object.keys(files).sort(), [files]);
  const activeContent = files[activeFile] ?? '';

  const filteredFiles = useMemo(() => {
    if (!searchQuery.trim()) return fileList;
    const q = searchQuery.toLowerCase();
    return fileList.filter(
      (path) =>
        path.toLowerCase().includes(q) ||
        (files[path] && files[path].toLowerCase().includes(q))
    );
  }, [fileList, files, searchQuery]);

  const submitRename = () => {
    if (!renaming) return;
    const next = renameValue.trim();
    if (next && next !== renaming) {
      onRenameFile(renaming, next);
    }
    setRenaming(null);
    setRenameValue('');
  };

  const savedLabel = lastAutoSave
    ? `Auto-saved ${new Date(lastAutoSave).toLocaleTimeString()}`
    : '';
  const [showPreview, setShowPreview] = useState(false);

  return (
    <div className="editor-workspace">
      <aside className="explorer">
        <div className="explorer-header">
          <button type="button" className="back-btn" onClick={onBack} title="Back to welcome">
            ←
          </button>
          <span className="explorer-title" title={projectPath}>
            {projectName}
          </span>
        </div>
        <div className="explorer-actions">
          <button type="button" className="explorer-btn" onClick={onNewFile}>
            + New file
          </button>
        </div>
        <ul className="file-tree">
          {filteredFiles.length === 0 ? (
            <li className="tree-empty">No files match search</li>
          ) : (
            filteredFiles.map((path) => (
              <li key={path} className="file-tree-row">
                {renaming === path ? (
                  <input
                    className="rename-input"
                    value={renameValue}
                    onChange={(e) => setRenameValue(e.target.value)}
                    onBlur={submitRename}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') submitRename();
                      if (e.key === 'Escape') {
                        setRenaming(null);
                        setRenameValue('');
                      }
                    }}
                    autoFocus
                  />
                ) : (
                  <>
                    <button
                      type="button"
                      className={`tree-item ${path === activeFile ? 'selected' : ''}`}
                      onClick={() => onSelectFile(path)}
                      onDoubleClick={() => {
                        setRenaming(path);
                        setRenameValue(path);
                      }}
                      title="Double-click to rename"
                    >
                      {path}
                      {dirtyFiles[path] ? <span className="dirty-dot" /> : null}
                    </button>
                    <div className="file-row-actions">
                      <button
                        type="button"
                        className="file-action-btn"
                        title="Rename"
                        onClick={() => {
                          setRenaming(path);
                          setRenameValue(path);
                        }}
                      >
                        ✎
                      </button>
                      <button
                        type="button"
                        className="file-action-btn danger"
                        title="Delete"
                        onClick={() => onDeleteFile(path)}
                      >
                        ×
                      </button>
                    </div>
                  </>
                )}
              </li>
            ))
          )}
        </ul>
      </aside>

      <section className="editor-main">
        <div className="editor-tabs">
          {openTabs.length === 0 ? (
            <span className="no-tabs">No open files</span>
          ) : (
            openTabs.map((path) => (
              <button
                key={path}
                type="button"
                className={`editor-tab ${path === activeFile ? 'active' : ''}`}
                onClick={() => onSelectFile(path)}
              >
                {path}
                {dirtyFiles[path] ? <span className="dirty-dot" /> : null}
                <span
                  className="tab-close"
                  role="button"
                  tabIndex={0}
                  onClick={(e) => {
                    e.stopPropagation();
                    onCloseTab(path);
                  }}
                  onKeyDown={(e) => e.key === 'Enter' && onCloseTab(path)}
                >
                  ×
                </span>
              </button>
            ))
          )}
        </div>

        <div className="editor-container">
          {activeFile && files[activeFile] !== undefined ? (
            <Editor
              height="100%"
              language={getLanguage(activeFile)}
              value={activeContent}
              onChange={onUpdateFile}
              theme={editorTheme}
              options={{
                minimap: { enabled: editorMinimap },
                fontSize: 14,
                fontFamily: "'JetBrains Mono', 'Fira Code', Consolas, monospace",
                automaticLayout: true,
                scrollBeyondLastLine: false,
                padding: { top: 12 },
                lineNumbers: 'on',
                renderLineHighlight: 'line',
                cursorBlinking: 'smooth',
                smoothScrolling: true,
              }}
            />
          ) : (
            <div className="editor-placeholder">Select a file from the explorer or ask the AI to create one.</div>
          )}
        </div>

        <div className="status-bar">
          <span>{activeFile || '—'}</span>
          <span>{activeFile ? getLanguage(activeFile) : ''}</span>
          <span className="status-path">{savedLabel || projectPath}</span>
          <button type="button" className="status-save" onClick={onSave}>
            Save
          </button>
          <button type="button" className="status-save secondary" onClick={onSaveAll}>
            Export all
          </button>
          <button type="button" className="status-save" onClick={() => setShowPreview(true)}>
            Preview
          </button>
        </div>
      </section>
    </div>
    {showPreview ? (
      <SandpackPreview files={files} onClose={() => setShowPreview(false)} />
    ) : null}
  );
}
