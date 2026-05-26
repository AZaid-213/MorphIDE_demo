// const templates = {
//   html: {
//     name: 'HTML Starter',
//     previewMode: 'HTML Output',
//     language: 'html',
//     code: `<!DOCTYPE html>
// <html lang="en">
// <head>
//   <meta charset="UTF-8">
//   <meta name="viewport" content="width=device-width, initial-scale=1.0">
//   <title>Cursor IDE Preview</title>
//   <style>
//     body { margin: 0; font-family: Inter, sans-serif; background: #0f172a; color: #e2e8f0; display: grid; place-items: center; height: 100vh; }
//     .hero { text-align: center; }
//     .hero h1 { font-size: clamp(2rem, 4vw, 4rem); margin: 0; }
//     .hero p { color: #94a3b8; }
//   </style>
// </head>
// <body>
//   <div class="hero">
//     <h1>Cursor IDE</h1>
//     <p>Live preview powered by Monaco and an iframe.</p>
//   </div>
// </body>
// </html>`
//   },
//   js: {
//     name: 'JavaScript Function',
//     previewMode: 'HTML Output',
//     language: 'javascript',
//     code: `const greet = (name) => {
//   return `Hello, ${name}!`;
// };

// const element = document.createElement('div');
// element.style.fontFamily = 'Inter, sans-serif';
// element.style.padding = '24px';
// element.style.color = '#e2e8f0';
// element.style.background = '#111827';
// element.style.minHeight = '100vh';
// element.innerHTML = `
//   <h1>${greet('Developer')}</h1>
//   <p>Use the Monaco editor to edit JavaScript and preview the emitted page.</p>
// `;

// document.body.style.margin = '0';
// document.body.appendChild(element);
// `  },
//   react: {
//     name: 'React Component',
//     previewMode: 'HTML Output',
//     language: 'javascript',
//     code: `function App() {
//   return (
//     <div style={{ fontFamily: 'Inter, sans-serif', padding: 24, color: '#e2e8f0' }}>
//       <h1>React Component Preview</h1>
//       <p>Edit the code and refresh preview to see changes.</p>
//     </div>
//   );
// }

// const root = document.createElement('div');
// root.id = 'root';
// document.body.appendChild(root);

// ReactDOM.createRoot(root).render(React.createElement(App));
// `  },
//   markdown: {
//     name: 'Markdown Preview',
//     previewMode: 'Markdown Render',
//     language: 'markdown',
//     code: `# Markdown Preview

// Write **Markdown** here and see it render in the preview pane.

// - Live preview
// - Monaco editing
// - Template generator

// ## Example code block

// \\`\\`\\`js
// console.log('Hello from Markdown!');
// \\`\\`\\`
// `
//   },
//   landing: {
//     name: 'Landing Page',
//     previewMode: 'HTML Output',
//     language: 'html',
//     code: `<!DOCTYPE html>
// <html lang="en">
// <head>
//   <meta charset="UTF-8">
//   <meta name="viewport" content="width=device-width, initial-scale=1.0">
//   <title>Landing Page</title>
//   <style>
//     body { margin: 0; font-family: Inter, sans-serif; background: linear-gradient(135deg, #0f172a 0%, #1e293b 100%); color: #f8fafc; }
//     .page { display: grid; place-items: center; min-height: 100vh; padding: 24px; }
//     .card { max-width: 720px; text-align: center; background: rgba(15,23,42,.88); border: 1px solid rgba(148,163,184,.15); border-radius: 28px; padding: 40px; }
//     .card h1 { margin: 0 0 16px; font-size: clamp(2rem, 4vw, 3.5rem); }
//     .card p { margin: 0 0 24px; color: #cbd5e1; }
//     .buttons { display: inline-flex; gap: 12px; flex-wrap: wrap; justify-content: center; }
//     .button { text-decoration: none; color: #0f172a; background: #38bdf8; padding: 12px 22px; border-radius: 999px; font-weight: 600; }
//   </style>
// </head>
// <body>
//   <div class="page">
//     <div class="card">
//       <h1>Cursor IDE Landing Page</h1>
//       <p>Create templates and preview dynamic pages instantly using Monaco Editor.</p>
//       <div class="buttons">
//         <a class="button" href="#">Explore</a>
//         <a class="button" href="#">Get Started</a>
//       </div>
//     </div>
//   </div>
// </body>
// </html>`
//   }
// };

