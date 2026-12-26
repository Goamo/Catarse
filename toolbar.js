// toolbar.js — панель инструментов: кисти, настройки, фигуры
import {
    brushSettings,
    brushType,
    setBrushType as setGlobalBrushType,
    setBrushColor,
    setBrightness,
    setContrast,
    setFingerDraws
} from './globals.js';
import { applyViewFilter } from './exportImage.js';
import { insertPrimitive } from './primitives.js';
import { t, onLanguageChange } from './i18n.js';
import { updateBrushCursor } from './ui.js';
import { resumeDrawing } from './controls.js';

// === Фигуры ===
const primitives2D = [
    ['square', 'icon-primitive-square'], ['rectangle', 'icon-primitive-rectangle'],
    ['triangle', 'icon-primitive-triangle'], ['equilateralTriangle', 'icon-primitive-eqtriangle'],
    ['circle', 'icon-primitive-circle'], ['ellipse', 'icon-primitive-ellipse'],
    ['star', 'icon-primitive-star'], ['hexagon', 'icon-primitive-hexagon'],
    ['semicircle', 'icon-primitive-semicircle'], ['ring', 'icon-primitive-ring'],
];
const primitives3D = [
    ['cube', 'icon-primitive-cube'], ['sphere', 'icon-primitive-sphere'],
    ['cylinder', 'icon-primitive-cylinder'], ['cone', 'icon-primitive-cone'],
    ['torus', 'icon-primitive-torus'], ['plane', 'icon-primitive-plane'],
];

const $ = (id) => document.getElementById(id);
const MENU_BUTTON_IDS = ['brushButton', 'settingsButton', 'meshButton', 'projectButton', 'exportButton'];
let lastBrush = 'round';

// === Меню ===
function positionPrimitiveMenu() {
    const button = $('meshButton');
    const menu = $('meshDropdown');
    if (!button || !menu || menu.hidden) return;

    // Keep the picker attached to its trigger. The toolbar may be vertical
    // (desktop/portrait) or horizontal (compact layouts), so position from
    // the trigger itself rather than from a presumed top/bottom dock edge.
    const rect = button.getBoundingClientRect();
    const viewport = window.visualViewport;
    const viewportLeft = viewport?.offsetLeft || 0;
    const viewportTop = viewport?.offsetTop || 0;
    const viewportWidth = viewport?.width || window.innerWidth;
    const viewportHeight = viewport?.height || window.innerHeight;
    const margin = 8;
    const gap = 10;
    const width = Math.min(320, Math.max(220, viewportWidth - margin * 2));
    const rightSpace = viewportLeft + viewportWidth - rect.right - gap - margin;
    const leftSpace = rect.left - viewportLeft - gap - margin;

    // Prefer the right side of the button; flip left when the viewport edge
    // leaves insufficient room. This keeps the panel beside the tool dock.
    let left;
    if (rightSpace >= Math.min(220, width)) {
        left = rect.right + gap;
    } else if (leftSpace >= Math.min(220, width)) {
        left = rect.left - width - gap;
    } else {
        left = Math.max(viewportLeft + margin, Math.min(rect.right + gap, viewportLeft + viewportWidth - width - margin));
    }
    left = Math.max(viewportLeft + margin, Math.min(left, viewportLeft + viewportWidth - width - margin));

    const maxHeight = Math.max(160, viewportHeight - margin * 2);
    const measuredHeight = Math.min(menu.scrollHeight || 420, maxHeight);
    const centerY = rect.top + rect.height / 2;
    const top = Math.max(viewportTop + margin, Math.min(centerY - measuredHeight / 2, viewportTop + viewportHeight - measuredHeight - margin));

    menu.classList.add('primitive-picker-floating');
    menu.style.position = 'fixed';
    menu.style.left = `${left}px`;
    menu.style.right = 'auto';
    menu.style.top = `${top}px`;
    menu.style.bottom = 'auto';
    menu.style.width = `${width}px`;
    menu.style.maxHeight = `${maxHeight}px`;
    menu.style.overflowY = 'auto';
}

function toggleMenu(button) {
    const menu = $(button.getAttribute('aria-controls'));
    const open = menu.hidden;
    closeMenus();
    menu.hidden = !open;
    button.setAttribute('aria-expanded', String(open));
    if (open && button.id === 'meshButton') positionPrimitiveMenu();
}

export function closeMenus(restoreFocus = false) {
    for (const id of MENU_BUTTON_IDS) {
        const button = $(id);
        const menu = $(button.getAttribute('aria-controls'));
        if (menu.hidden) continue;
        menu.hidden = true;
        button.setAttribute('aria-expanded', 'false');
        if (restoreFocus) button.focus();
    }
}

// === Кисть ===
export function setBrushType(type) {
    setGlobalBrushType(type);
    const erasing = type === 'eraser';
    if (!erasing) lastBrush = type;

    $('brushButton').classList.toggle('active', !erasing);
    updateBrushLabel();
    $('eraserButton').setAttribute('aria-pressed', String(erasing));
    document.querySelectorAll('.brush-item').forEach(item => {
        item.setAttribute('aria-pressed', String(item.dataset.brushType === type));
    });
    syncSettingsUI();
    updateBrushCursor(null);
}

