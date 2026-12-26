import { test } from 'node:test';
import assert from 'node:assert/strict';
import { registerIntelligenceModule, dispatchIntelligence, setIntelligenceEnabled, listIntelligenceModules } from '../intelligenceCore.js';
import { createActionPlan } from '../actionPlanner.js';

test('Intelligence Core маршрутизирует запрос в модуль с наивысшим приоритетом', async () => {
  const removeA = registerIntelligenceModule('test-low', { match: () => 1, handle: () => ({ message: 'low' }) });
  const removeB = registerIntelligenceModule('test-high', { match: () => 5, handle: () => ({ message: 'high' }) });
  const result = await dispatchIntelligence('тест');
  assert.equal(result.ok, true);
  assert.equal(result.module, 'test-high');
  assert.equal(result.message, 'high');
  removeA(); removeB();
});

test('Intelligence Core корректно сообщает об отключении и пустом запросе', async () => {
  setIntelligenceEnabled(false);
  assert.equal((await dispatchIntelligence('проверка')).code, 'disabled');
  setIntelligenceEnabled(true);
  assert.equal((await dispatchIntelligence('   ')).code, 'empty-request');
});

test('каталог модулей публикует описания, не раскрывая обработчики', () => {
  const remove = registerIntelligenceModule('test-catalog', { description: 'test description', handle() {} });
  const item = listIntelligenceModules().find(module => module.name === 'test-catalog');
  assert.deepEqual(item, { name: 'test-catalog', description: 'test description' });
  remove();
});

test('Action Planner формирует пошаговый план помещения без заявления о выполнении', () => {
  const plan = createActionPlan('Создай основу простого помещения');
  assert.ok(plan.steps.length >= 4);
  assert.match(plan.steps[0], /основан/i);
  assert.equal(plan.limitation, null);
});

test('Action Planner явно сообщает, что симметрия ещё не реализована', () => {
  const plan = createActionPlan('Сделай форму симметричной', { selected: [{}] });
  assert.match(plan.limitation, /не подключено/i);
});
