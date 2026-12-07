// Единая система локализации Catarse. Английский словарь — обязательный fallback.
import { ru, en } from './locales.js';
import zhCN from './locales/zh-CN.json' with { type: 'json' };
import de from './locales/de.json' with { type: 'json' };

export const LANGUAGE_NAMES = {
  ru: 'Русский', en: 'English', 'zh-CN': '简体中文', de: 'Deutsch',
};
export const LANGUAGE_CODES = Object.keys(LANGUAGE_NAMES);
const dictionaries = { ru, en, 'zh-CN': zhCN, de };
const STORAGE_KEY = 'catarse.lang';
const listeners = new Set();

function normalizeLanguage(value) {
  if (!value) return null;
  const normalized = String(value).toLowerCase();
  if (normalized === 'zh-cn' || normalized.startsWith('zh-hans')) return 'zh-CN';
  if (normalized.startsWith('pt')) return null;
  const code = normalized.split('-')[0];
  return LANGUAGE_CODES.find(item => item.toLowerCase() === code) || null;
}
function detectLanguage() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved && saved in dictionaries) return saved;
  } catch { /* localStorage недоступен */ }
  if (typeof navigator !== 'undefined') {
    const candidates = navigator.languages?.length ? navigator.languages : [navigator.language];
    for (const candidate of candidates) {
      const detected = normalizeLanguage(candidate);
      if (detected) return detected;
    }
  }
  return 'en';
}
let language = detectLanguage();
export function getLanguage() { return language; }
export function t(key, vars = {}) {
  const value = dictionaries[language]?.[key] ?? en[key] ?? ru[key] ?? key;
  return String(value).replace(/\{(\w+)\}/g, (_, name) => vars[name] ?? '');
}
export function onLanguageChange(callback) {
  listeners.add(callback);
  return () => listeners.delete(callback);
}
export function applyTranslations(root = document) {
  document.documentElement.lang = language;
  document.documentElement.dataset.language = language;
  document.title = t('app.title');
  document.querySelector('meta[name="description"]')?.setAttribute('content', t('app.description'));
  root.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t(el.dataset.i18n); });
  root.querySelectorAll('[data-i18n-title]').forEach(el => {
    const text = t(el.dataset.i18nTitle);
    const isDrawingPlaneControl = Boolean(el.closest('#drawingPlaneTools'));
    if (el.hasAttribute('data-custom-tooltip') || isDrawingPlaneControl) {
      // The 3D dock uses exactly one localized tooltip system. Never leave a
      // native title popup behind to compete with the custom Wii-style label.
      el.setAttribute('data-custom-tooltip', '');
      el.dataset.tooltip = text;
      el.removeAttribute('title');
    } else {
      el.title = text;
    }
    el.setAttribute('aria-label', text);
  });
  root.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
    el.placeholder = t(el.dataset.i18nPlaceholder);
  });
}
export function setLanguage(next) {
  if (!(next in dictionaries) || next === language) return;
  language = next;
  try { localStorage.setItem(STORAGE_KEY, next); } catch { /* необязательное сохранение */ }
  applyTranslations();
  listeners.forEach(callback => callback(next));
}
export function toggleLanguage() { setLanguage(language === 'ru' ? 'en' : 'ru'); }
