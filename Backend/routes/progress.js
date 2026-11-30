const express = require('express');
const db = require('../db');
const { requireAuth, requireRole } = require('../middleware/auth');
const asyncHandler = require('../middleware/asyncHandler');
const { integerInRange } = require('../middleware/validate');
const { awardPoints } = require('../services/pointsService');

const router = express.Router();
router.use(requireAuth, requireRole('student'));

// ---- Diagnóstico ----
router.get('/diagnostic/status', asyncHandler(async (req, res) => {
  const done = await db.prepare('SELECT score_percent FROM diagnostic_results WHERE user_id = ?').get(req.user.id);
  res.json({ taken: !!done, score_percent: done ? done.score_percent : null });
}));

router.get('/diagnostic/questions', asyncHandler(async (req, res) => {
  const rows = await db.prepare(`
    SELECT
      id,
      order_index,
      topic,
      prompt,
      options,
      difficulty
    FROM diagnostic_questions
    ORDER BY order_index
  `).all();

  res.json({
    questions: rows.map(r => ({
      ...r,
      options: JSON.parse(r.options)
    }))
  });
}));

router.post('/diagnostic/submit', asyncHandler(async (req, res) => {
  const { answers } = req.body || {};
  if (!Array.isArray(answers) || answers.length === 0) return res.status(400).json({ error: 'Respuestas inválidas' });
  const questions = await db.prepare('SELECT id, correct_index FROM diagnostic_questions').all();
  if (answers.length !== questions.length) return res.status(400).json({ error: 'Debes responder todas las preguntas' });
  const questionMap = new Map(questions.map(q => [q.id, q]));
  const answerIds = new Set();
  let correct = 0;

  for (const answer of answers) {
    if (!answer || typeof answer.id !== 'string' || answerIds.has(answer.id)) {
      return res.status(400).json({ error: 'Las respuestas contienen preguntas inválidas o repetidas' });
    }
    const question = questionMap.get(answer.id);
    if (!question) return res.status(400).json({ error: 'Se recibió una pregunta que no pertenece al diagnóstico' });

    const optionsRow = await db.prepare(
      'SELECT options FROM diagnostic_questions WHERE id = ?'
    ).get(answer.id);
    let optionCount;
    try {
      optionCount = JSON.parse(optionsRow.options).length;
    } catch {
      return res.status(500).json({ error: 'Una pregunta del diagnóstico tiene opciones inválidas' });
    }

    const selected = integerInRange(answer.selected, 0, optionCount - 1);
    if (selected === null) return res.status(400).json({ error: 'Selecciona una respuesta válida en cada pregunta' });
    answerIds.add(answer.id);
    if (question.correct_index === selected) correct++;
  }
  const percent = Math.round((correct / questions.length) * 100);
  await db.prepare(`INSERT INTO diagnostic_results (user_id, score_percent) VALUES (?,?)
              ON CONFLICT(user_id) DO UPDATE SET score_percent=excluded.score_percent, taken_at=CURRENT_TIMESTAMP`)
    .run(req.user.id, percent);
  res.json({ score_percent: percent, correct, total: questions.length });
}));

// ---- Mapa de ruta ----
router.get('/route', asyncHandler(async (req, res) => {
  const games = await db.prepare('SELECT * FROM games').all();
  const levels = await db.prepare('SELECT * FROM levels ORDER BY game_id, order_index').all();
  const progressRows = await db.prepare('SELECT * FROM student_progress WHERE user_id = ?').all(req.user.id);
  const progressByLevel = Object.fromEntries(progressRows.map(p => [p.level_id, p]));
  const points = await db.prepare('SELECT total_points FROM student_points WHERE user_id = ?').get(req.user.id);
  const achievements = await db.prepare(`SELECT a.id, a.name, a.icon, a.description, sa.earned_at
    FROM student_achievements sa JOIN achievements a ON a.id = sa.achievement_id WHERE sa.user_id = ?`).all(req.user.id);

  const result = games.map(g => ({
    ...g,
    levels: levels.filter(l => l.game_id === g.id).map(l => {
      const p = progressByLevel[l.id] || { stage: 'learn', unlocked: 0, completed: 0, best_score: 0 };
      return { ...l, progress: p };
    })
  }));

  res.json({ games: result, total_points: points ? points.total_points : 0, achievements });
}));

