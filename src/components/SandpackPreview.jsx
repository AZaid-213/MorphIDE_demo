import React from 'react';
import { Sandpack } from '@codesandbox/sandpack-react';
import '../styles.css';

function buildSandpackFiles(files) {
  const out = {};
  for (const [path, content] of Object.entries(files)) {
    const key = path.startsWith('/') ? path : `/${path}`;
    out[key] = { code: content };
  }

  // Ensure there is an index.html for static previews
  if (!Object.keys(out).some((p) => p.toLowerCase().endsWith('/index.html'))) {
    if (out['/index.html']) {
      // already set
    } else if (out['/src/App.jsx']) {
      out['/index.js'] = { code: `import React from 'react';\nimport { createRoot } from 'react-dom/client';\nimport App from './src/App.jsx';\nconst root = createRoot(document.getElementById('root'));\nroot.render(<App/>);` };
      out['/public/index.html'] = { code: `<!doctype html>\n<html>\n  <head>\n    <meta charset="utf-8" />\n    <meta name="viewport" content="width=device-width, initial-scale=1" />\n    <title>Preview</title>\n  </head>\n  <body>\n    <div id="root"></div>\n  </body>\n</html>` };
    } else {
      // fallback: wrap first file into index.html if possible
      const first = Object.keys(out)[0];
      out['/index.html'] = out[first];
    }
  }

  return out;
}

export default function SandpackPreview({ files = {}, dependencies = {}, onClose }) {
  const spFiles = buildSandpackFiles(files);

  const customSetup = {
    dependencies: {
      react: '^18.3.1',
      'react-dom': '^18.3.1',
      ...dependencies,
    },
  };

  return (
    <div className="sandpack-modal-backdrop" onClick={onClose} role="presentation">
      <div className="sandpack-modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
        <div className="sandpack-modal-header">
          <h2>Live Preview</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">×</button>
        </div>
        <div className="sandpack-modal-body">
          <Sandpack files={spFiles} template="react" customSetup={customSetup} options={{ showConsole: true, showConsoleButton: true }} />
        </div>
      </div>
    </div>
  );
}
