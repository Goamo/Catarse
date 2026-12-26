import { dispatchIntelligence, registerIntelligenceModule, listIntelligenceModules } from './intelligenceCore.js';
import { describeScene, searchScene, selectSearchResult } from './sceneIntelligence.js';
import { getCurrentContext, describeSelection } from './contextAssistant.js';
import { createActionPlan } from './actionPlanner.js';
import { prepareGeometryAction, applyPreparedGeometryAction } from './geometryAssistant.js';
import { recognizeCanvasSketch } from './visionIntegration.js';
import { getLanguage, onLanguageChange } from './i18n.js';
import { matchesCapabilityRequest } from './assistantIntents.js';

let pendingAction = null;
let initialized = false;
const $ = id => document.getElementById(id);
const words = {
  ru: { title: 'Catarse Intelligence', workspaceTitle: 'Управление проектом', tabScene: 'Слои и объекты', tabResources: 'Ресурсы', resourcesTitle: 'Ресурсы проекта', resourcesHint: 'Здесь будет единый каталог изображений, материалов и других подключённых ресурсов. В этой версии отдельный менеджер ресурсов ещё не подключён.', tabAI: 'Интеллект', tabGeometry: 'Геометрия', tabProperties: 'Свойства', tabCameras: 'Камеры и свет', propertiesTitle: 'Свойства объекта', propertiesHint: 'Выберите объект в сцене, чтобы просмотреть его контекст и доступные параметры.', hint: 'Помощник понимает текущую сцену и доступные инструменты.', placeholder: 'Например: найди шар, что на сцене?', send: 'Отправить', scene: 'Обзор сцены', selected: 'Выбранное', vision: 'Распознать эскиз', enabled: 'Интеллект включён', disabled: 'Интеллект выключен', welcome: 'Привет! Я локальный помощник Catarse. Могу описать сцену, найти объекты, объяснить выбранную геометрию, подготовить план или распознать простой эскиз.', apply: 'Подтвердить и применить', cancel: 'Отмена', plan: 'План действий', noResults: 'Ничего не найдено.' },
  en: { title: 'Catarse Intelligence', workspaceTitle: 'Project management', tabScene: 'Layers & objects', tabResources: 'Resources', resourcesTitle: 'Project resources', resourcesHint: 'A unified browser for images, materials and other linked assets will live here. A dedicated resource manager is not connected in this build yet.', tabAI: 'Intelligence', tabGeometry: 'Geometry', tabProperties: 'Properties', tabCameras: 'Cameras & lights', propertiesTitle: 'Object properties', propertiesHint: 'Select an object in the scene to inspect its context and available parameters.', hint: 'The assistant reads the current scene and available tools.', placeholder: 'For example: find sphere, describe the scene…', send: 'Send', scene: 'Scene overview', selected: 'Selection', vision: 'Recognize sketch', enabled: 'Intelligence on', disabled: 'Intelligence off', welcome: 'Hello! I am Catarse’s local assistant. I can describe the scene, find objects, explain the selection, prepare a plan or recognize a simple sketch.', apply: 'Confirm and apply', cancel: 'Cancel', plan: 'Action plan', noResults: 'No matches found.' },
  'zh-CN': { title: 'Catarse 智能助手', workspaceTitle: '项目管理', tabScene: '图层与对象', tabResources: '资源', resourcesTitle: '项目资源', resourcesHint: '这里将集中管理图像、材质和其他已关联资源。此版本尚未接入独立资源管理器。', tabAI: '智能助手', tabGeometry: '几何', tabProperties: '属性', tabCameras: '相机与灯光', propertiesTitle: '对象属性', propertiesHint: '选择场景中的对象以查看上下文和可用参数。', hint: '助手读取当前场景和可用工具。', placeholder: '例如：查找球体、描述场景…', send: '发送', scene: '场景概览', selected: '当前选择', vision: '识别草图', enabled: '智能功能已开启', disabled: '智能功能已关闭', welcome: '你好！我是 Catarse 本地助手。', apply: '确认并应用', cancel: '取消', plan: '操作计划', noResults: '未找到匹配项。' },
  de: { title: 'Catarse Intelligence', workspaceTitle: 'Projektverwaltung', tabScene: 'Ebenen & Objekte', tabResources: 'Ressourcen', resourcesTitle: 'Projektressourcen', resourcesHint: 'Hier entsteht eine zentrale Übersicht für Bilder, Materialien und weitere verknüpfte Ressourcen. In diesem Build ist noch kein eigener Ressourcenmanager angebunden.', tabAI: 'Intelligenz', tabGeometry: 'Geometrie', tabProperties: 'Eigenschaften', tabCameras: 'Kameras & Licht', propertiesTitle: 'Objekteigenschaften', propertiesHint: 'Wähle ein Objekt in der Szene, um Kontext und verfügbare Parameter anzuzeigen.', hint: 'Der Assistent liest die aktuelle Szene und verfügbare Werkzeuge.', placeholder: 'Zum Beispiel: Kugel finden, Szene beschreiben…', send: 'Senden', scene: 'Szenenübersicht', selected: 'Auswahl', vision: 'Skizze erkennen', enabled: 'Intelligenz an', disabled: 'Intelligenz aus', welcome: 'Hallo! Ich bin der lokale Catarse-Assistent.', apply: 'Bestätigen und anwenden', cancel: 'Abbrechen', plan: 'Aktionsplan', noResults: 'Keine Treffer gefunden.' },
};
function tr(key) { return (words[getLanguage()] ?? words.en)[key] ?? words.en[key] ?? key; }
function addMessage(text, role = 'assistant', extra = null, targetHost = null) {
  const host = targetHost || $('assistantMessages'); if (!host) return;
  const item = document.createElement('article'); item.className = `assistant-message is-${role}`;
  const body = document.createElement('div'); body.className = 'assistant-message-body'; body.textContent = text;
  item.append(body);
  if (extra?.type === 'search') {
    const list = document.createElement('div'); list.className = 'assistant-result-list';
    for (const result of extra.results.slice(0, 12)) {
      const button = document.createElement('button'); button.type = 'button';
      button.textContent = `${result.name} · ${result.layerName}`;
      button.addEventListener('click', () => { if (selectSearchResult(result)) addMessage(`Выбран объект: ${result.name}.`, 'assistant'); else addMessage(`Объект «${result.name}» скрыт или заблокирован. Сначала сделайте его доступным в панели слоёв.`, 'assistant'); });
      list.append(button);
    }
    item.append(list);
  }
  if (extra?.type === 'action') {
    const actions = document.createElement('div'); actions.className = 'assistant-message-actions';
    const apply = document.createElement('button'); apply.type = 'button'; apply.className = 'assistant-primary'; apply.textContent = tr('apply');
    apply.addEventListener('click', () => {
      try { applyPreparedGeometryAction(extra.action); pendingAction = null; addMessage('Операция применена. Её можно отменить штатной командой Undo.', 'assistant'); actions.remove(); }
      catch (error) { addMessage(`Не удалось применить операцию: ${error.message}`, 'assistant'); }
    });
    const cancel = document.createElement('button'); cancel.type = 'button'; cancel.textContent = tr('cancel'); cancel.addEventListener('click', () => { pendingAction = null; actions.remove(); addMessage('Операция отменена. Сцена не изменена.', 'assistant'); });
    actions.append(apply, cancel); item.append(actions); pendingAction = extra.action;
  }
  host.append(item); host.scrollTop = host.scrollHeight;
}