// const templateSelect = document.getElementById('templateSelect');
// const loadTemplateButton = document.getElementById('loadTemplate');
// const showPreviewButton = document.getElementById('showPreview');
// const togglePreviewButton = document.getElementById('togglePreview');
// const currentTemplateLabel = document.getElementById('currentTemplate');
// const previewModeLabel = document.getElementById('previewMode');
// const previewSection = document.getElementById('previewSection');
// const previewFrame = document.getElementById('previewFrame');
// const markdownPreview = document.getElementById('markdownPreview');

// let editor;
// let activeTemplate = templates.html;
// let previewVisible = true;

// function updateTemplateLabel() {
//   currentTemplateLabel.textContent = activeTemplate.name;
//   previewModeLabel.textContent = activeTemplate.previewMode;
// }

// function applyTemplate(templateKey) {
//   activeTemplate = templates[templateKey] || templates.html;
//   updateTemplateLabel();
//   const model = editor.getModel();
//   if (model) {
//     monaco.editor.setModelLanguage(model, activeTemplate.language);
//     model.setValue(activeTemplate.code);
//   }
// }

// function renderPreview() {
//   const content = editor.getValue();
//   const mode = activeTemplate.language;

//   if (mode === 'markdown') {
//     markdownPreview.classList.remove('hidden');
//     previewFrame.classList.add('hidden');
//     previewModeLabel.textContent = 'Markdown Render';
//     markdownPreview.innerHTML = marked.parse(content);
//     return;
//   }

//   markdownPreview.classList.add('hidden');
//   previewFrame.classList.remove('hidden');
//   previewModeLabel.textContent = activeTemplate.previewMode;

//   const html = buildPreviewHtml(content, mode);
//   previewFrame.srcdoc = html;
// }

// function buildPreviewHtml(code, language) {
//   if (language === 'html') {
//     return code;
//   }

//   if (language === 'javascript') {
//     const usesReact = code.includes('React') || code.includes('ReactDOM');
//     const reactLibraries = usesReact
//       ? `
//         <script src="https://unpkg.com/react@18/umd/react.development.js"></script>
//         <script src="https://unpkg.com/react-dom@18/umd/react-dom.development.js"></script>
//       `
//       : '';

//     return `
//       <!DOCTYPE html>
//       <html lang="en">
//       <head>
//         <meta charset="UTF-8" />
//         <meta name="viewport" content="width=device-width, initial-scale=1.0" />
//         <title>Preview</title>
//       </head>
//       <body style="margin:0; background:#020617; color:#e2e8f0;">
//         ${reactLibraries}
//         <script>
//           try {
//             ${code}
//           } catch (err) {
//             document.body.innerHTML = '<pre style="color:#f87171; padding:20px;">Preview error:\n' + err.message + '</pre>';
//           }
//         </script>
//       </body>
//       </html>
//     `;
//   }

//   return `<pre style="white-space: pre-wrap; color: #f8fafc; padding: 24px; background: #020617;">Preview is only available for HTML or JavaScript templates.</pre>`;
// }

// require.config({ paths: { vs: 'https://cdnjs.cloudflare.com/ajax/libs/monaco-editor/0.49.0/min/vs' } });
// require(['vs/editor/editor.main'], function () {
//   editor = monaco.editor.create(document.getElementById('editor'), {
//     value: activeTemplate.code,
//     language: activeTemplate.language,
//     theme: 'vs-dark',
//     automaticLayout: true,
//     minimap: { enabled: false },
//     fontSize: 14,
//     fontFamily: 'Fira Code, Consolas, monospace',
//     scrollBeyondLastLine: false,
//   });

//   applyTemplate('html');
//   renderPreview();

//   editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KEY_S, function () {
//     renderPreview();
//   });
// });

// loadTemplateButton.addEventListener('click', () => {
//   applyTemplate(templateSelect.value);
//   renderPreview();
// });

// showPreviewButton.addEventListener('click', () => {
//   renderPreview();
// });

// togglePreviewButton.addEventListener('click', () => {
//   previewVisible = !previewVisible;
//   previewSection.style.display = previewVisible ? 'block' : 'none';
//   togglePreviewButton.textContent = previewVisible ? 'Hide Preview' : 'Show Preview';
// });

// window.addEventListener('resize', () => {
//   if (editor) editor.layout();
// });
