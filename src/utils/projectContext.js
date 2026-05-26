const LIMITS = {
  full: { maxPerFile: 8000, maxTotal: 48000 },
  compact: { maxPerFile: 3500, maxTotal: 14000 },
  minimal: { maxPerFile: 2000, maxTotal: 6000 },
};

export function buildProjectFileContext(files, activeFile, options = {}) {
  const mode = options.mode ?? 'compact';
  const { maxPerFile, maxTotal } = LIMITS[mode] ?? LIMITS.compact;

  const entries = Object.entries(files);
  let total = 0;
  const parts = [];

  const pathsToInclude = pickFilesToInclude(entries, activeFile, options);

  const sorted = pathsToInclude.sort(([a], [b]) => {
    if (a === activeFile) return -1;
    if (b === activeFile) return 1;
    return a.localeCompare(b);
  });

  for (const [path, content] of sorted) {
    if (total >= maxTotal) {
      const omitted = entries.length - parts.length;
      if (omitted > 0) {
        parts.push(`\n(${omitted} more files omitted — name a file to include it)`);
      }
      break;
    }
    const budget = Math.min(maxPerFile, maxTotal - total);
    const body =
      content.length > budget ? `${content.slice(0, budget)}\n… [truncated]` : content;
    parts.push(`#### ${path}\n\`\`\`\n${body}\n\`\`\``);
    total += body.length;
  }

  return parts.join('\n\n');
}

function pickFilesToInclude(entries, activeFile, options) {
  const userText = (options.userMessage ?? '').toLowerCase();
  const maxFiles = options.maxFiles ?? 12;

  if (entries.length <= maxFiles) return entries;

  const mentioned = entries.filter(([path]) => {
    const base = path.split('/').pop()?.toLowerCase() ?? path.toLowerCase();
    return userText.includes(path.toLowerCase()) || userText.includes(base);
  });

  const active = entries.find(([p]) => p === activeFile);
  const picked = new Map();
  if (active) picked.set(active[0], active[1]);
  for (const e of mentioned) picked.set(e[0], e[1]);

  const rest = entries
    .filter(([p]) => !picked.has(p))
    .sort(([a], [b]) => a.localeCompare(b));

  for (const e of rest) {
    if (picked.size >= maxFiles) break;
    picked.set(e[0], e[1]);
  }

  return [...picked.entries()];
}
