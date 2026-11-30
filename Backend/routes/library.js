const express = require('express');
const db = require('../db');
const { requireAuth, requireRole } = require('../middleware/auth');
const asyncHandler = require('../middleware/asyncHandler');

const router = express.Router();
router.use(requireAuth, requireRole('student'));

router.get('/lessons', asyncHandler(async (req, res) => {
  const [lessons, progress] = await Promise.all([
    db.prepare(`
      SELECT id, category, icon, title, description, level, time, color,
             content, question, answers
      FROM library_lessons
      WHERE is_active = TRUE
      ORDER BY category, title
    `).all(),
    db.prepare('SELECT lesson_id FROM library_progress WHERE user_id = ?').all(req.user.id)
  ]);
  const completed = new Set(progress.map(item => item.lesson_id));

  res.json({
    lessons: lessons.map(lesson => ({
      ...lesson,
      content: JSON.parse(lesson.content),
      answers: JSON.parse(lesson.answers),
      completed: completed.has(lesson.id)
    }))
  });
}));

router.get('/progress', asyncHandler(async (req, res) => {
  const progress = await db.prepare(`
    SELECT lp.lesson_id, lp.completed_at, ll.title, ll.category
    FROM library_progress lp
    LEFT JOIN library_lessons ll ON ll.id = lp.lesson_id
    WHERE lp.user_id = ?
    ORDER BY lp.completed_at ASC
  `).all(req.user.id);

  res.json({
    completed_lessons: progress.map(item => item.lesson_id),
    total_completed: progress.length,
    lessons: progress
  });
}));

router.post('/:lessonId/attempt', asyncHandler(async (req, res) => {
  const lesson = await db.prepare(`
    SELECT id, correct_answer, explanation
    FROM library_lessons
    WHERE id = ? AND is_active = TRUE
  `).get(req.params.lessonId);
  if (!lesson) {
    return res.status(404).json({ error: 'La lección solicitada no existe.' });
  }

  const { answer } = req.body || {};
  if (typeof answer !== 'string' || !answer.trim()) {
    return res.status(400).json({ error: 'Debes seleccionar una respuesta.' });
  }

  if (answer.trim() !== lesson.correct_answer) {
    return res.json({
      correct: false,
      completed: false,
      explanation: '¡Sigue intentando! Revisa el contenido de la lección y vuelve a intentarlo.'
    });
  }

  const inserted = await db.prepare(`
    INSERT INTO library_progress (user_id, lesson_id)
    VALUES (?, ?)
    ON CONFLICT (user_id, lesson_id) DO NOTHING
    RETURNING lesson_id
  `).get(req.user.id, lesson.id);

  res.json({
    correct: true,
    completed: true,
    already_completed: !inserted,
    explanation: lesson.explanation
  });
}));

module.exports = router;