export function selectDrawingTool(type = lastBrush) {
    resumeDrawing();
    closeMenus(true);
    setBrushType(type);
}

function updateBrushLabel() {
    const button = $('brushButton');
    const label = t('brush.' + lastBrush);
    button.title = label;
    button.setAttribute('aria-label', label);
}

// Ползунки показывают настройки выбранной кисти
function syncSettingsUI() {
    const settings = brushSettings[brushType];
    $('brushThicknessSetting').value = settings.thickness;
    $('brushThicknessValue').value = settings.thickness;
    $('opacitySetting').value = Math.round(settings.opacity * 100);
    $('colorPickerSetting').value = brushSettings[lastBrush].color;
    $('colorPickerSetting').disabled = brushType === 'eraser';
    $('opacitySetting').disabled = brushType === 'eraser';
}

function renderPrimitiveMenu() {
    const fill = (containerId, list) => {
        const container = $(containerId);
        container.innerHTML = '';
        for (const [type, icon] of list) {
            const button = document.createElement('button');
            button.className = 'mesh-item';
            const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
            svg.setAttribute('class', 'icon primitive-icon');
            svg.setAttribute('aria-hidden', 'true');
            const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
            use.setAttribute('href', `#${icon}`);
            svg.appendChild(use);
            const label = document.createElement('span');
            label.className = 'mesh-item-label';
            label.textContent = t('prim.' + type);
            button.append(svg, label);
            button.title = label.textContent;
            button.setAttribute('aria-label', button.title);
            button.setAttribute('type', 'button');
            button.addEventListener('click', () => {
                resumeDrawing();
                insertPrimitive(type);
                closeMenus(true);
            });
            container.appendChild(button);
        }
    };
    fill('meshList2D', primitives2D);
    fill('meshList3D', primitives3D);
}

export function setupToolbar() {
    for (const id of MENU_BUTTON_IDS) {
        const button = $(id);
        button.addEventListener('click', () => {
            const modeChanged = (id === 'brushButton' || id === 'meshButton') && resumeDrawing();
            if (id === 'brushButton' && (brushType === 'eraser' || modeChanged)) {
                closeMenus();
                setBrushType(lastBrush);
                return;
            }
            toggleMenu(button);
        });
    }

    $('eraserButton').addEventListener('click', () => selectDrawingTool('eraser'));
    // Keep aria-controls intact while moving the popup outside the clipped tool dock.
    document.body.appendChild($('meshDropdown'));
    $('meshDropdown').querySelector('.primitive-picker-close')?.addEventListener('click', () => closeMenus(true));
    document.addEventListener('pointerdown', (event) => {
        // The primitive picker is portalled to body; taps inside it must not dismiss it.
        if (!event.target?.closest?.('.tool-wrap, #meshDropdown')) closeMenus();
    });
    const repositionPicker = () => positionPrimitiveMenu();
    window.addEventListener('resize', repositionPicker, { passive: true });
    window.visualViewport?.addEventListener('resize', repositionPicker, { passive: true });
    window.visualViewport?.addEventListener('scroll', repositionPicker, { passive: true });
    $('toolbar').addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && $('toolbar').querySelector('.settings-menu:not([hidden])')) {
            event.stopPropagation();
            closeMenus(true);
        }
    });

    document.querySelectorAll('.brush-item').forEach(item => {
        item.addEventListener('click', () => selectDrawingTool(item.dataset.brushType));
    });

    $('brushThicknessSetting').addEventListener('input', (e) => {
        brushSettings[brushType].thickness = e.target.valueAsNumber;
        $('brushThicknessValue').value = e.target.value;
        updateBrushCursor(null);
    });
    $('colorPickerSetting').addEventListener('input', (e) => setBrushColor(e.target.value));
    $('opacitySetting').addEventListener('input', (e) => {
        brushSettings[brushType].opacity = parseInt(e.target.value, 10) / 100;
    });
    $('brightnessSetting').addEventListener('input', (e) => { setBrightness(e.target.value); applyViewFilter(); });
    $('contrastSetting').addEventListener('input', (e) => { setContrast(e.target.value); applyViewFilter(); });

    // «Рисовать пальцем»: выбор запоминается; перо и мышь рисуют всегда
    let fingerDraws = true;
    try { fingerDraws = localStorage.getItem('catarse.fingerDraws') !== '0'; } catch { /* без localStorage — по умолчанию включено */ }
    $('fingerDrawsSetting').checked = fingerDraws;
    setFingerDraws(fingerDraws);
    $('fingerDrawsSetting').addEventListener('change', (e) => {
        setFingerDraws(e.target.checked);
        try { localStorage.setItem('catarse.fingerDraws', e.target.checked ? '1' : '0'); } catch { /* не страшно */ }
    });

    renderPrimitiveMenu();
    onLanguageChange(renderPrimitiveMenu);
    onLanguageChange(updateBrushLabel);
    setBrushType('round');
}
