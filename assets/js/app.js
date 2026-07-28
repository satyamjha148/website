/**
 * Application entry point.
 *
 * Order matters: theme first (so nothing flashes), then content, then the
 * behaviours that need the rendered DOM.
 */

import { loadContent } from './content.js';
import { renderAll } from './render.js';
import { initTheme } from './theme.js';
import { initNavigation } from './navigation.js';
import { initAnimations } from './animations.js';
import { initScene3D } from './scene3d.js';
import { initPointer } from './pointer.js';
import { initUI } from './ui.js';
import { $ } from './utils/dom.js';

async function bootstrap() {
    initTheme();

    let content;
    try {
        content = await loadContent();
    } catch (error) {
        console.error('[portfolio] Failed to load content:', error);
        showBootError();
        return;
    }

    renderAll(content);

    initNavigation();
    initAnimations();
    initUI(content);

    // 3D layer — canvas field runs regardless, pointer effects need a mouse
    initScene3D();
    initPointer();

    // Signals success to the fallback timer in index.html
    document.documentElement.setAttribute('data-app-ready', 'true');
}

function showBootError() {
    const banner = $('#bootError');
    if (banner) banner.hidden = false;
}

bootstrap();