// ---- Información de un nivel ----
router.get('/level/:id', asyncHandler(async (req, res) => {
  const level = await db.prepare('SELECT * FROM levels WHERE id = ?').get(req.params.id);
  if (!level) return res.status(404).json({ error: 'Nivel no encontrado' });

  const progress = await db.prepare(
    'SELECT * FROM student_progress WHERE user_id = ? AND level_id = ?'
  ).get(req.user.id, level.id);

  if (!progress || !progress.unlocked) {
    return res.status(403).json({ error: 'Este nivel todavía está bloqueado' });
  }

  res.json({ level, progress });
}));

router.get('/level/:id/practice-questions', asyncHandler(async (req, res) => {
  const progress = await db.prepare(
    'SELECT unlocked FROM student_progress WHERE user_id = ? AND level_id = ?'
  ).get(req.user.id, req.params.id);
  if (!progress || !progress.unlocked) {
    return res.status(403).json({ error: 'Este nivel todavía está bloqueado' });
  }
  const rows = await db.prepare(`
    SELECT id, order_index, prompt, options, correct_index, explanation
    FROM practice_questions
    WHERE level_id = ?
    ORDER BY order_index
  `).all(req.params.id);
  res.json({
    questions: rows.map(row => ({ ...row, options: JSON.parse(row.options) }))
  });
}));

router.post('/level/:id/practice-results', asyncHandler(async (req, res) => {
  const { activity_type, correct_count, total_questions } = req.body || {};
  const progress = await db.prepare(
    'SELECT unlocked FROM student_progress WHERE user_id = ? AND level_id = ?'
  ).get(req.user.id, req.params.id);
  if (!progress || !progress.unlocked) {
    return res.status(403).json({ error: 'Este nivel todavía está bloqueado' });
  }
  if (!['quiz', 'chess', 'domino'].includes(activity_type) ||
      !Number.isInteger(correct_count) || !Number.isInteger(total_questions) ||
      correct_count < 0 || total_questions < 0 || correct_count > total_questions ||
      (activity_type === 'quiz' && total_questions === 0) ||
      (activity_type !== 'quiz' && (correct_count !== 0 || total_questions !== 0))) {
    return res.status(400).json({ error: 'El resultado de práctica no es válido.' });
  }
  const result = await db.prepare(`
    INSERT INTO practice_results
      (user_id, level_id, activity_type, correct_count, total_questions)
    VALUES (?, ?, ?, ?, ?)
    RETURNING id
  `).run(req.user.id, req.params.id, activity_type, correct_count, total_questions);
  res.status(201).json({ id: result.lastInsertRowid });
}));

// ---- Etapa Aprende ----
router.get('/level/:id/challenges', asyncHandler(async (req, res) => {
  const prog = await db.prepare(
    'SELECT * FROM student_progress WHERE user_id = ? AND level_id = ?'
  ).get(req.user.id, req.params.id);

  if (!prog || !prog.unlocked) {
    return res.status(403).json({ error: 'Este nivel todavía está bloqueado' });
  }

  const rows = await db.prepare(`
    SELECT
      id,
      order_index,
      topic,
      prompt,
      options,
      hint,
      points,
      difficulty
    FROM challenges
    WHERE level_id = ?
    ORDER BY order_index
  `).all(req.params.id);

  res.json({
    challenges: rows.map(r => ({
      ...r,
      options: JSON.parse(r.options)
    }))
  });
}));

