import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { loadSettings } from './utils/settingsStorage';
import './styles.css';
import './settings.css';

const { theme } = loadSettings();
document.documentElement.setAttribute('data-theme', theme);
document.documentElement.style.colorScheme = theme;

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
