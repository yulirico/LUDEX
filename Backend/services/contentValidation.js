const { cleanText, integerInRange } = require('../middleware/validate');

const CONTENT_DEFINITIONS = {
  levels: {
    table: 'levels',
    fields: ['game_id', 'order_index', 'title', 'lesson_title', 'lesson_body', 'math_connection'],
    updateFields: ['title', 'lesson_title', 'lesson_body', 'math_connection']
  },
  challenges: {
    table: 'challenges',
    fields: ['level_id', 'order_index', 'topic', 'prompt', 'options', 'correct_index', 'explanation', 'hint', 'points', 'difficulty'],
    updateFields: ['level_id', 'order_index', 'topic', 'prompt', 'options', 'correct_index', 'explanation', 'hint', 'points', 'difficulty'],
    jsonFields: ['options']
  },
  diagnostic_questions: {
    table: 'diagnostic_questions',
    fields: ['order_index', 'topic', 'prompt', 'options', 'correct_index', 'difficulty'],
    updateFields: ['order_index', 'topic', 'prompt', 'options', 'correct_index', 'difficulty'],
    jsonFields: ['options']
  },
  practice_questions: {
    table: 'practice_questions',
    fields: ['level_id', 'order_index', 'prompt', 'options', 'correct_index', 'explanation'],
    updateFields: ['level_id', 'order_index', 'prompt', 'options', 'correct_index', 'explanation'],
    jsonFields: ['options']
  },
  discovery_activities: {
    table: 'discovery_activities',
    fields: ['category', 'title', 'prompt', 'options', 'correct_index', 'explanation', 'points'],
    updateFields: ['category', 'title', 'prompt', 'options', 'correct_index', 'explanation', 'points'],
    jsonFields: ['options']
  },
  library_lessons: {
    table: 'library_lessons',
    fields: ['category', 'icon', 'title', 'description', 'level', 'time', 'color', 'content', 'question', 'answers', 'correct_answer', 'explanation'],
    updateFields: ['category', 'icon', 'title', 'description', 'level', 'time', 'color', 'content', 'question', 'answers', 'correct_answer', 'explanation'],
    jsonFields: ['content', 'answers']
  }
};

function text(value, maxLength, label) {
  const cleaned = cleanText(value, maxLength);
  return cleaned ? { value: cleaned } : { error: `${label} es obligatorio y no debe superar ${maxLength} caracteres.` };
}

function validateOptions(value, min = 2, max = 6) {
  if (!Array.isArray(value) || value.length < min || value.length > max) {
    return { error: `Debes incluir entre ${min} y ${max} opciones.` };
  }
  const options = value.map(option => cleanText(option, 300));
  if (options.some(option => !option)) return { error: 'Todas las opciones deben tener texto válido.' };
  return { value: options };
}

function validateContent(type, body) {
  if (!CONTENT_DEFINITIONS[type]) return { error: 'Tipo de contenido no válido.' };
  if (!body || typeof body !== 'object' || Array.isArray(body)) return { error: 'El contenido enviado no es válido.' };

  const result = {};
  const addText = (field, maxLength, label = field) => {
    const checked = text(body[field], maxLength, label);
    if (checked.error) return checked.error;
    result[field] = checked.value;
    return null;
  };
  const addInteger = (field, min, max, label = field) => {
    const checked = integerInRange(body[field], min, max);
    if (checked === null) return `${label} debe ser un número entero entre ${min} y ${max}.`;
    result[field] = checked;
    return null;
  };
  const addOptions = (min = 2, max = 6) => {
    const checked = validateOptions(body.options, min, max);
    if (checked.error) return checked.error;
    result.options = checked.value;
    const correct = integerInRange(body.correct_index, 0, checked.value.length - 1);
    if (correct === null) return 'El índice de la respuesta correcta no es válido.';
    result.correct_index = correct;
    return null;
  };
  const addDifficulty = () => {
    if (!['basic', 'intermediate', 'advanced'].includes(body.difficulty)) {
      return 'Selecciona una dificultad válida.';
    }
    result.difficulty = body.difficulty;
    return null;
  };
  const addArray = (field, min, max, itemLength, label) => {
    if (!Array.isArray(body[field]) || body[field].length < min || body[field].length > max) {
      return `${label} debe contener entre ${min} y ${max} elementos.`;
    }
    const values = body[field].map(item => cleanText(item, itemLength));
    if (values.some(item => !item)) return `${label} contiene texto inválido.`;
    result[field] = values;
    return null;
  };
  const fields = {
    levels: () => [
      addText('game_id', 100, 'El módulo'),
      addInteger('order_index', 1, 1000, 'El orden'),
      addText('title', 200, 'El título'),
      addText('lesson_title', 200, 'El título de la lección'),
      addText('lesson_body', 5000, 'El contenido de la lección'),
      addText('math_connection', 2000, 'La conexión educativa')
    ],
    challenges: () => [
      addText('level_id', 100, 'El nivel'),
      addInteger('order_index', 1, 1000, 'El orden'),
      addText('topic', 200, 'El tema'),
      addText('prompt', 1000, 'La pregunta'),
      addOptions(),
      addText('explanation', 1000, 'La explicación'),
      addText('hint', 500, 'La pista'),
      addInteger('points', 1, 1000, 'Los puntos'),
      addDifficulty()
    ],
    diagnostic_questions: () => [
      addInteger('order_index', 1, 1000, 'El orden'),
      addText('topic', 200, 'El tema'),
      addText('prompt', 1000, 'La pregunta'),
      addOptions(),
      addDifficulty()
    ],
    practice_questions: () => [
      addText('level_id', 100, 'El nivel'),
      addInteger('order_index', 1, 1000, 'El orden'),
      addText('prompt', 1000, 'La pregunta'),
      addOptions(),
      addText('explanation', 1000, 'La explicación')
    ],
    discovery_activities: () => [
      addText('category', 100, 'La categoría'),
      addText('title', 200, 'El título'),
      addText('prompt', 1000, 'La pregunta'),
      addOptions(),
      addText('explanation', 1000, 'La explicación'),
      addInteger('points', 1, 1000, 'Los puntos')
    ],
    library_lessons: () => {
      const errors = [
        addText('category', 100, 'La categoría'),
        addText('icon', 20, 'El icono'),
        addText('title', 200, 'El título'),
        addText('description', 500, 'La descripción'),
        addText('level', 100, 'El nivel'),
        addText('time', 100, 'El tiempo de lectura'),
        addText('color', 30, 'El estilo'),
        addArray('content', 1, 20, 2000, 'El contenido'),
        addText('question', 1000, 'La pregunta'),
        addArray('answers', 2, 8, 300, 'Las respuestas'),
        addText('correct_answer', 300, 'La respuesta correcta'),
        addText('explanation', 1000, 'La explicación')
      ];
      if (!['math', 'logic', 'chess', 'domino', 'science', 'general'].includes(body.color)) {
        errors.push('Selecciona un estilo válido.');
      }
      if (result.answers && !result.answers.includes(result.correct_answer)) {
        errors.push('La respuesta correcta debe coincidir con una de las opciones.');
      }
      return errors;
    }
  };

  const error = fields[type]().find(Boolean);
  if (error) return { error };

  const allowedFields = new Set(CONTENT_DEFINITIONS[type].fields);
  const unknown = Object.keys(body).find(key => !allowedFields.has(key));
  if (unknown) return { error: `El campo ${unknown} no está permitido.` };

  return { value: result };
}

module.exports = { CONTENT_DEFINITIONS, validateContent };