// ---- Retos (etapa Reta tu conocimiento) ----
router.post('/challenges/:id/attempt', asyncHandler(async (req, res) => {
  const { selected } = req.body || {};
  const challenge = await db.prepare('SELECT * FROM challenges WHERE id = ?').get(req.params.id);
  if (!challenge) return res.status(404).json({ error: 'Reto no encontrado' });

  let options;
  try {
    options = JSON.parse(challenge.options);
  } catch {
    return res.status(500).json({ error: 'Las opciones de este reto tienen un formato inválido' });
  }
  const selectedIndex = integerInRange(selected, 0, options.length - 1);
  if (selectedIndex === null) return res.status(400).json({ error: 'Selecciona una respuesta válida' });
  const prog = await db.prepare('SELECT * FROM student_progress WHERE user_id = ? AND level_id = ?').get(req.user.id, challenge.level_id);
  if (!prog || !prog.unlocked) return res.status(403).json({ error: 'Este nivel todavía está bloqueado' });

  const correct = selectedIndex === challenge.correct_index;
  await db.transaction(async tx => {
    const previousCorrect = correct
      ? await tx.prepare(
          'SELECT 1 FROM challenge_attempts WHERE user_id = ? AND challenge_id = ? AND correct = 1 LIMIT 1'
        ).get(req.user.id, challenge.id)
      : null;
    await tx.prepare('INSERT INTO challenge_attempts (user_id, challenge_id, correct) VALUES (?,?,?)')
      .run(req.user.id, challenge.id, correct ? 1 : 0);

    if (correct && !previousCorrect) {
      await awardPoints(tx, req.user.id, 'challenge', challenge.id, challenge.points);
    }
  });

  res.json({ correct, explanation: challenge.explanation, correct_index: challenge.correct_index });
}));

// ---- Avanzar de etapa / completar nivel ----
const STAGE_ORDER = ['learn', 'practice', 'challenge', 'done'];

