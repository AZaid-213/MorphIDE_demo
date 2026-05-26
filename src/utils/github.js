const TEXT_EXTENSIONS = new Set([
  '.js', '.jsx', '.ts', '.tsx', '.json', '.md', '.html', '.css', '.scss',
  '.xml', '.yml', '.yaml', '.txt', '.vue', '.svelte', '.py', '.php', '.java',
  '.c', '.cpp', '.h', '.go', '.rs', '.sql', '.sh', '.env', '.gitignore',
]);

const MAX_FILES = 30;
const MAX_FILE_BYTES = 120_000;

export function parseRepoUrl(input) {
  const trimmed = input.trim();
  if (!trimmed) return null;

  const patterns = [
    /github\.com[/:]([^/]+)\/([^/.]+)/i,
    /^([^/\s]+)\/([^/\s]+)$/,
  ];

  for (const pattern of patterns) {
    const match = trimmed.match(pattern);
    if (match) return { owner: match[1], repo: match[2].replace(/\.git$/, '') };
  }
  return null;
}

function isTextFile(path) {
  const lower = path.toLowerCase();
  return [...TEXT_EXTENSIONS].some((ext) => lower.endsWith(ext));
}

async function fetchJson(url) {
  const res = await fetch(url, {
    headers: { Accept: 'application/vnd.github+json' },
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || `GitHub API error (${res.status})`);
  }
  return res.json();
}

async function fetchText(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to download ${url}`);
  const text = await res.text();
  if (text.length > MAX_FILE_BYTES) {
    throw new Error(`File too large: ${url}`);
  }
  return text;
}

async function listDirectory(owner, repo, path = '') {
  const segment = path ? `/${path}` : '';
  return fetchJson(
    `https://api.github.com/repos/${owner}/${repo}/contents${segment}`
  );
}

async function collectFiles(owner, repo, path = '', depth = 0) {
  if (depth > 4) return [];

  const entries = await listDirectory(owner, repo, path);
  const items = Array.isArray(entries) ? entries : [entries];
  const files = [];

  for (const item of items) {
    if (files.length >= MAX_FILES) break;

    if (item.type === 'dir') {
      const nested = await collectFiles(owner, repo, item.path, depth + 1);
      files.push(...nested);
      continue;
    }

    if (item.type !== 'file' || !isTextFile(item.path)) continue;
    if (item.size > MAX_FILE_BYTES) continue;

    try {
      const content = await fetchText(item.download_url);
      files.push({ path: item.path.split('/').pop(), fullPath: item.path, content });
    } catch {
      /* skip unreadable files */
    }
  }

  return files;
}

export async function clonePublicRepo(repoInput) {
  const parsed = parseRepoUrl(repoInput);
  if (!parsed) throw new Error('Invalid repo URL. Use https://github.com/owner/repo or owner/repo');

  const { owner, repo } = parsed;
  const files = await collectFiles(owner, repo);

  if (files.length === 0) {
    throw new Error('No readable text files found in this repository.');
  }

  const fileMap = {};
  for (const f of files) {
    fileMap[f.fullPath] = f.content;
  }

  return {
    name: `${owner}/${repo}`,
    path: `github.com/${owner}/${repo}`,
    files: fileMap,
  };
}
