// penSettings.js — настройки пера, общие для всех проектов Catarse

const STORAGE_KEY = 'catarse.penSettings';

const DEFAULTS = Object.freeze({
  pressureCurve: 0.7,
  pressureSmoothing: 0.5,
});

let settings = loadSettings();

function loadSettings() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');

    return {
      pressureCurve: clamp(saved.pressureCurve ?? DEFAULTS.pressureCurve, 0.3, 2),
      pressureSmoothing: clamp(saved.pressureSmoothing ?? DEFAULTS.pressureSmoothing, 0.05, 1),
    };
  } catch {
    return { ...DEFAULTS };
  }
}

function clamp(value, min, max) {
  const number = Number(value);
  return Number.isFinite(number)
    ? Math.min(max, Math.max(min, number))
    : min;
}

export function getPenSettings() {
  return { ...settings };
}

export function updatePenSetting(key, value) {
  if (!(key in DEFAULTS)) return;

  const ranges = {
    pressureCurve: [0.3, 2],
    pressureSmoothing: [0.05, 1],
  };

  const [min, max] = ranges[key];
  settings[key] = clamp(value, min, max);

  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Работа без localStorage тоже поддерживается.
  }
}

export function resetPenSettings() {
  settings = { ...DEFAULTS };

  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Настройки останутся действовать до перезагрузки страницы.
  }
}
