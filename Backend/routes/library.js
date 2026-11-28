
const express = require('express');
const db = require('../db');
const { requireAuth, requireRole } = require('../middleware/auth');
const asyncHandler = require('../middleware/asyncHandler');

const router = express.Router();

router.use(requireAuth, requireRole('student'));

// Preguntas y respuestas oficiales de la Biblioteca
const LESSONS = {
  '1': {
    correct: '180',
    explanation: '36 multiplicado por 5 es igual a 180.'
  },
  '2': {
    correct: '15',
    explanation: 'La secuencia aumenta de 3 en 3: 3, 6, 9, 12 y 15.'
  },
  '3': {
    correct: 'El caballo',
    explanation: 'El caballo es la pieza de ajedrez que se mueve en forma de L.'
  },
  '4': {
    correct: '4-6',
    explanation: 'La ficha 4-6 tiene un extremo con cuatro puntos.'
  },
  '5': {
    correct: 'Sólido',
    explanation: 'El hielo es agua en estado sólido.'
  },
  '6': {
    correct: 'El Sol',
    explanation: 'El Sol es la estrella que se encuentra en el centro de nuestro sistema solar.'
  }
};

// Consultar las lecciones completadas del estudiante
router.get('/progress', asyncHandler(async (req, res) => {
  const progress = await db.prepare(`
    SELECT lesson_id, completed_at
    FROM library_progress
    WHERE user_id = ?
    ORDER BY completed_at ASC
  `).all(req.user.id);

  res.json({
    completed_lessons: progress.map(item => Number(item.lesson_id)),
    total_completed: progress.length
  });
}));

// Comprobar una respuesta y registrar la lección si es correcta
router.post('/:lessonId/attempt', asyncHandler(async (req, res) => {
  const lessonId = String(req.params.lessonId);
  const lesson = LESSONS[lessonId];

  if (!lesson) {
    return res.status(404).json({
      error: 'La lección solicitada no existe.'
    });
  }

  const { answer } = req.body;

  if (typeof answer !== 'string' || !answer.trim()) {
    return res.status(400).json({
      error: 'Debes seleccionar una respuesta.'
    });
  }

  const correct = answer.trim() === lesson.correct;

  if (!correct) {
    return res.json({
      correct: false,
      completed: false,
      explanation: '¡Sigue intentando! Revisa el contenido de la lección y vuelve a intentarlo.'
    });
  }

  // Registrar la lección sin duplicar el progreso
  const inserted = await db.prepare(`
    INSERT INTO library_progress (user_id, lesson_id)
    VALUES (?, ?)
    ON CONFLICT (user_id, lesson_id) DO NOTHING
    RETURNING lesson_id
  `).get(req.user.id, lessonId);

  res.json({
    correct: true,
    completed: true,
    already_completed: !inserted,
    explanation: lesson.explanation
  });
}));

module.exports = router;
