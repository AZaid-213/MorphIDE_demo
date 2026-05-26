const DEFAULT_MODEL = 'qwen2.5-coder';

const MAX_HISTORY_MESSAGES = 12;

export function getOllamaBaseUrl(customUrl) {
  if (customUrl?.trim()) return customUrl.trim().replace(/\/$/, '');
  return import.meta.env.DEV ? '/ollama' : 'http://localhost:11434';
}

export function getOllamaOptions(settings = {}, overrides = {}) {
  const fast = settings.agentFastMode !== false;
  return {
    temperature: overrides.temperature ?? (fast ? 0.25 : 0.4),
    top_p: 0.9,
    num_predict: overrides.num_predict ?? settings.agentNumPredict ?? (fast ? 2048 : 4096),
    num_ctx: overrides.num_ctx ?? settings.agentNumCtx ?? (fast ? 8192 : 16384),
    repeat_penalty: 1.05,
    ...overrides,
  };
}

export async function listModels(baseUrl) {
  const res = await fetch(`${baseUrl}/api/tags`);
  if (!res.ok) throw new Error(`Ollama unreachable (${res.status})`);
  const data = await res.json();
  return data.models ?? [];
}

export async function checkOllama(model, baseUrl) {
  const url = getOllamaBaseUrl(baseUrl);
  const models = await listModels(url);
  const names = models.map((m) => m.name?.split(':')[0] ?? m.name);
  const modelBase = model.split(':')[0];
  const found = names.some((n) => n === modelBase || n?.startsWith(modelBase));
  return { ok: true, url, models: names, modelFound: found };
}

function trimHistory(history, limit = MAX_HISTORY_MESSAGES) {
  const filtered = history.filter(
    (m) => (m.role === 'user' || m.role === 'assistant') && m.text?.trim()
  );
  return filtered.slice(-limit);
}

function buildMessages(history, systemPrompt) {
  const messages = [{ role: 'system', content: systemPrompt }];
  for (const msg of trimHistory(history)) {
    messages.push({ role: msg.role, content: msg.text });
  }
  return messages;
}

export function createStreamThrottle(ms = 90) {
  let last = 0;
  let pending = null;
  let latest = '';

  return (text, onUpdate) => {
    latest = text;
    const now = Date.now();
    const flush = () => {
      pending = null;
      last = Date.now();
      onUpdate(latest);
    };

    if (now - last >= ms) {
      flush();
      return;
    }

    if (!pending) {
      pending = setTimeout(flush, ms - (now - last));
    }
  };
}

export async function chatWithOllama({
  model = DEFAULT_MODEL,
  baseUrl,
  history,
  systemPrompt,
  onChunk,
  signal,
  settings,
  options: optionOverrides,
}) {
  const url = getOllamaBaseUrl(baseUrl);
  const messages = buildMessages(history, systemPrompt);
  const options = getOllamaOptions(settings, optionOverrides);

  const res = await fetch(`${url}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model,
      messages,
      stream: Boolean(onChunk),
      options,
      keep_alive: '10m',
    }),
    signal,
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || `Ollama request failed (${res.status})`);
  }

  if (!onChunk) {
    const data = await res.json();
    return data.message?.content ?? '';
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let full = '';
  const throttle = createStreamThrottle(90);

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    const chunk = decoder.decode(value, { stream: true });
    const lines = chunk.split('\n').filter((line) => line.trim());

    for (const line of lines) {
      try {
        const json = JSON.parse(line);
        const part = json.message?.content ?? '';
        if (part) {
          full += part;
          throttle(full, onChunk);
        }
        if (json.done) {
          onChunk(full);
          return full;
        }
      } catch {
        /* skip malformed line */
      }
    }
  }

  onChunk(full);
  return full;
}

/** One-shot generation — faster than chat for template batches (no history). */
export async function generateWithOllama({
  model = DEFAULT_MODEL,
  baseUrl,
  prompt,
  system,
  signal,
  settings,
  options: optionOverrides,
  stream = false,
  onChunk,
}) {
  const url = getOllamaBaseUrl(baseUrl);
  const options = getOllamaOptions(settings, optionOverrides);

  const res = await fetch(`${url}/api/generate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model,
      prompt,
      system,
      stream: stream && Boolean(onChunk),
      options,
      keep_alive: '10m',
    }),
    signal,
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || `Ollama request failed (${res.status})`);
  }

  if (!stream || !onChunk) {
    const data = await res.json();
    return data.response ?? '';
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let full = '';
  const throttle = createStreamThrottle(120);

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    const chunk = decoder.decode(value, { stream: true });
    const lines = chunk.split('\n').filter((line) => line.trim());

    for (const line of lines) {
      try {
        const json = JSON.parse(line);
        const part = json.response ?? '';
        if (part) {
          full += part;
          throttle(full, onChunk);
        }
        if (json.done) {
          onChunk(full);
          return full;
        }
      } catch {
        /* skip */
      }
    }
  }

  onChunk(full);
  return full;
}

export { DEFAULT_MODEL };
