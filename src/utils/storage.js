const RECENT_KEY = 'morphide-recent-projects';
const PROJECTS_KEY = 'morphide-saved-projects';
const AUTH_KEY = 'morphide-auth';

export function loadRecentProjects() {
  try {
    const raw = localStorage.getItem(RECENT_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function addRecentProject(project) {
  const list = loadRecentProjects().filter((p) => p.name !== project.name);
  const next = [{ ...project, openedAt: Date.now() }, ...list].slice(0, 10);
  localStorage.setItem(RECENT_KEY, JSON.stringify(next));
  return next;
}

export function saveProjectSnapshot(name, files) {
  try {
    const raw = localStorage.getItem(PROJECTS_KEY);
    const all = raw ? JSON.parse(raw) : {};
    all[name] = { files, savedAt: Date.now() };
    localStorage.setItem(PROJECTS_KEY, JSON.stringify(all));
  } catch {
    /* ignore quota errors */
  }
}

export function loadProjectSnapshot(name) {
  try {
    const raw = localStorage.getItem(PROJECTS_KEY);
    const all = raw ? JSON.parse(raw) : {};
    return all[name]?.files ?? null;
  } catch {
    return null;
  }
}

export function loadAuth() {
  try {
    const raw = localStorage.getItem(AUTH_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function saveAuth(user) {
  if (user) localStorage.setItem(AUTH_KEY, JSON.stringify(user));
  else localStorage.removeItem(AUTH_KEY);
}
