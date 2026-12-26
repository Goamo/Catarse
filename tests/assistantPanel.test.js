import test from 'node:test';
import assert from 'node:assert/strict';
import { matchesCapabilityRequest } from '../assistantIntents.js';

test('capability questions route to the assistant instead of Smart Search', () => {
  for (const query of ['Что ты умеешь?', 'А что ты ещё умеешь?', 'Что вы можете?', 'What can you do?', 'твои возможности']) {
    assert.equal(matchesCapabilityRequest(query), true, query);
  }
});

test('ordinary object searches are not classified as capability questions', () => {
  for (const query of ['Найди куб', 'Find sphere', 'Что находится на сцене?']) {
    assert.equal(matchesCapabilityRequest(query), false, query);
  }
});

test('capability routing tolerates punctuation, ё normalization and conversational prefixes', () => {
  for (const query of ['А что ты еще умеешь', 'Расскажи о своих возможностях', 'Покажи возможности помощника', 'Что вы также можете?', 'What can you do for me?']) {
    assert.equal(matchesCapabilityRequest(query), true, query);
  }
});

test('ordinary scene questions and object commands remain separate intents', () => {
  for (const query of ['Опиши сцену', 'Что находится на этом слое?', 'Сделай куб меньше', 'Найди сферу']) {
    assert.equal(matchesCapabilityRequest(query), false, query);
  }
});
