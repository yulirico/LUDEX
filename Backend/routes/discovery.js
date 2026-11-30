const express = require('express');
const db = require('../db');
const { requireAuth, requireRole } = require('../middleware/auth');
const asyncHandler = require('../middleware/asyncHandler');
const { integerInRange } = require('../middleware/validate');
const { awardPoints } = require('../services/pointsService');

const router = express.Router();
router.use(requireAuth, requireRole('student'));

router.get('/activities', asyncHandler(async (req, res) => {
  const [activities, attempts] = await Promise.all([
    db.prepare(`
      SELECT id, category, title, prompt, options, points
      FROM discovery_activities
      WHERE is_active = TRUE
      ORDER BY category, title
    `).all(),
    db.prepare(`
      SELECT activity_id, correct
      FROM discovery_attempts
      WHERE user_id = ?
    `).all(req.user.id)
  ]);

  const completed = {};
  attempts.forEach(attempt => {
    if (attempt.correct) completed[attempt.activity_id] = true;
  });

  res.json({
    activities: activities.map(activity => ({
      ...activity,
      options: JSON.parse(activity.options),
      completed: !!completed[activity.id]
    }))
  });
}));

router.post('/activities/:id/attempt', asyncHandler(async (req, res) => {
  const activity = await db.prepare(`
    SELECT * FROM discovery_activities
    WHERE id = ? AND is_active = TRUE
  `).get(req.params.id);
  if (!activity) return res.status(404).json({ error: 'Actividad no encontrada' });

  let options;
  try {
    options = JSON.parse(activity.options);
  } catch {
    return res.status(500).json({ error: 'Las opciones de esta actividad tienen un formato inválido.' });
  }
  const selected = integerInRange(req.body?.selected, 0, options.length - 1);
  if (selected === null) return res.status(400).json({ error: 'Selecciona una respuesta válida' });

  const correct = selected === activity.correct_index;
  const result = await db.transaction(async tx => {
    const previousCorrect = await tx.prepare(`
      SELECT 1
      FROM discovery_attempts
      WHERE user_id = ? AND activity_id = ? AND correct = 1
      LIMIT 1
    `).get(req.user.id, activity.id);

    const attempt = await tx.prepare(`
      INSERT INTO discovery_attempts
        (user_id, activity_id, correct, points_earned)
      VALUES (?, ?, ?, 0)
      RETURNING id
    `).run(req.user.id, activity.id, correct ? 1 : 0);

    let pointsEarned = 0;
    if (correct && !previousCorrect) {
      const awarded = await awardPoints(tx, req.user.id, 'discovery', activity.id, activity.points);
      if (awarded) {
        await tx.prepare('UPDATE discovery_attempts SET points_earned = ? WHERE id = ?')
          .run(activity.points, attempt.lastInsertRowid);
        pointsEarned = activity.points;
      }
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
