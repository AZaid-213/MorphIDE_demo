const SETTINGS_KEY = 'morphide-settings';

export const DEFAULT_SETTINGS = {
  theme: 'dark',
  systemNotifications: true,
  warningNotifications: false,
  systemTrayIcon: true,
  completionSound: false,
  dataSharing: 'enabled',
  editorMinimap: true,
  ollamaModel: 'qwen2.5-coder',
  ollamaUrl: '',
  agentFastMode: true,
  agentNumPredict: 2048,
  agentNumCtx: 8192,
};

export function loadSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    return raw ? { ...DEFAULT_SETTINGS, ...JSON.parse(raw) } : { ...DEFAULT_SETTINGS };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings) {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
}