router.post('/level/:id/advance-stage', asyncHandler(async (req, res) => {
  const level = await db.prepare('SELECT * FROM levels WHERE id = ?').get(req.params.id);
  if (!level) return res.status(404).json({ error: 'Nivel no encontrado' });

  let unlockedNext = null;
  const newAchievements = [];
  let nextStage;

  await db.transaction(async tx => {
    const prog = await tx.prepare(
      'SELECT * FROM student_progress WHERE user_id = ? AND level_id = ?'
    ).get(req.user.id, level.id);

    if (!prog || !prog.unlocked) {
      const error = new Error('Este nivel todavía está bloqueado');
      error.status = 403;
      throw error;
    }

    const currentIdx = STAGE_ORDER.indexOf(prog.stage);
    if (currentIdx < 0 || currentIdx >= STAGE_ORDER.length - 1) {
      const error = new Error('Este nivel ya alcanzó su última etapa');
      error.status = 409;
      throw error;
    }
    nextStage = STAGE_ORDER[currentIdx + 1];

    if (prog.stage === 'practice') {
      const practiceResult = await tx.prepare(
        'SELECT 1 FROM practice_results WHERE user_id = ? AND level_id = ? LIMIT 1'
      ).get(req.user.id, level.id);
      if (!practiceResult) {
        const error = new Error('Completa una práctica antes de avanzar al reto.');
        error.status = 400;
        throw error;
      }
    }

    let scorePercent = Number(prog.best_score || 0);
    if (prog.stage === 'challenge') {
      const score = await tx.prepare(`
        SELECT
          COUNT(*) FILTER (WHERE latest.correct = 1)::int AS correct,
          COUNT(*)::int AS total
        FROM (
          SELECT DISTINCT ON (ca.challenge_id) ca.challenge_id, ca.correct
          FROM challenge_attempts ca
          INNER JOIN challenges c ON c.id = ca.challenge_id
          WHERE ca.user_id = ? AND c.level_id = ?
          ORDER BY ca.challenge_id, ca.attempted_at DESC, ca.id DESC
        ) latest
      `).get(req.user.id, level.id);
      const challengeTotal = await tx.prepare(
        'SELECT COUNT(*)::int AS total FROM challenges WHERE level_id = ?'
      ).get(level.id);
      const total = Number(challengeTotal.total || 0);
      const correct = Number(score.correct || 0);
      scorePercent = total ? Math.round((correct / total) * 100) : 0;

      if (!total || scorePercent < 60) {
        const error = new Error('Necesitas responder correctamente al menos el 60 % de los retos para completar este nivel.');
        error.status = 400;
        throw error;
      }
    }

    const nowCompleted = nextStage === 'done' ? 1 : prog.completed;
    await tx.prepare(`
      UPDATE student_progress
      SET stage = ?, completed = ?, best_score = GREATEST(best_score, ?),
          updated_at = CURRENT_TIMESTAMP
      WHERE user_id = ? AND level_id = ?
    `).run(nextStage, nowCompleted, scorePercent, req.user.id, level.id);

    if (nextStage === 'done') {
      const next = await tx.prepare(
        'SELECT * FROM levels WHERE game_id = ? AND order_index > ? ORDER BY order_index LIMIT 1'
      ).get(level.game_id, level.order_index);
      if (next) {
        await tx.prepare(
          'UPDATE student_progress SET unlocked = 1 WHERE user_id = ? AND level_id = ?'
        ).run(req.user.id, next.id);
        unlockedNext = next.id;
      }

      const hasFirst = await tx.prepare(
        'SELECT 1 FROM student_achievements WHERE user_id = ? AND achievement_id = ?'
      ).get(req.user.id, 'first-level');
      if (!hasFirst) {
        await tx.prepare(
          'INSERT INTO student_achievements (user_id, achievement_id) VALUES (?, ?)'
        ).run(req.user.id, 'first-level');
        newAchievements.push('first-level');
      }

      const specific = {
        'chess-2': 'chess-knight', 'domino-1': 'domino-double',
        'chess-3': 'diagonal-master', 'chess-4': 'queen-strategy',
        'chess-5': 'chess-checkmate', 'domino-2': 'domino-strategist',
        'domino-4': 'domino-memory'
      }[level.id];
      if (specific) {
        const has = await tx.prepare(
          'SELECT 1 FROM student_achievements WHERE user_id = ? AND achievement_id = ?'
        ).get(req.user.id, specific);
        if (!has) {
          await tx.prepare(
            'INSERT INTO student_achievements (user_id, achievement_id) VALUES (?, ?)'
          ).run(req.user.id, specific);
          newAchievements.push(specific);
        }
      }

      const completedCount = await tx.prepare(
        'SELECT COUNT(*)::int AS c FROM student_progress WHERE user_id = ? AND completed = 1'
      ).get(req.user.id);
      if (Number(completedCount.c) >= 5) {
        const hasScholar = await tx.prepare(
          'SELECT 1 FROM student_achievements WHERE user_id = ? AND achievement_id = ?'
        ).get(req.user.id, 'ludex-scholar');
        if (!hasScholar) {
          await tx.prepare(
            'INSERT INTO student_achievements (user_id, achievement_id) VALUES (?, ?)'
          ).run(req.user.id, 'ludex-scholar');
          newAchievements.push('ludex-scholar');
        }
      }
    }
  });

  res.json({
    stage: nextStage,
    completed: nextStage === 'done',
    unlocked_next_level: unlockedNext,
    new_achievements: newAchievements
  });
}));

// ---- Resultados de un nivel ----
router.get('/level/:id/results', asyncHandler(async (req, res) => {
  const level = await db.prepare('SELECT * FROM levels WHERE id = ?').get(req.params.id);
  if (!level) return res.status(404).json({ error: 'Nivel no encontrado' });
  const challengeIds = await db.prepare('SELECT id, topic FROM challenges WHERE level_id = ?').all(level.id);
  const idList = challengeIds.map(c => c.id);
  let attempts = [];
  if (idList.length) {
    const placeholders = idList.map(() => '?').join(',');
    attempts = await db.prepare(`SELECT challenge_id, correct FROM challenge_attempts
      WHERE user_id = ? AND challenge_id IN (${placeholders}) ORDER BY attempted_at DESC, id DESC`).all(req.user.id, ...idList);
  }
  const latestByChallenge = {};
  attempts.forEach(a => { if (!(a.challenge_id in latestByChallenge)) latestByChallenge[a.challenge_id] = a.correct; });
  const total = idList.length;
  const correctCount = Object.values(latestByChallenge).filter(Boolean).length;
  const scorePercent = total ? Math.round((correctCount / total) * 100) : 0;

  res.json({ level, correct: correctCount, total, score_percent: scorePercent });
}));

module.exports = router;