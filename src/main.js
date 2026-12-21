/**
 * Entry point: loads styles and boots the game.
 */
import './styles/main.css';
import { Game } from './core/Game.js';
import { registerServiceWorker, setupInstallButton } from './ui/install.js';

const game = new Game(document.getElementById('game-canvas'));
game.start();

// Installable app: offline support (production builds only) and the Install button
if (import.meta.env.PROD) registerServiceWorker();
setupInstallButton();

// Keep the best score if the page is hot-reloaded inside Claude.
const hot = window.claude?.hot;
hot?.snapshot?.(() => ({ best: game.best }));
const restore = (data) => game.restoreBest(data?.best ?? 0);
if (hot?.ready) hot.ready(restore);
else restore(hot?.data);

// Debug handle for the browser console while developing (`npm run dev`).
// Vite strips this from production builds.
if (import.meta.env.DEV) window.canyonDash = game;
