import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scoreSearchQuery, tokenizeSearch } from '../smartSearch.js';

test('русские названия находят английские типы примитивов', () => {
  assert.ok(scoreSearchQuery('куб', 'object cube Cube'));
  assert.ok(scoreSearchQuery('шар', 'object sphere Sphere'));
  assert.ok(scoreSearchQuery('цилиндры', 'cylinder'));
});

test('английские названия находят русские типы примитивов', () => {
  assert.ok(scoreSearchQuery('sphere', 'Сфера 1'));
  assert.ok(scoreSearchQuery('triangle', 'Треугольник'));
  assert.ok(scoreSearchQuery('torus', 'Тор'));
});

test('синонимы и словоформы приводятся к общей категории', () => {
  assert.deepEqual(tokenizeSearch('линии и штрихи'), ['stroke', 'и', 'stroke']);
  assert.ok(scoreSearchQuery('овал', 'Ellipse Эллипс'));
  assert.ok(scoreSearchQuery('бублик', 'Torus'));
});

test('поиск учитывает названия слоёв и пользовательские имена', () => {
  assert.ok(scoreSearchQuery('эскиз', 'Штрих 2 stroke Эскиз'));
  assert.ok(scoreSearchQuery('layer', 'Слой 1'));
});

test('пустой запрос и нерелевантный запрос не дают совпадений', () => {
  assert.equal(scoreSearchQuery('', 'cube Куб'), 0);
  assert.equal(scoreSearchQuery('несуществующее', 'cube Куб'), 0);
});
