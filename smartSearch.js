// Multilingual, deterministic search vocabulary for Catarse Intelligence.
// This is semantic normalization, not visual recognition or an LLM.
const ALIASES = new Map();
function alias(canonical, values) {
  for (const value of [canonical, ...values]) ALIASES.set(normalizeToken(value), canonical);
}
function normalizeToken(value) {
  return String(value ?? '').toLocaleLowerCase().replace(/ё/g, 'е').normalize('NFKC').trim();
}

alias('cube', ['куб', 'куба', 'кубе', 'кубом', 'кубы', 'кубов', 'кубик', 'кубики', 'box', 'hexahedron', 'кубоид', 'würfel', '立方体']);
alias('sphere', ['сфера', 'сферы', 'шар', 'шара', 'шары', 'сферу', 'ball', 'orb', 'kugel', '球体']);
alias('cylinder', ['цилиндр', 'цилиндра', 'цилиндры', 'цилиндром', 'zylinder', '圆柱体']);
alias('cone', ['конус', 'конуса', 'конусы', 'kegel', '圆锥体']);
alias('torus', ['тор', 'торус', 'бублик', 'кольцевая поверхность', 'donut', 'ringtorus', '圆环体']);
alias('plane', ['плоскость', 'плоскости', 'плоскостью', 'plane', 'ebene', '平面']);
alias('square', ['квадрат', 'квадрата', 'квадраты', 'quadrat', '正方形']);
alias('rectangle', ['прямоугольник', 'прямоугольника', 'прямоугольники', 'rechteck', '长方形']);
alias('triangle', ['треугольник', 'треугольника', 'треугольники', 'dreieck', '三角形']);
alias('equilateraltriangle', ['равносторонний треугольник', 'равносторонний', 'gleichseitiges dreieck', '等边三角形']);
alias('circle', ['круг', 'круга', 'круги', 'окружность', 'окружности', 'kreis', '圆形']);
alias('ellipse', ['эллипс', 'эллипса', 'овал', 'овалы', 'ellipse', '椭圆']);
alias('star', ['звезда', 'звезды', 'звезду', 'stern', '星形']);
alias('hexagon', ['шестиугольник', 'шестиугольника', 'гексагон', 'sechseck', '六边形']);
alias('semicircle', ['полукруг', 'полукруга', 'halbkreis', '半圆']);
alias('ring', ['кольцо', 'кольца', 'кольцевой', 'ring', '圆环']);
alias('stroke', ['штрих', 'штрихи', 'штрихов', 'линия', 'линии', 'линию', 'линиями', 'контур', 'контуры', 'рисунок', 'набросок', 'drawing', 'line', 'stroke']);
alias('object', ['объект', 'объекты', 'элемент', 'элементы', 'фигура', 'фигуры', 'shape', 'object']);
alias('group', ['группа', 'группы', 'группу', 'группировка', 'group']);
alias('layer', ['слой', 'слоя', 'слои', 'слоем', 'layers', 'layer']);

export function tokenizeSearch(value) {
  const normalized = normalizeToken(value);
  const phrases = [...ALIASES.keys()].filter(key => key.includes(' ')).sort((a, b) => b.length - a.length);
  let expanded = normalized;
  for (const phrase of phrases) expanded = expanded.replaceAll(phrase, ` ${ALIASES.get(phrase)} `);
  return expanded.split(/[^\p{L}\p{N}]+/u).filter(Boolean).map(token => ALIASES.get(token) ?? token);
}

export function scoreSearchQuery(query, searchableText) {
  const queryTerms = tokenizeSearch(query);
  const haystack = tokenizeSearch(searchableText);
  if (!queryTerms.length || !haystack.length) return 0;
  let score = 0;
  for (const term of queryTerms) {
    if (haystack.includes(term)) score += 3;
    else if (haystack.some(word => word.startsWith(term) || term.startsWith(word))) score += 1;
  }
  return score;
}

export function searchVocabularyVersion() { return '1'; }
