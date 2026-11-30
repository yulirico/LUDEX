const test = require('node:test');
const assert = require('node:assert/strict');
const { validateContent } = require('../services/contentValidation');
const educationalContent = require('../data/educational-content.json');

test('validates practice question options and correct answer index', () => {
  const result = validateContent('practice_questions', {
    level_id: 'level-1',
    order_index: 1,
    prompt: '¿Cuánto es 2 + 2?',
    options: ['3', '4'],
    correct_index: 1,
    explanation: 'Dos más dos es cuatro.'
  });

  assert.equal(result.error, undefined);
  assert.deepEqual(result.value.options, ['3', '4']);
  assert.equal(result.value.correct_index, 1);
});

test('rejects a correct answer index outside the options', () => {
  const result = validateContent('discovery_activities', {
    category: 'logic',
    title: 'Patrones',
    prompt: '¿Qué sigue?',
    options: ['A', 'B'],
    correct_index: 2,
    explanation: 'Observa el patrón.',
    points: 10
  });

  assert.equal(result.error, 'El índice de la respuesta correcta no es válido.');
});

test('requires a library correct answer to match one of its answer options', () => {
  const result = validateContent('library_lessons', {
    category: 'math',
    icon: '🔢',
    title: 'Números',
    description: 'Una lección breve.',
    level: 'Principiante',
    time: '5 minutos',
    color: 'math',
    content: ['Aprende a sumar.'],
    question: '¿Cuánto es 1 + 1?',
    answers: ['1', '2'],
    correct_answer: '3',
    explanation: 'La respuesta es dos.'
  });

  assert.equal(result.error, 'La respuesta correcta debe coincidir con una de las opciones.');
});

test('all educational content is valid and practice covers every level', () => {
  const levels = new Set(educationalContent.practiceQuestions.map(item => item.level_id));
  const practiceIds = new Set();
  const discoveryIds = new Set();
  const lessonIds = new Set();

  for (const question of educationalContent.practiceQuestions) {
    const { id, ...fields } = question;
    assert.equal(validateContent('practice_questions', fields).error, undefined, id);
    assert.equal(practiceIds.has(question.id), false, `Duplicated practice id: ${question.id}`);
    practiceIds.add(question.id);
  }
  for (const activity of educationalContent.discoveryActivities) {
    const { id, ...fields } = activity;
    assert.equal(validateContent('discovery_activities', fields).error, undefined, id);
    assert.equal(discoveryIds.has(activity.id), false, `Duplicated discovery id: ${activity.id}`);
    discoveryIds.add(activity.id);
  }
  for (const lesson of educationalContent.libraryLessons) {
    const { id, ...content } = lesson;
    content.correct_answer = content.correct;
    delete content.correct;
    assert.equal(validateContent('library_lessons', content).error, undefined, lesson.id);
    assert.equal(lessonIds.has(String(lesson.id)), false, `Duplicated lesson id: ${lesson.id}`);
    lessonIds.add(String(lesson.id));
  }

  assert.equal(levels.size, 24);
  assert.equal(educationalContent.practiceQuestions.length, 69);
  assert.equal(educationalContent.discoveryActivities.length, 12);
  assert.equal(educationalContent.libraryLessons.length, 12);
});
