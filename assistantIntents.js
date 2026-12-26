// Deterministic intent helpers shared by the Assistant Panel and tests.
// Normalize punctuation/ё and tolerate conversational prefixes so capability
// questions never fall through to Smart Search.
export function normalizeAssistantIntent(text) {
  return String(text ?? '')
    .toLocaleLowerCase()
    .replace(/ё/g, 'е')
    .replace(/[?!.,:;…]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function matchesCapabilityRequest(text) {
  const value = normalizeAssistantIntent(text);
  return /(?:^|\b)(?:а\s+)?что\s+(?:(?:ты|вы)\s+)?(?:(?:еще|также)\s+)?(?:умеешь|умеете|можешь|можете)(?:\s|$)|(?:^|\b)(?:расскажи|покажи)\s+(?:мне\s+)?(?:о\s+)?(?:своих\s+)?возможност|(?:^|\b)(?:твои|ваши)\s+возможност|возможност\w*\s+(?:помощника|ассистента)|(?:^|\b)help(?:\s|$)|what\s+can\s+you\s+do|your\s+capabilities|was\s+kannst\s+du/i.test(value);
}
