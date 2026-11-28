
const express = require('express');
const db = require('../db');
const { requireAuth, requireRole } = require('../middleware/auth');
const asyncHandler = require('../middleware/asyncHandler');
const { integerInRange } = require('../middleware/validate');

const router = express.Router();

router.use(requireAuth, requireRole('student'));

// Actividades disponibles en Zona de descubrimiento
const ACTIVITIES = [
  {
    id: 'logic-1',
    category: 'logic',
    title: 'La secuencia misteriosa',
    prompt: '¿Qué número continúa la secuencia: 2, 4, 6, 8, ...?',
    options: ['9', '10', '12', '14'],
    correct_index: 1,
    explanation: '¡Correcto! La secuencia aumenta de 2 en 2.',
    points: 10
  },
  {
    id: 'logic-2',
    category: 'logic',
    title: 'El número perdido',
    prompt: '¿Qué número falta: 5, 10, 15, __, 25?',
    options: ['18', '19', '20', '22'],
    correct_index: 2,
    explanation: '¡Muy bien! Los números aumentan de 5 en 5.',
    points: 10
  },
  {
    id: 'math-1',
    category: 'math',
    title: 'Cálculo rápido',
    prompt: '¿Cuánto es 8 × 7?',
    options: ['48', '54', '56', '64'],
    correct_index: 2,
    explanation: '¡Excelente! 8 multiplicado por 7 es 56.',
    points: 10
  },
  {
    id: 'patterns-1',
    category: 'patterns',
    title: 'Descubre el patrón',
    prompt: 'Si la secuencia es: 🔴 🔵 🔴 🔵 🔴, ¿qué sigue?',
    options: ['🔴', '🔵', '🟢', '🟡'],
    correct_index: 1,
    explanation: '¡Lo descubriste! Los colores se alternan entre rojo y azul.',
    points: 10
  }
];

// Consultar actividades
router.get('/activities', asyncHandler(async (req, res) => {
  const attempts = await db.prepare(`
    SELECT activity_id, correct
    FROM discovery_attempts
    WHERE user_id = ?
  `).all(req.user.id);

  const completed = {};
  attempts.forEach(attempt => {
    if (attempt.correct) completed[attempt.activity_id] = true;
  });

  res.json({
    activities: ACTIVITIES.map(activity => ({
      id: activity.id,
      category: activity.category,
      title: activity.title,
      prompt: activity.prompt,
      options: activity.options,
      points: activity.points,
      completed: !!completed[activity.id]
    }))
  });
}));

// Registrar respuesta
router.post('/activities/:id/attempt', asyncHandler(async (req, res) => {
  const activity = ACTIVITIES.find(item => item.id === req.params.id);

  if (!activity) {
    return res.status(404).json({ error: 'Actividad no encontrada' });
  }

  const selected = integerInRange(req.body?.selected, 0, 3);

  if (selected === null) {
    return res.status(400).json({ error: 'Selecciona una respuesta válida' });
  }

  const correct = selected === activity.correct_index;

  const result = await db.transaction(async tx => {
    const previousCorrect = await tx.prepare(`
      SELECT 1
      FROM discovery_attempts
      WHERE user_id = ? AND activity_id = ? AND correct = 1
      LIMIT 1
    `).get(req.user.id, activity.id);

    let pointsEarned = 0;

    await tx.prepare(`
      INSERT INTO discovery_attempts
        (user_id, activity_id, correct, points_earned)
      VALUES (?, ?, ?, ?)
    `).run(
      req.user.id,
      activity.id,
      correct ? 1 : 0,
      correct && !previousCorrect ? activity.points : 0
    );

    if (correct && !previousCorrect) {
      await tx.prepare(`
        INSERT INTO student_points (user_id, total_points)
        VALUES (?, ?)
        ON CONFLICT(user_id) DO UPDATE
        SET total_points = student_points.total_points + EXCLUDED.total_points
      `).run(req.user.id, activity.points);

      pointsEarned = activity.points;
    }

    return { pointsEarned };
  });

  res.json({
    correct,
    explanation: activity.explanation,
    correct_index: activity.correct_index,
    points_earned: result.pointsEarned,
    already_rewarded: correct && result.pointsEarned === 0
  });
}));

module.exports = router;
