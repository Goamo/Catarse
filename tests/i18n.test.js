import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ru, en } from '../locales.js';

test('в русском и английском одинаковый набор ключей', () => {
  assert.deepEqual(Object.keys(ru).sort(), Object.keys(en).sort());
});

test('нет пустых переводов', () => {
  for (const dict of [ru, en]) {
    for (const [key, value] of Object.entries(dict)) {
      assert.ok(typeof value === 'string' && value.trim().length > 0, `пустой перевод: ${key}`);
    }
  }
});

test('все data-i18n ключи из index.html есть в словарях', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const keys = [...html.matchAll(/data-i18n(?:-title)?="([^"]+)"/g)].map(m => m[1]);
  assert.ok(keys.length > 30);
  for (const key of keys) {
    assert.ok(key in ru, `нет ключа в ru: ${key}`);
    assert.ok(key in en, `нет ключа в en: ${key}`);
  }
});

test('все подписи фигур переведены', () => {
  const types = ['cube', 'sphere', 'cylinder', 'cone', 'torus', 'plane', 'square', 'rectangle', 'triangle',
    'equilateralTriangle', 'circle', 'ellipse', 'star', 'hexagon', 'semicircle', 'ring'];
  for (const type of types) {
    assert.ok(`prim.${type}` in ru && `prim.${type}` in en, `нет перевода фигуры ${type}`);
  }
});

test('в проекте присутствуют четыре активных JSON-пакета локализации с одинаковым набором ключей', async () => {
  const codes = ['ru', 'en', 'zh-CN', 'de'];
  const base = Object.keys(ru).sort();
  for (const code of codes) {
    const dictionary = JSON.parse(readFileSync(new URL(`../locales/${code}.json`, import.meta.url), 'utf8'));
    assert.deepEqual(Object.keys(dictionary).sort(), base, `набор ключей отличается: ${code}`);
    for (const [key, value] of Object.entries(dictionary)) {
      assert.ok(typeof value === 'string' && value.trim(), `пустое значение ${code}.${key}`);
    }
  }
});


test('китайский и немецкий словари переводят основные элементы интерфейса', () => {
  for (const code of ['zh-CN', 'de']) {
    const dictionary = JSON.parse(readFileSync(new URL(`../locales/${code}.json`, import.meta.url), 'utf8'));
    for (const key of ['app.title', 'tool.brush', 'prim.cube', 'file.project', 'lang.label']) {
      assert.notEqual(dictionary[key], en[key], `${code}.${key} остался на английском`);
    }
  }
});

test('Hybrid Layers actions have translations in all four languages', () => {
  const required = ['outliner.createEmptyGroup', 'outliner.dragToGroup', 'outliner.dragHandle', 'outliner.createGroup'];
  for (const code of ['ru', 'en', 'de', 'zh-CN']) {
    const dictionary = JSON.parse(readFileSync(new URL(`../locales/${code}.json`, import.meta.url), 'utf8'));
    for (const key of required) assert.ok(dictionary[key]?.trim(), `нет перевода ${code}.${key}`);
  }
});
