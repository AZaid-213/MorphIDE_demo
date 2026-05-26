const VARIANT_SPLIT = /===VARIANT:\s*(.+?)\s*===/gi;

const STYLE_HINTS = [
  'minimal clean — lots of whitespace, soft neutrals, elegant typography',
  'bold vibrant — strong colors, large hero, energetic gradients',
  'dark professional — dark UI, subtle borders, corporate feel',
  'glassmorphism — frosted cards, blur, modern SaaS aesthetic',
  'playful creative — rounded shapes, illustrations-style accents, friendly copy',
];

export function buildVariantsSystemPrompt() {
  return `You are a senior frontend designer. Output ONLY HTML/CSS frontend templates.
Rules:
- Each variant is a complete standalone HTML document (<!DOCTYPE html> through </html>).
- Use inline <style> in <head> or a single <style> block — no external CSS files.
- No markdown fences, no explanations outside the delimiter format.
- Use realistic placeholder text matching the user's request.
- Make each of the 5 variants visually DISTINCT (layout, colors, typography).

Format exactly:
===VARIANT: Short Style Name===
<!DOCTYPE html>
...
(repeat for 5 variants)`;
}

export function buildVariantsUserPrompt(userPrompt) {
  const hints = STYLE_HINTS.map((h, i) => `${i + 1}. ${h}`).join('\n');
  return `Create exactly 5 different frontend page templates for this request:

"${userPrompt.trim()}"

Style directions (one per variant):
${hints}

Separate each full HTML document with:
===VARIANT: Name===
`;
}

export function buildEditSystemPrompt() {
  return `You are a frontend developer. The user will send an HTML template and edit instructions.
Return ONLY the complete updated HTML document (<!DOCTYPE html> ... </html>).
No markdown, no commentary.`;
}

export function buildEditUserPrompt(html, editPrompt) {
  return `Current HTML:
${html}

Edit request: ${editPrompt.trim()}

Return the full updated HTML only.`;
}

export function parseTemplateVariants(raw) {
  if (!raw?.trim()) return [];

  const variants = [];
  const parts = raw.split(VARIANT_SPLIT);

  if (parts.length > 1) {
    for (let i = 1; i < parts.length; i += 2) {
      const name = parts[i]?.trim() || `Variant ${variants.length + 1}`;
      const body = parts[i + 1] ?? '';
      const html = extractHtmlDocument(body);
      if (html) variants.push({ id: `v-${variants.length}`, name, html });
    }
  }

  if (variants.length === 0) {
    const docs = extractAllHtmlDocuments(raw);
    docs.forEach((html, idx) => {
      variants.push({
        id: `v-${idx}`,
        name: `Template ${idx + 1}`,
        html,
      });
    });
  }

  return variants.slice(0, 5);
}

function extractHtmlDocument(text) {
  const match = text.match(/<!DOCTYPE\s+html[\s\S]*?<\/html>/i);
  if (match) return match[0].trim();
  const htmlTag = text.match(/<html[\s\S]*?<\/html>/i);
  return htmlTag ? htmlTag[0].trim() : null;
}

function extractAllHtmlDocuments(text) {
  const results = [];
  const re = /<!DOCTYPE\s+html[\s\S]*?<\/html>/gi;
  let m;
  while ((m = re.exec(text)) !== null && results.length < 5) {
    results.push(m[0].trim());
  }
  if (results.length === 0) {
    const re2 = /<html[\s\S]*?<\/html>/gi;
    while ((m = re2.exec(text)) !== null && results.length < 5) {
      results.push(m[0].trim());
    }
  }
  return results;
}

export function sanitizePreviewHtml(html) {
  if (!html) return '<p style="padding:24px;font-family:sans-serif;">Empty preview</p>';
  return html.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '');
}
