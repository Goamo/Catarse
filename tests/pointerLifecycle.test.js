import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pointerTermination, isMatchingPointer } from '../pointerLifecycle.js';

test('normal pointerup commits an operation', () => {
  assert.equal(pointerTermination('pointerup'), 'commit');
});

test('pointercancel and lost capture cancel an unfinished operation', () => {
  assert.equal(pointerTermination('pointercancel'), 'cancel');
  assert.equal(pointerTermination('lostpointercapture'), 'cancel');
});

test('unrelated pointer events do not terminate an operation', () => {
  assert.equal(pointerTermination('pointermove'), 'ignore');
  assert.equal(pointerTermination('pointerdown'), 'ignore');
});

test('only the pointer that started an operation may terminate it', () => {
  assert.equal(isMatchingPointer(12, 12), true);
  assert.equal(isMatchingPointer(12, 13), false);
  assert.equal(isMatchingPointer(null, 12), false);
});
