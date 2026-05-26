export function getLanguage(path) {
  if (path.endsWith('.html')) return 'html';
  if (path.endsWith('.css') || path.endsWith('.scss')) return 'css';
  if (path.endsWith('.js') || path.endsWith('.jsx')) return 'javascript';
  if (path.endsWith('.ts') || path.endsWith('.tsx')) return 'typescript';
  if (path.endsWith('.json')) return 'json';
  if (path.endsWith('.md')) return 'markdown';
  if (path.endsWith('.py')) return 'python';
  if (path.endsWith('.php')) return 'php';
  if (path.endsWith('.xml')) return 'xml';
  if (path.endsWith('.yaml') || path.endsWith('.yml')) return 'yaml';
  return 'plaintext';
}

const SKIP_DIRS = new Set(['node_modules', '.git', 'dist', 'build', '.next', 'vendor']);

export async function readFilesFromInput(fileList) {
  const files = Array.from(fileList);
  const result = {};

  for (const file of files) {
    const path = file.webkitRelativePath || file.name;
    const parts = path.split(/[/\\]/);
    if (parts.some((p) => SKIP_DIRS.has(p))) continue;

    const name = parts.length > 1 ? parts.slice(-2).join('/') : file.name;
    if (file.size > 500_000) continue;

    try {
      const content = await file.text();
      const key = name.includes('/') ? name.split('/').pop() : name;
      result[key] = content;
    } catch {
      /* skip binary */
    }
  }

  return result;
}

export function downloadFile(filename, content) {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
