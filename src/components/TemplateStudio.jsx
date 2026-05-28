import { useCallback, useRef, useState } from 'react';
import { DEFAULT_MODEL, generateWithOllama } from '../utils/ollama';
import {
  buildEditSystemPrompt,
  buildEditUserPrompt,
  buildVariantsSystemPrompt,
  buildVariantsUserPrompt,
  parseTemplateVariants,
  sanitizePreviewHtml,
} from '../utils/templateStudio';
import '../template-studio.css';

export default function TemplateStudio({
  settings,
  ollamaStatus,
  modelName,
  onBack,
  onUseTemplate,
  showToast,
}) {
  const [prompt, setPrompt] = useState('');
  const [variants, setVariants] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [phase, setPhase] = useState('prompt');
  const [loading, setLoading] = useState(false);
  const [statusText, setStatusText] = useState('');
  const [editPrompt, setEditPrompt] = useState('');
  const abortRef = useRef(null);
  const genBufferRef = useRef('');

  const selected = variants.find((v) => v.id === selectedId) ?? null;

  const runGenerate = useCallback(async () => {
    if (!prompt.trim() || loading) return;

    if (ollamaStatus === 'offline') {
      showToast('Start Ollama with `ollama serve` first', 'error');
      return;
    }

    abortRef.current?.abort();
    abortRef.current = new AbortController();
    setLoading(true);
    setStatusText('Generating 5 frontend templates…');
    setVariants([]);
    setSelectedId(null);
    setPhase('generating');

    try {
      const raw = await generateWithOllama({
        model: settings.ollamaModel || DEFAULT_MODEL,
        baseUrl: settings.ollamaUrl,
        system: buildVariantsSystemPrompt(),
        prompt: buildVariantsUserPrompt(prompt),
        settings,
        signal: abortRef.current.signal,
        options: {
          num_predict: 12000,
          num_ctx: 16384,
          temperature: 0.35,
        },
        stream: true,
        onChunk: (full) => {
          genBufferRef.current = full;
          setStatusText(`Receiving… ${full.length} chars`);
        },
      });

      const parsed = parseTemplateVariants(raw);
      if (parsed.length === 0) {
        showToast('Could not parse templates — try a shorter or clearer prompt', 'error');
        setPhase('prompt');
        return;
      }

      setVariants(parsed);
      setPhase('gallery');
      showToast(`Created ${parsed.length} template preview(s)`, 'success');
    } catch (err) {
      if (err.name === 'AbortError') return;
      showToast(err.message || 'Generation failed', 'error');
      setPhase('prompt');
    } finally {
      setLoading(false);
      setStatusText('');
      abortRef.current = null;
    }
  }, [prompt, loading, ollamaStatus, settings, showToast]);

  const runEdit = useCallback(async () => {
    if (!selected?.html || !editPrompt.trim() || loading) return;

    abortRef.current?.abort();
    abortRef.current = new AbortController();
    setLoading(true);
    setStatusText('Applying your edits…');

    try {
      const updated = await generateWithOllama({
        model: settings.ollamaModel || DEFAULT_MODEL,
        baseUrl: settings.ollamaUrl,
        system: buildEditSystemPrompt(),
        prompt: buildEditUserPrompt(selected.html, editPrompt),
        settings,
        signal: abortRef.current.signal,
        options: { num_predict: 6000, temperature: 0.3 },
        stream: true,
        onChunk: (full) => {
          setStatusText(`Receiving edit… ${full.length} chars`);
          setVariants((prev) => prev.map((v) => (v.id === selectedId ? { ...v, html: full } : v)));
        },
      });

      const match = updated.match(/<!DOCTYPE\s+html[\s\S]*?<\/html>/i) ||
        updated.match(/<html[\s\S]*?<\/html>/i);
      const html = match ? match[0].trim() : updated.trim();

      if (!html.includes('<html')) {
        showToast('Edit did not return valid HTML — try again', 'error');
        return;
      }

      setVariants((prev) =>
        prev.map((v) => (v.id === selectedId ? { ...v, html } : v))
      );
      setEditPrompt('');
      showToast('Template updated', 'success');
    } catch (err) {
      if (err.name === 'AbortError') return;
      showToast(err.message || 'Edit failed', 'error');
    } finally {
      setLoading(false);
      setStatusText('');
      abortRef.current = null;
    }
  }, [selected, selectedId, editPrompt, loading, settings, showToast]);

  const cancelRequest = () => {
    abortRef.current?.abort();
    setLoading(false);
    setStatusText('');
    if (phase === 'generating') setPhase('prompt');
  };

  return (
    <div className="template-studio">
      <header className="template-studio-header">
        <button type="button" className="back-btn" onClick={onBack} title="Back">
          ←
        </button>
        <div className="template-studio-title-wrap">
          <h1>Frontend Template Studio</h1>
          <p>Describe a UI — AI builds 5 different designs. Preview, refine with prompts, then open in the editor.</p>
        </div>
        <div className="template-studio-meta">
          <span className={`ollama-status ${ollamaStatus}`} title={ollamaStatus} />
          <span className="agent-model-name">{modelName}</span>
        </div>
      </header>

      {phase === 'prompt' || phase === 'generating' ? (
        <section className="template-prompt-panel">
          <label className="template-prompt-label" htmlFor="template-prompt">
            What should the frontend look like?
          </label>
          <textarea
            id="template-prompt"
            className="template-prompt-input"
            rows={5}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="e.g. Landing page for a coffee shop with menu section, hero image area, and contact form"
            disabled={loading}
          />
          <div className="template-prompt-actions">
            <button
              type="button"
              className="btn primary"
              onClick={runGenerate}
              disabled={loading || !prompt.trim() || ollamaStatus === 'offline'}
            >
              {loading ? 'Generating…' : 'Generate 5 templates'}
            </button>
            {loading ? (
              <button type="button" className="btn secondary" onClick={cancelRequest}>
                Cancel
              </button>
            ) : null}
          </div>
          {statusText ? <p className="template-status">{statusText}</p> : null}
          {ollamaStatus === 'offline' ? (
            <p className="template-hint warn">
              Ollama is offline. Run <code>ollama serve</code> and <code>ollama pull qwen2.5-coder</code> (or your
              model in Settings).
            </p>
          ) : (
            <p className="template-hint">
              Tip: Enable <strong>Fast agent mode</strong> in Settings → Models for quicker coding in the editor.
            </p>
          )}
        </section>
      ) : null}

      {phase === 'gallery' && variants.length > 0 ? (
        <>
          <div className="template-gallery-toolbar">
            <button
              type="button"
              className="btn secondary"
              onClick={() => {
                setPhase('prompt');
                setVariants([]);
                setSelectedId(null);
              }}
            >
              New prompt
            </button>
            <span className="template-gallery-count">{variants.length} templates — click to select</span>
          </div>

          <div className="template-gallery">
            {variants.map((variant) => (
              <button
                key={variant.id}
                type="button"
                className={`template-card ${selectedId === variant.id ? 'selected' : ''}`}
                onClick={() => {
                  setSelectedId(variant.id);
                  setPhase('edit');
                }}
              >
                <div className="template-card-head">
                  <span className="template-card-name">{variant.name}</span>
                  <span className="template-card-action">Select →</span>
                </div>
                <iframe
                  title={`Preview: ${variant.name}`}
                  className="template-preview-frame"
                  sandbox="allow-same-origin"
                  srcDoc={sanitizePreviewHtml(variant.html)}
                />
              </button>
            ))}
          </div>
        </>
      ) : null}

      {phase === 'edit' && selected ? (
        <section className="template-edit-panel">
          <div className="template-edit-toolbar">
            <button type="button" className="btn secondary" onClick={() => setPhase('gallery')}>
              ← All templates
            </button>
            <h2>{selected.name}</h2>
            <button
              type="button"
              className="btn primary"
              onClick={() => onUseTemplate(selected.html, selected.name)}
            >
              Use in project
            </button>
          </div>

          <div className="template-edit-layout">
            <div className="template-edit-preview">
              <iframe
                title={`Edit preview: ${selected.name}`}
                className="template-edit-frame"
                sandbox="allow-same-origin"
                srcDoc={sanitizePreviewHtml(selected.html)}
              />
            </div>
            <aside className="template-edit-sidebar">
              <h3>Edit with prompt</h3>
              <p className="template-edit-desc">
                Describe changes (colors, layout, copy, sections). The AI updates this template only.
              </p>
              <textarea
                className="template-edit-input"
                rows={6}
                value={editPrompt}
                onChange={(e) => setEditPrompt(e.target.value)}
                placeholder="e.g. Make the hero darker, add a pricing table with 3 tiers, use Inter font"
                disabled={loading}
              />
              <div className="template-edit-actions">
                <button
                  type="button"
                  className="btn primary"
                  onClick={runEdit}
                  disabled={loading || !editPrompt.trim()}
                >
                  {loading ? 'Applying…' : 'Apply edit'}
                </button>
                {loading ? (
                  <button type="button" className="btn secondary" onClick={cancelRequest}>
                    Cancel
                  </button>
                ) : null}
              </div>
              {statusText ? <p className="template-status">{statusText}</p> : null}
            </aside>
          </div>
        </section>
      ) : null}
    </div>
  );
}