function setAssistantSearchMode(isOpen) {
  const search = document.querySelector('#objectPanel .smart-search');
  const results = document.getElementById('smartSearchResults');
  const searchInput = document.getElementById('smartSearchInput');
  if (search) {
    search.hidden = Boolean(isOpen);
    search.setAttribute('aria-hidden', String(Boolean(isOpen)));
    if (searchInput) {
      searchInput.disabled = Boolean(isOpen);
      if (isOpen) searchInput.blur();
    }
  }
  if (results) {
    results.hidden = true;
    results.setAttribute('aria-hidden', String(Boolean(isOpen)));
  }
  document.body.classList.toggle('assistant-search-active', Boolean(isOpen));
}

function registerModules() {
  registerIntelligenceModule('capability-assistant', {
    description: 'Объяснение возможностей Catarse Intelligence',
    match: text => matchesCapabilityRequest(text) ? 1000 : 0,
    handle: () => ({ message: [
      'Я могу работать с текущим проектом Catarse в локальном режиме:',
      '• искать объекты по русским и английским названиям;',
      '• описывать сцену, слои и их содержимое;',
      '• учитывать выбранный объект, активный инструмент и режим 2D/3D;',
      '• объяснять доступные геометрические операции и готовить поддерживаемые изменения к подтверждению;',
      '• составлять планы последовательностей действий;',
      '• экспериментально распознавать простые формы на холсте.',
      '',
      'Не все операции уже реализованы: если действие недоступно, я сообщу об ограничении и не буду менять сцену.'
    ].join('\n') }),
  });
  registerIntelligenceModule('scene-intelligence', {
    description: 'Анализ сцены и слоёв', match: text => /сцен|сло|scene|layer|объект.*слое/i.test(text) ? 10 : 0,
    handle: () => ({ message: describeScene() }),
  });
  registerIntelligenceModule('smart-search', {
    description: 'Поиск объектов по именам, типам и слоям', match: text => /найди|поиск|отыщи|find|search|где.*(шар|куб|сфер|объект)/i.test(text) ? 12 : 0,
    handle: ({ request }) => { const results = searchScene(request.replace(/^(найди|отыщи|find|search)\s*/i, '')); return results.length ? { message: `Найдено совпадений: ${results.length}. Выберите результат, чтобы выделить объект.`, extra: { type: 'search', results } } : { message: tr('noResults') }; },
  });
  registerIntelligenceModule('context-assistant', {
    description: 'Контекст выбора и активного инструмента', match: text => /выбран|выделен|что с ним|что с ней|что можно сделать|selection|selected|what can/i.test(text) ? 10 : 0,
    handle: () => ({ message: `${describeSelection()}\n\nКонтекст: режим ${getCurrentContext().mode}; инструмент ${getCurrentContext().activeTool}; слой ${getCurrentContext().activeLayer ?? 'не выбран'}.` }),
  });
  registerIntelligenceModule('geometry-assistant', {
    description: 'Подготовка трансформаций с подтверждением', match: text => /перемест|сдвин|увелич|масштаб|симметр|move|translate|scale|symmetric/i.test(text) ? 11 : 0,
    handle: ({ request, context }) => { const action = prepareGeometryAction(request, context); return action.ok ? { message: `${action.title}\n${action.description}\n\nИзменения пока не внесены. Подтвердите операцию.`, extra: { type: 'action', action } } : { message: action.message }; },
  });
  registerIntelligenceModule('action-planner', {
    description: 'Планирование последовательностей действий', match: text => /создай основу|план|помещен|комнат|дом|здани|room|house|building|симметр/i.test(text) ? 5 : 0,
    handle: ({ request, context }) => { const plan = createActionPlan(request, context); return { message: `${plan.title}\n${plan.steps.map((step, index) => `${index + 1}. ${step}`).join('\n')}${plan.limitation ? `\n\nОграничение: ${plan.limitation}` : ''}${plan.requiresSelection ? '\n\nДля анализа геометрии сначала выберите объект.' : ''}\n\nПлан информационный: автоматически ничего не создано.` }; },
  });
  registerIntelligenceModule('vision-integration', {
    description: 'Экспериментальное распознавание простых эскизов', match: text => /распозн|определи.*форм|recognize.*sketch|identify.*shape/i.test(text) ? 13 : 0,
    handle: async () => {
      const result = await recognizeCanvasSketch(document.getElementById('unifiedCanvas'));
      const confidence = Math.round(result.prediction.confidence * 100);
      return { message: `Предположение: ${result.prediction.label} (${confidence}% условного распределения модели).\nДругие варианты: ${result.alternatives.map(item => `${item.label} ${Math.round(item.confidence * 100)}%`).join(', ')}.\n\n${result.warning}\nРезультат не изменяет сцену.` };
    },
  });
}

