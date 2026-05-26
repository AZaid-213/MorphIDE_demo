# MorphIDE Prototype

This project is a browser-first prototype for MorphIDE using React, Vite, and Monaco Editor.

## What is included

- React + Vite application shell
- Monaco editor integration for file editing
- File tabs and project tree navigation
- Live preview iframe for HTML/CSS/JS templates
- Template loader for starter and landing page projects
- Morph theme cards to apply CSS styles instantly
- AI chat panel stub for future integration

## Run locally

1. Open a terminal in `d:\New folder`
2. Run `npm install`
3. Run `npm run dev`
4. Open the local URL shown by Vite

## Project structure

- `index.html` — Vite app entry point
- `package.json` — dependencies and scripts
- `vite.config.js` — Vite React plugin
- `src/main.jsx` — React app mount
- `src/App.jsx` — MorphIDE prototype UI and editor logic
- `src/styles.css` — app styling

## Next steps

- Add real File System Access API integration
- Add AI backend connection for chat and code edits
- Add theme generation using OpenAI/Claude API
- Convert the prototype into Electron for desktop support
