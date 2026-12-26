// Intelligence Core — единая точка маршрутизации интеллектуальных модулей.
// Модули остаются локальными и детерминированными; облачные сервисы не требуются.
const modules = new Map();
const listeners = new Set();
let enabled = true;
let sequence = 0;

export function registerIntelligenceModule(name, module) {
  if (!name || !module || typeof module.handle !== 'function') throw new TypeError('An intelligence module needs a name and handle()');
  if (modules.has(name)) throw new Error(`Intelligence module already registered: ${name}`);
  modules.set(name, Object.freeze({ name, ...module }));
  return () => modules.delete(name);
}

export function listIntelligenceModules() {
  return [...modules.values()].map(({ name, description = '' }) => ({ name, description }));
}

export function setIntelligenceEnabled(value) {
  enabled = Boolean(value);
  listeners.forEach(listener => listener({ type: 'enabled', enabled }));
}
export function isIntelligenceEnabled() { return enabled; }
export function onIntelligenceEvent(listener) { listeners.add(listener); return () => listeners.delete(listener); }

export async function dispatchIntelligence(request, context = {}) {
  const id = `intel-${++sequence}`;
  if (!enabled) return { id, ok: false, code: 'disabled', message: 'Интеллектуальная подсистема отключена.' };
  const text = String(request ?? '').trim();
  if (!text) return { id, ok: false, code: 'empty-request', message: 'Введите запрос.' };
  const task = [...modules.values()]
    .map(module => ({ module, score: Number(module.match?.(text, context) ?? 0) }))
    .filter(item => item.score > 0)
    .sort((a, b) => b.score - a.score)[0];
  if (!task) return { id, ok: false, code: 'no-handler', message: 'Пока не умею надёжно выполнить такой запрос. Попробуйте спросить о сцене, выбранном объекте или найти фигуру.' };
  try {
    const result = await task.module.handle({ id, request: text, context });
    const response = { id, module: task.module.name, ok: true, ...result };
    listeners.forEach(listener => listener({ type: 'result', response }));
    return response;
  } catch (error) {
    const response = { id, module: task.module.name, ok: false, code: 'module-error', message: error instanceof Error ? error.message : String(error) };
    listeners.forEach(listener => listener({ type: 'error', response }));
    return response;
  }
}