async function runRequest(text, targetHost = null) {
  addMessage(text, 'user', null, targetHost);
  const response = await dispatchIntelligence(text, getCurrentContext());
  addMessage(response.message || 'Не удалось обработать запрос.', 'assistant', response.extra, targetHost);
}

async function runVision() {
  const button = $('assistantVisionButton'); button.disabled = true;
  try { await runRequest('Распознай эскиз на холсте'); }
  finally { button.disabled = false; button.textContent = tr('vision'); }
}

export function setupAssistantPanel() {
  if (initialized) return; initialized = true; registerModules();
  const root = document.createElement('section'); root.id = 'assistantPanel'; root.className = 'assistant-panel'; root.setAttribute('aria-label', tr('title'));
  root.innerHTML = `<div id="assistantDrawer" class="assistant-drawer" hidden><header class="assistant-header"><div><strong id="assistantTitle"></strong><small id="assistantHint"></small></div><button type="button" id="assistantClose" aria-label="Close">×</button></header><div class="assistant-quick-actions"><button type="button" id="assistantSceneButton"></button><button type="button" id="assistantSelectionButton"></button><button type="button" id="assistantVisionButton"></button></div><div id="assistantMessages" class="assistant-messages" aria-live="polite"></div><form id="assistantForm" class="assistant-form"><input id="assistantInput" autocomplete="off" type="text"><button type="submit"></button></form><footer class="assistant-footer"><span class="assistant-status" role="status">Локальный интеллект активен</span><span id="assistantModules"></span></footer></div>`;
  document.body.append(root);

  // The centered project search is the single entry point for scene queries and
  // assistant commands. There is deliberately no persistent AI launcher button.
  const projectSearch = $('projectSearchInput');
  const searchResponse = document.createElement('section');
  searchResponse.id = 'projectSearchResponse';
  searchResponse.className = 'project-search-response';
  searchResponse.hidden = true;
  searchResponse.setAttribute('aria-label', 'Ответ Catarse Intelligence');
  searchResponse.innerHTML = `<header><strong>Catarse Intelligence</strong><button type="button" id="projectSearchResponseClose" aria-label="Закрыть ответ">×</button></header><div id="projectSearchMessages" class="assistant-messages" aria-live="polite"></div>`;
  document.body.append(searchResponse);
  const searchMessages = $('projectSearchMessages');
  const closeSearchResponse = () => { searchResponse.hidden = true; projectSearch?.focus({ preventScroll: true }); };
  $('projectSearchResponseClose').addEventListener('click', closeSearchResponse);
  $('projectSearchForm')?.addEventListener('submit', async event => {
    event.preventDefault();
    const query = projectSearch?.value.trim();
    if (!query) return;
    searchResponse.hidden = false;
    searchMessages.replaceChildren();
    const submit = $('projectSearchForm').querySelector('button[type=submit]');
    if (submit) submit.disabled = true;
    try { await runRequest(query, searchMessages); }
    finally { if (submit) submit.disabled = false; }
    projectSearch.value = '';
  });
  projectSearch?.addEventListener('keydown', event => {
    if (event.key === 'Escape') { projectSearch.value = ''; projectSearch.blur(); }
  });
  document.addEventListener('keydown', event => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      projectSearch?.focus();
      projectSearch?.select();
    }
  });

  // Unified Creative Workspace: reuse the existing DOM nodes and handlers.
  const workspace = $('layerPanel');
  const panelBody = workspace?.querySelector('.panel-body');
  if (workspace && panelBody) {
    const tabs = document.createElement('nav');
    tabs.className = 'workspace-tabs';
    tabs.setAttribute('aria-label', 'Catarse workspace');
    tabs.innerHTML = `
      <button type="button" data-workspace-tab="scene" aria-selected="true"><span aria-hidden="true">▤</span><span>Слои и объекты</span></button>
      <button type="button" data-workspace-tab="resources" aria-selected="false"><span aria-hidden="true">▧</span><span>Ресурсы</span></button>
      <button type="button" data-workspace-tab="intelligence" aria-selected="false"><span aria-hidden="true">✦</span><span>Интеллект</span></button>
      <button type="button" data-workspace-tab="geometry" aria-selected="false"><span aria-hidden="true">◇</span><span>Геометрия</span></button>
      <button type="button" data-workspace-tab="properties" aria-selected="false"><span aria-hidden="true">☷</span><span>Свойства</span></button>
      <button type="button" data-workspace-tab="cameras" aria-selected="false"><span aria-hidden="true">◉</span><span>Камеры и свет</span></button>`;
    workspace.querySelector('.panel-header')?.after(tabs);
    panelBody.append(root.querySelector('#assistantDrawer'));
    const properties = document.createElement('section');
    properties.id = 'workspaceProperties';
    properties.className = 'panel-section workspace-properties';
    properties.hidden = true;
    properties.innerHTML = '<h3 data-workspace-i18n="propertiesTitle"></h3><p data-workspace-i18n="propertiesHint"></p><div class="workspace-properties-context" aria-live="polite"></div>';
    panelBody.append(properties);
    const resources = document.createElement('section');
    resources.id = 'workspaceResources';
    resources.className = 'panel-section workspace-resources';
    resources.hidden = true;
    resources.innerHTML = '<div class="workspace-empty-state"><span aria-hidden="true">▧</span><h3 data-workspace-i18n="resourcesTitle"></h3><p data-workspace-i18n="resourcesHint"></p></div>';
    panelBody.append(resources);

    const views = {
      scene: [$('#layerList'), $('objectPanel')],
      resources: [resources],
      intelligence: [$('assistantDrawer')],
      geometry: [$('transformProperties')],
      properties: [properties],
      cameras: [$('scenePanel')],
    };
    const selectTab = (name) => {
      for (const [tab, nodes] of Object.entries(views)) {
        for (const node of nodes) if (node) node.hidden = tab !== name;
        const button = tabs.querySelector(`[data-workspace-tab="${tab}"]`);
        if (button) button.setAttribute('aria-selected', String(tab === name));
      }
      workspace.dataset.workspaceTab = name;
      const lang = words[getLanguage()] ?? words.en;
      const labels = { scene: lang.tabScene, resources: lang.tabResources, intelligence: lang.tabAI, geometry: lang.tabGeometry, properties: lang.tabProperties, cameras: lang.tabCameras };
      const title = $('layerPanelTitle'); if (title) title.textContent = lang.workspaceTitle || 'Управление проектом';
      tabs.querySelectorAll('[data-workspace-tab]').forEach(button => { const key = button.dataset.workspaceTab; const span = button.querySelector('span:last-child'); if (span) span.textContent = labels[key] || key; });
      workspace.querySelectorAll('[data-workspace-i18n]').forEach(node => { node.textContent = lang[node.dataset.workspaceI18n] || ''; });
      const isAI = name === 'intelligence';
      if ($('scenePanel')) $('scenePanel').open = name === 'cameras';
      $('assistantDrawer').hidden = !isAI;
      $('assistantPanel')?.classList.toggle('is-open', isAI);
      if (isAI) setAssistantSearchMode(true);
      else setAssistantSearchMode(false);
      if (name === 'properties') {
        const context = getCurrentContext();
        properties.querySelector('.workspace-properties-context').textContent =
          `${describeSelection()}\n\nРежим: ${context.mode}; инструмент: ${context.activeTool}; слой: ${context.activeLayer ?? 'не выбран'}.`;
      }
      document.dispatchEvent(new CustomEvent('catarse:workspace-tab-change', { detail: { tab: name } }));
    };
    tabs.addEventListener('click', event => {
      const button = event.target.closest('[data-workspace-tab]');
      if (button) selectTab(button.dataset.workspaceTab);
    });
    document.addEventListener('catarse:workspace-open-scene', () => selectTab('scene'));
    document.addEventListener('catarse:workspace-open-geometry', () => selectTab('geometry'));
    $('layerPanelToggle')?.addEventListener('click', () => requestAnimationFrame(() => {
      if (!$('layerPanel').hidden) selectTab('scene');
    }));
    selectTab('scene');
  }
  const applyPanelLanguage = () => {
    const lang = words[getLanguage()] ?? words.en;
    const labels = { scene: lang.tabScene, resources: lang.tabResources, intelligence: lang.tabAI, geometry: lang.tabGeometry, properties: lang.tabProperties, cameras: lang.tabCameras };
    $('layerPanel').querySelectorAll('[data-workspace-tab]').forEach(button => { const span = button.querySelector('span:last-child'); if (span) span.textContent = labels[button.dataset.workspaceTab] || button.dataset.workspaceTab; });
    $('layerPanel')?.querySelectorAll('[data-workspace-i18n]').forEach(node => { node.textContent = lang[node.dataset.workspaceI18n] || ''; });
    if ($('layerPanelTitle')) $('layerPanelTitle').textContent = lang.workspaceTitle || 'Project management';
    $('assistantTitle').textContent = tr('title'); $('assistantHint').textContent = tr('hint'); $('assistantInput').placeholder = tr('placeholder');
    if (projectSearch) projectSearch.placeholder = ({ru:'Поиск по проекту или команда…',en:'Search project or enter a command…','zh-CN':'搜索项目或输入命令…',de:'Projekt durchsuchen oder Befehl eingeben…'})[getLanguage()] || 'Search project or enter a command…';
    $('assistantForm').querySelector('button').textContent = tr('send'); $('assistantSceneButton').textContent = tr('scene'); $('assistantSelectionButton').textContent = tr('selected'); $('assistantVisionButton').textContent = tr('vision');
    $('assistantModules').textContent = `${listIntelligenceModules().length} modules`;
  };
  applyPanelLanguage(); onLanguageChange(applyPanelLanguage);
  addMessage(tr('welcome'));
  const drawer = $('assistantDrawer');
  setAssistantSearchMode(false);
  $('assistantClose').addEventListener('click', () => {
    $('layerPanel').querySelector('[data-workspace-tab="scene"]')?.click();
    $('layerPanelTitle')?.focus?.({ preventScroll: true });
  });
  $('assistantForm').addEventListener('submit', event => { event.preventDefault(); const input = $('assistantInput'); const value = input.value.trim(); if (!value) return; input.value = ''; runRequest(value); });
  $('assistantSceneButton').addEventListener('click', () => runRequest('Опиши сцену и слои'));
  $('assistantSelectionButton').addEventListener('click', () => runRequest('Что можно сделать с выбранным объектом?'));
  $('assistantVisionButton').addEventListener('click', runVision);
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !drawer.hidden) {
      event.preventDefault();
      $('layerPanel').querySelector('[data-workspace-tab="scene"]')?.click();
    }
  });
}
