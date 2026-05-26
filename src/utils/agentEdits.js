/**
 * Parse MorphIDE file directives from AI responses and apply them to the project.
 *
 * Formats:
 *   ```morphide:path/to/file.js
 *   full file content
 *   ```
 *   ```morphide-rename:old.js:new.js```
 *   ```morphide-open:file.js```
 *   ```morphide-delete:file.js```
 */

export function parseAgentEdits(text) {
  const writes = [];
  const renames = [];
  const opens = [];
  const deletes = [];

  const writeRe = /```morphide:([^\n`]+)\n([\s\S]*?)```/gi;
  let match;
  while ((match = writeRe.exec(text)) !== null) {
    const path = match[1].trim().replace(/^["']|["']$/g, '');
    if (path) writes.push({ path, content: match[2].replace(/\s+$/, '') });
  }

  const renameRe = /```morphide-rename:([^\n`]+)```/gi;
  while ((match = renameRe.exec(text)) !== null) {
    const parts = match[1].split(':');
    if (parts.length >= 2) {
      const from = parts[0].trim();
      const to = parts.slice(1).join(':').trim();
      if (from && to) renames.push({ from, to });
    }
  }

  const openRe = /```morphide-open:([^\n`]+)```/gi;
  while ((match = openRe.exec(text)) !== null) {
    const path = match[1].trim();
    if (path) opens.push(path);
  }

  const deleteRe = /```morphide-delete:([^\n`]+)```/gi;
  while ((match = deleteRe.exec(text)) !== null) {
    const path = match[1].trim();
    if (path) deletes.push(path);
  }

  // Fallback: ```javascript:file.js or ```file.js
  const altRe = /```(?:(\w+):)?([^\n`]+\.\w+)\n([\s\S]*?)```/gi;
  while ((match = altRe.exec(text)) !== null) {
    const path = match[2].trim();
    if (path && !path.startsWith('morphide')) {
      const already = writes.some((w) => w.path === path);
      if (!already) writes.push({ path, content: match[3].replace(/\s+$/, '') });
    }
  }

  return { writes, renames, opens, deletes };
}

export function applyAgentEdits(parsed, currentFiles) {
  let files = { ...currentFiles };
  const applied = [];
  let openFile = null;

  for (const { path, content } of parsed.writes) {
    const isNew = files[path] === undefined;
    files[path] = content;
    applied.push(isNew ? `Created ${path}` : `Updated ${path}`);
    if (!openFile) openFile = path;
  }

  for (const { from, to } of parsed.renames) {
    if (files[from] !== undefined && from !== to) {
      files[to] = files[from];
      delete files[from];
      applied.push(`Renamed ${from} → ${to}`);
      if (openFile === from) openFile = to;
    }
  }

  for (const path of parsed.deletes) {
    if (files[path] !== undefined) {
      delete files[path];
      applied.push(`Deleted ${path}`);
    }
  }

  for (const path of parsed.opens) {
    if (files[path] !== undefined) openFile = path;
  }

  if (parsed.opens.length && !openFile) {
    const first = parsed.opens.find((p) => files[p] !== undefined);
    if (first) openFile = first;
  }

  return {
    files,
    openFile,
    applied,
    changed: applied.length > 0,
    renames: parsed.renames,
    deleted: parsed.deletes,
  };
}

export const AGENT_FILE_INSTRUCTIONS = `
FILE EDITING (required when creating or changing code):
Use these exact fenced blocks so MorphIDE applies changes automatically:

1. Create or replace a file (always full file content, not a diff):
\`\`\`morphide:filename.ext
entire file contents here
\`\`\`

2. Rename: \`\`\`morphide-rename:oldname.js:newname.js\`\`\`
3. Open in editor after edit: \`\`\`morphide-open:filename.ext\`\`\`
4. Delete: \`\`\`morphide-delete:filename.ext\`\`\`

Rules:
- Read the project files below before editing.
- When the user asks to change code, output the complete updated file(s).
- Use correct file extensions. Prefer morphide: blocks over plain markdown.
- Brief explanation outside blocks; put code only inside morphide blocks.
`;
